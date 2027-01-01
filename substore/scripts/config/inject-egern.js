/* eslint-disable no-unused-vars -- 由 Sub-Store 的「文件」脚本操作调用（type: file） */
/**
 * Egern 个人覆盖：拉取仓库的 Egern.yaml，再按参数覆盖个人项。
 *
 * 说明：
 * - 脚本自己 fetch 仓库配置，所以 Sub-Store 文件用普通 file 类型即可。
 * - arguments 全部可选；字符串型支持逗号分隔；数组/对象也接受 JSON 字符串
 *   （Sub-Store arguments 面板保存 link 参数时会把对象 String() 成 [object Object]）。
 * - 含凭据的参数（订阅链接、私有 DoH、CA）只存在于 Sub-Store 的 egern 文件里，不要提交到仓库。
 */

const EGERN_CONFIG_URL = 'https://raw.githubusercontent.com/Seameee/Proxyconfigs/refs/heads/main/configs/egern/Egern.yaml';

function egernSplitList(value) {
    if (Array.isArray(value)) return value.map(String).filter(Boolean);
    if (typeof value !== 'string' || !value.trim()) return [];
    return value.split(',').map((s) => s.trim()).filter(Boolean);
}

function egernParseJson(value, expectArray) {
    if (value === undefined || value === null || value === '') return undefined;
    if (expectArray ? Array.isArray(value) : (typeof value === 'object' && !Array.isArray(value))) return value;
    if (typeof value === 'string') {
        const text = value.trim();
        if (!text || text === '[object Object]') return undefined;
        try {
            const parsed = JSON.parse(text);
            if (expectArray ? Array.isArray(parsed) : (parsed && typeof parsed === 'object' && !Array.isArray(parsed))) return parsed;
        } catch (e) {
            console.log(`[inject-egern] 参数不是合法 JSON：${text.slice(0, 40)}…`);
        }
    }
    return undefined;
}

function egernParseHosts(value) {
    if (typeof value === 'string' && /^\s*[{[]/.test(value)) {
        try { value = JSON.parse(value); } catch (e) { /* 按 域名=IP 解析 */ }
    }
    if (value && typeof value === 'object' && !Array.isArray(value)) return value;
    const out = {};
    for (const pair of egernSplitList(value)) {
        const idx = pair.indexOf('=');
        if (idx <= 0) continue;
        const domain = pair.slice(0, idx).trim();
        const target = pair.slice(idx + 1).trim();
        if (domain && target) out[domain] = target;
    }
    return out;
}

function egernFindGroup(config, name) {
    const groups = config && config.policy_groups;
    if (!Array.isArray(groups)) return null;
    for (const group of groups) {
        if (!group || typeof group !== 'object') continue;
        for (const key of Object.keys(group)) {
            const body = group[key];
            if (body && typeof body === 'object' && body.name === name) return body;
        }
    }
    return null;
}

function egernApply(config, args) {
    const sub = args.subscription_url;
    if (typeof sub === 'string' && sub.trim()) {
        const container = egernFindGroup(config, 'PersonalSub');
        if (container) {
            container.urls = [sub.trim()];
            console.log('[inject-egern] PersonalSub.urls ← 1 项');
        } else {
            console.log('[inject-egern] 找不到 PersonalSub 组，跳过订阅地址');
        }
    }

    const dns = config.dns && typeof config.dns === 'object' ? config.dns : (config.dns = {});
    if (egernSplitList(args.domestic_dns).length) {
        dns.upstreams = dns.upstreams || {};
        dns.upstreams['Domestic-DNS'] = egernSplitList(args.domestic_dns);
        console.log(`[inject-egern] dns.upstreams.Domestic-DNS ← ${dns.upstreams['Domestic-DNS'].length} 项`);
    }
    if (egernSplitList(args.global_dns).length) {
        dns.upstreams = dns.upstreams || {};
        dns.upstreams['Global-DNS'] = egernSplitList(args.global_dns);
        console.log(`[inject-egern] dns.upstreams.Global-DNS ← ${dns.upstreams['Global-DNS'].length} 项`);
    }
    if (egernSplitList(args.proxy_nameservers).length) {
        dns.proxy_nameservers = egernSplitList(args.proxy_nameservers);
        console.log(`[inject-egern] dns.proxy_nameservers ← ${dns.proxy_nameservers.length} 项`);
    }
    const hosts = egernParseHosts(args.hosts);
    if (Object.keys(hosts).length) {
        dns.hosts = dns.hosts && typeof dns.hosts === 'object' ? dns.hosts : {};
        for (const [domain, target] of Object.entries(hosts)) dns.hosts[domain] = target;
        console.log(`[inject-egern] dns.hosts ← +${Object.keys(hosts).length} 条`);
    }

    const directDomains = egernSplitList(args.dns_direct_domains);
    if (directDomains.length && Array.isArray(config.rules)) {
        const rule = {
            and: {
                name: 'seaya-dns-direct',
                match: [
                    { or: { match: directDomains.map((d) => ({ domain: { match: d } })) } },
                    { or: { match: [{ protocol: { match: 'quic' } }, { protocol: { match: 'udp' } }] } },
                ],
                policy: 'DIRECT',
            },
        };
        const existing = config.rules.findIndex((r) => r && JSON.stringify(r).includes('seaya-dns-direct'));
        if (existing >= 0) config.rules.splice(existing, 1);
        config.rules.splice(1, 0, rule);
        console.log(`[inject-egern] rules ← seaya-dns-direct（${directDomains.length} 个域名）`);
    }

    for (const key of ['modules', 'scriptings', 'widgets']) {
        const list = egernParseJson(args[key], true);
        if (list) {
            config[key] = list;
            console.log(`[inject-egern] ${key} ← ${list.length} 项`);
        } else if (args[key]) {
            console.log(`[inject-egern] ${key} 参数无效，跳过`);
        }
    }
    const mitm = egernParseJson(args.mitm, false);
    if (mitm) {
        config.mitm = mitm;
        console.log('[inject-egern] mitm ← 已覆盖');
    } else if (args.mitm) {
        console.log('[inject-egern] mitm 参数无效，跳过');
    }
    return config;
}

const egernArgs = (typeof $arguments === 'object' && $arguments) || {};
let egernText = '';
try {
    // 带个时间戳，绕开 Sub-Store / CDN 对 raw URL 的缓存
    const resp = await fetch(`${EGERN_CONFIG_URL}?t=${Date.now()}`, { headers: { 'User-Agent': 'sub-store' } });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    egernText = await resp.text();
} catch (err) {
    console.log(`[inject-egern] 拉取 Egern.yaml 失败：${err.message}`);
}
if (egernText) {
    let egernConfig = null;
    try {
        egernConfig = yaml.safeLoad(egernText);
    } catch (err) {
        console.log(`[inject-egern] Egern.yaml 解析失败：${err.message}`);
    }
    if (egernConfig && typeof egernConfig === 'object') {
        $content = yaml.safeDump(egernApply(egernConfig, egernArgs));
    }
}

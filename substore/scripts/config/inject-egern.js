/* eslint-disable no-unused-vars -- main() 是 Sub-Store 脚本的入口，由宿主调用 */
/**
 * Egern 个人覆盖：给「文件」用的脚本操作
 *
 * 用法：Sub-Store →「文件」→ egern 文件 → 两步脚本操作：
 *   1) 拉取仓库的 configs/egern/Egern.yaml（link 模式，YAML 会作为 patch 并入 content）
 *   2) 本脚本（link 模式，参数放 URL 的 `#` 后面，整段 JSON）
 *
 * arguments（全部可选；字符串型参数支持逗号分隔）：
 *   subscription_url     PersonalSub 的订阅链接
 *   domestic_dns         覆盖 dns.upstreams.Domestic-DNS
 *   global_dns           覆盖 dns.upstreams.Global-DNS
 *   proxy_nameservers    覆盖 dns.proxy_nameservers（仓库配置里没有这一项）
 *   hosts                hosts 映射：JSON 对象，或 "域名=IP,域名=IP"
 *   dns_direct_domains   给这些域名加一条规则：域名匹配且 quic/udp → DIRECT
 *   modules              覆盖 modules（数组）
 *   scriptings           覆盖 scriptings（数组）
 *   widgets              覆盖 widgets（数组）
 *   mitm                 覆盖 mitm（对象，含 ca_p12 / ca_passphrase）
 *
 * 说明：
 * - 只改这里列出的项，其余（策略组、规则集、规则）完全跟随仓库 Egern.yaml。
 * - 含凭据的参数（订阅链接、私有 DoH、CA）只存在于 Sub-Store 的 egern 文件里，不要提交到仓库。
 */

function splitList(value) {
    if (Array.isArray(value)) return value.map(String).filter(Boolean);
    if (typeof value !== 'string' || !value.trim()) return [];
    return value.split(',').map((s) => s.trim()).filter(Boolean);
}

function findGroup(config, name) {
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

function parseHosts(value) {
    if (value && typeof value === 'object' && !Array.isArray(value)) return value;
    const out = {};
    for (const pair of splitList(value)) {
        const idx = pair.indexOf('=');
        if (idx <= 0) continue;
        const domain = pair.slice(0, idx).trim();
        const target = pair.slice(idx + 1).trim();
        if (domain && target) out[domain] = target;
    }
    return out;
}

function main(config) {
    const args = (typeof $arguments === 'object' && $arguments) || {};
    if (!config || typeof config !== 'object') return config;

    // 订阅地址
    const sub = args.subscription_url;
    if (typeof sub === 'string' && sub.trim()) {
        const container = findGroup(config, 'PersonalSub');
        if (container) {
            container.urls = [sub.trim()];
            console.log(`[inject-egern] PersonalSub.urls ← 1 项`);
        } else {
            console.log('[inject-egern] 找不到 PersonalSub 组，跳过订阅地址');
        }
    }

    // DNS
    const dns = config.dns && typeof config.dns === 'object' ? config.dns : (config.dns = {});
    if (splitList(args.domestic_dns).length) {
        dns.upstreams = dns.upstreams || {};
        dns.upstreams['Domestic-DNS'] = splitList(args.domestic_dns);
        console.log(`[inject-egern] dns.upstreams.Domestic-DNS ← ${dns.upstreams['Domestic-DNS'].length} 项`);
    }
    if (splitList(args.global_dns).length) {
        dns.upstreams = dns.upstreams || {};
        dns.upstreams['Global-DNS'] = splitList(args.global_dns);
        console.log(`[inject-egern] dns.upstreams.Global-DNS ← ${dns.upstreams['Global-DNS'].length} 项`);
    }
    if (splitList(args.proxy_nameservers).length) {
        dns.proxy_nameservers = splitList(args.proxy_nameservers);
        console.log(`[inject-egern] dns.proxy_nameservers ← ${dns.proxy_nameservers.length} 项`);
    }
    const hosts = parseHosts(args.hosts);
    if (Object.keys(hosts).length) {
        dns.hosts = dns.hosts && typeof dns.hosts === 'object' ? dns.hosts : {};
        for (const [domain, target] of Object.entries(hosts)) dns.hosts[domain] = target;
        console.log(`[inject-egern] dns.hosts ← +${Object.keys(hosts).length} 条`);
    }

    // 自建 DNS 上游直连规则
    const directDomains = splitList(args.dns_direct_domains);
    if (directDomains.length && Array.isArray(config.rules)) {
        const rule = {
            and: {
                name: '自建 DNS 直连',
                match: [
                    { or: { match: directDomains.map((d) => ({ domain: { match: d } })) } },
                    { or: { match: [{ protocol: { match: 'quic' } }, { protocol: { match: 'udp' } }] } },
                ],
                policy: 'DIRECT',
            },
        };
        const existing = config.rules.findIndex((r) => r && JSON.stringify(r).includes('自建 DNS 直连'));
        if (existing >= 0) config.rules.splice(existing, 1);
        config.rules.splice(1, 0, rule);
        console.log(`[inject-egern] rules ← 自建 DNS 直连（${directDomains.length} 个域名）`);
    }

    // 个人自定义内容
    for (const key of ['modules', 'scriptings', 'widgets']) {
        if (Array.isArray(args[key])) {
            config[key] = args[key];
            console.log(`[inject-egern] ${key} ← ${args[key].length} 项`);
        }
    }
    if (args.mitm && typeof args.mitm === 'object' && !Array.isArray(args.mitm)) {
        config.mitm = args.mitm;
        console.log('[inject-egern] mitm ← 已覆盖');
    }

    return config;
}

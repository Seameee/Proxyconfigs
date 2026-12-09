/**
 * 域名双栈拆分（A + AAAA）+ 结果缓存
 *
 * 功能：节点 server 是域名时，用 DoH 查 A 和 AAAA；
 *      只有两者都存在才拆分 —— 一个节点用 IPv4、一个用 IPv6，
 *      并把 IPv6 那个节点名加上后缀（默认 -IPv6）。
 *      只解析到一种记录（或解析失败）的节点保持原样，不改 server。
 *
 * 缓存：结果写入 Sub-Store 的 scriptResourceCache，默认 24 小时有效；
 *      命中缓存不再发起 DoH 请求。
 *      - 正常结果（含「只有 A」「只有 AAAA」）一定缓存
 *      - 查询失败（超时/网络错误）是否缓存由 [cache_failed=] 控制，默认缓存
 *
 * 参数（都可省略）：
 *   [doh=]          DoH 地址，默认 https://cloudflare-dns.com/dns-query
 *   [suffix=]       IPv6 节点名后缀，默认 -IPv6
 *   [ttl=]          缓存有效小时数，默认 24，填 0 表示不缓存
 *   [cache_failed=] 是否缓存查询失败的结果，默认 true，填 false 关闭
 *   [timeout=]      单次查询超时毫秒，默认 5000
 *   [concurrency=]  并发查询数，默认 5
 *   [refresh]       忽略缓存强制重查
 *
 * 注意：只改 server，sni / servername / host 等保持原值。
 * 用法：脚本操作 -> 链接 -> /api/file/dns-split.js
 */

async function operator(proxies = [], targetPlatform, context) {
    const $ = $substore;
    const args = (typeof $arguments !== 'undefined' && $arguments) || {};
    const doh = args.doh || 'https://cloudflare-dns.com/dns-query';
    const suffix = args.suffix || '-IPv6';
    const ttlHours = args.ttl === undefined ? 24 : parseFloat(args.ttl);
    const ttlMs = Math.max(0, ttlHours) * 3600 * 1000;
    const timeout = parseInt(args.timeout) || 5000;
    const concurrency = parseInt(args.concurrency) || 5;
    const force = !!args.refresh;
    const truthy = v => v === true || v === 'true' || v === 1 || v === '1';
    const cacheFailed = args.cache_failed === undefined ? true : truthy(args.cache_failed);
    const cache = typeof scriptResourceCache !== 'undefined' ? scriptResourceCache : null;
    const now = Date.now();

    const isIPv4 = s => /^\d{1,3}(\.\d{1,3}){3}$/.test(s);
    const isIPv6 = s => typeof s === 'string' && s.includes(':') && /^[0-9a-fA-F:.]+$/.test(s);
    const isDomain = s => !!s && !isIPv4(s) && !isIPv6(s) && /^[a-zA-Z0-9]([a-zA-Z0-9._-]*[a-zA-Z0-9])?\.[a-zA-Z]{2,}$/.test(s);

    async function query(name, type) {
        const url = `${doh}?name=${encodeURIComponent(name)}&type=${type}`;
        try {
            const res = await $.http.get({ url, timeout, headers: { accept: 'application/dns-json' } });
            const data = JSON.parse(res.body);
            const want = type === 'A' ? 1 : 28;
            return (data.Answer || []).filter(r => r.type === want).map(r => r.data);
        } catch (e) {
            $.error(`[dns-split] ${type} 查询失败 ${name}: ${e.message}`);
            return null; // null 表示查询失败（区别于「查询成功但没有该记录」）
        }
    }

    async function resolve(name) {
        const key = `dns-split:v1:${name}`;
        const stale = cache ? cache.get(key) : undefined;
        if (cache && ttlMs > 0 && !force && stale && stale.ts && now - stale.ts < ttlMs) {
            return { ...stale, cached: true };
        }
        const [v4, v6] = await Promise.all([query(name, 'A'), query(name, 'AAAA')]);
        const failed = v4 === null || v6 === null;
        const entry = {
            v4: v4 ? v4[0] : (stale && stale.v4),
            v6: v6 ? v6[0] : (stale && stale.v6),
            ts: now,
            failed,
        };
        if (cache && ttlMs > 0 && (!failed || cacheFailed)) {
            cache.set(key, entry); // 不要调用 _cleanup(undefined, ttl)：实测会清空整个缓存
        }
        return entry;
    }

    const domains = [...new Set(
        proxies.map(p => String(p.server || '').trim().toLowerCase()).filter(isDomain)
    )];

    const map = new Map();
    let hits = 0;
    for (let i = 0; i < domains.length; i += concurrency) {
        await Promise.all(domains.slice(i, i + concurrency).map(async d => {
            const r = await resolve(d);
            if (r.cached) hits += 1;
            map.set(d, r);
            $.info(`[dns-split] ${d} -> A:${r.v4 || '-'} AAAA:${r.v6 || '-'}${r.cached ? ' (缓存)' : ''}${r.failed ? ' (查询失败)' : ''}`);
        }));
    }

    const out = [];
    let split = 0;
    for (const p of proxies) {
        const d = String(p.server || '').trim().toLowerCase();
        const r = map.get(d);
        if (!r || !r.v4 || !r.v6) {
            out.push(p);
            continue;
        }
        out.push({ ...p, server: r.v4 });
        out.push({ ...p, server: r.v6, name: `${p.name}${suffix}` });
        split += 1;
    }

    $.info(`[dns-split] ${proxies.length} -> ${out.length}（拆分 ${split}，缓存命中 ${hits}/${domains.length}，cache_failed=${cacheFailed}）`);
    return out;
}

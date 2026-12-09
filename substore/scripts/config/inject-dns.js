/* eslint-disable no-unused-vars -- main() 是 Sub-Store 脚本的入口，由宿主调用 */
/**
 * 覆盖 mihomo 配置里的 DNS 段（用于「自己用的时候换成私有 DoH」）
 *
 * 仓库里的 mihomo.yaml / mihomo-smart.yaml 用的是公网 DoH（1.1.1.1 / 8.8.8.8 / 223.5.5.5 / doh.pub），
 * 私有 DoH 属于个人基础设施，不适合提交到公开仓库，所以放在这里：由 Sub-Store 的
 * 脚本操作在生成配置时把 DNS 段换掉。
 *
 * 用法：Sub-Store →「文件」→ 选中 mihomoConfig 文件 → 添加「脚本操作」→ 本脚本
 *      参数只能放在脚本 URL 的 `#` 后面（link 模式不读 arguments 面板，见 substore/README.md）。
 *
 * arguments（全部可选，字符串；多个值用英文逗号分隔）：
 *   nameserver              覆盖 dns.nameserver
 *   proxy_server_nameserver 覆盖 dns.proxy-server-nameserver
 *   direct_nameserver       覆盖 dns.direct-nameserver
 *   nameserver_policy_cn    覆盖 dns.nameserver-policy["rule-set:cn,private"]
 *   default_nameserver      覆盖 dns.default-nameserver（明文，一般不用改）
 *   hosts                   追加/覆盖 hosts 映射，格式 `域名=IP`，多个用逗号分隔
 *
 * 例（用私有 DoH 顶掉公网的 proxy 侧 DNS）：
 *   #nameserver=https%3A%2F%2Fdns.example.com%2Fabc&proxy_server_nameserver=https%3A%2F%2Fdns.example.com%2Fabc
 *
 * 说明：
 * - 只改 DNS，不碰 proxy-groups / rules / providers。
 * - 值和 key 同名时覆盖，不同名时新增。
 */

function splitList(value) {
    if (typeof value !== 'string' || !value.trim()) return [];
    return value.split(',').map((s) => s.trim()).filter(Boolean);
}

function main(config) {
    const args = (typeof $arguments === 'object' && $arguments) || {};
    if (!config || typeof config !== 'object') return config;

    const dns = config.dns && typeof config.dns === 'object' ? config.dns : null;
    if (!dns) {
        console.log('[inject-dns] 配置里没有 dns 段，跳过');
        return config;
    }

    const mapping = [
        ['nameserver', 'nameserver'],
        ['proxy_server_nameserver', 'proxy-server-nameserver'],
        ['direct_nameserver', 'direct-nameserver'],
        ['default_nameserver', 'default-nameserver'],
    ];
    for (const [argKey, field] of mapping) {
        const list = splitList(args[argKey]);
        if (list.length) {
            dns[field] = list;
            console.log(`[inject-dns] dns.${field} ← ${list.length} 项`);
        }
    }

    const policyCn = splitList(args.nameserver_policy_cn);
    if (policyCn.length) {
        const policy = dns['nameserver-policy'] && typeof dns['nameserver-policy'] === 'object'
            ? dns['nameserver-policy'] : {};
        policy['rule-set:cn,private'] = policyCn;
        dns['nameserver-policy'] = policy;
        console.log(`[inject-dns] nameserver-policy["rule-set:cn,private"] ← ${policyCn.length} 项`);
    }

    const hostPairs = splitList(args.hosts);
    if (hostPairs.length) {
        const hosts = config.hosts && typeof config.hosts === 'object' ? config.hosts : {};
        let applied = 0;
        for (const pair of hostPairs) {
            const idx = pair.indexOf('=');
            if (idx <= 0) continue;
            const domain = pair.slice(0, idx).trim();
            const ip = pair.slice(idx + 1).trim();
            if (!domain || !ip) continue;
            hosts[domain] = ip.includes(',') ? ip.split(',').map((s) => s.trim()) : ip;
            applied += 1;
        }
        config.hosts = hosts;
        console.log(`[inject-dns] hosts ← ${applied} 条`);
    }

    return config;
}

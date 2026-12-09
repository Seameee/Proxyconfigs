/**
 * @description 根据节点协议类型添加后缀
 * @author Seamee
 * 2026-12-02：纯净 vless+enc 节点也加 'Landing' 后缀。
 * "纯净" = 仅 vless + encryption 非 none，不带任何额外配置
 * （tls / reality-opts / flow / ws / grpc / xhttp / h2 等传输或 TLS 特性一概不算）。
 */

async function operator(proxies = []) {
  // 判定"纯净 vless+enc"：
  // - 协议 vless 且 encryption 存在且不为 'none'
  // - 不允许 tls、flow（xtls-rprx-vision）、reality-opts
  // - network 必须缺省或 'tcp'（ws / grpc / xhttp / h2 全排除）
  // - 不允许任何 *-opts 字段（ws-opts / grpc-opts / xhttp-opts / reality-opts …）
  const isPureVlessEnc = p =>
    p.type === 'vless' &&
    !!p.encryption && p.encryption !== 'none' &&
    !p.tls && !p.flow &&
    (!p.network || p.network === 'tcp') &&
    !Object.keys(p).some(k => k.endsWith('-opts'));

  // 遍历你订阅中的每一个节点
  proxies.forEach(proxy => {
    // 纯净 vless+enc：视为落地节点，名字后面加上 'Landing'（已有则不重复加）
    if (isPureVlessEnc(proxy)) {
      if (!/\sLanding\s*$/.test(proxy.name)) {
        proxy.name = `${proxy.name} Landing`;
      }
    } else if (proxy.type === 'vless' || proxy.type === 'tuic' || proxy.type === 'hysteria2') {
      // vless协议在名字后面加上 'Relay'
      proxy.name = `${proxy.name}`;
    } else if (proxy.type === 'ss' || proxy.type === 'socks5' || proxy.type === 'http') {
      // ss协议在名字后面加上 'Landing'
      proxy.name = `${proxy.name} Landing`;
    }
  });

  // 返回修改后的完整节点列表
  return proxies;
}

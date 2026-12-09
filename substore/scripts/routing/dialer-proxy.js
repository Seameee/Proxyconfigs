// 链式代理自动设置脚本，需要节点名中含有"家宽"或"落地"才会生效，按需启用
// 如果想要设置链式代理的订阅没有包含以上字样，可以在单条订阅中添加一个正则命名操作，左侧设置为"$"，右侧设置为" 落地"
// 2026-12-02 新增：节点为"纯净 vless+enc"时，无视命名关键词，同样设置 underlying-proxy。
// "纯净" = 仅 vless + encryption 非 none，不带任何额外配置
// （tls / reality-opts / flow / ws / grpc / xhttp / h2 等传输或 TLS 特性一概不算）。
const substringCountries = ['香港', '台湾', '日本', '美国', '韩国', '英国', '法国', '德国'];

// 定义允许的协议类型列表
const allowedProtocols = ['ss', 'socks5', 'http', 'openvpn'];

// 判定"纯净 vless+enc"：
// - 协议 vless 且 encryption 存在且不为 'none'
// - 不允许 tls、flow（xtls-rprx-vision）、reality-opts
// - network 必须缺省或 'tcp'（ws / grpc / xhttp / h2 全排除）
// - 不允许任何 *-opts 字段（ws-opts / grpc-opts / xhttp-opts / reality-opts …）
const nodeName = $server.name || '';
const isLandingNamed =
  nodeName.includes('家宽') || nodeName.includes('落地') || nodeName.includes('Landing');
const isPureVlessEnc =
  $server.type === 'vless' &&
  !!$server.encryption && $server.encryption !== 'none' &&
  !$server.tls && !$server.flow &&
  (!$server.network || $server.network === 'tcp') &&
  !Object.keys($server).some(k => k.endsWith('-opts'));

// 触发条件（满足任一即设置 underlying-proxy = "中继选择"）：
// 1. 原条件：节点名称包含 '家宽' / '落地' / 'Landing'，且协议类型在 allowedProtocols 列表中
// 2. 新条件：纯净 vless+enc（不看命名）
if ((isLandingNamed && allowedProtocols.includes($server.type)) || isPureVlessEnc) {
  // 将所有满足条件的节点 underlying-proxy 设置为"中继选择"
  $server['underlying-proxy'] = '中继选择';
}
// 不满足以上任一条件的节点，$server['underlying-proxy'] 不会被修改。

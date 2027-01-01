# Sub-Store 脚本与模板

这些文件是 **Sub-Store（hostdzire 自建实例）里的本地文件的备份**，不是线上引用源。
线上脚本仍走 `/api/file/<name>`，改完手动同步回去。`templates/` 下的 JSON 可以直接
在 Sub-Store 里「导入本地配置」。

> ⚠️ **Sub-Store 的 `link` 模式只读脚本 URL `#` 后面的参数**（源码 `loadScriptItem`），
> 面板里那个 `arguments` 对象对 link 模式**是无效的**。所以本仓库模板的参数都放在
> `#groups=...&provider_url=...` 这种 hash 里；`mode: script` 才用 `arguments` 对象。
> 参数值里如果带 `?`、`&`、中文，必须 `encodeURIComponent` 之后再拼进 hash。

## scripts/naming —— 节点重命名

| 文件 | 线上名 | 归属订阅 | 参数 |
|---|---|---|---|
| `rename.js` | `rename.js` | **全部 9 个订阅** | `in=`(`zh`/`flag`/`quan`/`en`)、`out=`、`nm`、`nf`、`name=`、`one`、`flag`、`fgf=`、`sn=`、`bl`、`blkey=`、`blgd`、`blpx`、`blnx`、`nx`、`clear`、`blockquic=` |
| `lowtraffic-rename.js` | `lowtraffic_rename` | 良心云 / 7li7li / OnePixel（启用）；自建 / ikuuu（停用） | `high_flow_rate`（`true` 保留高倍率，否则强制 0.5x） |
| `landing.js` | `landing.js` | Freedom | 无参数；按协议补 `Landing` 后缀（含纯净 vless+enc 判定） |

## scripts/routing —— 节点路由与协议适配

| 文件 | 线上名 | 归属订阅 | 参数 |
|---|---|---|---|
| `dns-split.js` | `dns-split.js` | 自建 / Hanyuu / yaoyao / xxx | `doh=`(默认 Cloudflare)、`suffix=`(默认 `-IPv6`)、`ttl=`(小时, 默认 24)、`timeout=`、`concurrency=`、`refresh` |
| `dialer-proxy.js` | `dialer_proxy_script` | personalsub（组合订阅） | 无参数；名字含「家宽/落地」或纯净 vless+enc 时设 `underlying-proxy` |
| `client-fingerprint.js` | `client_fingerprint_modify` | personalsub（组合订阅） | 无参数；iOS 客户端用 `ios` 指纹，其余 `chrome` |

## scripts/config —— 托管配置改写

`inject-provider.js` 由原 `local_config_modify` 1–4 合并而来，现在只做两件事：
注入 `proxy-providers`、按需重写「中继选择 / 落地选择」组。

| 参数 | 说明 |
|---|---|
| `provider_url` | **必填**。订阅 / 组合订阅的 share 链接。属于凭据，只能通过 arguments 传入 |
| `provider_path` | 默认 `./proxy_provider/provider1.yaml` |
| `provider_interval` | 默认 `86400` |
| `provider_proxy` | 默认 `DIRECT` |
| `groups` | JSON 数组，要重写的组；留空 = 只注入 provider |
| `filter_mode` | `all`（所有 IEPL/IPLC/Relay）或 `hk`（只要香港），默认 `all` |

四个原版本的等价写法：

| 原文件 | 等价 arguments |
|---|---|
| `local_config_modify` | `{"groups":[{"name":"落地选择","type":"fallback"}]}` |
| `local_config_modify2` | `{"groups":[]}` |
| `local_config_modify3` | `{"groups":[{"name":"中继选择","type":"url-test"},{"name":"落地选择","type":"fallback"}]}` |
| `local_config_modify4` | `{"groups":[{"name":"中继选择","type":"load-balance","strategy":"round-robin","interval":"60"}]}` |

> ⚠️ 线上仍是原来那四份，没有回填。回填前先用 `POST /api/preview/file` 试跑。

## scripts/config/inject-dns.js —— 自己用的时候换成私有 DoH

仓库里的 mihomo 配置用公网 DoH；私有 DoH 不适合进公开仓库，所以做成一个可选的脚本操作：

| 参数 | 覆盖的目标 |
|---|---|
| `nameserver` | `dns.nameserver` |
| `proxy_server_nameserver` | `dns.proxy-server-nameserver` |
| `direct_nameserver` | `dns.direct-nameserver` |
| `nameserver_policy_cn` | `dns.nameserver-policy["rule-set:cn,private"]` |
| `default_nameserver` | `dns.default-nameserver` |
| `hosts` | 追加 `域名=IP` 映射（多个用逗号分隔） |

参数同样只能放在脚本 URL 的 `#` 后面，例如：

```
.../inject-dns.js#nameserver=https%3A%2F%2Fdns.example.com%2Fabc&proxy_server_nameserver=https%3A%2F%2Fdns.example.com%2Fabc
```

## scripts/config/inject-egern.js —— Egern 个人配置覆盖

仓库的 `configs/egern/Egern.yaml` 是不含凭据的通用版；自己用的那份在 Sub-Store 的「文件」里
做成「拉取仓库 Egern.yaml + 本脚本覆盖」两步，仓库改动会自动跟上：

| 步骤 | 说明 |
|---|---|
| 1) Script Operator（link） | 内容填 `https://raw.githubusercontent.com/Seameee/Proxyconfigs/refs/heads/main/configs/egern/Egern.yaml`，拉到 YAML 作为 patch 并入 content |
| 2) Script Operator（link） | `.../substore/scripts/config/inject-egern.js#<encodeURIComponent(JSON)>`，按参数覆盖个人项 |

| 参数 | 覆盖的目标 |
|---|---|
| `subscription_url` | `PersonalSub.urls` |
| `domestic_dns` / `global_dns` | `dns.upstreams` 的 `Domestic-DNS` / `Global-DNS` |
| `proxy_nameservers` | `dns.proxy_nameservers`（仓库配置里刻意没写） |
| `hosts` | `dns.hosts`（JSON 对象，或 `域名=IP,域名=IP`） |
| `dns_direct_domains` | 在 rules 第 2 位插入「域名匹配且 quic/udp → DIRECT」 |
| `modules` / `scriptings` / `widgets` / `mitm` | 整体覆盖同名顶层字段；数组/对象参数写 JSON 字符串（Sub-Store 的 arguments 面板保存 link 参数时会把对象 String() 成 `[object Object]`，脚本也能识别并跳过） |

参数（尤其订阅链接、私有 DoH、MITM CA）只存在于 Sub-Store 的 egern 文件里，不进仓库。
`egern` 文件本身要 `content` 留空、`sourceType: none`、`type: mihomoProfile`（Sub-Store 只对
mihomoConfig / mihomoProfile 类型支持「link 拉到的 YAML 作为 patch 并入」）。

Sub-Store 会缓存 link 拉到的脚本/配置（日志里是「使用缓存: <url>」），改了 GitHub 上的脚本后
给 URL 加 `?v=N`，或在 `#` 参数里带 `cache=false`，才能绕开旧缓存。

## templates —— Sub-Store 导入模板

| 文件 | 用途 |
|---|---|
| `mihomo.file.json` | 「文件」→ 导入，生成 mihomoConfig：先拉取仓库的 `configs/mihomo/mihomo.yaml`，再用 `inject-provider.js` 注入 provider。**导入后把第二步 URL 里的 `<REPLACE_WITH_URLENCODED_SHARE_URL>` 换成你自己订阅链接的 `encodeURIComponent` 结果**。注意 `content` 必须留空：link 模式拉到的 YAML 是作为 patch 深合并到 `content` 上的，`content` 里写了非空字符串（哪怕是注释）会解析失败 |
| `sing-box.file.json` | 「文件」→ 导入，基准配置是仓库的 `configs/sing-box/config.json`，脚本操作用 xream `template.js` 按分组把节点灌进对应 outbound |
| `collection.json` | 「订阅」→ 导入本地配置，生成组合订阅模板（14 步处理链） |

## 未入库

| 线上名 | 原因 |
|---|---|
| `freedom_proxy` | 733 行纯节点数据，含 uuid / password / psk 等全部凭据 |
| `mihomo` / `sing-box` | 空壳文件，内容由模板的 Script Operator 生成 |

## 已移除（非自写，直接从上游用）

| 线上名 | 上游 |
|---|---|
| `check_trust` | linux.do 帖子里的风险节点过滤脚本（且原文件本身语法有错） |
| `sublink_replace` / `ecs-splitter.js` / `sum.js` / `http_meta_geo.js` | xream/scripts、社区脚本 |
| `ikuuu_get_sublink` | 一次性取订阅链接的工具脚本 |

需要时直接按上游地址引用（`/api/file/` 里对应的线上文件仍在，未删除）。

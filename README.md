# Proxyconfigs

自用的代理配置、Sub-Store 脚本与规则集。

```
.
├── configs/
│   ├── mihomo/mihomo.yaml           标准内核
│   ├── mihomo/mihomo-smart.yaml     LightGBM smart 内核
│   ├── sing-box/config.json         标准内核
│   ├── sing-box/config-smart.json   MiChongs smart 分支
│   ├── shadowrocket/Shadowrocket.conf
│   └── egern/Egern.yaml
├── plugins/
│   ├── egern-ikuuu/                 Egern 模块：iKuuu 每日签到（含域名同步脚本、测试）
│   └── egern-opencode-widget/       Egern 模块：OpenCode 用量组件
├── substore/
│   ├── scripts/{naming,routing,config}/
│   ├── templates/                   mihomo / sing-box 文件模板、组合订阅模板
│   └── README.md                    脚本参数说明
└── rulesets/
    ├── scripts/                     convert.sh 及 fetch / emit 脚本，sources.py 是来源清单
    ├── test-config.yaml
    └── LICENSE                      AGPL-3.0（仅本目录）
```

## 四份配置的关系

`mihomo.yaml` 是基准：25 个分组、24 条规则、同一套 DNS 与 sniffer/TUN。其余配置逐条对齐：

| 配置 | 与基准的差异 | 规则集格式 |
|---|---|---|
| mihomo.yaml | 基准 | `.mrs` |
| mihomo-smart.yaml | 节点组 `type: smart`（lgbm 三键），其余相同 | `.mrs` |
| sing-box/config.json | 没有 smart/fallback，节点组 `urltest` | `.srs` |
| sing-box/config-smart.json | 13 个节点组 `smart`（`use_lightgbm`），另 1 个 `loadbalance`、1 个 `urltest`，`selector` 不变 | `.srs` |
| Shadowrocket.conf | 没有 smart，节点组 `url-test` | `.list` |
| Egern.yaml | 对齐 mihomo-smart：13 个 `smart` 组、`fallback`、`load_balance(round_robin)`、其余 `select`；多一个 `PersonalSub` 订阅容器组，各筛选组用 `flatten` + 同一套 `filter` 从它展开 | `.yaml` |

mihomo 两份用 YAML 锚点压缩（`&FilterXX`、`&Select`/`&Auto`/`&Fallback`/`&LoadBalance`，逐组 `<<: *Auto`）。
Egern 配置手写：不加载 MMDB（没有 `geoip_db_url` / `asn_db_url`，CN IP 走 `ip/cnip.yaml`），没有 MITM / 模块 / 小组件，订阅地址是占位符 `<SUBSCRIPTION_URL>`。
sing-box 两份的节点 `outbounds` 为空，要经 Sub-Store 注入后才能用，直接 `sing-box check` 会报 `missing tags`。

## 规则集

Actions 每天跑 `rulesets/scripts/convert.sh`：

1. 下载 mihomo、sing-box 二进制，克隆 `SukkaLab/ruleset.skk.moe` 并清洗（去注释，IP 去 `IP-CIDR,` 前缀和 `no-resolve`，`download.txt` 追加几条自定义域名）；
2. `fetch-extra-lists.py` 按 `sources.py` 拉第三方列表，统一成 `+.example.com` / `1.2.3.0/24` 文本；
3. 每个 txt 生成 `.mrs`（mihomo）、`.srs`（sing-box，`format: binary`）、`.list`（Surge / Shadowrocket）、`.yaml`（Egern 原生规则集，IP 集除 `cnip` 外写 `no_resolve: true`）；
4. `emit-readme.py` 生成 release 根目录的 `README.md`（更新时间、引用方式、清单与来源）；
5. 产物以 orphan 推到 `release` 分支。

引用前缀 `https://testingcf.jsdelivr.net/gh/Seameee/Proxyconfigs@refs/heads/release/`，如 `domainset/download.mrs`、`ip/cnip.yaml`。`release` 分支是生成物，不要手改，也不要合并回 main。

派生出来的规则集：

- `ip/cnip`：DustinWin `cnip.list` + IPdeny 中国聚合 v4/v6 + Sukka `china_ip` / `china_ip_ipv6`，按地址族聚合取并集。
- `domainset/cn`：DustinWin `cn.list` + blackmatrix7 `ChinaMax_Domain_For_Clash`（GPL-2.0）+ felixonmars/dnsmasq-china-list（WTFPL v2）+ MetaCubeX `geolocation-cn`。
- `domainset/speedtest-cn`、`domainset/speedtest-intl`：把 MetaCubeX `category-speedtest`、Sukka `speedtest`、SukkaW/speedtest-net-servers（MIT）三份合并，`.cn` 站点另补 `duoweisoft.com` 和几家运营商测速主机后进 `speedtest-cn`（DIRECT），其余进 `speedtest-intl`（手动选择）；三份输入只作中间产物，不发布。各配置在这两条后面跟一条 `DOMAIN-KEYWORD,speedtest` 兜底。

来源清单在 `rulesets/scripts/sources.py`，许可与署名见 `rulesets/LICENSE`、`rulesets/licenses/` 和 release 根目录的 README。

## 凭据

仓库没有订阅链接、token 和节点数据：

- 节点由 Sub-Store 生成配置时注入（`substore/scripts/config/inject-provider.js`，链接走 `arguments.provider_url`）；
- DNS 用 IP 形式的公网 DoH（`https://1.1.1.1/dns-query`、`https://8.8.8.8/dns-query`），证书带 IP SAN；改回域名形式要补 `hosts` 映射；
- `freedom_proxy` 不入库。

## 用法

- **mihomo / sing-box**：Sub-Store「文件」→ 导入 `substore/templates/mihomo.file.json` 或 `sing-box.file.json`。mihomo 模板第二步脚本 URL 里的 `<REPLACE_WITH_URLENCODED_SHARE_URL>` 要换成自己订阅链接的 `encodeURIComponent` 结果；sing-box 模板的组合订阅名默认 `personalsub`。
- **组合订阅**：Sub-Store「订阅」→ 导入 `substore/templates/collection.json`，勾选要合并的订阅。
- **Shadowrocket**：客户端填 `https://raw.githubusercontent.com/Seameee/Proxyconfigs/refs/heads/main/configs/shadowrocket/Shadowrocket.conf`，之后靠 `update-url` 自更新。
- **Egern**：`configs/egern/Egern.yaml` 是通用版（占位订阅地址，无 MITM / 模块 / 小组件 / `proxy_nameservers`）。自用版在 Sub-Store「文件」里挂一个脚本操作：`substore/scripts/config/inject-egern.js#<参数>`，脚本自己拉仓库的 `Egern.yaml`，再覆盖订阅地址、私有 DoH、`proxy_nameservers`、自建 DNS 直连规则、`modules` / `scriptings` / `widgets` / `mitm`（见 `substore/README.md`）。

## 致谢

规则：[SukkaLab/ruleset.skk.moe](https://github.com/SukkaLab/ruleset.skk.moe)、[DustinWin/ruleset_geodata](https://github.com/DustinWin/ruleset_geodata)、[666OS/rules](https://github.com/666OS/rules)、[QuixoticHeart/rule-set](https://github.com/QuixoticHeart/rule-set)、[MetaCubeX/meta-rules-dat](https://github.com/MetaCubeX/meta-rules-dat)、[blackmatrix7/ios_rule_script](https://github.com/blackmatrix7/ios_rule_script)、[felixonmars/dnsmasq-china-list](https://github.com/felixonmars/dnsmasq-china-list)、[SukkaW/speedtest-net-servers](https://github.com/SukkaW/speedtest-net-servers)

图标：[Orz-3/mini](https://github.com/Orz-3/mini)、[Koolson/Qure](https://github.com/Koolson/Qure)

脚本：[xream/scripts](https://github.com/xream/scripts)、[Keywos/rule](https://github.com/Keywos/Rule)、[Repcz/Tool](https://github.com/Repcz/Tool)

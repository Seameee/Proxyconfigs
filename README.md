# Proxyconfigs

自用的代理配置、Sub-Store 脚本与规则集，按**用途**分类（不按原来的仓库分）。
四份客户端配置共用同一套分组和规则，规则数据全部由本仓库的 `release` 分支产出。

- `configs/mihomo/` —— mihomo 配置：`mihomo.yaml`（标准内核）与 `mihomo-smart.yaml`（LightGBM smart 内核）
- `configs/sing-box/` —— sing-box 配置：`config.json`（标准内核）与 `config-smart.json`（MiChongs smart 分支）
- `configs/shadowrocket/` —— Shadowrocket 配置，同上
- `configs/egern/` —— Egern 配置：`Egern.yaml`（通用版，无凭据/模块/MITM），分组/规则对齐 mihomo，规则用 Egern 原生 `.yaml` 规则集
- `substore/` —— Sub-Store 脚本与导入模板，含每个脚本的参数说明
- `rulesets/` —— 规则集流水线：SukkaLab + 第三方列表 → `.mrs` / `.srs` / `.list` / `.yaml`（Egern）

## 目录

```
.
├── configs/
│   ├── mihomo/
│   │   ├── mihomo.yaml            标准内核：url-test 组 + mrs 规则
│   │   └── mihomo-smart.yaml      LightGBM：type: smart 组 + 同样的规则
│   ├── sing-box/
│   │   ├── config.json            标准内核：分组/规则与 mihomo 一致，规则用 srs
│   │   └── config-smart.json      MiChongs smart 分支：节点组用 type: smart + lightgbm
│   ├── shadowrocket/Shadowrocket.conf   分组/规则与 mihomo 一致，规则用 list
│   └── egern/Egern.yaml           分组/规则与 mihomo 一致，规则用 Egern 原生 yaml 规则集
├── substore/
│   ├── scripts/                   naming / routing / config
│   ├── templates/                 mihomo / sing-box / 组合订阅 导入模板
│   └── README.md                  每个脚本的参数、归属订阅、启用状态
└── rulesets/
    ├── scripts/convert.sh                 流水线入口
    ├── scripts/sources.py                 规则集来源清单（fetch 与 README 生成共用）
    ├── scripts/fetch-extra-lists.py       按 sources.py 拉第三方列表并归一化
    ├── scripts/build-srs-source.py        txt → sing-box 源 JSON
    ├── scripts/emit-list.py               txt → Surge/Shadowrocket .list
    ├── scripts/emit-egern.py              txt → Egern 原生 .yaml 规则集
    ├── scripts/emit-readme.py             release 分支 README（更新时间 / 用法 / 来源）
    ├── test-config.yaml
    └── LICENSE                   GPL-3.0（仅适用于本目录）
```

## 四份配置怎么保持一致

`mihomo.yaml` 是基准：25 个分组（节点选择 / 手动选择 / 常用节点 / 自动选择 / 省流选择 /
高级选择 / 中继选择 / 落地选择 / 节点轮询 / 7 个服务组 / 9 个地区组）、22 条规则、
同一套 DNS 与 sniffer/TUN。另外几份配置逐条对齐它：

| 客户端 | 分组差异 | 规则来源 | DNS |
|---|---|---|---|
| mihomo.yaml | url-test / fallback / load-balance | `release/*.mrs` | 1.1.1.1 + 8.8.8.8（IP 形式 DoH） |
| mihomo-smart.yaml | 节点组用 `type: smart` + lgbm 三键，其余与上面完全一致 | 同上 | 同上 |
| sing-box/config.json | 没有 smart/fallback：节点组用 `urltest` | `release/*.srs` | 同上 |
| sing-box/config-smart.json | MiChongs smart 分支：13 个节点组用 `type: smart`（`use_lightgbm`），1 个 `loadbalance`（节点轮询）、1 个 `urltest`，`selector` 不变 | 同上 | 同上 |
| Shadowrocket | 没有 smart：节点组用 `url-test` | `release/*.list` | 同上 |
| Egern | 对齐 **mihomo-smart**：13 个节点筛选组用 `smart`（智能选优）、落地选择 `fallback`、节点轮询 `load_balance`（`round_robin`）、其余 `select`；另加 `PersonalSub` 订阅容器组，再分别带 `flatten` + 同一套 `filter` | `release/*.yaml`（Egern 原生规则集） | 223.5.5.5 + doh.pub（国内）/ 1.1.1.1 + 8.8.8.8（国外）；`proxy_nameservers` 由个人脚本补 |

两份 mihomo 配置都用 YAML 锚点压缩：`&FilterHK` 这类过滤器锚点、`&Select`/`&Auto`/`&Fallback`/
`&LoadBalance` 组模板，每个组压成一行 `{name: …, <<: *Auto, filter: *FilterHK, …}`。
两个文件之间只差 smart 专有的那几行（lgbm 三键 + 组模板 + 组类型）。

Egern 侧是手写（不能像 YAML 锚点那样复用），差异都在 `configs/egern/Egern.yaml` 头部注释里：
不加载 MMDB（没有 `geoip_db_url` / `asn_db_url`，中国 IP 走 `ip/cnip.yaml`）、没有 MITM / 模块 /
小组件、多几条 Egern 专属规则（测速站点/关键词、okx / javdb / tiktok 单列）；订阅地址是占位符 `<SUBSCRIPTION_URL>`。

## 文件索引

| 文件 | 用途 | 状态 |
|---|---|---|
| `configs/mihomo/mihomo.yaml` | 标准 mihomo 主配置 | 在用 |
| `configs/mihomo/mihomo-smart.yaml` | LightGBM smart 内核版，仅组类型/lgbm 不同 | 在用 |
| `configs/sing-box/config.json` | sing-box 配置模板（规则用本仓库 srs）。**必须经 Sub-Store 的 `template.js` 注入节点后才可用**：分组里 `outbounds` 为空是故意的，直接拿去过 `sing-box check` 会报 `missing tags` | 在用 |
| `configs/sing-box/config-smart.json` | MiChongs smart 分支版：节点组 `type: smart` + `use_lightgbm`，DNS/规则与 config.json 一致 | 在用 |
| `configs/shadowrocket/Shadowrocket.conf` | Shadowrocket 配置，`update-url` 指本仓库 | 在用 |
| `configs/egern/Egern.yaml` | Egern 配置（分组对齐 mihomo-smart：13 个 `smart` 组 + fallback + load_balance，规则用 release 的 `.yaml` 规则集，无 MITM/模块） | 在用 |
| `substore/templates/mihomo.file.json` | Sub-Store 文件模板：拉 mihomo.yaml + 注入 provider | 在用 |
| `substore/templates/sing-box.file.json` | Sub-Store 文件模板：以 config.json 为基准注入节点 | 在用 |
| `substore/templates/collection.json` | 组合订阅模板（14 步处理链） | 在用 |

## 规则集流水线

`rulesets/scripts/convert.sh` 每天由 Actions 执行：

1. 下载 mihomo 与 sing-box 二进制；
2. 拉 `SukkaLab/ruleset.skk.moe`，清洗注释/空行，IP 规则去前缀与 `no-resolve`，
   `download.txt` 追加几条自定义域名；
3. `fetch-extra-lists.py` 按 `sources.py` 再拉一批第三方列表（DustinWin / 666OS / MetaCubeX /
   blackmatrix7 / felixonmars / SukkaW speedtest-net-servers，清单与说明都在 `sources.py`），
   统一成 `+.example.com` / `1.2.3.0/24` 的纯文本；再把测速类规则集合并成两份派生集：
   `speedtest-cn`（国内）和 `speedtest-intl`（国外）；
4. 对 `domainset` / `ip` / `non_ip` 每个 txt 生成四种产物：
   - `.mrs` —— mihomo（`mihomo convert-ruleset`）
   - `.srs` —— sing-box（`sing-box rule-set compile`）
   - `.list` —— Shadowrocket / Surge（`DOMAIN-SUFFIX,x` / `IP-CIDR,x,no-resolve`）
   - `.yaml` —— Egern 原生规则集（`domain_set` / `domain_suffix_set` / `ip_cidr_set` /
     `ip_cidr6_set`；IP 规则集除 `cnip` 外写 `no_resolve: true`）
5. `emit-readme.py` 生成 release 根目录的 `README.md`（更新时间、引用方式、规则集清单与来源）；
6. 产物以 orphan 方式推到 **`release` 分支**。

引用格式：

```
https://testingcf.jsdelivr.net/gh/Seameee/Proxyconfigs@refs/heads/release/domainset/download.mrs
https://testingcf.jsdelivr.net/gh/Seameee/Proxyconfigs@refs/heads/release/domainset/download.srs
https://testingcf.jsdelivr.net/gh/Seameee/Proxyconfigs@refs/heads/release/domainset/download.list
https://testingcf.jsdelivr.net/gh/Seameee/Proxyconfigs@refs/heads/release/domainset/download.yaml
```

sing-box 侧 `format` 必须是 `binary`。`release` 分支是生成物，**不要手改也不要合并回 main**。
空文件 / Sukka 的 `Deprecated` 占位不会生成产物，所以 mrs/srs/list/yaml 数量会少于 txt。
release 根目录还有一份自动生成的 `README.md`，规则集清单、条目数和来源都写在那里。

中国 IP 统一发布为 `cnip`。它取以下来源的并集，分别聚合 IPv4 和 IPv6，不引入源列表之外的地址：

- [DustinWin](https://github.com/DustinWin/ruleset_geodata) 的 `cnip.list`；
- [IPdeny](https://www.ipdeny.com/) 的中国聚合 [IPv4](https://www.ipdeny.com/ipblocks/data/aggregated/cn-aggregated.zone) 和 [IPv6](https://www.ipdeny.com/ipv6/ipaddresses/aggregated/cn-aggregated.zone) 网段；
- [Sukka](https://ruleset.skk.moe/) 的 `china_ip` 和 `china_ip_ipv6`，直接复用构建时克隆的文件，不再单独发布。

[IPdeny 版权声明](rulesets/licenses/IPdeny-Copyrights.txt)和 [Sukka 署名与许可](rulesets/licenses/CNIP-Sukka-Attribution.txt)随产物一同发布。客户端原有的 `cnip` 地址不变；若另外引用过 `china_ip` 或 `china_ip_ipv6`，请改用对应格式的 `cnip`。

中国域名 `cn` 同样取并集：DustinWin `cn.list` + [blackmatrix7](https://github.com/blackmatrix7/ios_rule_script)
`ChinaMax_Domain_For_Clash.txt`（GPL-2.0，仅域名）+ [felixonmars/dnsmasq-china-list](https://github.com/felixonmars/dnsmasq-china-list)
（WTFPL v2）+ MetaCubeX `geolocation-cn`，用来替代原先引用的 Loon/kelee 规则集。

测速规则集合并成两份，客户端只引用这两个（顺序：国内在前）：

- `domainset/speedtest-cn` —— 国内测速，走 DIRECT。来自 `category-speedtest` / `speedtest` /
  `speedtest-servers` 里的 `.cn` 站点，另补泰尔网测（=全球网测 cnspeedtest）的下载 CDN
  `duoweisoft.com`、江苏电信 `speedtest.jsinfo.net`、联通 `unicomtest.com`、
  `speedtest.jsqiuying.com`、`speedtest1.online.sh.cn`；
- `domainset/speedtest-intl` —— 国外测速，走「手动选择」。上面三个测速集去掉 `.cn` 站点后的全部条目。

这两份的输入有三个，构建时抓取但**不发布到 release**：

- v2fly/MetaCubeX 的商业测速站点（fast.com、speedtest.net、ooklaserver.net、nperf、speedof.me 等）；
- Sukka 的测速域名列表；
- [SukkaW/speedtest-net-servers](https://github.com/SukkaW/speedtest-net-servers)（MIT，每日采集）的
  Ookla 服务器域名约 1800 条。

各配置在这两份规则集后面还跟一条 `DOMAIN-KEYWORD,speedtest`（Egern 为 `domain_keyword` 规则，
sing-box 为 `domain_keyword`），用来兜住没被任何列表枚举到的 `*.speedtest.*` 服务器。

## 凭据怎么处理

仓库里**没有任何订阅链接、token 或节点数据**：

- 节点来源由 Sub-Store 托管配置在生成时注入（`substore/scripts/config/inject-provider.js`，
  订阅地址通过 `arguments.provider_url` 传入），配置文件本身不含 `proxy-providers`。
- DNS 用公网 DoH 的 IP 形式（`https://1.1.1.1/dns-query`、`https://8.8.8.8/dns-query`），
  证书自带这些 IP 的 SAN，不需要先把 DoH 域名解析成 IP。若改回域名形式，必须补 `hosts` 映射。
- `freedom_proxy`（节点凭据）不入库。

## 使用方法

### mihomo / sing-box 托管配置

Sub-Store →「文件」→ 左上角 ➕ → 导入本地配置 → 选 `substore/templates/mihomo.file.json`
或 `sing-box.file.json`。

`mihomo.file.json` 导入后要把第二个脚本操作的 URL 里
`<REPLACE_WITH_URLENCODED_SHARE_URL>` 换成自己订阅链接的 `encodeURIComponent` 结果
（Sub-Store 的 link 模式只读 URL `#` 后的参数，`arguments` 面板对 link 模式无效）。
`sing-box.file.json` 里的组合订阅名默认是 `personalsub`，不是你自己的名字就改 `name=`。

### 组合订阅模板

Sub-Store →「订阅」→ 左上角 ➕ → 导入本地配置 → 选 `substore/templates/collection.json`，
再勾选要合并的机场订阅。

### Shadowrocket

客户端里填 `https://raw.githubusercontent.com/Seameee/Proxyconfigs/refs/heads/main/configs/shadowrocket/Shadowrocket.conf`，
之后靠配置内的 `update-url` 自更新。

### Egern

`configs/egern/Egern.yaml` 是无凭据的通用版（订阅地址是占位符 `<SUBSCRIPTION_URL>`，没有 MITM /
模块 / 小组件 / `proxy_nameservers`）。自己用的那份在 Sub-Store「文件」里做成两步脚本操作：先拉取
仓库的 `Egern.yaml`，再用 `substore/scripts/config/inject-egern.js` 覆盖订阅地址、私有 DoH /
`proxy_nameservers`、自建 DNS 直连规则、`modules` / `scriptings` / `widgets` / `mitm`；参数写在
脚本 URL 的 `#` 后面（说明见 `substore/README.md`）。脚本本身不含凭据，凭据只在 Sub-Store 里。

## 迁移说明

| 原位置 | 现位置 |
|---|---|
| `Seameee/clash-ruleset` | `rulesets/`，产物 URL 前缀改为 `gh/Seameee/Proxyconfigs@refs/heads/release/` |
| `override-hub/selfuse_test_remote.yaml` | `configs/mihomo/mihomo.yaml`（已按 smart 配置重写） |
| `override-hub/selfuse_test_local.yaml`、`selfuse_dns*.yaml`、`selfuse_test_geodata.yaml` | 已删除 |
| `override-hub/Shadowrocket.conf` | `configs/shadowrocket/Shadowrocket.conf`（分组/规则改成与 mihomo 一致） |
| `override-hub/*.json` | `substore/templates/`、`configs/sing-box/config.json` |
| Sub-Store 文件里的自写脚本 | `substore/scripts/`（`local_config_modify` 1–4 合并为 `config/inject-provider.js`） |

旧仓库 `Seameee/clash-ruleset`、`Seameee/override-hub` 保留不删。

## 致谢

- 规则：[SukkaLab/ruleset.skk.moe](https://github.com/SukkaLab/ruleset.skk.moe)、[DustinWin/ruleset_geodata](https://github.com/DustinWin/ruleset_geodata)、[666OS/rules](https://github.com/666OS/rules)、[QuixoticHeart/rule-set](https://github.com/QuixoticHeart/rule-set)、[MetaCubeX/meta-rules-dat](https://github.com/MetaCubeX/meta-rules-dat)、[blackmatrix7/ios_rule_script](https://github.com/blackmatrix7/ios_rule_script)、[felixonmars/dnsmasq-china-list](https://github.com/felixonmars/dnsmasq-china-list)
- 图标：[Orz-3/mini](https://github.com/Orz-3/mini)、[Koolson/Qure](https://github.com/Koolson/Qure)
- 脚本：[xream/scripts](https://github.com/xream/scripts)、[Keywos/rule](https://github.com/Keywos/Rule)、[Repcz/Tool](https://github.com/Repcz/Tool)

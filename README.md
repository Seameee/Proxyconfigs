# Proxyconfigs

自用的代理配置、Sub-Store 脚本与规则集，按**用途**分类（不按原来的仓库分）。
三份客户端配置共用同一套分组和规则，规则数据全部由本仓库的 `release` 分支产出。

- `configs/mihomo/` —— mihomo 配置：`mihomo.yaml`（标准内核）与 `mihomo-smart.yaml`（LightGBM smart 内核）
- `configs/sing-box/` —— sing-box 配置，以 mihomo 的分组/规则为基准
- `configs/shadowrocket/` —— Shadowrocket 配置，同上
- `substore/` —— Sub-Store 脚本与导入模板，含每个脚本的参数说明
- `rulesets/` —— 规则集流水线：SukkaLab + 第三方列表 → `.mrs` / `.srs` / `.list`

## 目录

```
.
├── configs/
│   ├── mihomo/
│   │   ├── mihomo.yaml            标准内核：url-test 组 + mrs 规则
│   │   └── mihomo-smart.yaml      LightGBM：type: smart 组 + 同样的规则
│   ├── sing-box/config.json       分组/规则与 mihomo 一致，规则用 srs
│   └── shadowrocket/Shadowrocket.conf   分组/规则与 mihomo 一致，规则用 list
├── substore/
│   ├── scripts/                   naming / routing / config
│   ├── templates/                 mihomo / sing-box / 组合订阅 导入模板
│   └── README.md                  每个脚本的参数、归属订阅、启用状态
└── rulesets/
    ├── scripts/convert.sh                 流水线入口
    ├── scripts/fetch-extra-lists.py       拉 DustinWin / 666OS / MetaCubeX 列表
    ├── scripts/build-srs-source.py        txt → sing-box 源 JSON
    ├── scripts/emit-list.py               txt → Surge/Shadowrocket .list
    ├── test-config.yaml
    └── LICENSE                   GPL-3.0（仅适用于本目录）
```

## 三份配置怎么保持一致

`mihomo.yaml` 是基准：25 个分组（节点选择 / 手动选择 / 常用节点 / 自动选择 / 省流选择 /
高级选择 / 中继选择 / 落地选择 / 节点轮询 / 7 个服务组 / 9 个地区组）、21 条规则、
同一套 DNS 与 sniffer/TUN。另外两份配置逐条对齐它：

| 客户端 | 分组差异 | 规则来源 | DNS |
|---|---|---|---|
| mihomo.yaml | url-test / fallback / load-balance | `release/*.mrs` | 1.1.1.1 + 8.8.8.8（IP 形式 DoH） |
| mihomo-smart.yaml | 节点组用 `type: smart` + lgbm 三键，其余与上面完全一致 | 同上 | 同上 |
| sing-box | 没有 smart/fallback：节点组用 `urltest` | `release/*.srs` | 同上 |
| Shadowrocket | 没有 smart：节点组用 `url-test` | `release/*.list` | 同上 |

两份 mihomo 配置都用 YAML 锚点压缩：`&FilterHK` 这类过滤器锚点、`&Select`/`&Auto`/`&Fallback`/
`&LoadBalance` 组模板，每个组压成一行 `{name: …, <<: *Auto, filter: *FilterHK, …}`。
两个文件之间只差 smart 专有的那几行（lgbm 三键 + 组模板 + 组类型）。

## 文件索引

| 文件 | 用途 | 状态 |
|---|---|---|
| `configs/mihomo/mihomo.yaml` | 标准 mihomo 主配置 | 在用 |
| `configs/mihomo/mihomo-smart.yaml` | LightGBM smart 内核版，仅组类型/lgbm 不同 | 在用 |
| `configs/sing-box/config.json` | sing-box 配置模板（规则用本仓库 srs）。**必须经 Sub-Store 的 `template.js` 注入节点后才可用**：分组里 `outbounds` 为空是故意的，直接拿去过 `sing-box check` 会报 `missing tags` | 在用 |
| `configs/shadowrocket/Shadowrocket.conf` | Shadowrocket 配置，`update-url` 指本仓库 | 在用 |
| `substore/templates/mihomo.file.json` | Sub-Store 文件模板：拉 mihomo.yaml + 注入 provider | 在用 |
| `substore/templates/sing-box.file.json` | Sub-Store 文件模板：以 config.json 为基准注入节点 | 在用 |
| `substore/templates/collection.json` | 组合订阅模板（14 步处理链） | 在用 |

## 规则集流水线

`rulesets/scripts/convert.sh` 每天由 Actions 执行：

1. 下载 mihomo 与 sing-box 二进制；
2. 拉 `SukkaLab/ruleset.skk.moe`，清洗注释/空行，IP 规则去前缀与 `no-resolve`，
   `download.txt` 追加几条自定义域名；
3. `fetch-extra-lists.py` 再拉一批第三方列表（DustinWin / 666OS / MetaCubeX），
   统一成 `+.example.com` / `1.2.3.0/24` 的纯文本；
4. 对 `domainset` / `ip` / `non_ip` 每个 txt 生成三种产物：
   - `.mrs` —— mihomo（`mihomo convert-ruleset`）
   - `.srs` —— sing-box（`sing-box rule-set compile`）
   - `.list` —— Shadowrocket / Surge（`DOMAIN-SUFFIX,x` / `IP-CIDR,x,no-resolve`）
5. 产物以 orphan 方式推到 **`release` 分支**。

引用格式：

```
https://testingcf.jsdelivr.net/gh/Seameee/Proxyconfigs@refs/heads/release/domainset/download.mrs
https://testingcf.jsdelivr.net/gh/Seameee/Proxyconfigs@refs/heads/release/domainset/download.srs
https://testingcf.jsdelivr.net/gh/Seameee/Proxyconfigs@refs/heads/release/domainset/download.list
```

sing-box 侧 `format` 必须是 `binary`。`release` 分支是生成物，**不要手改也不要合并回 main**。
空文件 / Sukka 的 `Deprecated` 占位不会生成产物，所以 mrs/srs/list 数量会少于 txt。

中国 IP 统一发布为 `cnip`。它取以下来源的并集，分别聚合 IPv4 和 IPv6，不引入源列表之外的地址：

- [DustinWin](https://github.com/DustinWin/ruleset_geodata) 的 `cnip.list`；
- [IPdeny](https://www.ipdeny.com/) 的中国聚合 [IPv4](https://www.ipdeny.com/ipblocks/data/aggregated/cn-aggregated.zone) 和 [IPv6](https://www.ipdeny.com/ipv6/ipaddresses/aggregated/cn-aggregated.zone) 网段；
- [Sukka](https://ruleset.skk.moe/) 的 `china_ip` 和 `china_ip_ipv6`，直接复用构建时克隆的文件，不再单独发布。

[IPdeny 版权声明](rulesets/licenses/IPdeny-Copyrights.txt)和 [Sukka 署名与许可](rulesets/licenses/CNIP-Sukka-Attribution.txt)随产物一同发布。客户端原有的 `cnip` 地址不变；若另外引用过 `china_ip` 或 `china_ip_ipv6`，请改用对应格式的 `cnip`。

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

- 规则：[SukkaLab/ruleset.skk.moe](https://github.com/SukkaLab/ruleset.skk.moe)、[DustinWin/ruleset_geodata](https://github.com/DustinWin/ruleset_geodata)、[666OS/rules](https://github.com/666OS/rules)、[QuixoticHeart/rule-set](https://github.com/QuixoticHeart/rule-set)、[MetaCubeX/meta-rules-dat](https://github.com/MetaCubeX/meta-rules-dat)
- 图标：[Orz-3/mini](https://github.com/Orz-3/mini)、[Koolson/Qure](https://github.com/Koolson/Qure)
- 脚本：[xream/scripts](https://github.com/xream/scripts)、[Keywos/rule](https://github.com/Keywos/Rule)、[Repcz/Tool](https://github.com/Repcz/Tool)

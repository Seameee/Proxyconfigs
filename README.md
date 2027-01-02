# Proxyconfigs 规则集产物（release 分支）

> 本分支由 GitHub Actions 每天自动生成，请勿手改；改规则请改主分支 `rulesets/`。

- 最后更新：**2027-01-02 04:10:42**（UTC，每日 00:00 流水线）
- 生成脚本：主分支 `rulesets/scripts/convert.sh`
- 产物根地址：`https://testingcf.jsdelivr.net/gh/Seameee/Proxyconfigs@refs/heads/release/`（jsDelivr，带缓存）；源地址：`https://raw.githubusercontent.com/Seameee/Proxyconfigs/release/`

## 引用方式

| 客户端 | 扩展名 | 说明 |
| --- | --- | --- |
| mihomo | `.mrs` | rule-provider 二进制规则集，`behavior: domain` / `ipcidr`，`format: mrs` |
| sing-box | `.srs` | rule-set，`format: binary` |
| Surge / Shadowrocket | `.list` | `RULE-SET` 文本列表（`DOMAIN-SUFFIX,x` / `IP-CIDR,x,no-resolve`） |
| Egern | `.yaml` | Egern 原生规则集（`domain_set` / `domain_suffix_set` / `ip_cidr_set` / `ip_cidr6_set`），供 `rule_set` 规则和 DNS `proxy_rule_set` 引用 |
| 任意 | `.txt` | 归一化纯文本：`+.example.com` 后缀、`example.com` 精确、`1.2.3.0/24` CIDR |

URL 就是上面的根地址 + `目录/名称.扩展名`，例如：

```text
https://testingcf.jsdelivr.net/gh/Seameee/Proxyconfigs@refs/heads/release/domainset/ads.mrs
https://testingcf.jsdelivr.net/gh/Seameee/Proxyconfigs@refs/heads/release/domainset/cn.yaml
https://testingcf.jsdelivr.net/gh/Seameee/Proxyconfigs@refs/heads/release/ip/cnip.mrs
```

- mihomo：`rule-providers` 里写 `type: http` / `behavior: domain|ipcidr` / `format: mrs`；
- sing-box：`rule_set` 里 `type: remote` / `format: binary`；
- Surge / Shadowrocket：`RULE-SET,<url>,<policy>`；
- Egern：`rule_set: {match: <url>, policy: ...}`；IP 规则集里除 `cnip` 外都写了 `no_resolve: true`；
  Egern 的 DNS 分流用 `dns.forward: - proxy_rule_set: {match: <url>, value: Domestic-DNS}`。

## 目录

- `domainset/` —— 域名规则集（每个规则集都有 `.mrs` / `.srs` / `.list` / `.yaml` / `.txt`）
- `ip/` —— IPv4/IPv6 CIDR 规则集（同样五种产物）
- `IPdeny-Copyrights.txt`、`CNIP-Sukka-Attribution.txt` —— 随产物的署名与许可

## domainset/ —— 域名规则

| 规则集 | 条目 | 来源 |
| --- | ---: | --- |
| `ads` | 108650 | DustinWin/ruleset_geodata |
| `ai` | 247 | DustinWin/ruleset_geodata |
| `apple-cn` | 250 | DustinWin/ruleset_geodata |
| `apple_cdn` | 159 | SukkaLab/ruleset.skk.moe |
| `cdn` | 4712 | SukkaLab/ruleset.skk.moe |
| `cn` | 116175 | DustinWin/ruleset_geodata；blackmatrix7/ios_rule_script ChinaMax（仅域名）；felixonmars/dnsmasq-china-list；MetaCubeX/meta-rules-dat geosite |
| `download` | 1976 | SukkaLab/ruleset.skk.moe |
| `emby` | 218 | 666OS/rules |
| `fakeip-filter` | 554 | DustinWin/ruleset_geodata |
| `game-download` | 52 | SukkaLab/ruleset.skk.moe |
| `google` | 881 | QuixoticHeart/rule-set |
| `icloud_private_relay` | 6 | SukkaLab/ruleset.skk.moe |
| `javdb` | 4 | MetaCubeX/meta-rules-dat geosite |
| `media` | 1297 | DustinWin/ruleset_geodata |
| `microsoft-cn` | 189 | DustinWin/ruleset_geodata |
| `nodeseek` | 7 | MetaCubeX/meta-rules-dat geosite |
| `okx` | 10 | MetaCubeX/meta-rules-dat geosite |
| `private` | 140 | DustinWin/ruleset_geodata |
| `proxy` | 25994 | DustinWin/ruleset_geodata |
| `reject` | 156940 | SukkaLab/ruleset.skk.moe |
| `reject_extra` | 364897 | SukkaLab/ruleset.skk.moe |
| `reject_phishing` | 127287 | SukkaLab/ruleset.skk.moe |
| `reject_sukka` | 0 | SukkaLab/ruleset.skk.moe |
| `speedtest-cn` | 28 | 国内测速：从 category-speedtest / speedtest / speedtest-servers 筛出的 .cn 站点，另补泰尔网测（全球网测）CDN duoweisoft.com 与几家运营商测速主机 |
| `speedtest-intl` | 4118 | 国外测速：category-speedtest + SukkaLab/ruleset.skk.moe speedtest + SukkaW/speedtest-net-servers 合并，剔除 .cn 站点 |
| `telegram` | 36 | 666OS/rules |
| `tiktok` | 44 | MetaCubeX/meta-rules-dat geosite |
| `trackerslist` | 120 | DustinWin/ruleset_geodata |

## ip/ —— IP 规则

| 规则集 | 条目 | 来源 |
| --- | ---: | --- |
| `ai` | 853 | SukkaLab/ruleset.skk.moe |
| `apple_services` | 10 | SukkaLab/ruleset.skk.moe |
| `cdn` | 3 | SukkaLab/ruleset.skk.moe |
| `cnip` | 8635 | DustinWin/ruleset_geodata；IPdeny（cn-aggregated v4/v6）；SukkaLab/ruleset.skk.moe china_ip、china_ip_ipv6 |
| `domestic` | 2 | SukkaLab/ruleset.skk.moe |
| `download` | 11 | SukkaLab/ruleset.skk.moe |
| `google` | 6759 | QuixoticHeart/rule-set；blackmatrix7/ios_rule_script GoogleFCM |
| `lan` | 11 | SukkaLab/ruleset.skk.moe |
| `mediaip` | 1033 | QuixoticHeart/rule-set netflix；666OS/rules；DustinWin/ruleset_geodata；MetaCubeX/meta-rules-dat geoip；blackmatrix7/ios_rule_script GlobalMedia |
| `neteasemusic` | 17 | SukkaLab/ruleset.skk.moe |
| `privateip` | 28 | DustinWin/ruleset_geodata |
| `reject` | 765 | SukkaLab/ruleset.skk.moe |
| `stream` | 19 | SukkaLab/ruleset.skk.moe |
| `stream_biliintl` | 0 | SukkaLab/ruleset.skk.moe |
| `stream_eu` | 0 | SukkaLab/ruleset.skk.moe |
| `stream_hk` | 0 | SukkaLab/ruleset.skk.moe |
| `stream_jp` | 0 | SukkaLab/ruleset.skk.moe |
| `stream_kr` | 0 | SukkaLab/ruleset.skk.moe |
| `stream_tw` | 0 | SukkaLab/ruleset.skk.moe |
| `stream_us` | 0 | SukkaLab/ruleset.skk.moe |
| `telegram` | 13 | SukkaLab/ruleset.skk.moe |
| `telegram_asn` | 0 | SukkaLab/ruleset.skk.moe |
| `telegramip` | 12 | DustinWin/ruleset_geodata |
| `teleproto` | 14 | SukkaLab/ruleset.skk.moe |

## 许可与署名

本分支的产物由 [Seameee/Proxyconfigs](https://github.com/Seameee/Proxyconfigs) 的 `rulesets/` 目录生成，
该目录整体以 **AGPL-3.0** 授权（见主分支 `rulesets/LICENSE`）。上游数据来源与许可：

| 来源 | 许可 |
| --- | --- |
| [SukkaLab/ruleset.skk.moe](https://github.com/SukkaLab/ruleset.skk.moe) | AGPL-3.0 |
| [DustinWin/ruleset_geodata](https://github.com/DustinWin/ruleset_geodata) | GPL-3.0 |
| [666OS/rules](https://github.com/666OS/rules) | GPL-3.0 |
| [QuixoticHeart/rule-set](https://github.com/QuixoticHeart/rule-set) | GPL-3.0 |
| [MetaCubeX/meta-rules-dat](https://github.com/MetaCubeX/meta-rules-dat) | GPL-3.0 |
| [blackmatrix7/ios_rule_script](https://github.com/blackmatrix7/ios_rule_script) | GPL-2.0 |
| [felixonmars/dnsmasq-china-list](https://github.com/felixonmars/dnsmasq-china-list) | WTFPL v2 |
| [SukkaW/speedtest-net-servers](https://github.com/SukkaW/speedtest-net-servers) | MIT |
| [IPdeny](https://www.ipdeny.com/) | 见根目录 `IPdeny-Copyrights.txt` |

IPdeny 的版权声明和 Sukka 的中国 IP 署名随产物放在根目录
（`IPdeny-Copyrights.txt`、`CNIP-Sukka-Attribution.txt`）。


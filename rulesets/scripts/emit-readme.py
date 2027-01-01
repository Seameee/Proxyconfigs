#!/usr/bin/env python3
"""给 release 分支生成 README.md：用法、更新时间、规则集清单与来源。

条目数直接从 .output 里的 txt 统计（跳过注释/空行），来源从 sources.py 取，
所以改来源或新增规则集只需改 sources.py，README 跟着脚本走。
"""

import argparse
from datetime import datetime, timezone
from pathlib import Path

from sources import labels_for

BASE = 'https://testingcf.jsdelivr.net/gh/Seameee/Proxyconfigs@refs/heads/release'
RAW = 'https://raw.githubusercontent.com/Seameee/Proxyconfigs/release'

FOLDERS = (
    ('domainset', '域名规则', 'domain'),
    ('ip', 'IP 规则', 'ipcidr'),
    ('non_ip', '非 IP 规则（Sukka 原始分组）', 'domain'),
)

LICENSE_NOTES = """\
本分支的产物由 [Seameee/Proxyconfigs](https://github.com/Seameee/Proxyconfigs) 的 `rulesets/` 目录生成，
该目录整体以 **GPL-3.0** 授权（见主分支 `rulesets/LICENSE`）。上游数据来源与许可：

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
"""


def count_entries(path):
    n = 0
    try:
        with open(path, encoding='utf-8', errors='ignore') as fh:
            for raw in fh:
                line = raw.strip()
                if not line or line.startswith(('#', '//', ';')):
                    continue
                n += 1
    except OSError:
        return 0
    return n


def collect(output):
    """-> {folder: [(name, entries), ...]}，只收有 txt 的规则集。"""
    rows = {}
    for folder, _title, _type in FOLDERS:
        d = output / folder
        if not d.is_dir():
            continue
        items = [(txt.stem, count_entries(txt)) for txt in sorted(d.glob('*.txt'))]
        if items:
            rows[folder] = items
    return rows


def build_readme(output, built_at):
    rows = collect(output)
    lines = []
    lines.append('# Proxyconfigs 规则集产物（release 分支）')
    lines.append('')
    lines.append('> 本分支由 GitHub Actions 每天自动生成，请勿手改；改规则请改主分支 `rulesets/`。')
    lines.append('')
    lines.append(f'- 最后更新：**{built_at}**（UTC，每日 00:00 流水线）')
    lines.append('- 生成脚本：主分支 `rulesets/scripts/convert.sh`')
    lines.append(f'- 产物根地址：`{BASE}/`（jsDelivr，带缓存）；源地址：`{RAW}/`')
    lines.append('')
    lines.append('## 引用方式')
    lines.append('')
    lines.append('| 客户端 | 扩展名 | 说明 |')
    lines.append('| --- | --- | --- |')
    lines.append('| mihomo | `.mrs` | rule-provider 二进制规则集，`behavior: domain` / `ipcidr`，`format: mrs` |')
    lines.append('| sing-box | `.srs` | rule-set，`format: binary` |')
    lines.append('| Surge / Shadowrocket | `.list` | `RULE-SET` 文本列表（`DOMAIN-SUFFIX,x` / `IP-CIDR,x,no-resolve`） |')
    lines.append('| Egern | `.yaml` | Egern 原生规则集（`domain_set` / `domain_suffix_set` / `ip_cidr_set` / `ip_cidr6_set`），供 `rule_set` 规则和 DNS `proxy_rule_set` 引用 |')
    lines.append('| 任意 | `.txt` | 归一化纯文本：`+.example.com` 后缀、`example.com` 精确、`1.2.3.0/24` CIDR |')
    lines.append('')
    lines.append('URL 就是上面的根地址 + `目录/名称.扩展名`，例如：')
    lines.append('')
    lines.append('```text')
    lines.append(f'{BASE}/domainset/ads.mrs')
    lines.append(f'{BASE}/domainset/cn.yaml')
    lines.append(f'{BASE}/ip/cnip.mrs')
    lines.append('```')
    lines.append('')
    lines.append('- mihomo：`rule-providers` 里写 `type: http` / `behavior: domain|ipcidr` / `format: mrs`；')
    lines.append('- sing-box：`rule_set` 里 `type: remote` / `format: binary`；')
    lines.append('- Surge / Shadowrocket：`RULE-SET,<url>,<policy>`；')
    lines.append('- Egern：`rule_set: {match: <url>, policy: ...}`；IP 规则集里除 `cnip` 外都写了 `no_resolve: true`；')
    lines.append('  Egern 的 DNS 分流用 `dns.forward: - proxy_rule_set: {match: <url>, value: Domestic-DNS}`。')
    lines.append('')
    lines.append('## 目录')
    lines.append('')
    lines.append('- `domainset/` —— 域名规则集（每个规则集都有 `.mrs` / `.srs` / `.list` / `.yaml` / `.txt`）')
    lines.append('- `ip/` —— IPv4/IPv6 CIDR 规则集（同样五种产物；`non_ip` 只出 `.srs` / `.list` / `.yaml` / `.txt`）')
    lines.append('- `non_ip/` —— Sukka 的非 IP 混杂分组')
    lines.append('- `IPdeny-Copyrights.txt`、`CNIP-Sukka-Attribution.txt` —— 随产物的署名与许可')
    lines.append('')
    for folder, title, _stype in FOLDERS:
        if folder not in rows:
            continue
        lines.append(f'## {folder}/ —— {title}')
        lines.append('')
        lines.append('| 规则集 | 条目 | 来源 |')
        lines.append('| --- | ---: | --- |')
        for name, count in rows[folder]:
            labels = '；'.join(labels_for(name, folder))
            lines.append(f'| `{name}` | {count} | {labels} |')
        lines.append('')
    lines.append('## 许可与署名')
    lines.append('')
    lines.append(LICENSE_NOTES.strip())
    lines.append('')
    return '\n'.join(lines) + '\n'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--output', required=True, help='.output 目录（README.md 会写在这里）')
    ap.add_argument('--build-time', default=None,
                    help='更新时间文本，默认当前 UTC 时间（YYYY-MM-DD HH:MM:SS）')
    args = ap.parse_args()

    built_at = args.build_time or datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M:%S')
    output = Path(args.output)
    readme = build_readme(output, built_at)
    (output / 'README.md').write_text(readme, encoding='utf-8')
    print(f'  README.md: {len(readme)} bytes, built_at={built_at}')


if __name__ == '__main__':
    main()

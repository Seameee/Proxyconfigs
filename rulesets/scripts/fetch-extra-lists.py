#!/usr/bin/env python3
"""下载第三方规则列表并规范成纯文本，合并进 .output/{domainset,ip}。

格式统一为：域名列表 `+.example.com`（后缀）/ `example.com`（精确），IP 列表 `1.2.3.0/24`。
后续由 convert.sh 统一生成 .mrs / .srs / .list。

来源：
  DustinWin/ruleset_geodata@mihomo-ruleset  —— ads/ai/apple-cn/cn/fakeip-filter/media/microsoft-cn/
                                               private/proxy/trackerslist/cnip/privateip/telegramip/netflixip
  666OS/rules@geo                          —— site/google.txt、site/telegram.txt、ip/google.txt
  666OS/rules@release                      —— mihomo/domain/{Telegram,Emby}.txt（他们仓库生成好的文本，
                                               比 geo 分支多 18 条 Telegram 域名）
  QuixoticHeart/rule-set@ruleset           —— meta/{domain,ipcidr}/{google,googlefcm}.list（两份合并成 google 一条）
  MetaCubeX/meta-rules-dat@meta            —— geo/geosite/nodeseek.list、geo/geosite/category-speedtest.list
                                               geo/geoip/netflix.list（mediaip 合并源之一）
  IPdeny                                  —— 中国聚合 IPv4 / IPv6 网段（补充 cnip）
  SukkaLab/ruleset.skk.moe                 —— 复用已克隆的 china_ip / china_ip_ipv6（补充 cnip）
"""

import argparse
import ipaddress
from itertools import chain
import os
from pathlib import Path
import shutil
import sys
import urllib.error
import urllib.parse
import urllib.request

DUSTIN = 'https://raw.githubusercontent.com/DustinWin/ruleset_geodata/mihomo-ruleset'
R666 = 'https://raw.githubusercontent.com/666OS/rules/geo'
R666_REL = 'https://raw.githubusercontent.com/666OS/rules/release'
QH = 'https://raw.githubusercontent.com/QuixoticHeart/rule-set/ruleset/meta'
META = 'https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite'
META_GEOIP = 'https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geoip'

DOMAIN_SOURCES = [
    ('ads', f'{DUSTIN}/ads.list'),
    ('ai', f'{DUSTIN}/ai.list'),
    ('apple-cn', f'{DUSTIN}/apple-cn.list'),
    ('category-speedtest', f'{META}/category-speedtest.list'),
    ('cn', f'{DUSTIN}/cn.list'),
    ('emby', f'{R666_REL}/mihomo/domain/Emby.txt'),
    ('fakeip-filter', f'{DUSTIN}/fakeip-filter.list'),
    ('google', [f'{QH}/domain/google.list', f'{QH}/domain/googlefcm.list']),
    ('media', f'{DUSTIN}/media.list'),
    ('microsoft-cn', f'{DUSTIN}/microsoft-cn.list'),
    ('nodeseek', f'{META}/nodeseek.list'),
    ('private', f'{DUSTIN}/private.list'),
    ('proxy', f'{DUSTIN}/proxy.list'),
    ('telegram', f'{R666_REL}/mihomo/domain/Telegram.txt'),
    ('trackerslist', f'{DUSTIN}/trackerslist.list'),
]

BM7 = 'https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash'
IPDENY = 'https://www.ipdeny.com'

CNIP_SOURCES = [
    (f'{DUSTIN}/cnip.list', {4, 6}),
    (f'{IPDENY}/ipblocks/data/aggregated/cn-aggregated.zone', {4}),
    (f'{IPDENY}/ipv6/ipaddresses/aggregated/cn-aggregated.zone', {6}),
]
SUKKA_CNIP_SOURCES = [
    ('ip/china_ip.txt', {4}),
    ('ip/china_ip_ipv6.txt', {6}),
]

IP_SOURCES = [
    ('google', [f'{QH}/ipcidr/google.list', f'{BM7}/GoogleFCM/GoogleFCM.list']),
    # 流媒体 IP：合并 Netflix 来源和 GlobalMedia 的 IP-CIDR 条目
    ('mediaip', [
        f'{QH}/ipcidr/netflix.list',
        f'{R666}/ip/netflix.txt',
        f'{DUSTIN}/netflixip.list',
        f'{META_GEOIP}/netflix.list',
        f'{BM7}/GlobalMedia/GlobalMedia.list',
    ]),
    ('privateip', f'{DUSTIN}/privateip.list'),
    ('telegramip', f'{DUSTIN}/telegramip.list'),
]

ALLOWED_SCHEMES = ('https',)

# 只注册 HTTPS handler：即使 url 被替换成 file:/ftp: 也打不开
_OPENER = urllib.request.build_opener(urllib.request.HTTPSHandler)


def fetch(url, retries=3):
    scheme = urllib.parse.urlsplit(url).scheme
    if scheme not in ALLOWED_SCHEMES:
        raise SystemExit(f'refuse non-https url: {url}')
    last = None
    for _ in range(retries):
        req = urllib.request.Request(
            url, headers={'User-Agent': 'Proxyconfigs-ruleset/1.0'})
        try:
            with _OPENER.open(req, timeout=60) as resp:
                return resp.read().decode('utf-8', 'ignore')
        except (urllib.error.URLError, TimeoutError) as exc:
            last = exc
    raise SystemExit(f'failed to fetch {url}: {last}')


def normalize_domain(text):
    seen, out = set(), []
    for raw in text.splitlines():
        line = raw.strip()
        if not line or line.startswith(('#', '//', ';')):
            continue
        # 兼容 Surge 规则行
        if line.startswith('DOMAIN-SUFFIX,'):
            line = '+.' + line.split(',', 1)[1].strip()
        elif line.startswith('DOMAIN,'):
            line = line.split(',', 1)[1].strip()
        elif line.startswith('.'):
            line = '+' + line
        if '.' not in line:
            continue
        if line not in seen:
            seen.add(line)
            out.append(line)
    return out


def normalize_ip(text):
    seen, out = set(), []
    for raw in text.splitlines():
        line = raw.strip()
        if not line or line.startswith(('#', '//', ';')):
            continue
        if line.startswith(('IP-CIDR,', 'IP-CIDR6,')):
            line = line.split(',', 1)[1].strip()
        line = line.split(',')[0].strip()
        try:
            ipaddress.ip_network(line, strict=False)
        except ValueError:
            continue
        if line not in seen:
            seen.add(line)
            out.append(line)
    return out


def build_cnip(sukka_root):
    remote = ((url, fetch(url), versions) for url, versions in CNIP_SOURCES)
    local = ((str(sukka_root / relative), (sukka_root / relative).read_text(encoding='utf-8'), versions)
             for relative, versions in SUKKA_CNIP_SOURCES)
    by_version = {4: [], 6: []}
    for source, text, expected_versions in chain(remote, local):
        networks = [ipaddress.ip_network(line, strict=False)
                    for line in normalize_ip(text)]
        versions = {net.version for net in networks}
        if versions != expected_versions:
            raise SystemExit(f'unexpected IP versions from {source}: '
                             f'got {sorted(versions)}, expected {sorted(expected_versions)}')
        for net in networks:
            by_version[net.version].append(net)
    return [str(net) for nets in by_version.values()
            for net in ipaddress.collapse_addresses(nets)]


def write_list(path, entries):
    try:
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, 'w', encoding='utf-8') as fh:
            fh.write('\n'.join(entries) + '\n')
    except OSError as exc:
        raise SystemExit(f'cannot write {path}: {exc}') from exc


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--output', required=True, help='.output 目录')
    ap.add_argument('--sukka-root', required=True, type=Path, help='Sukka 仓库中的 Clash 目录')
    args = ap.parse_args()

    cnip = build_cnip(args.sukka_root)
    write_list(f'{args.output}/ip/cnip.txt', cnip)
    license_dir = Path(__file__).resolve().parents[1] / 'licenses'
    for name in ('IPdeny-Copyrights.txt', 'CNIP-Sukka-Attribution.txt'):
        shutil.copyfile(license_dir / name, Path(args.output) / name)
    print(f'  ip/cnip.txt: {len(cnip)} entries')

    total = 1
    for folder, sources, normalizer in (
        ('domainset', DOMAIN_SOURCES, normalize_domain),
        ('ip', IP_SOURCES, normalize_ip),
    ):
        for name, urls in sources:
            text = '\n'.join(fetch(u) for u in ([urls] if isinstance(urls, str) else urls))
            entries = normalizer(text)
            if not entries:
                raise SystemExit(f'empty list: {name}')
            write_list(f'{args.output}/{folder}/{name}.txt', entries)
            print(f'  {folder}/{name}.txt: {len(entries)} entries')
            total += 1
    print(f'fetched {total} lists')


if __name__ == '__main__':
    sys.exit(main())

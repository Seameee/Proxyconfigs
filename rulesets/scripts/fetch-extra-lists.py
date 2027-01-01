#!/usr/bin/env python3
"""下载第三方规则列表并规范成纯文本，合并进 .output/{domainset,ip}。

格式统一为：域名列表 `+.example.com`（后缀）/ `example.com`（精确），IP 列表 `1.2.3.0/24`。
后续由 convert.sh 统一生成 .mrs / .srs / .list / .yaml（Egern）。

来源清单在 sources.py（与 release README 生成器 emit-readme.py 共用）。
另外还会把测速类规则集合并成派生规则集 speedtest-cn（国内）与 speedtest-intl（国外）。
"""

import argparse
import ipaddress
from itertools import chain
import json
import os
from pathlib import Path
import re
import shutil
import sys
import urllib.error
import urllib.parse
import urllib.request

from sources import (
    CNIP_SOURCES,
    CN_SPEEDTEST_EXACT,
    CN_SPEEDTEST_EXTRA,
    DOMAIN_SOURCES,
    FELIX,
    IP_SOURCES,
    SPEEDTEST_SERVERS,
    SUKKA_CNIP_SOURCES,
)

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
        if '.' not in line or any(ch in line for ch in ' \t/'):
            continue
        if line not in seen:
            seen.add(line)
            out.append(line)
    return out


def normalize_dnsmasq(text):
    """dnsmasq-china-list：`server=/example.com/114.114.114.114` → `+.example.com`。"""
    seen, out = set(), []
    for raw in text.splitlines():
        match = re.match(r'^\s*server=/([^/]+)/\S+\s*$', raw)
        if not match:
            continue
        domain = match.group(1).strip()
        if '.' not in domain:
            continue
        line = '+.' + domain
        if line not in seen:
            seen.add(line)
            out.append(line)
    return out


def normalize_ookla_json(text):
    """SukkaW/speedtest-net-servers 的 servers.json：从 url 字段取真实服务器主机名。

    host 字段有时是 CDN 别名（*.prod.hosts.ooklaserver.net），url 字段里才是 ISP 自己的域。
    去掉端口，丢弃 IP 字面量。
    """
    try:
        data = json.loads(text)
    except ValueError as exc:
        raise SystemExit(f'could not parse ookla servers json: {exc}') from exc
    seen, out = set(), []
    for item in data if isinstance(data, list) else []:
        if not isinstance(item, dict):
            continue
        raw = item.get('url') or item.get('host') or ''
        host = re.sub(r'^[a-zA-Z]+://', '', str(raw)).split('/')[0]
        host = host.rsplit(':', 1)[0].strip().strip('.').lower()
        if not host or '.' not in host:
            continue
        try:
            ipaddress.IPv4Address(host)
            continue
        except ValueError:
            pass
        if host not in seen:
            seen.add(host)
            out.append(host)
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
    remote = ((url, fetch(url), versions) for _, url, versions in CNIP_SOURCES)
    local = ((str(sukka_root / relative), (sukka_root / relative).read_text(encoding='utf-8'), versions)
             for _, relative, versions in SUKKA_CNIP_SOURCES)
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


def build_speedtest_sets(output):
    """把测速类规则集合并成国内 / 国外两份。

    speedtest-cn   国内测速（客户端直连）：上面几个测速集里的 .cn 站点 + 运营商测速主机
    speedtest-intl 国外测速（客户端走手动选择）：其余全部条目
    """
    cn_entries, intl_entries = [], []
    seen_cn, seen_intl = set(), set()
    for name in ('category-speedtest', 'speedtest', 'speedtest-servers'):
        path = Path(output) / 'domainset' / f'{name}.txt'
        if not path.exists():
            continue
        for line in path.read_text(encoding='utf-8').splitlines():
            line = line.strip()
            if not line:
                continue
            domain = line[2:] if line.startswith('+.') else line.lstrip('.').lstrip('+')
            if domain.endswith('.cn'):
                if line not in seen_cn:
                    seen_cn.add(line)
                    cn_entries.append(line)
            elif line not in seen_intl:
                seen_intl.add(line)
                intl_entries.append(line)
    for extra in CN_SPEEDTEST_EXTRA:
        line = '+.' + extra
        if line not in seen_cn:
            seen_cn.add(line)
            cn_entries.append(line)
    for host in CN_SPEEDTEST_EXACT:
        if host not in seen_cn:
            seen_cn.add(host)
            cn_entries.append(host)
    if not cn_entries or not intl_entries:
        raise SystemExit('speedtest sets: empty result')
    write_list(f'{output}/domainset/speedtest-cn.txt', cn_entries)
    write_list(f'{output}/domainset/speedtest-intl.txt', intl_entries)
    # 三个源集只是派生输入，不发布，删掉免得 release 里留一份没人引用的产物
    for name in ('category-speedtest', 'speedtest', 'speedtest-servers'):
        try:
            os.remove(Path(output) / 'domainset' / f'{name}.txt')
        except FileNotFoundError:
            pass
    print(f'  domainset/speedtest-cn.txt: {len(cn_entries)} entries（派生）')
    print(f'  domainset/speedtest-intl.txt: {len(intl_entries)} entries（派生）')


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
        for name, entries_src in sources:
            entries, seen = [], set()
            for _label, url in entries_src:
                text = fetch(url)
                if url == FELIX:
                    norm = normalize_dnsmasq
                elif url == SPEEDTEST_SERVERS:
                    norm = normalize_ookla_json
                else:
                    norm = normalizer
                for entry in norm(text):
                    if entry not in seen:
                        seen.add(entry)
                        entries.append(entry)
            if not entries:
                raise SystemExit(f'empty list: {name}')
            write_list(f'{args.output}/{folder}/{name}.txt', entries)
            print(f'  {folder}/{name}.txt: {len(entries)} entries')
            total += 1

    build_speedtest_sets(args.output)
    print(f'fetched {total} lists')


if __name__ == '__main__':
    sys.exit(main())

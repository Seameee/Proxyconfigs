#!/usr/bin/env python3
"""把清洗后的 ruleset 文本转成 Egern 原生规则集（YAML）。

字段照官方文档 configuration-rules「规则集合」一节：
  domain_set / domain_suffix_set / domain_keyword_set / ip_cidr_set /
  ip_cidr6_set / ...，顶层可选 no_resolve。

输入约定（与 .output 里的 txt 一致）：
  domain  `+.example.com` / `.example.com` / `+example.com` = 后缀，`example.com` = 精确
  ipcidr `1.2.3.0/24`（v6 自动归到 ip_cidr6_set）

输出示例：
  domain_suffix_set:
    - 'example.com'
  ip_cidr_set:
    - '1.2.3.0/24'
  ip_cidr6_set:
    - '2001:db8::/32'
"""

import argparse
import ipaddress
import sys

SKIP_MARKS = ('ruleset.skk.moe',)


def read_lines(path):
    try:
        with open(path, encoding='utf-8', errors='ignore') as fh:
            for raw in fh:
                line = raw.strip()
                if not line or line.startswith(('#', '//', ';')):
                    continue
                if any(mark in line for mark in SKIP_MARKS):
                    continue
                yield line
    except OSError as exc:
        raise SystemExit(f'cannot read {path}: {exc}') from exc


def quote(value):
    return "'" + value.replace("'", "''") + "'"


def domain_sets(lines):
    suffix, exact, seen_s, seen_e = [], [], set(), set()
    for line in lines:
        if line.startswith('+.'):
            core = line[2:]
        elif line.startswith('.'):
            core = line[1:]
        elif line.startswith('*'):
            core = line.lstrip('*').lstrip('.')
        elif line.startswith('+'):
            core = line[1:]
        elif '.' in line:
            core = line
        else:
            continue
        if not core or '.' not in core or any(ch in core for ch in ' \t/'):
            continue
        if line.startswith('+') or line.startswith('.') or line.startswith('*'):
            if core not in seen_s:
                seen_s.add(core)
                suffix.append(core)
        elif core not in seen_e:
            seen_e.add(core)
            exact.append(core)
    return suffix, exact


def ip_sets(lines):
    v4, v6, seen = [], [], set()
    for line in lines:
        candidate = line.split(',')[0].strip()
        try:
            net = ipaddress.ip_network(candidate, strict=False)
        except ValueError:
            continue
        if candidate in seen:
            continue
        seen.add(candidate)
        (v6 if net.version == 6 else v4).append(candidate)
    return v4, v6


def emit(entries, key):
    if not entries:
        return []
    return [f'{key}:'] + [f'  - {quote(e)}' for e in entries]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--type', required=True, choices=['domain', 'ipcidr'])
    ap.add_argument('--input', required=True)
    ap.add_argument('--output', required=True)
    ap.add_argument('--no-resolve', action='store_true',
                    help='ipcidr 用：写 no_resolve: true，只匹配已解析 IP，不触发 DNS')
    args = ap.parse_args()

    lines = list(read_lines(args.input))
    out = []
    if args.type == 'domain':
        suffix, exact = domain_sets(lines)
        out += emit(suffix, 'domain_suffix_set')
        out += emit(exact, 'domain_set')
        count = len(suffix) + len(exact)
    else:
        if args.no_resolve:
            out.append('no_resolve: true')
        v4, v6 = ip_sets(lines)
        out += emit(v4, 'ip_cidr_set')
        out += emit(v6, 'ip_cidr6_set')
        count = len(v4) + len(v6)

    if not count:
        print(f'empty source: {args.input}', file=sys.stderr)
        return 1

    try:
        with open(args.output, 'w', encoding='utf-8') as fh:
            fh.write('\n'.join(out) + '\n')
    except OSError as exc:
        raise SystemExit(f'cannot write {args.output}: {exc}') from exc
    return 0


if __name__ == '__main__':
    sys.exit(main())

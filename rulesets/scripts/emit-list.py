#!/usr/bin/env python3
"""把清洗后的 ruleset 文本转成 Surge / Shadowrocket 的 RULE-SET 列表（.list）。

输入约定（与 .output 里的 txt 一致）：
  domain  `+.example.com` / `.example.com` = 后缀，`example.com` = 精确
  ipcidr `1.2.3.0/24`

输出：
  DOMAIN-SUFFIX,example.com
  DOMAIN,example.com
  IP-CIDR,1.2.3.0/24,no-resolve
  IP-CIDR6,2001:db8::/32,no-resolve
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


def domain_rules(lines):
    seen, out = set(), []
    for line in lines:
        if line.startswith('+.'):
            core = line[2:]
            rule = f'DOMAIN-SUFFIX,{core}'
        elif line.startswith('.'):
            rule = f'DOMAIN-SUFFIX,{line[1:]}'
        elif line.startswith('*'):
            rule = f'DOMAIN-SUFFIX,{line.lstrip("*").lstrip(".")}'
        elif line.startswith('+'):
            rule = f'DOMAIN-SUFFIX,{line[1:]}'
        elif '.' in line:
            rule = f'DOMAIN,{line}'
        else:
            continue
        if rule not in seen:
            seen.add(rule)
            out.append(rule)
    return out


def ip_rules(lines):
    seen, out = set(), []
    for line in lines:
        candidate = line.split(',')[0].strip()
        try:
            net = ipaddress.ip_network(candidate, strict=False)
        except ValueError:
            continue
        keyword = 'IP-CIDR6' if net.version == 6 else 'IP-CIDR'
        rule = f'{keyword},{candidate},no-resolve'
        if rule not in seen:
            seen.add(rule)
            out.append(rule)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--type', required=True, choices=['domain', 'ipcidr'])
    ap.add_argument('--input', required=True)
    ap.add_argument('--output', required=True)
    args = ap.parse_args()

    lines = list(read_lines(args.input))
    rules = domain_rules(lines) if args.type == 'domain' else ip_rules(lines)
    if not rules:
        print(f'empty source: {args.input}', file=sys.stderr)
        return 1

    try:
        with open(args.output, 'w', encoding='utf-8') as fh:
            fh.write('\n'.join(rules) + '\n')
    except OSError as exc:
        raise SystemExit(f'cannot write {args.output}: {exc}') from exc
    return 0


if __name__ == '__main__':
    sys.exit(main())

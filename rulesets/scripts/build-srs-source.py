#!/usr/bin/env python3
"""把清洗后的 ruleset 文本转成 sing-box rule-set 源 JSON（再交给 rule-set compile 出 .srs）。

支持两种输入：
  --type domain   每行一个域名（Clash 语义：`+.x` / `.x` = 后缀，裸域名 = 精确匹配）
  --type ipcidr   每行一个 CIDR（自动校验，非法行丢弃）

用法：
  build-srs-source.py --type domain --input apple_cdn.txt --output /tmp/apple_cdn.json
  build-srs-source.py --type ipcidr --input download.txt --output /tmp/download.json --stats
"""

import argparse
import ipaddress
import json
import sys

SKIP_MARKS = ('ruleset.skk.moe',)


def read_lines(path):
    try:
        fh = open(path, encoding='utf-8', errors='ignore')
    except OSError as exc:
        raise SystemExit(f'cannot read {path}: {exc}')
    with fh:
        for raw in fh:
            line = raw.strip()
            if not line or line.startswith(('#', '//')):
                continue
            if any(mark in line for mark in SKIP_MARKS):
                continue
            yield line


def split_domains(lines):
    suffix, exact = [], []
    for line in lines:
        if line.startswith('+.'):
            suffix.append(line[2:])
        elif line.startswith('.'):
            suffix.append(line[1:])
        elif line.startswith('*'):
            # `*.foo.com` / `*foo*` 没有精确对应项，退化成后缀，宁可多匹配也不丢规则
            suffix.append(line.lstrip('*').lstrip('.'))
        elif line.startswith('+'):
            suffix.append(line[1:])
        elif '.' in line:
            exact.append(line)
        # 不含点的行（分隔符之类）直接丢弃
    return suffix, exact


def build_domain_rules(lines):
    suffix, exact = split_domains(lines)
    rules = []
    if suffix:
        rules.append({'domain_suffix': suffix})
    if exact:
        rules.append({'domain': exact})
    return rules, len(suffix) + len(exact)


def build_ip_rules(lines):
    cidrs, dropped = [], 0
    for line in lines:
        candidate = line.split(',')[0].strip()
        try:
            ipaddress.ip_network(candidate, strict=False)
        except ValueError:
            dropped += 1
            continue
        cidrs.append(candidate)
    rules = [{'ip_cidr': cidrs}] if cidrs else []
    return rules, len(cidrs), dropped


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--type', required=True, choices=['domain', 'ipcidr'])
    ap.add_argument('--input', required=True)
    ap.add_argument('--output', required=True)
    ap.add_argument('--stats', action='store_true')
    args = ap.parse_args()

    lines = list(read_lines(args.input))
    dropped = 0
    if args.type == 'domain':
        rules, kept = build_domain_rules(lines)
    else:
        rules, kept, dropped = build_ip_rules(lines)

    if not kept:
        print(f'empty source: {args.input}', file=sys.stderr)
        return 1

    try:
        with open(args.output, 'w', encoding='utf-8') as fh:
            json.dump({'version': 3, 'rules': rules}, fh, ensure_ascii=False)
    except OSError as exc:
        raise SystemExit(f'cannot write {args.output}: {exc}')

    if args.stats:
        print(f'{args.output}: {kept} entries' + (f', {dropped} dropped' if dropped else ''))
    return 0


if __name__ == '__main__':
    sys.exit(main())

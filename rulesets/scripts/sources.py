#!/usr/bin/env python3
"""规则集来源清单。

fetch-extra-lists.py 与 emit-readme.py 共用这一份：前者按它拉取并归一化文本，
后者按它给 release 分支的 README 生成「来源」列。改来源只改这里。

每条来源是 (说明, url)：
  说明  写进 README 的来源描述（仓库/路径），尽量简短
  url   https 地址；dnsmasq-china-list 那种非 domain 行格式由
        fetch-extra-lists.py 按 url 自动选择解析器
"""

DUSTIN = 'https://raw.githubusercontent.com/DustinWin/ruleset_geodata/mihomo-ruleset'
R666 = 'https://raw.githubusercontent.com/666OS/rules/geo'
R666_REL = 'https://raw.githubusercontent.com/666OS/rules/release'
QH = 'https://raw.githubusercontent.com/QuixoticHeart/rule-set/ruleset/meta'
META = 'https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite'
META_GEOIP = 'https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geoip'
BM7 = 'https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash'
BM7_CHINAMAX = f'{BM7}/ChinaMax/ChinaMax_Domain_For_Clash.txt'
FELIX = 'https://raw.githubusercontent.com/felixonmars/dnsmasq-china-list/master/accelerated-domains.china.conf'
SPEEDTEST_SERVERS = 'https://speedtest-net-servers.cdn.skk.moe/servers.json'
IPDENY = 'https://www.ipdeny.com'

D_DUSTIN = 'DustinWin/ruleset_geodata'
D_META = 'MetaCubeX/meta-rules-dat geosite'
D_META_GEOIP = 'MetaCubeX/meta-rules-dat geoip'
D_QH = 'QuixoticHeart/rule-set'
D_666 = '666OS/rules'
D_BM7 = 'blackmatrix7/ios_rule_script'
D_BM7_CHINAMAX = 'blackmatrix7/ios_rule_script ChinaMax（仅域名）'
D_FELIX = 'felixonmars/dnsmasq-china-list'
D_SUKKA_SERVERS = 'SukkaW/speedtest-net-servers（Ookla 服务器 JSON）'

# 规则集名 -> [(说明, url)]，输出到 .output/domainset/<name>.txt
DOMAIN_SOURCES = [
    ('ads', [(D_DUSTIN, f'{DUSTIN}/ads.list')]),
    ('ai', [(D_DUSTIN, f'{DUSTIN}/ai.list')]),
    ('apple-cn', [(D_DUSTIN, f'{DUSTIN}/apple-cn.list')]),
    # 测速相关：这几个只作为 speedtest-cn / speedtest-intl 的输入，不单独发布
    ('category-speedtest', [(D_META, f'{META}/category-speedtest.list')]),
    # cn 取四个来源的并集：DustinWin 的 cn（现基线）+ blackmatrix7 ChinaMax 域名表
    # + dnsmasq-china-list（国内加速域名）+ MetaCubeX geolocation-cn
    ('cn', [
        (D_DUSTIN, f'{DUSTIN}/cn.list'),
        (D_BM7_CHINAMAX, BM7_CHINAMAX),
        (D_FELIX, FELIX),
        (D_META, f'{META}/geolocation-cn.list'),
    ]),
    ('emby', [(D_666, f'{R666_REL}/mihomo/domain/Emby.txt')]),
    ('fakeip-filter', [(D_DUSTIN, f'{DUSTIN}/fakeip-filter.list')]),
    ('google', [
        (D_QH, f'{QH}/domain/google.list'),
        (D_QH, f'{QH}/domain/googlefcm.list'),
    ]),
    ('media', [(D_DUSTIN, f'{DUSTIN}/media.list')]),
    ('microsoft-cn', [(D_DUSTIN, f'{DUSTIN}/microsoft-cn.list')]),
    ('nodeseek', [(D_META, f'{META}/nodeseek.list')]),
    ('private', [(D_DUSTIN, f'{DUSTIN}/private.list')]),
    ('proxy', [(D_DUSTIN, f'{DUSTIN}/proxy.list')]),
    ('javdb', [(D_META, f'{META}/javdb.list')]),
    ('speedtest-servers', [(D_SUKKA_SERVERS, SPEEDTEST_SERVERS)]),
    ('telegram', [(D_666, f'{R666_REL}/mihomo/domain/Telegram.txt')]),
    ('tiktok', [(D_META, f'{META}/tiktok.list')]),
    ('okx', [(D_META, f'{META}/okx.list')]),
    ('trackerslist', [(D_DUSTIN, f'{DUSTIN}/trackerslist.list')]),
]

# 规则集名 -> [(说明, url)]，输出到 .output/ip/<name>.txt
IP_SOURCES = [
    ('google', [
        (D_QH, f'{QH}/ipcidr/google.list'),
        (f'{D_BM7} GoogleFCM', f'{BM7}/GoogleFCM/GoogleFCM.list'),
    ]),
    ('mediaip', [
        (f'{D_QH} netflix', f'{QH}/ipcidr/netflix.list'),
        (D_666, f'{R666}/ip/netflix.txt'),
        (D_DUSTIN, f'{DUSTIN}/netflixip.list'),
        (D_META_GEOIP, f'{META_GEOIP}/netflix.list'),
        (f'{D_BM7} GlobalMedia', f'{BM7}/GlobalMedia/GlobalMedia.list'),
    ]),
    ('privateip', [(D_DUSTIN, f'{DUSTIN}/privateip.list')]),
    ('telegramip', [(D_DUSTIN, f'{DUSTIN}/telegramip.list')]),
]

# cnip：按地址族分别聚合，取并集；Sukka 的中国 IP 只作为输入，不单独发布
CNIP_SOURCES = [
    (D_DUSTIN, f'{DUSTIN}/cnip.list', {4, 6}),
    ('IPdeny', f'{IPDENY}/ipblocks/data/aggregated/cn-aggregated.zone', {4}),
    ('IPdeny', f'{IPDENY}/ipv6/ipaddresses/aggregated/cn-aggregated.zone', {6}),
]
SUKKA_CNIP_SOURCES = [
    ('SukkaLab/ruleset.skk.moe china_ip', 'ip/china_ip.txt', {4}),
    ('SukkaLab/ruleset.skk.moe china_ip_ipv6', 'ip/china_ip_ipv6.txt', {6}),
]

# 纯文本之外还要额外生成的派生规则集，以及其来源说明（README 用）
DERIVED_SOURCES = {
    'speedtest-cn': '国内测速：从 category-speedtest / speedtest / speedtest-servers 筛出的 .cn 站点，'
                    '另补泰尔网测（全球网测）CDN duoweisoft.com 与几家运营商测速主机',
    'speedtest-intl': '国外测速：category-speedtest + SukkaLab/ruleset.skk.moe speedtest + '
                      'SukkaW/speedtest-net-servers 合并，剔除 .cn 站点',
}
# 派生 speedtest-cn 时额外补入的国内测速域（按后缀 / 按精确主机）
CN_SPEEDTEST_EXTRA = [
    'duoweisoft.com',          # 泰尔网测（全球网测）下载 CDN
    'speedtest.jsinfo.net',    # 江苏电信测速
    'unicomtest.com',          # 联通测速
    'speedtest.jsqiuying.com',
]
CN_SPEEDTEST_EXACT = ['speedtest1.online.sh.cn']

CNIP_LABELS = [D_DUSTIN, 'IPdeny（cn-aggregated v4/v6）',
               'SukkaLab/ruleset.skk.moe china_ip、china_ip_ipv6']
SUKKA_LABEL = 'SukkaLab/ruleset.skk.moe'


def labels_for(name, folder):
    """返回某规则集在 README 里的来源描述列表。"""
    if folder == 'ip' and name == 'cnip':
        return CNIP_LABELS
    if folder == 'domainset' and name in DERIVED_SOURCES:
        return [DERIVED_SOURCES[name]]
    if folder == 'domainset':
        table = DOMAIN_SOURCES
    elif folder == 'ip':
        table = IP_SOURCES
    else:
        table = ()
    for src_name, entries in table:
        if src_name == name:
            labels, seen = [], set()
            for label, _ in entries:
                if label not in seen:
                    seen.add(label)
                    labels.append(label)
            return labels
    return [SUKKA_LABEL]

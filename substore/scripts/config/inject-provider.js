/* eslint-disable no-unused-vars -- main() 是 Sub-Store 脚本的入口，由宿主调用 */
/**
 * 注入 proxy-provider 并重写「中继选择 / 落地选择」组
 *
 * 由 Sub-Store 文件 local_config_modify / local_config_modify2 / 3 / 4 合并而来，
 * 四份的差异（改哪个组、组类型）改成 arguments 参数。
 *
 * 用法：Sub-Store →「文件」→ 选中 mihomoConfig 文件 → 添加「脚本操作」→ 选本脚本（mode = 脚本）
 *      → arguments 填 JSON。provider_url 必填，其余可选。
 *
 * arguments（字符串）：
 *   provider_url       必填（没有默认值）。填订阅 / 组合订阅的 share 链接，
 *                      订阅地址属于凭据，只能通过 arguments 传入，不要写进脚本或配置
 *   provider_path      默认 ./proxy_provider/provider1.yaml
 *   provider_interval  默认 86400
 *   provider_proxy     默认 DIRECT
 *   health_check_url       provider 健康检查地址，默认 https://cp.cloudflare.com/generate_204
 *   health_check_interval  默认 300
 *   health_check_lazy      默认 false
 *   groups             要重写的组，JSON 数组；留空/[] = 只注入 provider，不动任何组
 *                      每项支持：name(必填) / type / filter_mode('all'|'hk') /
 *                                strategy / interval / hidden / filter(自定义正则，优先于 filter_mode)
 *   filter_mode        未在 groups 项里指定时的默认过滤模式，'all' | 'hk'，默认 'all'
 *
 * 四个原版本的等价写法：
 *   local_config_modify   → {"groups":[{"name":"落地选择","type":"fallback"}]}
 *   local_config_modify2  → {"groups":[]}                       // 只注入 provider
 *   local_config_modify3  → {"groups":[{"name":"中继选择","type":"url-test"},{"name":"落地选择","type":"fallback"}]}
 *   local_config_modify4  → {"groups":[{"name":"中继选择","type":"load-balance","strategy":"round-robin","interval":"60"}]}
 *
 * 说明：
 * - 组会先被 config.Auto 锚点的内容整体覆盖（沿用旧脚本的做法），再设置 type/filter/hidden，
 *   并删除 `<<` 合并键，避免与顶层 Auto 定义冲突。
 * - 顶层 FilterRelay 定义会被删除，只保留注入的 proxy-providers。
 */

const FILTER_TUNNEL = '^(?=.*(香港|HK|Hong|🇭🇰|日本|JP|Japan|🇯🇵|韩国|韓|KR|Korea|🇰🇷|新加坡|狮城|SG|Singapore|🇸🇬|美国|US|United States|America|🇺🇸|德国|DE|Germany|🇩🇪|台湾|TW|Taiwan|Wan|🇨🇳))^(?!.*(((\\s|-)(([1-9](\\.\\d+)?)(×|x|X)))|落地)).*$';

// all：所有 IEPL / IPLC / Relay 节点
// hk ：只要名字里带「香港」的 IEPL / IPLC / Relay
const FILTER_RELAY = {
    all: '^(?=.*((IEPL|IPLC|Relay)))^(?!.*(网站|地址|剩余|过期|时间|有效|网址|禁止|邮箱|发布|客服|订阅|节点|落地|家宽|自建)).*$',
    hk: '^(?=.*(香港\\s(IEPL|IPLC|Relay)))^(?!.*(网站|地址|剩余|过期|时间|有效|网址|禁止|邮箱|发布|客服|订阅|节点|落地|家宽|自建)).*$',
};

function pick(args, key, fallback) {
    const v = args[key];
    return v === undefined || v === null || v === '' ? fallback : v;
}

function parseGroups(args) {
    const raw = args.groups;
    if (raw === undefined || raw === null || raw === '' || raw === '[]') return [];
    if (Array.isArray(raw)) return raw;

    let text = String(raw).trim();
    // 允许省略外层方括号：[{...}] 与 {...} 都接受
    if (!text.startsWith('[')) text = '[' + text + ']';
    try {
        const parsed = JSON.parse(text);
        return Array.isArray(parsed) ? parsed : [parsed];
    } catch (e) {
        throw new Error('[inject-provider] arguments.groups 不是合法 JSON 数组: ' + e.message);
    }
}

function main(config) {
    const args = (typeof $arguments === 'object' && $arguments) || {};
    const defaultMode = pick(args, 'filter_mode', 'all');

    const providerUrl = pick(args, 'provider_url', '');
    if (!providerUrl) {
        throw new Error('[inject-provider] 缺少 arguments.provider_url：订阅链接只能由外部传入');
    }

    const provider = {
        type: 'http',
        url: providerUrl,
        path: pick(args, 'provider_path', './proxy_provider/provider1.yaml'),
        interval: Number(pick(args, 'provider_interval', 86400)),
        proxy: pick(args, 'provider_proxy', 'DIRECT'),
        'health-check': {
            enable: true,
            url: pick(args, 'health_check_url', 'https://cp.cloudflare.com/generate_204'),
            interval: Number(pick(args, 'health_check_interval', 300)),
            lazy: pick(args, 'health_check_lazy', false),
        },
    };

    const groups = parseGroups(args);

    // 顶层 FilterTunnel 需要保留（旧脚本行为）
    config.FilterTunnel = FILTER_TUNNEL;

    // 重建配置：剔除旧的顶层 FilterRelay，其余键保持原顺序
    const orderedConfig = {};
    for (const key of Object.keys(config)) {
        if (key === 'FilterRelay') continue;
        orderedConfig[key] = config[key];
    }

    // Auto 锚点的真实内容（供重组覆盖用）
    const autoTemplate = config.Auto || {};

    for (const spec of groups) {
        const list = orderedConfig['proxy-groups'];
        if (!Array.isArray(list)) break;

        const target = list.find((g) => g && g.name === spec.name);
        if (!target) {
            console.log('[inject-provider] 未找到分组: ' + spec.name + '，已跳过');
            continue;
        }

        Object.assign(target, autoTemplate);

        const mode = spec.filter_mode || defaultMode;
        target.filter = spec.filter || FILTER_RELAY[mode] || FILTER_RELAY.all;
        target.hidden = spec.hidden === undefined ? false : Boolean(spec.hidden);
        if (spec.type) target.type = spec.type;
        if (spec.strategy) target.strategy = spec.strategy;
        if (spec.interval) target.interval = String(spec.interval);

        delete target['<<'];
    }

    const finalConfig = {
        'proxy-providers': { provider1: provider },
        ...orderedConfig,
    };

    delete finalConfig.FilterRelay;

    return finalConfig;
}

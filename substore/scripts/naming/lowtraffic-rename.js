/**
 * Sub-Store Script: 低倍节点重命名脚本
 * Author: Seamee
 * Args: high_flow_rate (true: 保留高倍率, false: 强制 0.5x)
 */
function operator(proxies) {
  const args = typeof $arguments !== 'undefined' ? $arguments : {};
  const keepHigh = args.high_flow_rate === 'true' || args.high_flow_rate === true;
  const regex = /([⁰¹²³⁴⁵⁶⁷⁸⁹]+(?:[˙·][⁰¹²³⁴⁵⁶⁷⁸⁹]+)?)\s*[xX×*ˣ倍]|([0-9]+(?:\.[0-9]+)?)\s*[xX×*ˣ倍]/;

  const parseRate = (str) => {
    const map = {
      '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4',
      '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '˙': '.', '·': '.'
    };
    return parseFloat(str.split('').map(c => map[c] || c).join(''));
  };

  return proxies.map(p => {
    if (!p.name) return p;
    const match = p.name.match(regex);

    if (match) {
      const currentRate = parseRate(match[1] || match[2]);
      
      // 判定逻辑：倍率<1 或 开启保留模式则维持原值，否则强制0.5
      const finalRate = (!isNaN(currentRate) && (currentRate < 1 || keepHigh)) ? currentRate : 0.5;

      // 清洗旧标签并重写：原始名(去噪) + 空格 + 标准数值 + x
      p.name = `${p.name.replace(match[0], '').trim()} ${finalRate}x`;
    } else {
      p.name = `${p.name.trim()} 0.5x`;
    }
    return p;
  });
}
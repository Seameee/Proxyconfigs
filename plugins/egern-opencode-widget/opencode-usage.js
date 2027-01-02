const CONSOLE_URL = "https://opencode.ai/console";
const USAGE_URL = "https://opencode.ai/inference/go/v1/usage";
const PLANS = ["Go", "Go Plus", "Go Teams"];
const WINDOWS = [
  ["rolling", "5 小时"],
  ["weekly", "本周"],
  ["monthly", "本月"],
];
const MINUTE = 60_000;

const THEMES = {
  "卡片": {
    background: { light: "#F5F5F8", dark: "#191A20" },
    surface: { light: "#FFFFFF", dark: "#25262E" },
    primary: { light: "#1C1C24", dark: "#F5F5F7" },
    secondary: { light: "#5F606B", dark: "#ACADB8" },
    track: { light: "#E4E3EC", dark: "#3B3C49" },
    accent: { light: "#594AC6", dark: "#A59AFF" },
    warning: { light: "#8E4800", dark: "#FFBE7B" },
    limit: { light: "#AF2E25", dark: "#FF9A8F" },
  },
  "仪表盘": {
    background: { light: "#F2F7FB", dark: "#151D27" },
    surface: { light: "#FFFFFF", dark: "#202B37" },
    primary: { light: "#192634", dark: "#F1F6FA" },
    secondary: { light: "#586B7A", dark: "#AABBC8" },
    track: { light: "#DDE7EF", dark: "#3A4A59" },
    accent: { light: "#086B9A", dark: "#72C7F1" },
    warning: { light: "#875400", dark: "#FFCF75" },
    limit: { light: "#A43535", dark: "#FFAAAA" },
  },
  "大字": {
    background: { light: "#FFF6F2", dark: "#241A18" },
    surface: { light: "#FFFFFF", dark: "#302321" },
    primary: { light: "#2A201E", dark: "#FFF3EF" },
    secondary: { light: "#735E58", dark: "#C5AAA1" },
    track: { light: "#EFDFD8", dark: "#59443E" },
    accent: { light: "#AC4C32", dark: "#FF9B7D" },
    warning: { light: "#805000", dark: "#FFD08A" },
    limit: { light: "#AD3438", dark: "#FFA0A0" },
  },
  "清单": {
    background: { light: "#F3F3F3", dark: "#161616" },
    surface: { light: "#FFFFFF", dark: "#252525" },
    primary: { light: "#191919", dark: "#F5F5F5" },
    secondary: { light: "#5F5F5F", dark: "#B0B0B0" },
    track: { light: "#E2E2E2", dark: "#414141" },
    accent: { light: "#363636", dark: "#E1E1E1" },
    warning: { light: "#705328", dark: "#D9BC83" },
    limit: { light: "#A33D3D", dark: "#E7A2A2" },
  },
};

function label(text, size, weight, textColor) {
  return {
    type: "text",
    text,
    font: { size, weight },
    maxLines: 1,
    minScale: 0.75,
    ...(textColor ? { textColor } : {}),
  };
}

function stack(direction, children, gap, props = {}) {
  return {
    type: "stack",
    direction,
    alignItems: direction === "row" ? "center" : "start",
    children,
    gap,
    ...props,
  };
}

const space = () => ({ type: "spacer" });
const percentText = (meter) => `${meter.percent}%`;
const isLocked = (family) => family.startsWith("accessory");

function tint(meter, palette) {
  if (meter.status === "rate-limited") return palette.limit;
  return meter.percent >= 80 ? palette.warning : palette.accent;
}

function bar(meter, palette) {
  const segment = (flex, backgroundColor) => stack("row", [], 0, { flex, height: 5, backgroundColor });
  const segments = [];
  if (meter.percent > 0) segments.push(segment(meter.percent, tint(meter, palette)));
  if (meter.percent < 100) segments.push(segment(100 - meter.percent, palette.track));
  return stack("row", segments, 0, { height: 5, borderRadius: 2.5 });
}

function resetText(meter, now) {
  const minutes = Math.ceil((meter.resetsAt - now) / MINUTE);
  if (minutes <= 0) return "即将重置";
  if (minutes < 60) return `${minutes} 分钟后重置`;
  if (minutes < 24 * 60) {
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return `${hours} 小时${rest ? ` ${rest} 分` : ""}后重置`;
  }
  return `约 ${Math.round(minutes / (24 * 60))} 天后重置`;
}

function widget(children, now, palette, { padding = 14, gap = 7, lock = false, nextReset = Infinity } = {}) {
  const refresh = Math.max(now + MINUTE, Math.min(now + 30 * MINUTE, nextReset + 1000));
  return {
    type: "widget",
    padding,
    gap,
    url: CONSOLE_URL,
    refreshAfter: new Date(refresh).toISOString(),
    ...(lock ? {} : { backgroundColor: palette.background }),
    children,
  };
}

function header(plan, palette) {
  return stack("row", [
    { type: "image", src: "sf-symbol:chart.bar.fill", color: palette.accent, width: 15, height: 15 },
    label("OpenCode", 14, "semibold", palette.primary),
    space(),
    label(plan, 11, "semibold", palette.accent),
  ], 5);
}

function meterCard(meter, now, compact, palette) {
  const title = meter.status === "rate-limited" ? `${meter.name} · 已达上限` : `${meter.name}已用`;
  const titleLabel = label(title, compact ? 11 : 13, "medium", palette.secondary);
  const value = label(percentText(meter), compact ? 24 : 29, "bold", tint(meter, palette));
  const reset = label(resetText(meter, now), compact ? 10 : 12, "regular", palette.secondary);
  if (compact) {
    return stack("column", [titleLabel, value, bar(meter, palette), reset], 4, {
      backgroundColor: palette.surface,
      borderRadius: 12,
      padding: [8, 9, 8, 9],
      flex: 1,
    });
  }
  return stack("column", [
    stack("row", [titleLabel, space(), value], 6),
    bar(meter, palette),
    reset,
  ], 6, {
    backgroundColor: palette.surface,
    borderRadius: 14,
    padding: [9, 12, 9, 12],
    flex: 1,
  });
}

function meterRow(meter, now, palette) {
  return stack("row", [
    label(meter.name, 12, "medium", palette.primary),
    space(),
    label(resetText(meter, now), 10, "regular", palette.secondary),
    stack("row", [space(), label(percentText(meter), 16, "semibold", tint(meter, palette))], 0, { width: 55 }),
  ], 8);
}

function ring(meter, size) {
  const radius = 42;
  const angle = 2 * Math.PI * meter.percent / 100;
  const endX = (50 + radius * Math.sin(angle)).toFixed(3);
  const endY = (50 - radius * Math.cos(angle)).toFixed(3);
  const color = meter.status === "rate-limited" ? "rgb(222,102,98)" :
    meter.percent >= 80 ? "rgb(191,124,47)" : "rgb(39,134,183)";
  const stroke = `fill='none' stroke='${color}' stroke-width='8'`;
  let arc = "";
  if (meter.percent === 100) {
    arc = `<circle cx='50' cy='50' r='42' ${stroke}/>`;
  } else if (meter.percent > 0) {
    const largeArc = meter.percent > 50 ? 1 : 0;
    arc = `<path d='M50 8 A42 42 0 ${largeArc} 1 ${endX} ${endY}' ${stroke} stroke-linecap='round'/>`;
  }
  return {
    type: "image",
    src: `data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><circle cx='50' cy='50' r='42' fill='none' stroke='rgb(112,140,164)' stroke-opacity='0.27' stroke-width='8'/>${arc}</svg>`,
    width: size,
    height: size,
  };
}

function heroCaption(meter, palette) {
  const caption = meter.status === "rate-limited" ? "5 小时 · 已达上限" : "5 小时已用";
  return label(caption, 11, "medium", palette.secondary);
}

function dialLayout(plan, meters, now, palette, { small, large }) {
  const [rolling, ...others] = meters;
  const hero = stack("row", [
    ring(rolling, small ? 40 : large ? 100 : 67),
    stack("column", [
      heroCaption(rolling, palette),
      label(percentText(rolling), small ? 22 : large ? 39 : 25, "bold", tint(rolling, palette)),
      ...(!small ? [label(resetText(rolling, now), 10, "regular", palette.secondary)] : []),
    ], 2),
  ], small ? 4 : 8);
  if (small) {
    return [header(plan, palette), space(), hero,
      label(resetText(rolling, now), 10, "regular", palette.secondary), space(),
      label(`周 ${percentText(others[0])} · 月 ${percentText(others[1])}`, 11, "medium", palette.secondary)];
  }
  const side = stack("column", others.map((meter) => stack("column", [
    stack("row", [label(meter.name, 11, "medium", palette.primary), space(),
      label(percentText(meter), 14, "semibold", tint(meter, palette))], 4),
    label(resetText(meter, now), 10, "regular", palette.secondary),
  ], 1)), 5, {
    padding: [6, 8, 6, 8], backgroundColor: palette.surface, borderRadius: 12,
    ...(!large ? { flex: 1 } : {}),
  });
  const body = large ? stack("column", [hero, side], 14) : stack("row", [hero, side], 9);
  return [header(plan, palette), space(), body, space()];
}

function typeLayout(plan, meters, now, palette, { small, large }) {
  const [rolling, ...others] = meters;
  const reading = label(percentText(rolling), small ? 32 : large ? 58 : 38, "bold", tint(rolling, palette));
  const timing = stack("column", [
    heroCaption(rolling, palette),
    label(resetText(rolling, now), 10, "regular", palette.secondary),
  ], 2);
  const hero = small || large ? stack("column", [reading, timing], 1) : stack("row", [reading, timing], 9);
  const details = stack("row", others.map((meter) => stack("column", [
    label(`${meter.name} ${percentText(meter)}`, 13, "semibold", tint(meter, palette)),
    ...(!small ? [label(resetText(meter, now), 10, "regular", palette.secondary)] : []),
  ], 2, { flex: 1 })), 6, { padding: [4, 0, 0, 0] });
  return [header(plan, palette), space(), hero, space(), details];
}

function listLayout(plan, meters, now, palette, { small, large }) {
  const rows = [];
  for (const [index, meter] of meters.entries()) {
    if (index > 0) rows.push(stack("row", [space()], 0, { height: 1, backgroundColor: palette.track }));
    if (small) {
      rows.push(stack("row", [label(meter.name, 11, "medium", palette.primary), space(),
        label(percentText(meter), 13, "semibold", tint(meter, palette))], 3));
    } else {
      rows.push(meterRow(meter, now, palette));
    }
  }
  const body = stack("column", rows, large ? 13 : 3, {
    padding: small ? [5, 8, 5, 8] : [8, 11, 8, 11],
    backgroundColor: palette.surface,
    borderRadius: 13,
  });
  return [header(plan, palette), space(), body,
    ...(small ? [label(resetText(meters[0], now), 10, "regular", palette.secondary)] : []), space()];
}

const LAYOUTS = { "仪表盘": dialLayout, "大字": typeLayout, "清单": listLayout };

function renderUsage(family, plan, meters, now, palette, theme) {
  const [rolling, weekly, monthly] = meters;
  const nextReset = Math.min(...meters.filter((meter) => meter.resetsAt > now).map((meter) => meter.resetsAt));
  const summary = `周 ${percentText(weekly)} · 月 ${percentText(monthly)}`;
  const lock = isLocked(family);

  if (family === "accessoryInline") {
    return widget([
      label(`OpenCode · 5 小时 ${percentText(rolling)}`, 12, "medium"),
    ], now, palette, { padding: 0, lock, nextReset });
  }
  if (family === "accessoryCircular") {
    return widget([
      stack("row", [space(), stack("column", [
        label(percentText(rolling), 17, "bold"),
        label("5 小时", 10, "medium"),
      ], 1, { alignItems: "center" }), space()], 0, { flex: 1 }),
    ], now, palette, { padding: 0, lock, nextReset });
  }
  if (family === "accessoryRectangular") {
    return widget([
      label(`OpenCode ${plan}`, 12, "semibold"),
      label(`5 小时 ${percentText(rolling)} · ${summary}`, 11, "medium"),
      label(resetText(rolling, now), 10, "regular"),
    ], now, palette, { padding: 2, gap: 2, lock, nextReset });
  }
  const small = family === "systemSmall";
  const large = family === "systemLarge" || family === "systemExtraLarge";
  const layout = LAYOUTS[theme];
  if (layout) {
    return widget(layout(plan, meters, now, palette, { small, large }), now, palette, {
      padding: small ? 11 : 14,
      gap: small ? 2 : 4,
      nextReset,
    });
  }
  if (small) {
    const description = rolling.status === "rate-limited" ? "5 小时 · 已达上限" : "5 小时已用";
    return widget([
      header(plan, palette),
      space(),
      stack("column", [
        label(description, 11, "medium", palette.secondary),
        label(percentText(rolling), 30, "bold", tint(rolling, palette)),
        bar(rolling, palette),
        label(resetText(rolling, now), 10, "regular", palette.secondary),
      ], 3),
      space(),
      label(summary, 11, "medium", palette.secondary),
    ], now, palette, { padding: 12, gap: 3, nextReset });
  }
  const cards = meters.map((meter) => meterCard(meter, now, !large, palette));
  const grid = stack(large ? "column" : "row", cards, 7, large ? { flex: 1 } : {});
  return widget(
    [header(plan, palette), ...(large ? [] : [space()]), grid, ...(large ? [] : [space()])],
    now,
    palette,
    { nextReset },
  );
}

function renderError(family, plan, message, short, now, palette) {
  if (isLocked(family)) {
    return widget([
      label(family === "accessoryCircular" ? short : `OpenCode · ${short}`, 11, "medium"),
    ], now, palette, { padding: 2, lock: true });
  }
  return widget([
    header(plan, palette),
    space(),
    label(short, 15, "semibold", palette.primary),
    { ...label(message, 12, "regular", palette.secondary), maxLines: 3 },
    space(),
  ], now, palette);
}

function readMeters(payload) {
  return WINDOWS.map(([key, name]) => {
    const meter = payload?.usage?.[key];
    const resetsAt = typeof meter?.resetsAt === "string" ? Date.parse(meter.resetsAt) : NaN;
    if (!Number.isInteger(meter?.percent) || meter.percent < 0 || meter.percent > 100 ||
        !Number.isFinite(resetsAt) || !["ok", "rate-limited"].includes(meter.status)) {
      throw new Error("Invalid Go usage meter");
    }
    return { name, percent: meter.percent, resetsAt, status: meter.status };
  });
}

export default async function (ctx) {
  const family = ctx.widgetFamily || "systemMedium";
  const plan = PLANS.includes(ctx.env?.PLAN) ? ctx.env.PLAN : "Go";
  const requested = ctx.env?.THEME;
  const theme = Object.prototype.hasOwnProperty.call(THEMES, requested) ? requested : "卡片";
  const palette = THEMES[theme];
  const apiKey = (ctx.env?.API_KEY || "").trim();
  const error = (short, detail) => renderError(family, plan, detail, short, Date.now(), palette);

  if (!apiKey) return error("待配置", "请在 Egern 模块设置中填写 API Key。");
  if (/\s/.test(apiKey)) return error("密钥无效", "请检查 API Key 是否包含空格或换行。");

  let response;
  try {
    response = await ctx.http.get(USAGE_URL, {
      headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" },
      timeout: 12_000,
      redirect: "error",
      credentials: "omit",
    });
  } catch {
    return error("连接失败", "暂时无法连接 OpenCode，请检查网络。");
  }

  if (response.status === 401) return error("密钥无效", "请检查 Egern 中填写的 OpenCode API Key。");
  if (response.status === 403) return error("订阅不可用", "请确认此密钥对应有效的 Go 订阅。");
  if (response.status === 429) return error("请求过多", "请稍后刷新组件。");
  if (response.status !== 200) return error("暂不可用", `OpenCode 用量接口返回 HTTP ${response.status}。`);

  let meters;
  try {
    meters = readMeters(await response.json());
  } catch {
    return error("用量未知", "OpenCode 返回的用量数据无法读取。");
  }
  return renderUsage(family, plan, meters, Date.now(), palette, theme);
}

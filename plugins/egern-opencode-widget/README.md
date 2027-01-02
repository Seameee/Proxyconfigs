# OpenCode 用量组件

在 iPhone 主屏幕或锁屏查看 OpenCode Go、Go Plus、Go Teams 的订阅用量。组件跟随 iOS 浅色和深色外观，点击可打开 OpenCode Console。

![中号组件的四款主题与浅色、深色外观](preview-themes.png)

图中使用示例数据。

## 安装

1. 在 Egern 打开 **工具 → 模块 → +**，粘贴下方模块 URL。
2. 在模块设置填入 `OpenCode API Key`，并选择订阅套餐和显示主题。个人密钥可在 [OpenCode Console](https://opencode.ai/console) 的 **Account → Personal API keys** 中创建。
3. 打开 Egern 的 **分析 → 小组件画廊**，确认模块组件 `opencode-usage` 已出现。
4. 在主屏幕或锁屏添加 Egern 小组件，再在 **编辑小组件** 中选择 `opencode-usage`。想同屏看三个周期的重置时间，选中号或大号。

```text
https://raw.githubusercontent.com/Seameee/Proxyconfigs/refs/heads/main/plugins/egern-opencode-widget/opencode-usage.yaml
```

## 显示主题

在 Egern 的模块设置中打开 **显示主题**。各款版式都跟随 iOS 切换浅色与深色外观，锁屏组件使用系统样式。已安装的用户更新模块后即可选择。

| 主题 | 版式 |
| --- | --- |
| 卡片 | 中号组件并排展示三个周期，每张卡片都有用量条和重置时间 |
| 仪表盘 | 环形仪表突出滚动 5 小时用量，旁边列出周、月用量 |
| 大字 | 将 5 小时用量作为主数字，底部并列展示周、月用量 |
| 清单 | 按周期纵向排列，百分比右对齐，便于逐行扫读 |

## 显示内容

| 尺寸 | 内容 |
| --- | --- |
| 主屏幕小号 | 滚动 5 小时已用比例和重置倒计时，本周和本月已用比例 |
| 主屏幕中号、大号、iPad 超大号 | 三个周期的已用比例和重置倒计时 |
| 锁屏圆形、内联 | 滚动 5 小时已用比例 |
| 锁屏矩形 | 三个周期的已用比例和滚动 5 小时的重置倒计时 |

套餐标签取自模块设置。百分比和重置时间来自 OpenCode 官方 Go API。组件通常请求每 30 分钟刷新，实际更新时机由系统调度。 [OpenCode Go 用量文档](https://opencode.ai/docs/console/go/#usage)

密钥只在 Egern 模块设置中填写。脚本使用 HTTPS 把它发送到 `https://opencode.ai/inference/go/v1/usage`，用于读取当前订阅的额度。 [Egern 模块文档](https://egernapp.com/zh-CN/docs/configuration/modules) · [小组件文档](https://egernapp.com/zh-CN/docs/configuration/widgets)

[MITNC-1.1 许可证](LICENSE)（MIT + No Capture）

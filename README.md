# AI 额度重置雷达

在 DSH 会话顶栏（需要打开一个会话）显示 AI Radar 的「AI 额度重置监控」RSS：

- 顶栏药丸显示最近一次重置或下一次预告（服务商 + 状态 + 日期）。
- 点击打开面板：最近的重置条目、中文原文说明、状态、时间、原帖链接（X 帖子）与 AI Radar 条目页链接。
- 面板顶部可按商家筛选（全部 / Codex / Claude / Antigravity / Grok Bot / GLM Coding Plan / MiniMax 等，选项来自当前 feed）；选择保存在浏览器 localStorage，重载页面后仍生效。顶栏药丸与列表只显示所选商家的消息。
- 面板内可手动刷新，也可跳转 AI Radar 重置监控页。

## 数据

- 来源：`https://airadar.day/zh/resets/feed.xml`（第三方站点，非各厂商官方页面）。
- Host 侧代理抓取并缓存 5 分钟，避免浏览器 CORS 限制；Client 侧每 15 分钟自动刷新一次。
- 路由：`GET /plugin-reset-radar/feed`（同源、需要登录态；仅输出公开 RSS 内容）。
- 状态来自 RSS 的 `guid` 后缀：`announced` 已预告、`confirmed` 已确认、`likely_completed` 大概率已完成。

## 安装

在 DSH **Plugins** 页面用 **Add plugin** 选择本目录 `plugins/reset-radar`；或用 `plugin_manager` 的 `install_bundle` 指向该绝对路径。启用后新开一个会话即可在顶栏看到。

## 关闭

在 Plugins 页面禁用或卸载 `reset-radar`。插件关闭后不再显示顶栏药丸，也不再注册 Host 路由。

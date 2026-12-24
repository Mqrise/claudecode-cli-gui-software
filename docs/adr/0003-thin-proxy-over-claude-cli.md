# 薄代理：只转发，不重造 claude 已具备的能力

本软件只做接收、展示与转发。排队、立即发送、停止、权限询问、模型切换、斜杠命令、skill / mcp / hook 等一切 claude CLI 已有机制，都由 claude 自身处理，GUI 不另写一套（例如不在 GUI 侧自建消息队列、不调用网关 `/v1/models`、不持有用户 API token）。这样才可能与 CLI 及 VS Code 插件行为一致，并避免原功能在 GUI 中降级。

## Considered Options

- GUI 本地实现队列与中断：更简单可控，但没有 CLI 的 mid-turn absorption，行为与 VS Code 插件不一致。
- 直接请求网关 `/v1/models` 拉模型列表：需要 GUI 接触 API token，且本环境网关返回 404；改为读取用户 `settings.json` 的模型映射 + 手输。

## Consequences

- 排队、停止、`AskUserQuestion` 等协议细节必须先在 headless 下实测确认（见设计文档 7.1），再决定 UI 呈现。

# 无头 stream-json 为主 + 原始终端逃生舱

本软件要做三栏图形化物界面（消息流、工具调用卡片、文件树 / diff、权限请求），只能读取 claude CLI 的结构化输出，因此主链路选择无头模式（`claude -p --input-format stream-json --output-format stream-json`），而非内嵌完整交互式终端。为守住「不破坏 claude 原功能」，另保留一个基于 xterm.js + node-pty 的原始终端标签页作为逃生舱，直接运行 claude 交互式 TUI，不接管当前图形化会话。

## Considered Options

- 纯内嵌真终端（PTY）：功能保真但拿不到结构化事件，三栏界面无法实现。
- 纯无头结构化：能做三栏，但少数 TUI 专属场景无等价实现。

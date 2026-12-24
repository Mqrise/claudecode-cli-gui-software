# Claude Code GUI

一款 Windows 桌面应用，作为本机 Claude Code CLI 的图形外壳，把命令行互动包装成三栏可视化界面（左：项目 / 会话，中：对话，右：文件树 / diff）。

## 设计原则：薄代理

本项目与 VS Code 的 Claude Code 插件同原理，只负责**接收、展示与转发**：可视化界面的输入转发给本机 claude CLI，claude CLI 的输出解析后渲染。所有 claude 已有能力（排队、停止、权限询问、模型切换、斜杠命令、skill / mcp / hook 等）一律调用 claude 自身机制，不重新实现、不代理模型 API、不修改 claude 配置。另保留「原始终端」逃生舱（xterm.js + node-pty），直接运行 claude 交互式 TUI。

详见 [GLOSSARY.md](GLOSSARY.md) 与 [ADR-0003](docs/adr/0003-thin-proxy-over-claude-cli.md)。

## 当前状态

需求设计与协议验证已完成，尚未开始编码：

- 需求设计已收敛确认：[docs/plan/2026-12-24-claude-cli-gui-design.md](docs/plan/2026-12-24-claude-cli-gui-design.md)
- headless 协议实测（claude CLI 2.1.316）及 7.1 补测已完成：[docs/spike/2026-12-24-headless-protocol-spike.md](docs/spike/2026-12-24-headless-protocol-spike.md)
- 纯前端原型已完成并选定视觉方向：**C · 苔藓笔记（Field Notes）**（A / B 已删除），见 [ADR-0006](docs/adr/0006-visual-direction-field-notes.md) 与 [原型入口](prototype/claude-gui-prototype.html)

## 规划的技术栈

- 桌面壳：Electron（主进程 Node，负责探测 / 启动 claude 子进程与解析 stream-json）
- 前端：Vue 3
- 查看器：Monaco（只读）、diff2html
- 终端逃生舱：xterm.js + node-pty
- 通信：Electron IPC

## 规划的核心能力

- 三栏布局：项目 / 会话列表、对话与工具调用卡片、只读文件树与 diff
- 四档权限模式切换（Manual / Accept edits / Plan / Auto，与 VS Code 插件一致），支持运行时切换
- 会话自动保存、恢复、重命名；项目由用户手动「打开文件夹」添加
- 拖拽 / 选择上传文件与图片作为上下文
- 当前对话内随时切换模型（菜单选项来自 claude 自身模型列表，与 VS Code 插件一致）
- 回合进行中继续提交消息（排队、立即发送、撤回编辑）与停止当前回合
- `AskUserQuestion` 交互式提问卡片
- 中英文切换（默认中文）与主题切换

## 文档导航

| 文档 | 说明 |
|---|---|
| [设计文档](docs/plan/2026-12-24-claude-cli-gui-design.md) | 目标、约束、技术方案与已定决策 |
| [Spike 实测报告](docs/spike/2026-12-24-headless-protocol-spike.md) | claude CLI headless 协议实测与 7.1 补测结果 |
| [术语表](GLOSSARY.md) | 领域词汇与统一说法 |
| [ADR](docs/adr/) | 架构决策记录 |
| [AGENTS.md](AGENTS.md) | Agent 工作约定（issue tracker、triage 标签、领域文档） |

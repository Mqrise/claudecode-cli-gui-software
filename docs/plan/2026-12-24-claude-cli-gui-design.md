# Claude Code GUI 设计文档

- 日期：2026-12-24
- 状态：需求已收敛确认（见第 8 节）；协议层已按 claude CLI 2.1.316 实测，7.1 必测项已完成（见 [headless 协议 Spike 实测报告](../spike/2026-12-24-headless-protocol-spike.md)）

## 1. 意图与动机

目标是做一款 Windows 桌面软件（独立 PC 应用，非 IDE 插件），作为图形化前端调用本机已安装的 Claude Code CLI，把原本只能在命令行 / PowerShell 里进行的对话交互包装成可视化面板，提升使用体验。

参考对象：VS Code 的 Claude Code 插件——它本质是「图形前端 + 调用本机 claude CLI 的结构化输出」，把消息、工具调用、diff、权限请求渲染成面板。本项目内核一致，只是宿主从 VS Code 换成独立桌面窗口。

核心痛点（来自用户）：

1. 命令行对话界面不直观、不友好。
2. 多项目、单项目多会话的管理与切换困难。
3. 无法在 GUI 里做文件管理、diff 查看。
4. 无法点按切换权限模式。
5. 无法在 GUI 里上传文件/图片作上下文。
6. 命令行界面单一，无法分区展示（左项目/会话、中对话、右文件/diff）。

## 2. 目标 / 非目标 / 反目标

### 目标（Goals）

- G1：把 claude CLI 的对话流渲染成图形化聊天界面（消息、工具调用、diff 一目了然）。
- G2：三栏布局——左：项目 + 会话；中：对话；右：文件树 + diff 查看（只读）。
- G3：点按切换权限模式，暴露与 claude CLI / VS Code 插件一致的四档：Manual（manual/default）、Accept edits（acceptEdits）、Plan（plan）、Auto（auto）；不暴露 dontAsk、bypassPermissions。
- G4：会话自动保存、可恢复、可重命名（复用 claude 的会话恢复能力）。
- G5：支持拖拽上传本地文件/图片作为对话上下文。
- G6：中英文切换（默认中文）+ 主题切换。
- G7：保留一个「原始终端」逃生舱，任何结构化 UI 覆盖不到的能力都能退回终端原样使用。
- G8：在当前对话中随时手动切换模型（与 claude CLI 的 `/model` 命令、VS Code 插件行为一致）。
- G9：回合进行中可继续提交消息（排队、立即发送、撤回编辑），并可停止当前回合；行为以 claude CLI 自身机制为准。
- G10：`AskUserQuestion` 交互式提问以问答卡片呈现。

**贯穿原则——薄代理**：本软件只负责接收、展示与转发；所有 claude CLI 已具备的能力（排队、停止、权限询问、模型切换、斜杠命令、skill / mcp / hook 等）一律调用 claude 自身机制，不重新实现。详见 `GLOSSARY.md` 与 `docs/adr/0003-thin-proxy-over-claude-cli.md`。

### 非目标（Non-goals）

- N1：第一版不做「可编辑文件」的内嵌编辑器（右侧只读；编辑器组件选 Monaco，留 `readOnly` 口子）。
- N2：不做 claude 官方登录 / 账号体系。
- N3：不修改、不复刻、不替代 claude 的任何功能（skill / mcp / plugin / hook 等一律透传，由 claude 自己执行）。
- N4：不代理、不中转模型 API 请求；用户的 API 配置（`ANTHROPIC_BASE_URL` / token / 模型）完全由用户自己管理，本软件原样透传。

### 反目标（Anti-goals，做出来就算失败）

- A1：为了 GUI 功能而让 claude 的某类原功能失效或降级（如 skill / mcp / hook 在 GUI 里无法触发）。
- A2：干涉用户的环境变量 / claude 配置，导致其接入国内 API 的方式失效。
- A3：右侧「可编辑」在冲突处理未就绪时提前上线，导致 claude 与用户的编辑互相覆盖。

## 3. 约束（Constraints）

- C1：目标平台 Windows（用户环境 PowerShell / Windows）。
- C2：claude CLI 由用户自行安装，本软件通过子进程调用它；需自动探测 claude 位置与版本（不同版本 flag 有差异）。
- C3：国内用户，接入国内模型 API（通过 claude 自身的环境变量/配置），本软件不含官方登录。
- C4：中英文双语，默认中文；支持主题切换。
- C5：不修改 claude 本身（二进制 / 源码 / 全局配置）。

## 4. 方案权衡（Approaches）

### 4.1 接入方式（怎么「接」claude）

- 方案 A：内嵌真终端（PTY，如 xterm.js + node-pty）。100% 保留原功能、零风险，但只能拿到屏幕文本流，无法产出结构化数据，右侧 diff / 文件树 / 会话列表基本做不出来。
- 方案 B：无头模式结构化接入（`claude -p --output-format stream-json`）。把消息 / 工具调用 / 权限请求解析成结构化事件自行渲染，是三栏 GUI 唯一可行路径。skill / mcp / plugin / hook 在无头模式仍由 claude 执行，功能不受影响。风险是少数 TUI 专属交互（权限询问、交互式提问等）需 GUI 通过 CLI 的 headless 协议（`can_use_tool` 等）渲染并回传，属展示与转发而非重造（已由 spike 验证）。
- 方案 C：混合（B 为主 + A 作逃生舱）。

**选择：方案 C**。主对话区走 B（结构化、可分栏），另留「原始终端」标签页跑 A（xterm.js），保证任何 B 覆盖不到的场景可退回终端。兼顾 GUI 体验与「不破坏任何原功能」的底线。

### 4.2 桌面壳（桌面技术栈）

- Electron：Node 环境，主进程可直接 `spawn` claude 并解析 stream-json；Monaco / diff2html / xterm.js 全部 web 现成组件；生态成熟、中文资料多。缺点：打包体积大、内存偏高。
- Tauri（Rust）：体积小、内存低，但 claude 是 Node 生态，spawn 与 JSON 流解析要经 Rust 侧，多一层翻译与维护成本。
- 本地 Web 服务 + 浏览器：轻，但不像独立软件，文件系统 / 进程 / 托盘体验差。

**选择：Electron + Vue 3 + Monaco**。理由：claude 是 Node CLI，Electron 主进程就是 Node，spawn + 解析流路径最短、零翻译层；体积缺点对桌面工具可接受。

## 5. 已定决策（Decided How）

### 5.1 技术栈

- 壳：Electron（主进程 Node）
- 前端：Vue 3（渲染进程）
- 编辑器/查看器：Monaco（`readOnly: true`，未来可放开）
- diff：`diff2html`
- 终端逃生舱：`xterm.js`（+ node-pty 跑真终端）；定位为「独立终端」，跑 claude 交互式 TUI，不接管当前图形化会话。

### 5.2 进程与通信架构

- 主进程：负责探测 claude、`spawn` claude 子进程、解析 `stream-json`、管理会话元数据、读写文件树、处理上传文件。
- 渲染进程：三栏 UI，通过 Electron IPC 与主进程通信。
- 会话模型：`项目（工作目录） → 会话（claude session-id）`。主进程维护「项目 → 会话 → 子进程」映射。
- 并发约束与进程生命周期（已定）：同一工作目录同时只允许一个活跃会话进程（互斥锁），防止多个 claude 并发编辑同一目录互相覆盖；同项目切到其他会话时，旧进程关闭 stdin 优雅退出（超时 1–3s 后 kill），切回时以 `--resume <sid>` 重新拉起；不同项目允许各有一个活跃常驻进程并行。
- 子进程启动方式（已实测）：一个会话对应一个常驻子进程，双向通过 stdin/stdout 的 NDJSON 通信。固定启动参数：`-p --input-format stream-json --output-format stream-json --verbose --permission-prompt-tool stdio --include-partial-messages`（不传 `--allow-dangerously-skip-permissions`，因为 GUI 不暴露 `bypassPermissions`）；恢复历史会话加 `--resume <sid>`，新建会话加 `--session-id <uuid>`。常驻不可用时降级为单次 `-p --resume <session-id>`。
- 权限询问：必须带 `--permission-prompt-tool stdio`，CLI 才会把权限请求发到 stdout；不加则自动拒绝。GUI 的权限模式切换只覆盖 Manual / Accept edits / Plan / Auto 四档（与 VS Code 插件一致）；`dontAsk` / `bypassPermissions` 虽为 CLI 支持的参数值，但不在 GUI 暴露，需要时由用户走 CLI 自身 / 原始终端。
- 懒启动（已定）：新建会话只写本地元数据，首次发送消息才 `spawn --session-id <uuid>`；应用重启或切换会话不自动拉起进程，点开 / 发送时才 `--resume <sid>` 启动。
- claude 探测（已定）：按 PATH → 常见安装目录 → 设置页手动指定的顺序定位可执行文件；探测失败显示引导页。
- 沙箱约束：claude 子进程需要对 `~/.claude` 有写权限（会话 transcript 落盘），任何目录隔离都需放行该目录。
- 流式渲染（已实测）：启动加 `--include-partial-messages` 后，stream-json 会追加 `stream_event`（包装 Anthropic 原始流事件：`message_start` / `content_block_start` / `content_block_delta` / `content_block_stop` / `message_delta` / `message_stop`），可用于打字机式增量输出；完整 `assistant` 事件与 `result` 仍会随后发出，用于最终态对账。

### 5.3 三栏布局与交互

```
┌──────────────────────────────────────────────────────────────┐
│ 窗口顶栏                                  [中/EN 切换] [主题切换] │
├──────────────┬──────────────────────────────┬────────────────┤
│ 项目列表       │        对话交互区             │ 文件树 / diff    │
│ ──────────── │ 消息流 + 工具调用卡片          │ 目录 + 改动对比   │
│ 会话列表       │ ┌──────────────────────────┐ │ （只读）         │
│ （切换/新建/重 │ │ 输入框                    │ │                │
│   命名）      │ │ [1 上传] [2 模式切换]      │ │                │
│              │ │               [3 模型] [4 发送] │ │                │
│              │ └──────────────────────────┘ │                │
│              │ 原始终端标签页（逃生舱）        │                │
└──────────────┴──────────────────────────────┴────────────────┘
```

会话输入框底部按钮（对应上图 1~4）：

| 编号 | 按钮 | 位置 |
|---|---|---|
| 1 | 文件上传（拖拽/选择文件、图片作上下文） | 输入框左下角 |
| 2 | 权限模式切换（Manual / Accept edits / Plan / Auto） | 输入框左下角、上传按钮右侧 |
| 3 | 模型切换（当前对话随时手动切换模型） | 输入框右下角、发送按钮左侧 |
| 4 | 发送（回合进行中切换为「停止」） | 输入框右下角最右 |

- 顶栏：语言切换（中/EN）、主题切换，位于窗口顶栏右侧。
- 左栏：项目（打开/切换工作目录）+ 会话列表（新建 / 切换 / 重命名 / 恢复历史会话）。
- 中栏：消息流（用户 / assistant / 工具调用卡片）、输入框上方的排队消息区（可编辑 / 立即发送 / 撤回）、底部输入框（含 1~4 四个按钮，回合进行中第 4 按钮切换为「停止」）、另设「原始终端」标签页。
- 右栏：文件树（只读浏览）+ 当前会话涉及文件的 diff 查看。

### 5.4 权限模式与模型切换（工作模式）

- 权限模式入口在**会话输入框底部左下角**（上图按钮 2），一键切换 claude 权限模式；暴露与 VS Code 插件面板 / CLI 交互切换一致的**四档**，顺序为 Manual → Accept edits → Plan → Auto（参数 `manual`（回显 `default`）/ `acceptEdits` / `plan` / `auto`），界面文案沿用其语义。
- 不暴露 `dontAsk` 与 `bypassPermissions`：两者是 CLI `--permission-mode` / `set_permission_mode` 仍接受的协议取值（`auto` / `dontAsk` 行为已在 Spike 5.1 实测），但 VS Code 插件模式面板只显示上述四项；按薄代理原则，GUI 与插件保持一致，需要这两档时由用户在 CLI 自身 / 原始终端中使用。
- 映射到 claude 的 `--permission-mode` 参数：`manual` 在 CLI 回显为 `default`，二者等价，内部按回显归一化；四档均可作为启动参数并已在 Spike 中实测。
- 运行时切换（已实测）：常驻会话中通过控制协议 `set_permission_mode` 即时生效，CLI 返回 `control_response` 并广播 `system/status`（含新 `permissionMode`），不重启进程、不丢上下文；四档之间无需重启会话，也不依赖 `--allow-dangerously-skip-permissions`。
- plan 模式流程（已实测）：模型只读探索并把计划写到 `~/.claude/plans/<slug>.md`（自动放行），随后调用 `ExitPlanMode`；CLI 以 `can_use_tool` 询问（`input: {plan, planFilePath}`，`requires_user_interaction: true`，无 `permission_suggestions`）。允许后 CLI 自动切回 `default` 模式并广播 `system/status`（`permissionMode: "default"`），后续写操作仍按 `default` 走常规权限询问；拒绝（带 `message`）会把意见交给模型重新规划并可再次提交。GUI 需为 `ExitPlanMode` 单独渲染计划卡片（展示 `plan` 全文，批准 / 拒绝并填写意见），批准后按 `system/status` 同步本地模式状态为 `default`。

- 模型切换：入口在**会话输入框底部右下角**（上图按钮 3，发送按钮左侧），交互与 VS Code 插件模型选择器一致——点击显示当前模型名称的 pill 打开弹出菜单，选项来自 claude CLI 自身的模型列表（`initialize` 响应的 `models` / `unavailable_models`）；每项展示 `displayName` + `description`，当前项打勾，不可用模型置灰并上锁；点击即切换（不中断当前会话），不提供手输输入框。菜单视觉沿用插件弹出列表（label + description + 勾选）；Effort / Ultracode 属插件的额外能力，本设计未纳入。
- 运行时切换（已实测）：常驻会话中通过控制协议 `set_model` 生效（值取所选模型的 `value`，如 `default` / `opus` / `fable` / `sonnet` / `haiku`），响应返回解析后的真实模型 id（如别名 `fable` → `deepseek-v4-pro[1m]`），下一轮 `init.model`、assistant `message.model` 与 `result.modelUsage` 同步更新；非法模型返回 `error_code: check_rejected` 且模型不变，错误文本可直接展示。`/model <name>` 斜杠命令同样可用。
- 模型来源（2026-12-25 修正）：与 VS Code 插件同源——会话建立后通过控制请求 `control_request {subtype:"initialize"}` 获取 `models`（每项含 `value` / `resolvedModel` / `displayName` / `description` 等）与 `unavailable_models`；不再读 `~/.claude/settings.json` 的 `ANTHROPIC_MODEL` / `ANTHROPIC_DEFAULT_*` 映射、不调网关 `/v1/models`、不提供手输模型名输入框。当前模型 pill 显示对应 `displayName`（claude 报告未列出时显示“其他模型 / Other model”），切换时以选项的 `value` 调用 `set_model`，并以响应中解析出的真实模型 id 回填展示。本机 2.1.316 实测 `initialize` 返回 5 个模型选项（`default` / `opus` / `fable` / `sonnet` / `haiku`，映射到 `deepseek-flash[1m]`、`deepseek-v4-pro[1m]` 等）；`system/init` 不含 `models` 字段，必须用 `initialize` 控制请求获取。

### 5.5 会话管理

- 项目来源（已定）：左栏项目由用户通过「打开文件夹」手动添加并持久化到应用元数据；不自动扫描 `~/.claude/projects/`。
- 会话创建与默认标题（已定）：新建会话即写本地元数据（GUI 生成 UUID v4；默认标题取首条用户消息前 30 字，空则「新会话」）；首次发送消息才启动 claude 进程（见 5.2 懒启动）；从未发过消息的空会话关闭时丢弃。
- 会话自动保存：本地持久化会话元数据（项目路径、session-id、标题、创建/更新时间）。
- 可恢复（已实测）：`--resume <session-id>` 恢复指定会话（返回同一 session_id）；`--continue` 续当前目录最近会话；`--session-id <uuid>` 新建时指定会话 id；`--resume <id> --fork-session` 保留历史并派生新会话。`--resume` 不存在的 id 时进程 exit 1，stderr 输出 `No conversation found with session ID: ...`，UI 据此提示。
- 可重命名：用户手动改会话标题。
- 会话范围（已定）：v1 只管理本软件创建的会话；「导入终端会话」（读取 claude 自身会话存储）推迟到 v1.1。
- 存储位置（已定）：Electron `userData` 目录下 JSON 文件（会话 / 项目元数据与权限规则表同目录，规则按项目分文件）。claude 自身 transcript 位于 `~/.claude/projects/<cwd 转义>/<session-id>.jsonl`，含大量内部记录（`api-request-blob` 等）；v1.1 导入终端会话时只解析 `user` / `assistant` 记录。

### 5.6 上传（文件/图片作上下文）

- 支持拖拽本地文件 / 图片进对话区，作为上下文（`@引用` / 图片理解）。
- 多模型视觉能力自适应：用户可能接入多个国内模型，部分支持图片、部分仅文本。图片理解仅对「支持视觉的当前模型」启用；不支持时降级为「文本文件引用」并在 UI 提示。实测本环境 deepseek-flash 支持读图（base64 block 与 `@图片路径` 均正确理解），仍按 `result.is_error` 做降级。
- 传入方式（已实测）：
  - 文本文件：在 user 文本中拼 `@绝对路径`，CLI 会在发模型前展开文件内容（禁用工具也生效）；文件不存在时不报错、保持字面量，因此 GUI 需自行校验存在性。
  - 图片：把图片读为 base64，作为 stream-json user 消息的 `image` content block 与文本一起发送（最可控）；`@绝对路径.png` 也可被 CLI 识别为图片附件。
  - `--file file_id:path` 是云端会话资源下载参数（需 `CLAUDE_CODE_SESSION_ACCESS_TOKEN`），与本地文件上传无关，不使用。

### 5.7 ask 权限呈现

- 权限请求内嵌在对话流的工具调用卡片上，提供「允许 / 拒绝 / 总是允许」按钮。
- 协议（已实测）：启动带 `--permission-prompt-tool stdio` 后，需要授权的工具调用会输出 `control_request`（`request.subtype: can_use_tool`，含 `request_id`、`tool_name`、`input`、`description`、`permission_suggestions`、`tool_use_id`）并阻塞等待；宿主通过 stdin 回 `control_response`：允许 `{"behavior":"allow","updatedInput":{...}}`，拒绝 `{"behavior":"deny","message":"..."}`。拒绝后 `result.permission_denials` 会列出被拒工具。
- 「总是允许」的持久化（已实测可行方案）：`permission_suggestions` 含 `addRules`（如 `Bash(touch xxx)`，粒度为整条命令）、`setMode`、`addDirectories`。应用把规则本地存储（按工作目录项目级），不写 claude 自身配置；下次启动通过 `--allowedTools` 注入应用自管规则（实测生效）；会话内也可回传 `updatedPermissions`（`destination: "session"`）只对本会话生效。界面按钮语义：允许=allow（不回传规则）、总是允许=存入应用规则表并回传 session 级 updatedPermissions、拒绝=deny。
- 规则管理（已定）：项目设置内提供最小管理 UI——列出该项目的应用规则并可删除；删除对下次启动生效（会话内已生效的 session 级授权不追溯）。
- MCP 工具的权限询问（已实测）：`can_use_tool` 的 `tool_name` 形如 `mcp__<server>__<tool>`，额外带 `mcp_server`、`server_policy_ask_only: true`，`permission_suggestions` 为 `addRules`（toolName 级）；其 `tool_result.content` 为 block 数组，渲染层需同时兼容字符串与数组。

### 5.8 国际化与主题

- i18n：中英文切换，默认中文（UI 文案资源化）；入口在窗口顶栏右侧。
- 主题：浅色 / 深色（跟随系统可选）；入口在窗口顶栏右侧（语言切换旁）。

### 5.9 原功能保真度（如何守住「不破坏原功能」）

claude 的原功能在 GUI 里分三类映射，把握程度不同（最终以 spike 实测坐实）：

- 第一类｜agent 运行时能力——已实测透传成立：skills、MCP 工具、plugin、hook、子代理、权限模式。这些是 claude 引擎的能力（配置 + 模型驱动），GUI 用 headless 模式正常 spawn claude、原样透传其配置、不拦截工具调用，行为即与原 CLI 一致。实测补充：MCP server 在 `init.mcp_servers` 显示 `connected`，MCP 工具为延迟工具（模型先 `ToolSearch` 加载 schema，`tool_result` 为 block 数组），调用前走 `can_use_tool`（带 `mcp_server` 信息）；项目 `.claude/settings.json` 的 hook 在 `-p` 下正常触发，加 `--include-hook-events` 后输出 `system/hook_started` / `system/hook_response`；项目 `.claude/skills/*` 出现在 `init.skills` 与 `init.slash_commands`，`/skill-name` 可触发。子代理（Agent/Task）与 plugin 具体命令未专项补测。
- 第二类｜输入语法——底层一致、GUI 补选择 UI：`@ 文件引用`（claude 原生解析 @ 语法；GUI 做文件选择器 + 路径补全 + 拖拽，最终仍以 `@path` / 附件交给 claude）、自定义 slash 命令（透传 + GUI 提供入口）。
- 第三类｜系统 slash 命令——已实测可在 headless 下作为普通 user 文本直接发送并产生 `result` 收尾：`/model`（返回当前模型与别名列表，无 API 调用；`/model <name>` 可切换）、`/compact`（`system/status(compacting)` → `system/compact_boundary`，可用）、`/clear`（触发 `conversation_reset` + 新 `init`，可用）、`/context`（返回用量表，可用）；`/permissions` 返回 `isn't available in this environment.`，由 GUI 提供等价入口（权限模式下拉 + 应用自管规则列表，规则仍由 CLI 的 `--allowedTools` 生效）。自定义命令 `.claude/commands/<name>.md` 可透传（`$ARGUMENTS` 替换、出现在 `init.slash_commands`）。`/vim` 未测，按不可用处理。

结论：VS Code 插件能一致，是因为它踩平了同一套 headless 协议并复用 CLI 自身机制；本项目走同一条路：机制全部透传 / 转发，仅做 GUI 展示与输入适配（薄代理），这正是第 7 节 spike 清单作为首要前置的原因。

### 5.10 排队、立即发送与停止

- 薄代理（已定）：排队与中断完全复用 claude CLI 自身机制。回合进行中用户提交的消息照常写入 stdin（带顶层 `uuid`），由 CLI 内部排队并可能中途吸收；GUI 不自行实现队列，只在输入框上方按队列展示并代理 UI 操作。
- 协议（已实测，详见 Spike 报告第 5 节）：带 `uuid` 的用户消息触发 `command_lifecycle`（`queued` / `started` / `completed` / `cancelled`）；排队消息会被吸收进当前回合（可能没有独立 `result`），GUI 以 `command_lifecycle` + `result` 对账；停止当前回合 = `interrupt`（默认保留队列，回执 `still_queued`），立即发送 = `interrupt {send_now:true, message_uuid}`，清空队列 = `interrupt {cancel_queued:true}`（回执 `cancelled`），单条撤回 = `cancel_async_message {message_uuid}`；2.1.316 不支持 `update_queued_message`，排队项「编辑」= 撤回并回填输入框重新发送。`system/init.capabilities` 广播 `interrupt_receipt_v1` / `interrupt_cancel_queued_v1` / `interrupt_send_now_v1` / `interrupt_requeue_taken_v1` / `msg_lifecycle_v1` 等，GUI 据此决定操作可用性。
- 停止按钮：回合进行中，发送按钮切换为「停止」，走 `interrupt` 控制请求；被停止的回合以 `result error_during_execution` 收尾，保留的排队项自动开新回合执行。
- 状态与提示：队列为内存态，切会话 / 退出时可能丢弃未派发项，GUI 按 CLI 语义提示。

### 5.11 AskUserQuestion 交互式提问

- `AskUserQuestion` 与权限询问不同：不涉及授权，只收集用户选择。v1 以问答卡片渲染（问题 + 选项，回传用户选择），不得当普通权限卡静默放行或拒绝。
- 协议（已实测，详见 Spike 报告 5.4）：走 `can_use_tool`，`requires_user_interaction: true`，`input.questions[]` 含 `question` / `header` / `options[{label, description}]` / `multiSelect`；允许时回传 `updatedInput = {...input, answers: { "<question>": "<答案字符串>" }}`，多选答案用逗号分隔；未带 `answers` 时模型只会收到 `The user did not answer the questions.`。

### 5.12 右侧 diff 主来源

- 项目是 git 仓库时，以 `git diff`（工作区 vs HEAD）作为右栏主视图，并高亮当前会话涉及的文件；非 git 项目降级为工具调用记录（Edit/Write 的 before/after + 当前文件内容）。
- 单次工具卡片始终内联展示该次 Edit/Write 的 diff。

### 5.13 原始终端（逃生舱）交付范围

- v1 交付内嵌独立标签页（xterm.js + node-pty）运行 claude 交互式 TUI；不接管当前图形化会话。

## 6. 留给构建者的（Left to Builder）

- 前端状态管理选型（Pinia 等）、打包工具（Electron Forge / electron-builder / Vite）。
- 文件树组件（自实现 vs 现成库）。
- 具体错误处理、日志、性能优化（大目录懒加载等）。

## 7. Spike 验证结果（已完成，2026-12-24，claude CLI 2.1.316）

详细抓包与逐项结论见 [headless 协议 Spike 实测报告](../spike/2026-12-24-headless-protocol-spike.md)。要点：

1. 进程模型：首选形态（一会话一常驻子进程，`-p --input-format stream-json --output-format stream-json --verbose`）实测成立；降级形态（单条 `-p --resume`）也可用。`system/init` 每轮重发，不是新会话。
2. `stream-json` 输出事件结构：已抓全（`system/init`、`system/thinking_tokens`、`system/status`、`system/permission_denied`、`system/compact_boundary`、`system/commands_changed`、`assistant`、`user`、`control_request`/`control_response`、`conversation_reset`、`result`）；`thinking_tokens` 需过滤，`assistant` 按 content block 拆分、需按 `message.id` 合并。（7.1 补测新增观察到 `command_lifecycle`、`system/task_started` / `task_notification`、`system/background_tasks_changed`、`system/informational`。）
3. 双向输入：需要 `--input-format stream-json`；最小输入 `{"type":"user","message":{"role":"user","content":"..."}}`；带顶层 `uuid` 的用户消息产生 `command_lifecycle` 并支持排队控制；`--replay-user-messages` 可选回显输入（`isReplay:true`）。
4. 会话恢复：`--resume` / `--session-id` / `--continue` / `--resume --fork-session` 全部有效；未知 id 时 exit 1 且 stderr 输出 `No conversation found with session ID: ...`。
5. 权限模式：`manual`（回显 `default`）/ `plan` / `acceptEdits` / `auto` / `dontAsk` / `bypassPermissions` 协议均可用；运行时用 `set_permission_mode` 切换并广播 `system/status`；切 bypass 需启动带 `--allow-dangerously-skip-permissions`。**GUI 切换器只暴露 Manual / Accept edits / Plan / Auto 四档（与 VS Code 插件面板一致，见 5.4）**；权限询问必须带 `--permission-prompt-tool stdio`，否则自动拒绝。
6. 图片/文件：文本文件用 `@路径`（CLI 展开内容），图片用 base64 `image` content block 或 `@图片路径`，均实测可用（本环境模型支持读图）；`--file` 是云端资源，不用于本地上传。
7. 模型切换与列表：运行时用 `set_model`（返回解析后的模型 id，非法模型返回 `check_rejected`）；`/model` 斜杠命令也可用；本环境网关 `/v1/models` 404，需配置回退。
8. `@` 引用与 slash 命令：自定义 `.claude/commands/*.md` 命令可用；`/model`、`/compact`、`/clear`、`/context` 可用，`/permissions` 返回环境不支持（由 GUI 等价入口承接：权限模式下拉 + 应用自管规则列表，规则仍由 CLI 生效）。
9. plan 模式：`ExitPlanMode` 通过 `can_use_tool` 询问（`plan` 全文 + `planFilePath`，`requires_user_interaction: true`）；批准后 CLI 自动切回 `default` 并广播 `system/status`，后续写操作再走常规权限询问；拒绝（带 `message`）会交给模型重新规划并可再次提交。
10. MCP / hook / skill：MCP 工具、项目 hook、项目 skill 均实测可加载并触发；MCP 工具为延迟工具（先 `ToolSearch` 加载 schema），调用走 `can_use_tool`（带 `mcp_server`）；hook 事件仅在 `--include-hook-events` 时进入输出流（`system/hook_started` / `system/hook_response`）。
11. `--include-partial-messages`：追加 `stream_event`（Anthropic 原始流事件：`message_start` / `content_block_start` / `content_block_delta` / `content_block_stop` / `message_delta` / `message_stop`），可拼接出最终文本；完整 `assistant` 事件与 `result` 仍会发出，可用于最终态对账。

### 7.1 开工前必测项（已于 2026-12-24 完成，详见 Spike 报告第 5 节）

1. ✅ `auto` / `dontAsk` 权限模式行为（协议层）：`auto` 低风险动作直接放行（无 `can_use_tool`）；`dontAsk` 直接拒绝并发 `system/permission_denied`；运行时切换均生效。其中只有 `auto` 进入 GUI 切换器，`dontAsk` 不暴露（见 5.4）。
2. ✅ `interrupt`：停止（`still_queued` 保留队列）、`send_now` + `message_uuid`、`cancel_queued`、单条撤回 `cancel_async_message` 均可用；2.1.316 无 `update_queued_message`。
3. ✅ headless 回合中写 stdin 入队：`uuid` 在顶层；带 `uuid` 发 `command_lifecycle`；中途吸收进当前回合（单 `result`）。
4. ✅ `AskUserQuestion`：走 `can_use_tool`（`requires_user_interaction:true`），`updatedInput.answers` 传答案（多选逗号分隔）。

### 7.2 仍未覆盖（后续按需补测）

`updatedInput` 改写对其他工具是否被采用、`--permission-prompts none` 差异、`--include-partial-messages` 下 `tool_use` 的 `input_json_delta`、子代理（Agent/Task）与 plugin 具体命令触发、`--replay-user-messages` 与排队的关系。

## 8. 需求收敛确认记录（grilling，2026-12-24）

| 编号 | 议题 | 结论 |
|---|---|---|
| Q1 | 权限模式暴露范围 | **修正（2026-12-25）**：与 VS Code 插件模式面板一致，只暴露 Manual / Accept edits / Plan / Auto 四档；`dontAsk`、`bypassPermissions` 不暴露（协议仍支持） |
| Q2 | bypass 启动参数 | **修正（2026-12-25）**：不暴露 bypass 模式，启动不再携带 `--allow-dangerously-skip-permissions` |
| Q3 | 同 cwd 互斥与进程生命周期 | 同 cwd 单活跃进程，切走优雅退出、切回 `--resume`；跨项目可并行 |
| Q4 | 会话创建与懒启动 | GUI 生成 UUID；首条消息才 spawn；空会话丢弃；默认标题取首条消息前 30 字 |
| Q5 | 回合进行中再次发送 | 排队（与 CLI / VS Code 插件一致） |
| Q6 | 项目列表来源 | 用户手动「打开文件夹」添加，不自动扫描 `~/.claude/projects` |
| Q7 | 导入终端会话 | 推迟到 v1.1 |
| Q8 | 规则管理 | 项目设置内最小管理 UI（列出 + 删除，下次启动生效） |
| Q9 | 模型列表来源 | **修正（2026-12-25）**：不调 `/v1/models`、不读 settings env 映射、不设手输框；改用 CLI `initialize` 控制请求返回的 `models` / `unavailable_models`，模型菜单按 VS Code 插件样式（displayName + description + 勾选 / 锁定） |
| Q10 | 右栏 diff 来源 | git 仓库 `git diff` 为主，非 git 降级工具调用记录 |
| Q11 | 原始终端形态 | v1 内嵌 xterm.js + node-pty 独立标签页 |
| Q12 / Q15 | 排队归属与立即发送 | 薄代理：排队由 CLI 内部机制处理，GUI 只展示与转发，不重造队列 |
| Q13 | 停止当前回合 | v1 提供停止按钮，走 `interrupt` 控制请求 |
| Q14 | auto / dontAsk 补测 | 协议行为已实测；`auto` 纳入 UI，`dontAsk` 不作为 GUI 选项（实际 VS Code 插件模式面板只列四项） |
| Q16 | AskUserQuestion | 列入补测；v1 渲染问答卡片，不得静默放行 / 拒绝 |
| 约定 | claude 探测与存储 | PATH → 常见安装目录 → 设置页手动指定；元数据 / 规则存 userData 下 JSON |

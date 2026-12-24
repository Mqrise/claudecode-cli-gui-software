# Claude Code headless 协议 Spike 实测报告

- 日期：2026-12-24（首轮；同日补测设计 7.1 四项，见第 5 节）
- 对应设计文档：[2026-12-24-claude-cli-gui-design.md](../plan/2026-12-24-claude-cli-gui-design.md) 第 7 节「Spike 验证结果」
- 实测环境：Windows 11，claude CLI `2.1.316 (Claude Code)`，Node v24.15.0
- 接入方式：`settings.json` 配置的 DeepSeek Anthropic 兼容网关（`ANTHROPIC_BASE_URL=https://api.deepseek.com/anthropic`，模型映射 `haiku→deepseek-flash`、`fable→deepseek-v4-pro[1m]`）
- 实测方法：直接 `spawn` 安装目录下的 `claude.exe`，通过 stdin/stdout 跑 `-p --output-format stream-json --verbose`；交互场景再加 `--input-format stream-json`
- 原始抓包与脚本：临时目录 `%TEMP%\cc-spike\out\*.stdout.jsonl`（不入仓，验证后已清理）

> 结论先行：设计文档的「方案 C（无头结构化为主 + 原始终端逃生舱）」整体成立，第 7 节的 8 项全部实测通过；另补测了 plan 模式流程、MCP / hook / skill 透传与 `--include-partial-messages`，均通过。同日完成设计 7.1 的四项补测（`auto` / `dontAsk`、`interrupt` 与排队控制、headless 回合中入队、`AskUserQuestion`），全部成立，细节见第 5 节；2.1.316 没有 `update_queued_message` 控制请求。首轮有 4 处与设计文档假设不一致、需实现时修正（第 3 节），补测另新增 10 条约束（第 5.5 节）。

---

## 1. 结论速查表

| 编号 | 验证项 | 结论 |
|---|---|---|
| 1 | 进程模型 | **首选形态成立**：一个会话 = 一个长驻进程，`-p --input-format stream-json --output-format stream-json --verbose`，进程在每轮 `result` 后保持存活，可继续发下一条 user 消息；关闭 stdin 后优雅退出（code 0） |
| 2 | 事件结构 | 已抓到完整结构：`system/init`（**每轮都会重发**）、`assistant`（按 content block 拆分：thinking / text / tool_use）、`user`（tool_result）、`system/status`、`system/permission_denied`、`system/compact_boundary`、`conversation_reset`、`control_request`/`control_response`、`result`；另有大量 `system/thinking_tokens` 需过滤 |
| 3 | 双向输入 | **需要** `--input-format stream-json`；最小输入行 `{"type":"user","message":{"role":"user","content":"..."}}` 即可，content 可为字符串或 block 数组（含 image）；`--replay-user-messages` 会把输入回显为 `isReplay:true` 的 user 事件（可选） |
| 4 | 会话恢复 | `--resume <sid>`、`--session-id <uuid>`、`--continue`、`--resume <sid> --fork-session` 全部有效；transcript 落盘在 `~/.claude/projects/<cwd 转义>/<session-id>.jsonl`；`--resume` 不存在的 id 时进程 exit 1、stderr 打印 `No conversation found with session ID: ...` |
| 5 | 权限模式 | 参数取值：`manual`（回显为 `default`）、`plan`、`acceptEdits`、`bypassPermissions`，另有 `auto`、`dontAsk`；`default` 也可直接传。**运行时切换**用控制协议 `set_permission_mode` 成功；切 `bypassPermissions` 需启动时带 `--allow-dangerously-skip-permissions`，否则返回 `error_code: bypass_not_launched`。**headless 下必须加 `--permission-prompt-tool stdio` 才会向宿主发 `can_use_tool` 询问**，否则自动拒绝 |
| 6 | 文件/图片上下文 | 文本文件：`@相对/绝对路径` 由 CLI 在发送给模型前展开内容（`--tools ""` 禁工具也能答），不存在的 `@` 保持字面量不报错；图片：user 消息的 base64 `image` content block 可用，`@red.png` 也能被识别为图片；本环境 deepseek-flash **实际支持读图**并正确回答颜色。`--file file_id:path` 是云端会话资源下载（需 `CLAUDE_CODE_SESSION_ACCESS_TOKEN`），与本地文件无关 |
| 7 | 模型切换 / 模型列表 | 运行时切换：控制协议 `set_model` 成功，响应返回解析后的模型 id，下一轮 `init.model`、assistant `message.model`、`modelUsage` 键均更新；非法模型返回 `error_code: check_rejected` 且「model not changed」。`/model` 斜杠命令在 headless 可用：`/model` 返回当前模型与别名列表（本地合成，无 API 调用），`/model fable` 可切换。**本网关 `GET /v1/models` 与 `/models` 均 404**，模型列表需按「请求 `/v1/models` → 失败回退配置 → 再回退本地输入/别名」处理 |
| 8 | `@` 引用与 slash 命令 | `@路径` 在 `-p` 与 stream-json 输入中均生效；`.claude/commands/<name>.md` 自定义命令可用（`$ARGUMENTS` 替换、出现在 `init.slash_commands`）；系统 slash 命令可直接作为 user 文本发送并正常结束：`/model`、`/compact`、`/clear`、`/context` 可用，`/permissions` 返回 `isn't available in this environment.` |
| 9 | plan 模式（补测） | 模型只读探索并把计划写到 `~/.claude/plans/<name>.md`（自动放行），随后调用 `ExitPlanMode`；CLI 发 `can_use_tool`（`tool_name: ExitPlanMode`，`input: {plan, planFilePath}`，`requires_user_interaction: true`，无 `permission_suggestions`）。**允许后 CLI 自动切回 `default` 模式**（`system/status` 广播 `permissionMode: "default"`），后续写操作按 `default` 再次询问；**拒绝（带 message）会把意见交给模型重新规划**，可再次发起 `ExitPlanMode` |
| 10 | MCP / hook / skill（补测） | MCP：`--mcp-config` 加载的 server 在 `init.mcp_servers` 显示 `connected`，工具名为 `mcp__<server>__<tool>`（首次经 `ToolSearch` 加载 schema），调用前走 `can_use_tool` 询问（带 `mcp_server`、`server_policy_ask_only: true`、建议 `addRules`），调用成功返回结果；hook：项目 `.claude/settings.json` 的 `PreToolUse`/`PostToolUse` 正常触发，`--include-hook-events` 会输出 `system/hook_started` 与 `system/hook_response`（含 `hook_name`、`output`、`exit_code`、`outcome`）；skill：项目 `.claude/skills/spike-skill` 出现在 `init.skills` 与 `init.slash_commands`，`/spike-skill` 正常触发 |
| 11 | `--include-partial-messages`（补测） | 追加 `stream_event` 包装事件：`message_start`、`content_block_start`、`content_block_delta`（`thinking_delta` / `text_delta`）、`content_block_stop`、`message_delta`、`message_stop`，即 Anthropic 原始流事件；delta 可拼出最终文本（`HELLO_PARTIAL_OK`），结束后仍会发完整 `assistant` 事件与 `result`；`message_start` 带 `ttft_ms`，各事件带 `api_message_id` |
| 12 | `auto` / `dontAsk`（7.1 补测） | 协议均可用；`auto` 低风险动作直接放行、不发 `can_use_tool`；`dontAsk` 直接拒绝并发 `system/permission_denied(decision_reason_type:"mode")`；运行时 `set_permission_mode` 切换回显 `auto` / `dontAsk` 并广播 `system/status`；GUI 切换器只暴露 `auto`，不暴露 `dontAsk`（见 5.5 第 9 条） |
| 13 | 回合中排队与中途吸收（7.1 补测） | 回合中写 stdin 会入 CLI 内部队列；带顶层 `uuid` 才发 `command_lifecycle`（queued/started/completed/cancelled）并可被 `still_queued` / 撤回定位；排队项在工具结束后吸收进当前回合（单 result、无独立回合） |
| 14 | `interrupt` / `send_now` / `cancel_queued` / `cancel_async_message`（7.1 补测） | 全部可用；停止=`interrupt`（默认保留队列，回执 `still_queued`），立即发送=`send_now:true`+`message_uuid`，清空=`cancel_queued:true`（回执 `cancelled`），单条撤回=`cancel_async_message`；2.1.316 无 `update_queued_message` |
| 15 | `AskUserQuestion`（7.1 补测） | headless 下走 `can_use_tool`（`requires_user_interaction:true`）；`updatedInput.answers` 以「问题文本 → 答案字符串」回传（多选用逗号分隔）；未回答时 tool_result 为 `The user did not answer the questions.` |

---

## 2. 逐项实测细节

### 2.1 验证项 1 / 3：常驻双向进程模型

启动方式（实测可用）：

```
claude.exe -p --input-format stream-json --output-format stream-json --verbose --model haiku
```

- 启动后**不会立即输出**（等了 2.5s 无任何 stdout）；发送第一条 user 消息后才输出 `system/init` 及后续事件。
- 发送最小消息即可：

```json
{"type":"user","message":{"role":"user","content":"..."}}
```

- 实测两轮连续对话（第 1 轮「记住 417」→ `OK`；第 2 轮「刚让你记的数字」→ `417`）：每轮约 0.6–0.9s 返回（本环境实测值，仅作量级参考）；`result` 事件后进程仍存活（`child.exitCode === null`），session_id 两轮一致。
- `stdin.end()`（关闭输入流）后进程约 1–2s 内以 `code 0` 退出，无需 kill。
- 降级形态（单次 `-p --resume`）也验证可用（见 2.4），每条消息重启进程、历史由 claude 会话保留。
- 注意事项：`-p` + `--output-format stream-json` **必须同时加 `--verbose`**，否则直接报错退出：`Error: When using --print, --output-format=stream-json requires --verbose`（exit 1）。
- 注意事项：一次性 `-p` 模式若 stdin 管道一直开着不关，3 秒后 stderr 会出现 `Warning: no stdin data received in 3s, proceeding without it. ...`（不影响结果但拖慢 3s）；一次性调用应主动关闭 stdin。
- 注意事项：本环境 stderr 每次都有 `[claude-code:unrecognized_model] {"model":"deepseek-flash","query_source":"sdk"}`，属模型目录不认识的告警，不影响功能；GUI 日志层建议归类为噪音。

### 2.2 验证项 2：stream-json 输出事件结构

实测事件类型与职责：

| 事件 | 出现时机 | 关键字段 |
|---|---|---|
| `system/init` | **每一轮开始时都会重发**（同 session_id） | `session_id`、`cwd`、`model`（解析后的模型 id）、`permissionMode`、`tools`、`mcp_servers`、`slash_commands`、`agents`、`skills`、`plugins`、`claude_code_version`、`apiKeySource`、`memory_paths`、`original_cwd`、`fast_mode_state`、`uuid` 等 |
| `system/thinking_tokens` | 思考过程中高频发出（一次简单问答可达数十条） | `session_id`（GUI 建议直接丢弃或仅用于思考中状态） |
| `system/status` | 权限模式变更、`/compact` 进行中/结束等 | `status`（如 `"compacting"` / `null`）、`permissionMode`、`compact_result` |
| `system/permission_denied` | 无 host 应答被自动拒绝时 | `tool_name`、`tool_use_id`、`message` |
| `system/compact_boundary` | `/compact` 完成时 | `compact_metadata`（`trigger`、`pre_tokens`、`post_tokens`、`duration_ms`、`preserved_messages` 等） |
| `system/commands_changed` | 会话期间可用命令变化（如工具加载） | 命令列表 |
| `assistant` | 每个 content block 一条事件（`thinking`、`text`、`tool_use` 分开推送，共享同一 `message.id`） | `message.{id, role, model, content[], usage, stop_reason}`、`session_id`、`uuid`、`timestamp`、`parent_tool_use_id`、`thinking_duration_ms` |
| `user` | 工具结果 / 斜杠命令附加消息 / replay 回显 | `message.content` 为 block 数组时含 `tool_result`（`tool_use_id`、`content`、`is_error`）；外层 `tool_result_meta` 记录 `permission_decision`（`decision`、`source` 如 `config`/`user_temporary`/`user_reject`）；`isReplay:true` 表示回显输入 |
| `control_request` | 需要宿主决策时（仅权限询问，如 `subtype: can_use_tool`） | `request_id`、`request.{subtype, tool_name, display_name, input, description, permission_suggestions, tool_use_id, blocked_path}` |
| `control_response` | CLI 对宿主请求的应答（`set_permission_mode` / `set_model` 等） | `response.{subtype: success|error, request_id, response | error, error_code}` |
| `conversation_reset` | 发送 `/clear` 后 | 重置标记，随后跟一条新的 `system/init` |
| `result` | 每轮结束 | `subtype`（`success`/`error_*`）、`is_error`、`result`（最终文本）、`session_id`、`num_turns`、`duration_ms`、`total_cost_usd`、`usage`、`modelUsage`、`permission_denials[]`、`stop_reason`、`terminal_reason` |

实测一次工具调用（Read）的事件序列：

```
system/init → system/thinking_tokens ×N → assistant[thinking] → assistant[tool_use]
→ user[tool_result] → assistant[thinking] → assistant[text] → result/success
```

实现要点：
- `assistant` 事件按 block 拆分推送，GUI 展示需按 `message.id` 合并同一条助手消息。
- `system/init` 每轮重发，不是新会话；应用可把它当作「每轮状态快照」用于刷新 `model` / `permissionMode` / 可用命令，**不要**按 init 重建会话。
- 可选 `--include-partial-messages`（help 说明）用于 token 级流式（首轮未实测，2.8 补测已覆盖）。
- 可选 `--replay-user-messages`：实测会把宿主输入原样回显为 `user` 事件（带 `isReplay: true`、`uuid`、`timestamp`），适合 GUI 做乐观渲染后的确认回执。

### 2.3 验证项 4：会话恢复

| 用法 | 实测结果 |
|---|---|
| `--resume <session-id>` | 成功，新进程能答出上一进程记住的暗号，返回 `session_id` 与原来一致 |
| `--continue`（`-c`） | 成功，复用当前 cwd 最近一次会话，`session_id` 与上一会话一致 |
| `--session-id <uuid>` | 成功，返回的 `session_id` 与传入 UUID 完全一致，并落盘对应文件 |
| `--resume <sid> --fork-session` | 成功，返回新的 `session_id`，历史上下文保留 |
| `--resume <不存在 id>` | exit code 1，stdout 为空，stderr：`No conversation found with session ID: <id>` |

存储位置与格式：
- 路径：`~/.claude/projects/<cwd 转义>/<session-id>.jsonl`（如 `C--Users-XF-...-proj`）。
- 记录类型实测包含内部记录：`queue-operation`、`user`、`attachment`、`assistant`、`api-request-shape`、`api-request-blob`、`api-request`、`last-prompt`、`cost-state`、`atis-latch`。一轮简单对话文件约 150KB（`api-request-blob` 保存了完整请求体）。
- 落盘前提：运行进程对 `~/.claude/projects` 有写权限。本次在受限沙箱中运行 CLI 时 transcript 写入 `EPERM` 失败，表现为「明明给了 session_id 却 resume 不到」；正常桌面应用进程无此问题，但**若 GUI 对 claude 子进程做任何目录沙箱/权限隔离，必须放行 `~/.claude` 的读写**。
- 对「导入终端会话」的启示：可读 `<session-id>.jsonl`，只取 `user` / `assistant` 记录重建消息流，忽略其余内部记录。

### 2.4 验证项 5：权限模式、传参、运行时切换、权限询问

**(a) `--permission-mode` 取值实测**（`init.permissionMode` 回显）：

| 传入值 | 进程 exit | init 回显 | 备注 |
|---|---|---|---|
| `default` | 0 | `default` | help 未列出但可接受 |
| `manual` | 0 | `default` | 与 `default` 等价；运行时切换响应回显为 `{"mode":"default"}` |
| `plan` | 0 | `plan` | |
| `acceptEdits` | 0 | `acceptEdits` | 实测自动放行 Write，无需询问 |
| `bypassPermissions` | 0 | `bypassPermissions` | 启动参数直接生效 |
| `auto` | 0 | `auto` | help 列出，设计未涉及 |
| `dontAsk` | 0 | `dontAsk` | help 列出，设计未涉及 |

**(b) headless 权限询问的关键开关**：
- 默认 `-p`（即使 `--permission-prompts` 默认 host）下，需要授权的工具调用**不会**发 `control_request`，而是直接被拒绝：事件 `system/permission_denied`，`result.permission_denials` 列出被拒工具，`tool_result_meta.permission_decision = {decision:"reject", source:"config"}`。
- 启动参数加入 `--permission-prompt-tool stdio` 后，CLI 才会把权限询问以 `control_request` 发到 stdout 并阻塞等待。这是 GUI 必须传的参数。

**(c) `can_use_tool` 请求与应答实测**：

请求（Write 工具）：

```json
{
  "type": "control_request",
  "request_id": "29443b52-...",
  "request": {
    "subtype": "can_use_tool",
    "tool_name": "Write",
    "display_name": "Write",
    "input": { "file_path": "C:\\...\\perm-test.txt", "content": "HELLO_PERM" },
    "description": "perm-test.txt",
    "permission_suggestions": [
      { "type": "setMode", "mode": "acceptEdits", "destination": "session" }
    ],
    "tool_use_id": "call_00_..."
  }
}
```

Bash 写操作的请求额外带 `blocked_path`，且 `permission_suggestions` 有三项：

```json
[
  { "type": "addRules", "rules": [{ "toolName": "Bash", "ruleContent": "touch bash-perm-1.txt" }],
    "behavior": "allow", "destination": "localSettings" },
  { "type": "addDirectories", "directories": ["C:\\...\\proj"], "destination": "session" },
  { "type": "setMode", "mode": "acceptEdits", "destination": "session" }
]
```

宿主应答（走 stdin，同一通道）：

```json
// 允许
{"type":"control_response","response":{"subtype":"success","request_id":"<id>","response":{"behavior":"allow","updatedInput":{...}}}}
// 拒绝
{"type":"control_response","response":{"subtype":"success","request_id":"<id>","response":{"behavior":"deny","message":"用户拒绝"}}}
```

实测效果：
- allow：工具执行成功（文件写出），`tool_result_meta.permission_decision.source = "user_temporary"`。
- deny：`tool_result.is_error = true`，`content` 为宿主给的 message；`result.permission_denials` 记录该工具；模型据此改口说明写入被拒；文件未创建。
- allow 时回传 `response.updatedPermissions = permission_suggestions`（原样）：实测 CLI 将 `Bash(touch bash-perm-1.txt)` 写入项目 `.claude/settings.local.json`，**新进程会话自动放行同一条命令**；不同命令（`touch bash-perm-2.txt`）仍会询问。规则粒度是整条命令，不是前缀。
- 若把 `updatedPermissions` 的 `destination` 设为 `session`（如 Write 的 `{"type":"setMode","mode":"acceptEdits","destination":"session"}`）：实测本会话后续同类写操作自动放行（等同于把会话模式切到 acceptEdits）。
- 实测 `--allowedTools "Bash(touch bash-allowed-injected.txt)"` 启动参数可在不放行其他命令的前提下自动放行指定规则 → **满足「总是允许规则由应用本地存储、不写 claude 自身配置」的方案**：应用自己存规则，下次启动通过 `--allowedTools`（或 `--settings` 传入 allow 规则）注入即可。

**(d) 运行时切换权限模式**（常驻会话 stdin 发控制请求）：

```json
{"type":"control_request","request_id":"req-m1","request":{"subtype":"set_permission_mode","mode":"acceptEdits"}}
```

CLI 应答（stdout）：

```json
{"type":"control_response","response":{"subtype":"success","request_id":"req-m1","response":{"mode":"acceptEdits"}}}
```

随后还会发一条 `system/status` 事件（含 `permissionMode: "acceptEdits"`）。实测结论：
- `manual`（→回显 `default`）、`plan`、`acceptEdits` 切换均成功且立即生效。
- 切 `bypassPermissions` 时：若启动未带 `--allow-dangerously-skip-permissions`，返回 `{"subtype":"error","error":"Cannot set permission mode to bypassPermissions because the session was not launched with --dangerously-skip-permissions","error_code":"bypass_not_launched"}`；启动带上 `--allow-dangerously-skip-permissions` 后切换成功（响应 `{"mode":"bypassPermissions"}`）。
- 若用启动参数 `--permission-mode bypassPermissions` 则直接生效，无需该 flag。

### 2.5 验证项 6：文件 / 图片作为上下文

| 方式 | 实测结果 |
|---|---|
| 文本 prompt 内 `@secret.txt`（相对路径，`--tools ""`） | CLI 展开文件内容，模型答出文件内暗号 `STRAWBERRY-7788` |
| stream-json user 文本内 `@hello.txt`（`--tools ""`） | 同样生效，答出 `SPIKE-HELLO-123` |
| `@not-exist-xyz.txt`（文件不存在） | 不报错，保持字面量 `@not-exist-xyz.txt`，模型如实复述 |
| stream-json user 消息 content block：`{"type":"image","source":{"type":"base64","media_type":"image/png","data":"..."}}` | 成功，`is_error:false`，模型回答了图片颜色（说明本环境 deepseek-flash 网关**实收图片并理解**） |
| 文本 prompt 内 `@red.png` | 成功，模型答出颜色（CLI 将 `@图片路径` 转为图片附件） |
| `--file file_abc:red.png` | 报错 `Error: Session token required for file downloads. CLAUDE_CODE_SESSION_ACCESS_TOKEN must be set.` → 这是云端会话的文件下载参数，**不是本地文件上传**，不要使用 |

实现建议：
- 图片上传：GUI 把图片读成 base64，作为 `image` content block 拼在 user 消息里（与文本同条消息），最可控；`@绝对路径.png` 作为文本兜底也可行。
- 文件上传：文本文件可直接把 `@绝对路径` 拼进文本（CLI 展开为内容），或 GUI 自己读文件内容塞进消息；`@` 缺失不报错，GUI 需自己校验文件存在性。
- 模型不支持视觉时 API 会返回错误 → 按 `result.is_error` 与错误文本提示并降级为文本引用（与既定「不做前置判断，以实际返回为准」一致）。

### 2.6 验证项 7：模型运行时切换与模型列表

**(a) 控制协议 `set_model`**（常驻会话）：

```json
{"type":"control_request","request_id":"setm-1","request":{"subtype":"set_model","model":"fable"}}
```

- 响应：`{"subtype":"success","response":{"model":"deepseek-v4-pro[1m]"}}`（返回解析后的真实模型 id）。
- 下一轮：`init.model` 变为 `deepseek-v4-pro[1m]`，assistant `message.model` 为 `deepseek-v4-pro`（去掉了 `[1m]` 后缀），`result.modelUsage` 同时保留新旧两个模型的统计键。
- `model: "default"`：响应 `{"model":"deepseek-flash[1m]"}`（重置为会话默认模型，即 settings 的 `ANTHROPIC_MODEL`）。
- 非法模型名：`subtype:error`、`error_code:"check_rejected"`、`error:"API error: 400 The supported API model names are deepseek-flash, deepseek-v4-pro, but you passed nonexistent-model-xyz... · model not changed"`，并附 `model` 字段为当前模型 → GUI 可直接把错误文本展示给用户。
- 全程不重启进程、上下文保留。

**(b) `/model` 斜杠命令（headless 也可用）**：
- 发送 `/model`（单独一次 `-p "/model"` 或常驻会话内 user 文本）：不调用模型（`duration_api_ms: 0`、`num_turns: 0`，assistant 事件 `model: "<synthetic>"`），返回：

```
Current model: `deepseek-flash`
Usage: /model <name>. Available: sonnet, opus, haiku, fable, best, sonnet[1m], opus[1m], fable[1m], opusplan, default, or a full model ID.
```

- 发送 `/model fable`：返回 `Set model to \`deepseek-v4-pro[1m]\` for this session only`，下一轮 `init.model` 与 assistant model 切换为 v4-pro；再发 `/model haiku` 可切回。
- 注意别名列表是 CLI 自带的固定别名（映射关系取决于用户 settings 的 `ANTHROPIC_DEFAULT_*`）；`/model` 列表不等于网关真实可用模型清单。

**(c) 网关模型列表**：
- 实测 `GET https://api.deepseek.com/anthropic/v1/models` → 404 `not_found_error`；`GET .../models` → 404。
- 结论：模型列表不能只依赖 `/v1/models`，需保留回退：`/v1/models`（支持该接口的网关）→ 读取用户 `settings.json` 的 `ANTHROPIC_DEFAULT_*=...` / `ANTHROPIC_MODEL` 映射 → 本地手输。GUI 展示名与真实模型名可用 `set_model` 响应里的解析结果校准。

### 2.7 验证项 8：`@` 引用与 slash 命令

| 场景 | 实测结果 |
|---|---|
| `@文件`（`-p` 与 stream-json 文本） | 生效（见 2.5） |
| 自定义命令 `.claude/commands/spike-probe.md`（frontmatter `description` + 正文含 `$ARGUMENTS`） | `-p "/spike-probe alpha beta"` 返回 `CUSTOM_CMD_OK::alpha beta`；init 的 `slash_commands` 中能看到 `spike-probe` |
| `/model` | 返回模型说明文本（合成 assistant + result，无 API 调用），见 2.6 |
| `/compact` | 事件：`system/status(status=compacting)` → `system/status(compact_result=success)` → `system/init` → `system/compact_boundary`（含 `compact_metadata`：trigger=manual、pre_tokens、post_tokens、duration_ms 等）→ user 消息 → `result/success`（result 为空串） |
| `/clear` | 事件：`conversation_reset` → `system/init` → `result/success`（result 为空串） |
| `/permissions` | 合成 assistant 文本 `"/permissions isn't available in this environment."` + `result/success`（无 TUI，不可用 → GUI 提供等价入口：权限模式下拉 + 应用自管规则列表，规则仍由 CLI 的 `--allowedTools` 生效，不重造权限机制） |
| `/context` | 合成 assistant 返回 Markdown 上下文用量表 + `result/success` |

结论与实现建议：
- 在常驻 stream-json 会话中，把用户输入原样作为 user 文本发送，CLI 会自行拦截系统/自定义 slash 命令；每条都会产出一个 `result` 事件用于收尾，GUI 可直接按「普通回合」等待结束，并根据事件类型做特殊渲染（`compact_boundary`、`conversation_reset`、`<synthetic>` assistant 文本）。
- 自定义命令无需特殊处理即可透传；系统命令中 `/model`、`/compact`、`/clear`、`/context` 可用，`/permissions` 在 headless 不可用，由 GUI 提供等价入口（权限模式下拉 + 应用自管规则列表，规则通过 CLI 的 `--allowedTools` 注入生效，不重造权限机制；与设计 5.9 第三类一致）。

### 2.8 补测：plan 模式、MCP / hook / skill、partial messages

**(a) plan 模式完整流程**（`--permission-mode plan --permission-prompt-tool stdio`）

- `init.permissionMode = "plan"`；`init.tools` 包含 `EnterPlanMode`、`ExitPlanMode`、`AskUserQuestion`（`ExitPlanMode` 为延迟工具，模型先发 `assistant[tool_use:ToolSearch]`（`select:ExitPlanMode`）加载 schema）。
- 事件序列（一次完整回合）：

```
system/init → assistant[thinking] → assistant[tool_use:Glob] → user[tool_result]
→ assistant[tool_use:ToolSearch] → user[tool_result] → assistant[tool_use:Write(计划文件)]
→ user[tool_result] → assistant[tool_use:ExitPlanMode] → control_request/can_use_tool
→ （宿主 allow）system/status(permissionMode=default) → user[tool_result(已批准计划)]
→ assistant[thinking] → assistant[tool_use:Write(plan-test.txt)] → control_request/can_use_tool
→ （宿主 allow）user[tool_result] → … → assistant[text] → result/success
```

- `ExitPlanMode` 的 `can_use_tool` 请求实测字段：

```json
{
  "type": "control_request",
  "request_id": "18f749fc-...",
  "request": {
    "subtype": "can_use_tool",
    "tool_name": "ExitPlanMode",
    "display_name": "ExitPlanMode",
    "input": {
      "plan": "# 计划：...（完整 Markdown）",
      "planFilePath": "C:\\Users\\XF\\.claude\\plans\\create-a-file-named-cryptic-kahn.md"
    },
    "requires_user_interaction": true,
    "tool_use_id": "call_00_..."
  }
}
```

  （无 `permission_suggestions`。）
- **拒绝**：回复 `{"behavior":"deny","message":"请把计划压缩为两步以内..."}` → 模型收到拒绝与意见，修改计划并再次调用 `ExitPlanMode`（新 `tool_use_id` / 新 `request_id`）。被拒记录会留在最终 `result.permission_denials`（含 `ExitPlanMode`），GUI 不要仅凭 `permission_denials` 非空判定失败。
- **允许**：回复 `{"behavior":"allow","updatedInput":{...原样...}}` → CLI 发 `system/status`（`permissionMode: "default"`，自动退出 plan 模式），随后给出 tool_result：`User has approved your plan. You can now start coding...` + 计划全文；模型开始执行，此时处于 `default` 模式，写文件等操作会再次发起 `can_use_tool`（Write 带 `setMode acceptEdits` 建议），需宿主再次应答。
- 全程实测结果：允许计划 → 允许 Write 后，`plan-test.txt` 创建成功、内容 `PLAN_OK`（7 字节），最终 `result/success`。
- 计划文件写到 `~/.claude/plans/<slug>.md` 时在 plan 模式下自动放行（不走权限询问）。
- GUI 建议：把 `ExitPlanMode` 当独立权限卡片类型渲染（展示 `input.plan` Markdown，按钮：批准 / 拒绝并填写修改意见）；批准后要把会话权限模式状态同步为 `default`（以 `system/status` 为准）。

**(b) MCP / hook / skill 透传**

- MCP（`--mcp-config <file> --strict-mcp-config`，stdio 型 server）：
  - `init.mcp_servers = [{"name":"spike","status":"connected","source":"dynamic"}]`；`init.tools` 含 `mcp__spike__echo_token`（同时标注为延迟工具，模型先 `ToolSearch({query:"select:mcp__spike__echo_token"})`，tool_result 为 `[{"type":"tool_reference","tool_name":"mcp__spike__echo_token"}]`）。
  - 模型调用 `assistant[tool_use:mcp__spike__echo_token]` → CLI 发 `can_use_tool`：`tool_name: "mcp__spike__echo_token"`、`mcp_server: {"name":"spike","source":"dynamic"}`、`display_name: "Echo Token"`、`server_policy_ask_only: true`、`permission_suggestions: [{"type":"addRules","rules":[{"toolName":"mcp__spike__echo_token"}],"behavior":"allow","destination":"localSettings"}]`。
  - 宿主 allow → MCP server 实际收到 `tools/call`（`token=XYZZY_123`），`tool_result.content` 为 block 数组 `[{"type":"text","text":"MCP_ECHO:XYZZY_123"}]`；最终 `result.result = "MCP_ECHO:XYZZY_123"`。
  - GUI 注意：`tool_result.content` 可能是字符串也可能是 block 数组（MCP / ToolSearch 均为数组），渲染层需兼容。
- Hook（项目 `.claude/settings.json` 定义 `PreToolUse`/`PostToolUse` matcher `Bash`，命令类型 hook）：
  - 实际命令被 CLI 执行并收到完整 hook JSON（`session_id`、`transcript_path`、`cwd`、`permission_mode`、`tool_name`、`tool_input` / `tool_response` 等）。
  - 加 `--include-hook-events` 后，输出流出现成对事件：`system/hook_started`（`hook_id`、`hook_name: "PreToolUse:Bash"`、`hook_event`）与 `system/hook_response`（`hook_name`、`output`、`stdout`、`stderr`、`exit_code`、`outcome`），位置在工具调用前/后。
  - 注意：项目 `.claude/settings.json` 的 hooks 在 `-p` 下也会加载生效（无需交互信任）。
- Skill（项目 `.claude/skills/spike-skill/SKILL.md`）：
  - `init.skills` 与 `init.slash_commands` 均出现 `spike-skill`；发送 `/spike-skill` 作为 user 文本即可触发，`result.result = "SKILL_TOKEN_OK"`。
  - 与自定义命令一致，无需特殊处理；GUI 可将 `init.skills` / `init.slash_commands` 合并作为斜杠入口列表。

**(c) `--include-partial-messages` 事件结构**

- 事件类型计数（一次简单文本问答）：`system/init`、`system/status`、`stream_event/message_start`、`stream_event/content_block_start` ×2（thinking + text）、`system/thinking_tokens` ×68、`stream_event/content_block_delta` ×76（含 68 个 `thinking_delta` 与若干 `text_delta`）、`assistant[thinking]`、`stream_event/content_block_stop` ×2、`assistant[text]`、`stream_event/message_delta`、`stream_event/message_stop`、`result/success`。
- 外层结构：`{"type":"stream_event","event":{...Anthropic 原始流事件...},"session_id":"...","parent_tool_use_id":null,"uuid":"...","thinking_display":"updates","api_message_id":"..."}`；`message_start` 事件额外带 `ttft_ms`（本次 142ms）。
- 内层 `event.type` 实测：`message_start`、`content_block_start`、`content_block_delta`（`delta.type` 为 `thinking_delta` / `text_delta`）、`content_block_stop`、`message_delta`（`delta.stop_reason`、`usage`）、`message_stop`。
- `text_delta` 按序拼接得到 `HELLO_PARTIAL_OK`，与最终 `assistant[text]`、`result.result` 一致；完整 `assistant` 事件与 `result` 仍会在流末尾发出（可用于最终态对账）。
- GUI 可用 `stream_event` 做打字机增量渲染（按 `event.index` 区分 thinking/text block，`content_block_start` 建块、`delta` 追加、`content_block_stop` 收尾），以完整 `assistant` 事件覆盖校正。
- 未覆盖：本次只测了文本/thinking 的 delta，`tool_use` 的 `input_json_delta` 事件未专项抓包。

---

## 3. 与设计文档的差异 / 必须遵守的约束

1. **权限询问必须带 `--permission-prompt-tool stdio`**：设计 5.7 假设 headless 会自然发权限请求事件，实测不加该 flag 会被静默拒绝。这是最容易踩的坑。
2. **权限模式取值以 `manual` 为准**（回显 `default`）：设计里的「default」参数也可传，但建议 GUI 统一用 `manual` 作为展示名，内部按回显 `default` 归一化。**GUI 暴露范围以 VS Code 插件模式面板为准（2026-12-25 确认）**：只暴露 Manual / Accept edits / Plan / Auto 四档；`dontAsk` / `bypassPermissions` 协议支持但不暴露（见 5.5 第 9 条）。
3. **运行时切 `bypassPermissions` 需启动即带 `--allow-dangerously-skip-permissions`**（否则 `bypass_not_launched`）。因 GUI 不暴露 bypass 模式，正式启动参数不固定携带该 flag；需要 bypass 时由用户走 CLI 自身 / 原始终端。
4. **`system/init` 每轮重发**：GUI 状态机不能把 init 当作会话开始；应按 session_id 判断，并用它刷新 model/permissionMode/可用命令。
5. **「总是允许」规则不写 claude 配置的方案已实测可行**：把 `permission_suggestions` 仅作为建议展示（如「总是允许该命令」取自 `addRules` 的 ruleContent），应用自存规则；下次启动把应用自管规则通过 `--allowedTools` 注入（实测 `Bash(touch xxx)` 形式生效）；会话内可回传 `updatedPermissions`（destination `session`）或直接 `set_permission_mode` 达到同样效果。
6. **模型列表**：本环境 `/v1/models` 404，必须实现回退链路（接口 → settings 映射 → 手输/别名）；运行时切换优先用 `set_model` 控制请求（有 resolved 模型名与明确错误码），`/model` 文本可作为备用。
7. **会话恢复**：四种用法均可用；「恢复/继续/新建指定 id/分支」可分别映射到 `--resume` / `--continue` / `--session-id` / `--resume --fork-session`；未知 id 的错误文案是固定的（exit 1 + stderr），GUI 需据此提示。
8. **进程模型**：首选「一会话一常驻进程」已证实可行；实现时一次性命令（如取 `/model` 列表）记得关闭 stdin，避免 3 秒 warning；流里必须过滤 `system/thinking_tokens`，assistant 事件按 `message.id` 合并。
9. **图片能力**：本环境模型实际支持读图（base64 block 与 `@图片` 均可），设计里「不前置判断、按 API 返回降级」可直接落地；若网关/模型不支持，会在 `result.is_error` 或错误事件里体现。
10. **会话落盘权限**：claude 子进程需要对 `~/.claude` 有写权限才能保存会话与 resume；任何沙箱限制都会导致会话「无法恢复」，GUI 的进程隔离策略要放行该目录。
11. **plan 模式流程（已实测）**：`ExitPlanMode` 通过 `can_use_tool` 询问，批准后 CLI 自动切回 `default` 并广播 `system/status`；GUI 需单独渲染计划卡片，并在批准后把本地权限模式状态同步为 `default`；拒绝时带 `message` 可让模型改计划重提。
12. **MCP / hook / skill 透传（已实测）**：MCP 工具、项目 hook、项目 skill 均可正常加载与触发；渲染层需兼容数组形态的 `tool_result.content` 与延迟工具（`ToolSearch` + `tool_reference`）；hook 事件仅在带 `--include-hook-events` 时进入输出流。
13. **打字机流式（已实测）**：`--include-partial-messages` 产生 `stream_event`（Anthropic 原始事件），可与完整 `assistant` 事件配合做增量渲染 + 最终对账；GUI 若做打字机效果，建议启动常驻会话时即带上该参数。

---

## 4. 未覆盖 / 建议后续验证

已覆盖：首轮 11 项、plan 模式完整流程、MCP / hook / skill 透传、`--include-partial-messages` 文本/thinking 流；第 5 节的 7.1 补测（`auto`/`dontAsk`、`interrupt` 与排队、headless 回合中入队、`AskUserQuestion`）。仍剩余：

- 权限提示中的 `updatedInput` 修改后是否被工具采用（AskUserQuestion 已确认 `updatedInput.answers` 生效；其他工具未单独验证）。
- `--permission-prompts none` 的行为差异未展开。
- `--include-partial-messages` 下 `tool_use` 的 `input_json_delta` 事件流未专项抓包。
- plugin 的具体命令/agent 触发与子代理（Agent/Task 工具）的事件表现未专项测（plugin 列表已在 `init.plugins` 出现；skill/hook/MCP 已验证）。
- `--replay-user-messages` 与排队 / `uuid` 组合的表现未专项抓包。

---

## 5. 需求收敛 7.1 补测（2026-12-24）

- 对应设计文档 7.1：`auto` / `dontAsk`、`interrupt` 运行时报文、headless 回合中入队、`AskUserQuestion`。
- 方法同首轮：常驻 `claude.exe -p --input-format stream-json --output-format stream-json --verbose --model haiku --permission-prompt-tool stdio --allow-dangerously-skip-permissions ...`，逐行抓 stdout/stderr；原始抓包位于 `%TEMP%\cc-spike-71\out\*.jsonl`（临时目录，不入仓）。

### 5.1 `auto` / `dontAsk` 权限模式（协议行为；GUI 暴露范围见 5.5 第 9 条）

**（1）启动即 `--permission-mode auto`**（投喂「用 Bash `touch auto_created.txt`」）：
- `init.permissionMode = "auto"`；`tools` 含 `AskUserQuestion` 等。
- 模型调用 `Bash {"command":"touch auto_created.txt"}` 后**直接执行成功**，文件已创建；全程**没有** `control_request / can_use_tool`（低风险动作由 auto 内部评审直接放行）。
- `result`：`subtype:"success"`、`is_error:false`、`permission_denials:[]`。
- 期间收到一条 `system/informational`（DeepSeek 网关提示，auto 照常工作）：
  > We're changing auto mode to no longer charge for classifier requests in Claude Code. However, this session isn't eligible because your requests go through api.deepseek.com, which isn't compatible with this update. Nothing breaks: auto mode keeps working, and its classifier requests are billed as before. To fix it and access the new version of auto mode, ask your gateway to implement: https://code.claude.com/docs/en/auto-mode-classifier-billing

**（2）启动即 `--permission-mode dontAsk`**（同样投喂 `touch dontask_created.txt`）：
- `init.permissionMode = "dontAsk"`。
- 模型调用 `Bash` 与退而求其次的 `Write` 都被**自动拒绝**，各发一条 `system/permission_denied`：
  `{tool_name:"Bash", tool_use_id, decision_reason_type:"mode", message:"Permission to use Bash has been denied because Claude Code is running in don't ask mode. ..."}`（`Write` 同理）；**没有** `can_use_tool`。
- 对应 `tool_result.is_error = true`，content 为上述拒绝文案；文件未创建。
- `result`：`subtype:"success"`、`is_error:false`，但 `permission_denials` 列出 `Bash` 与 `Write` → **GUI 不能只凭 `result.is_error` 判断失败**。

**（3）运行时切换**（常驻会话，从 manual 依次切 auto → dontAsk → acceptEdits → manual）：
- 每个 `control_request {subtype:"set_permission_mode", mode}` 均返回 `control_response success`，`response.mode` 依次为 `auto` / `dontAsk` / `acceptEdits` / `default`（`manual` 归一化为 `default`）。
- 紧跟一条 `system/status {status:null, permissionMode:"auto"|"dontAsk"|"acceptEdits"|"default"}`；进程不重启，切换当下不重发 `system/init`（下轮才带新值）。

**（4）`system/init.capabilities`**（2.1.316 启动必发，无条件拼接，无版本 gate；本次实测 14 项）：
`["interrupt_receipt_v1","interrupt_cancel_queued_v1","interrupt_send_now_v1","interrupt_requeue_taken_v1","msg_lifecycle_v1","request_marker_lists_v1","ask_user_question_unanswered_v1","lifecycle_wakeup_source_v1","sdk_mcp_tools_list_changed","sdk_mcp_manifests","mcp_read_resource_v1","mcp_tool_ui_meta_v1","ui_surface_v1","mcp_call_result_not_for_model_v1"]`

### 5.2 `interrupt` / `send_now` / `cancel_queued` / `cancel_async_message`

前置：与 5.1 同一常驻进程形态；用 Bash `sleep 15/18` 制造长回合，在工具执行期间写第二条带顶层 `uuid` 的 user 消息（即排队）。

**协议事实（实测 + 静态 schema 对齐）**
- 输入 user 消息的 `uuid` 在**顶层**：`{"type":"user","uuid":"<uuid>","message":{"role":"user","content":"..."}}`。只有带 `uuid` 的消息才会出现在 `still_queued`、产生 `command_lifecycle`、可被 `cancel_async_message` 撤回；不带 `uuid` 的消息仍可入队 / 执行，但不发 `command_lifecycle`、不出现在 `still_queued`。
- 排队消息产生 `command_lifecycle` 事件（`msg_lifecycle_v1`）：
  `{"type":"command_lifecycle","command_uuid":"<uuid>","state":"queued|started|completed|cancelled|discarded|refused","uuid":"<事件id>","session_id":"..."}`。
- `control_request {subtype:"interrupt"}` 字段（schema）：`reason?`、`cancel_queued?`、`send_now?`、`message_uuid?`（仅 `send_now:true` 时读）、`for_user_message_uuids?`（1~8 个，`cancel_queued` / `send_now` 时不读）、`worker_epoch?`。无 `interrupted_by`。
- 成功回执 `control_response.response.response` 字段：`still_queued`（保留的 uuid 列表）、`cancelled?`（仅 `cancel_queued:true` 出现）、`put_back?`、`send_now?`（`stopped|delivering|nothing_waiting`）、`turn?`（`stopped|idle|spared`）。

**实测 A：默认停止 `{subtype:"interrupt"}`（带一条 uuid 排队消息）**
- 立即回执：`{"still_queued":["<U2>"]}`（未带 uuid 的旧测试中 `still_queued:[]`，但排队消息仍会执行）。
- 停止效果：运行中的 Bash `task_notification.status = "stopped"`；`tool_result.is_error=true`，文案 `The user doesn't want to proceed with this tool use. The tool use was rejected ... STOP what you are doing and wait for the user to tell you how to proceed.`；随后一条 `user` 事件内容 `[Request interrupted by user for tool use]`。
- 回合收尾：`result {subtype:"error_during_execution", is_error:true, result:"", stop_reason:"tool_use"}`。
- 排队消息**保留并自动开新回合**：`command_lifecycle started` → 新一轮 `system/init` → assistant 正常回复 → `result {subtype:"success", ...}` → `command_lifecycle completed`。

**实测 B：立即发送 `{subtype:"interrupt", send_now:true, message_uuid:U}`**
- 回执：`{"still_queued":["<U>"], "send_now":"stopped"}`（schema 取值 `stopped|delivering|nothing_waiting`，本次实测为 `"stopped"`）。
- 中断当前回合：`user` 事件 `[Request interrupted by user]`；`result error_during_execution / stop_reason:"tool_use"`。
- 随后 `command_lifecycle started` → 新 `system/init` → 该条消息立即执行并返回 `result success` → `completed`（所请求的排队消息未等其他排队项）。

**实测 C：清空队列 `{subtype:"interrupt", cancel_queued:true}`（队列中 U1、U2）**
- 先为两条各发一条 `command_lifecycle cancelled`；
- 回执：`{"still_queued":[], "cancelled":["<U1>","<U2>"]}`；
- 当前回合被中断（task stopped、tool_result rejected、`result error_during_execution`）；两条排队消息不再执行（无后续 result / assistant 文本）。

**实测 D：单条撤回 `{subtype:"cancel_async_message", message_uuid:U1}`**
- 回执：`{"cancelled":true}`；仅 U1 收到 `command_lifecycle cancelled`，U2 保持排队。
- 随后再发默认 `interrupt`：回执 `{"still_queued":["<U2>"]}`，当前回合中断，U2 开新回合执行完毕（`started → completed`，`result success`），U1 从未执行。
- schema：`{subtype:"cancel_async_message", message_uuid:string}` → `{cancelled:boolean}`；`cancelled:false` 表示不在队列 / 已被取走 / 被拒绝。

**实测 E：`update_queued_message`（编辑排队消息）在 2.1.316 不可用**
- 发送 `{subtype:"update_queued_message", message_uuid:"..."}` 返回：
  `{"subtype":"error", "request_id":"...", "error":"Unsupported control request subtype: update_queued_message"}`。
- 二进制静态取证 2.1.316 也无该 subtype（仅 2.1.347 的 VS Code 扩展 SDK 客户端出现）。因此 2.1.316 下「编辑排队消息」= `cancel_async_message` 撤回（原文本回填输入框）后重新提交（新 uuid）；与 CLI TUI「↑ 取回编辑」一致。

### 5.3 headless 回合中入队与中途吸收

- 回合进行中（Bash `sleep` 执行期间）往 stdin 写一条 user 消息合法，CLI 内部入队，不报错。
- **带 `uuid`（实测）**：入队即发 `command_lifecycle queued`；当前工具返回 `tool_result` 后，该消息被**吸收进当前回合**（mid-turn absorption）：`command_lifecycle started` → 模型继续产出 → 回复后 `command_lifecycle completed` → 同一回合只发**一个** `result`（`num_turns: 2`），没有第二个 result、也没有独立的 user 回显（未开 `--replay-user-messages`）。
  - 本次实测该回合最终 `result.result` 只包含对折叠消息的回复（`FOLD_OK`）；GUI 按事件流展示，不假设回复会合并。
  - stdout 中**未**观察到 `attachment` 帧（`queued_command` 附件只在内部 / transcript 侧，静态 schema 有该帧）。
- **不带 `uuid`（实测）**：同样被吸收进当前回合且只发一个 `result`，但**没有** `command_lifecycle`，也不会出现在 `still_queued`；模型在同一条 assistant 文本里一起回答了原请求与排队消息（`SLOW_DONE_1\nQUEUED_OK_1`）。
- `--replay-user-messages` 与排队 / `uuid` 的组合未测；`queue-operation` 只是 transcript 记录，不进 stdout。
- 测试中附带观察到的新增事件（非 7.1 专项）：
  - `system/task_started` / `system/task_notification`（Bash 异步任务生命周期，`status: completed|stopped`，`is_backgrounded`）；
  - `system/background_tasks_changed`（模型以 `run_in_background:true` 运行时出现）；
  - `system/informational`（见 5.1）。

### 5.4 `AskUserQuestion`

- 在 `--permission-mode default` + `--permission-prompt-tool stdio` 下，`AskUserQuestion` 在 `init.tools` 中且模型可直接调用（静态证据：headless 未配非 `none` 的 permission-prompt-tool 时该工具对模型不可用）。
- 询问走 `control_request {subtype:"can_use_tool"}`：

```json
{
  "subtype": "can_use_tool",
  "tool_name": "AskUserQuestion",
  "display_name": "AskUserQuestion",
  "input": {
    "questions": [
      {
        "question": "你更喜欢方案 A 还是方案 B？",
        "header": "方案选择",
        "options": [
          { "label": "方案 A", "description": "选择方案 A" },
          { "label": "方案 B", "description": "选择方案 B" }
        ],
        "multiSelect": false
      }
    ]
  },
  "tool_use_id": "call_00_...",
  "requires_user_interaction": true
}
```

  （无 `permission_suggestions`；`requires_user_interaction:true` 表示这张卡就是交互面，不应只给一键允许 / 拒绝。）
- 回传答案：`control_response` 允许，`updatedInput = {...原 input, answers: { "<question 文本>": "<答案字符串>", ... }}`。
  - 实测单选：`answers: {"你更喜欢方案 A 还是方案 B？": "方案 A"}` → `tool_result` 文本 `Your questions have been answered: "你更喜欢方案 A 还是方案 B？"="方案 A". You can now continue with these answers in mind.`；模型据此回复 `你选了：方案 A`。
  - 实测多题 + 多选：`answers: {"你喜欢哪种水果？": "苹果", "你喜欢哪些饮料？": "咖啡, 茶"}` → `tool_result` 文本 `Your questions have been answered: "你喜欢哪种水果？"="苹果", "你喜欢哪些饮料？"="咖啡, 茶". ...`；多选答案用**逗号分隔字符串**（schema 原文：multi-select answers are comma-separated）。
- 未回答：若仍 `allow` 但 `updatedInput` 原样回传（无 `answers`），`tool_result.content` 为 `The user did not answer the questions.`（`is_error` 未置 true），模型据此告知用户未作答。GUI 不应让这种情况发生：要么答完回传 `answers`，要么 `deny`。

### 5.5 与设计文档 / 首轮报告的差异与必须遵守的约束（新增）

1. **user 消息必须带顶层 `uuid`**：否则无 `command_lifecycle`、不出现在 `still_queued`、无法被 `cancel_async_message` 撤回（消息仍会执行）。GUI 每条用户消息统一生成并附带 UUID。
2. **排队状态以 `command_lifecycle` 为准**：`queued → started → completed` 可能在同一回合内全部发生（中途吸收），也可能跨回合；`cancelled` 表示被撤回 / 清空。GUI 用它驱动排队区展示与对账，不能假设「排队消息一定有独立 result」。
3. **2.1.316 没有 `update_queued_message`**；编辑排队项 = `cancel_async_message` 撤回 + 回填输入框重发；撤回单条 = `cancel_async_message`；清空 = `interrupt{cancel_queued:true}`；立即发送 = `interrupt{send_now:true,message_uuid}`；停止 = `interrupt`。
4. **停止会保留队列（带 uuid 的可追踪）**：`interrupt` 回执 `still_queued` 列出保留项，当前回合以 `result error_during_execution`（`is_error:true`）收尾并自动开新回合执行保留项；`cancel_queued:true` 则取消并列出 `cancelled`。
5. **`AskUserQuestion` 必须用 `updatedInput.answers` 回传**（问题文本 → 答案字符串，多选逗号分隔）；否则模型只得到 `The user did not answer the questions.`。
6. **`auto` 模式**：低风险动作直接放行、不走 `can_use_tool`；第三方网关（DeepSeek）下可用，会收到一条 `system/informational` 说明 auto 分类器计费新政策不适用但功能不受影响。
7. **`dontAsk` 模式**：对需授权工具直接拒绝，发 `system/permission_denied`（`decision_reason_type:"mode"`），不发 `can_use_tool`；`result.is_error` 可能仍为 `false`，需结合 `permission_denials` 与 `permission_denied` 事件判断。
8. **capabilities 无条件广播**（见 5.1）：至少 `interrupt_receipt_v1` / `interrupt_cancel_queued_v1` / `interrupt_send_now_v1` / `interrupt_requeue_taken_v1` / `msg_lifecycle_v1` / `request_marker_lists_v1` / `ask_user_question_unanswered_v1` 恒在；GUI 应按 capability 决定排队 / 停止 / 问答功能的可用性，并对老版本降级。
9. **GUI 权限模式暴露范围（2026-12-25 修正）**：实测 VS Code Claude Code 插件（2.1.347）模式面板只列 Manual / Accept edits / Plan / Auto 四项（Shift+Tab 循环），原 CLI 默认交互切换同样是这四档；`dontAsk` / `bypassPermissions` 虽然 CLI 协议接受，但 GUI 不暴露这两档，启动参数也不再固定携带 `--allow-dangerously-skip-permissions`（需要 bypass 时由用户走 CLI 自身 / 原始终端）。
10. **模型列表来源（2026-12-25 补测，见 5.6）**：headless 的 `system/init` 不含模型列表；发送 `control_request {subtype:"initialize"}` 的 success 响应包含 `models` 与 `unavailable_models`（每项含 `value` / `resolvedModel` / `displayName` / `description` 等），与 VS Code 插件读取的 `claudeConfig.models` 同源。GUI 应从 `initialize` 获取模型列表，不调 `/v1/models`、不读 settings env 映射、不提供手输模型名输入框。

### 5.6 模型列表与 `initialize` 控制请求（2026-12-25 补测）

- 目的：确认 GUI 获取模型列表的协议来源，使模型切换与 VS Code 插件一致，而非依赖 `/v1/models` 或读 `settings.json` env 映射。
- 方法：常驻会话 `-p --input-format stream-json --output-format stream-json --verbose --model haiku --permission-prompt-tool stdio --permission-mode manual`；完成首轮 `result` 后发送：
  `{"type":"control_request","request_id":"...","request":{"subtype":"initialize"}}`
- 结果：返回 `control_response success`，`response` 含 `commands`、`agents`、`models`、`unavailable_models`、`account`、`current_permission_mode` 等字段（`system/init` 没有 `models`）。
- 本机 2.1.316 实测 `models`（节选）：

| value | resolvedModel | displayName | description |
|---|---|---|---|
| `default` | `deepseek-flash[1m]` | Default (recommended) | Use the default model (currently deepseek-flash[1m]) |
| `opus` | `deepseek-flash[1m]` | deepseek-flash[1m] | Custom Opus model (1M context) |
| `fable` | `deepseek-v4-pro[1m]` | deepseek-v4-pro[1m] | Custom Fable model |
| `sonnet` | `deepseek-flash[1m]` | deepseek-flash[1m] | Custom Sonnet model (1M context) |
| `haiku` | `deepseek-flash` | deepseek-flash | Custom Haiku model |

- `unavailable_models` 本次为 `null`；若存在，VS Code 插件按置灰 + 锁显示。
- VS Code 插件（2.1.347）的模型选择器即消费该 `models` / `unavailable_models` 列表：弹出列表每项显示 `displayName` + `description`，当前项打勾，不可用项置灰带锁；切换时以 `value` 调 `set_model`。GUI 按同样方式实现。

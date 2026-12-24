// 纯前端原型用的 mock 数据与文案字典（无持久化，刷新即重置）
window.PV = (() => {
  const zh = {
    appName: 'Claude Code GUI',
    prototypeTag: '原型 C · 苔藓笔记 · Mock 数据',
    language: '中 / EN',
    themeToggle: '切换明暗',
    themeDark: '深色',
    themeLight: '浅色',
    settings: '项目设置',
    settingsTitle: '项目设置',
    projectSettingsHint: '规则保存在本软件 userData 中，通过 claude 的 --allowedTools 注入，不写入 claude 自身配置。',
    claudeDetection: 'claude CLI 探测',
    claudeFound: '已找到',
    claudeVersion: '版本',
    claudePath: '可执行文件',
    permissionRules: '本项目权限规则（总是允许）',
    noRules: '暂无规则。在权限询问卡片点击「总是允许」会写入这里。',
    deleteRule: '删除',
    ruleDeleted: '规则已删除（下次启动生效）',
    resetDemo: '重置原型数据',
    resetDemoHint: '恢复所有 mock 会话与状态',
    demoResetDone: '原型数据已重置',
    close: '关闭',
    cancel: '取消',
    save: '保存',
    add: '添加',
    apply: '应用',
    confirm: '确定',
    back: '返回',
    projects: '项目',
    openFolder: '打开文件夹',
    addProjectTitle: '添加项目（模拟打开文件夹）',
    projectName: '项目名称',
    projectPath: '目录路径',
    isGit: '是 git 仓库',
    sessions: '会话',
    newSession: '新会话',
    newSessionTitle: '新会话',
    rename: '重命名',
    renameTitle: '重命名会话',
    autosaved: '自动保存',
    savedAt: '已保存',
    running: '回合进行中',
    emptySessionDiscarded: '空会话未保存，已丢弃',
    projectAdded: '已添加项目并写入会话元数据',
    sessionRenamed: '会话已重命名',
    activeSession: '当前',
    sameCwdMutex: '同 cwd 单活跃会话',
    tabChat: '对话',
    tabTerminal: '原始终端',
    tabFiles: '文件',
    tabChanges: '改动',
    escapeHatchNote: '独立终端标签页：直接运行 claude 交互式 TUI，不接管当前图形化会话。',
    terminalWelcome: [
      'Claude Code v2.1.316 · Interactive TUI (mock)',
      'cwd: {path}',
      '输入任意内容后回车，模拟原始终端交互；可切回「对话」继续图形化会话。',
      ''
    ],
    terminalPlaceholder: '在原始终端输入（mock，回车提交）',
    terminalMockReply: '（mock 终端）claude 收到：{text}',
    placeholderIdle: '输入消息… Enter 发送，Shift+Enter 换行；输入 / 调用斜杠命令，@ 引用文件',
    placeholderBusy: '回合进行中：Enter 加入排队（由 claude 内部队列处理），可停止或立即发送',
    send: '发送',
    stop: '停止',
    attach: '上传文件 / 图片',
    attachTip: '点击选择文件，或直接拖拽文件 / 图片到对话区',
    dropHint: '松开以添加为上下文',
    removeAttachment: '移除',
    queuedTitle: '排队消息',
    queuedHint: '回合进行中继续提交会进入 claude 内部队列；可编辑、立即发送或撤回',
    editQueued: '编辑',
    sendNow: '立即发送',
    withdraw: '撤回',
    modeLabel: '权限模式',
    modelLabel: '模型',
    modelMenuHint: '来自 claude initialize · models',
    modelEmpty: '暂无可用模型',
    modelUnavailable: '不可用',
    modelOther: '其他模型',
    modelSwitched: '模型已切换：{m}',
    modeSwitched: '权限模式已切换：{m}',
    busyHint: '正在等待 claude 回合结果…（原型用定时器模拟，可测试排队 / 停止 / 立即发送）',
    busySeedHint: '演示会话：回合正在运行，队列里预置了 2 条消息，可测试 停止 / 立即发送 / 编辑 / 撤回',
    mockReply: '已收到「{text}」。这是纯前端 mock 回复；真实软件会把同样的请求转发给本机 claude CLI，由 claude 自己执行。',
    mockReplyAfterStop: '（mock）已按队列继续处理。',
    // 消息角色与工具
    roleUser: '你',
    roleAssistant: 'Claude',
    roleThinking: '思考',
    toolDone: '完成',
    toolRunning: '执行中',
    toolFailed: '失败',
    toolRead: '读取',
    toolBash: 'Bash',
    toolEdit: '编辑',
    toolWrite: '写入',
    toolMcp: 'MCP',
    mcpServer: 'server: docs',
    thinkingToggle: '展开 / 收起思考',
    outputLabel: '结果',
    // 权限询问
    permTitle: '权限询问',
    permSubtitle: 'can_use_tool · 需要授权才能执行',
    permAllow: '允许',
    permAlways: '总是允许',
    permDeny: '拒绝',
    permAllowed: '已允许',
    permAlwaysDone: '总是允许（已加入本项目规则）',
    permDenied: '已拒绝',
    permRuleAdded: '已加入本项目规则：{rule}',
    permRuleExists: '规则已存在：{rule}',
    permResultAllowed: 'allow · 仅本次放行',
    permResultDenied: 'deny · 已拒绝执行',
    permResultAlways: 'allow + updatedPermissions(session) · 规则已存入应用规则表',
    permHint: '允许=仅本次；总是允许=存入应用规则表并回传 session 级 updatedPermissions；拒绝=deny',
    // 计划审阅
    planTitle: '计划审阅',
    planSubtitle: 'ExitPlanMode · plan 模式等待批准',
    planPath: '计划文件',
    planApprove: '批准计划',
    planReject: '拒绝并填写意见',
    planRejectPlaceholder: '填写修改意见后提交，模型会据此重新规划…',
    planSubmitReject: '提交拒绝意见',
    planApprovedBadge: '已批准 · 权限模式切回 manual',
    planRejectedBadge: '已拒绝 · 已把意见交回模型重新规划',
    planApprovedToast: '计划已批准，按 system/status 同步权限模式为 manual',
    planRejectedToast: '已拒绝计划并提交意见',
    planFeedbackLabel: '意见',
    // 交互式提问
    askTitle: '交互式提问',
    askSubtitle: 'AskUserQuestion · 不涉及授权，只收集选择',
    askSingle: '单选',
    askMulti: '多选',
    askSubmit: '提交回答',
    askAnsweredBadge: '已回答 · updatedInput.answers',
    askNeedAll: '请先回答所有问题',
    askSubmittedToast: '回答已通过 updatedInput.answers 回传',
    askResultPrefix: 'Your questions have been answered:',
    // 队列 / 中断系统提示
    sysInterrupted: '回合已中断 · result error_during_execution（队列保留，自动派发下一条）',
    sysInterruptedNoQueue: '回合已中断 · error_during_execution',
    sysInterruptedSendNow: '已中断当前回合以立即发送所选排队消息',
    sysCompact: '上下文已压缩 · system/compact_boundary',
    sysCleared: '会话已清空 · conversation_reset（mock）',
    sysModeSynced: 'system/status → permissionMode: manual（模拟）',
    queuedToast: '已加入排队（command_lifecycle: queued）',
    queuedEditToast: '已取回输入框，可编辑后重新发送',
    queuedWithdrawToast: '已撤回排队消息（cancel_async_message）',
    queuedSendNowToast: '已中断当前回合并立即发送',
    stopToast: '已停止当前回合',
    // 右侧文件
    filesTitle: '文件树',
    previewTitle: '只读预览',
    pickFileHint: '点击文件查看只读内容',
    diffTitle: '改动对比',
    diffEmpty: '当前项目没有 git 改动记录',
    nonGitDiffNote: '非 git 项目：无法使用 git diff，以下按本次会话的工具调用记录展示（只读）。',
    gitDiffNote: 'git diff（工作区 vs HEAD）· 只读',
    added: '新增',
    deleted: '删除',
    lines: '行',
    // 斜杠命令
    cmdModelDesc: '查看当前模型 / 打开模型切换',
    cmdCompactDesc: '压缩当前上下文',
    cmdClearDesc: '清空当前会话',
    cmdContextDesc: '查看上下文用量',
    cmdDeployDesc: '自定义命令 .claude/commands/deploy-check.md',
    cmdContextTitle: '上下文用量 · /context',
    cmdContextRows: [
      ['系统提示 System', '8.2k'],
      ['消息 Messages', '12.4k'],
      ['工具结果 Tool results', '1.9k'],
      ['剩余可用 Remaining', '77.5k']
    ],
    cmdModelOpened: '已打开模型选择（/model）',
    // 附件
    attachmentImage: '图片',
    attachmentFile: '文件',
    dragOver: '松开鼠标，把文件 / 图片加入上下文',
    // 其他
    claudeProxyNote: '薄代理：输入转发给 claude CLI，输出展示；排队 / 停止 / 权限 / 模型切换等均由 claude 自身机制处理',
    cliBadge: 'claude 2.1.316',
    noSessionHint: '新建或选择一个会话开始',
    prototypeFooter: '纯前端 Mock 原型 · 无真实后端 · 刷新页面重置状态',
    resetConfirm: '重置所有原型数据？',
    wrapperQuickLinks: '快速选择风格：'
  };

  const en = {
    appName: 'Claude Code GUI',
    prototypeTag: 'Prototype C · Field Notes · Mock data',
    language: '中 / EN',
    themeToggle: 'Toggle theme',
    themeDark: 'Dark',
    themeLight: 'Light',
    settings: 'Project settings',
    settingsTitle: 'Project settings',
    projectSettingsHint: 'Rules live in this app’s userData and are injected via claude’s --allowedTools. claude’s own config is never touched.',
    claudeDetection: 'claude CLI detection',
    claudeFound: 'Detected',
    claudeVersion: 'Version',
    claudePath: 'Executable',
    permissionRules: 'Project permission rules (always allow)',
    noRules: 'No rules yet. Click "Always allow" on a permission card to add one.',
    deleteRule: 'Delete',
    ruleDeleted: 'Rule deleted (effective next launch)',
    resetDemo: 'Reset prototype data',
    resetDemoHint: 'Restore all mock sessions and state',
    demoResetDone: 'Prototype data reset',
    close: 'Close',
    cancel: 'Cancel',
    save: 'Save',
    add: 'Add',
    apply: 'Apply',
    confirm: 'OK',
    back: 'Back',
    projects: 'Projects',
    openFolder: 'Open folder',
    addProjectTitle: 'Add project (mock open folder)',
    projectName: 'Project name',
    projectPath: 'Folder path',
    isGit: 'Git repository',
    sessions: 'Sessions',
    newSession: 'New session',
    newSessionTitle: 'New session',
    rename: 'Rename',
    renameTitle: 'Rename session',
    autosaved: 'Auto-saved',
    savedAt: 'Saved',
    running: 'Turn running',
    emptySessionDiscarded: 'Empty session discarded',
    projectAdded: 'Project added and session metadata persisted',
    sessionRenamed: 'Session renamed',
    activeSession: 'Active',
    sameCwdMutex: 'One active process per cwd',
    tabChat: 'Chat',
    tabTerminal: 'Raw terminal',
    tabFiles: 'Files',
    tabChanges: 'Changes',
    escapeHatchNote: 'Standalone terminal tab: runs the real claude interactive TUI and does not take over the graphical session.',
    terminalWelcome: [
      'Claude Code v2.1.316 · Interactive TUI (mock)',
      'cwd: {path}',
      'Type anything and press Enter to simulate the raw terminal; switch back to Chat to continue.',
      ''
    ],
    terminalPlaceholder: 'Type in raw terminal (mock, Enter to submit)',
    terminalMockReply: '(mock terminal) claude received: {text}',
    placeholderIdle: 'Message claude… Enter to send, Shift+Enter for newline; type / for commands, @ for files',
    placeholderBusy: 'Turn running: Enter queues a message (handled by claude’s own queue); you can stop or send now',
    send: 'Send',
    stop: 'Stop',
    attach: 'Attach files / images',
    attachTip: 'Click to choose files, or drag & drop files / images onto the chat',
    dropHint: 'Drop to attach as context',
    removeAttachment: 'Remove',
    queuedTitle: 'Queued messages',
    queuedHint: 'Messages sent mid-turn enter claude’s internal queue; edit, send now, or withdraw',
    editQueued: 'Edit',
    sendNow: 'Send now',
    withdraw: 'Withdraw',
    modeLabel: 'Permission mode',
    modelLabel: 'Model',
    modelMenuHint: 'from claude initialize · models',
    modelEmpty: 'No models available',
    modelUnavailable: 'Unavailable',
    modelOther: 'Other model',
    modelSwitched: 'Model switched: {m}',
    modeSwitched: 'Permission mode switched: {m}',
    busyHint: 'Waiting for claude turn result… (mock timer; try queueing / stop / send now)',
    busySeedHint: 'Demo session: a turn is running with 2 queued messages — try Stop / Send now / Edit / Withdraw',
    mockReply: 'Received “{text}”. This is a frontend-only mock reply; the real app forwards the same request to the local claude CLI and lets claude handle it.',
    mockReplyAfterStop: '(mock) Continuing with the queue.',
    roleUser: 'You',
    roleAssistant: 'Claude',
    roleThinking: 'Thinking',
    toolDone: 'Done',
    toolRunning: 'Running',
    toolFailed: 'Failed',
    toolRead: 'Read',
    toolBash: 'Bash',
    toolEdit: 'Edit',
    toolWrite: 'Write',
    toolMcp: 'MCP',
    mcpServer: 'server: docs',
    thinkingToggle: 'Expand / collapse thinking',
    outputLabel: 'Result',
    permTitle: 'Permission request',
    permSubtitle: 'can_use_tool · authorization required',
    permAllow: 'Allow',
    permAlways: 'Always allow',
    permDeny: 'Deny',
    permAllowed: 'Allowed',
    permAlwaysDone: 'Always allowed (added to project rules)',
    permDenied: 'Denied',
    permRuleAdded: 'Added to project rules: {rule}',
    permRuleExists: 'Rule already exists: {rule}',
    permResultAllowed: 'allow · this time only',
    permResultDenied: 'deny · execution rejected',
    permResultAlways: 'allow + updatedPermissions(session) · rule stored in app rule table',
    permHint: 'Allow = once; Always allow = app rule table + session-level updatedPermissions; Deny = deny',
    planTitle: 'Plan review',
    planSubtitle: 'ExitPlanMode · plan mode awaiting approval',
    planPath: 'Plan file',
    planApprove: 'Approve plan',
    planReject: 'Reject with feedback',
    planRejectPlaceholder: 'Write feedback, then submit so the model can revise the plan…',
    planSubmitReject: 'Submit rejection',
    planApprovedBadge: 'Approved · mode switched back to manual',
    planRejectedBadge: 'Rejected · feedback sent back for replanning',
    planApprovedToast: 'Plan approved; permission mode synced to manual via system/status',
    planRejectedToast: 'Plan rejected with feedback',
    planFeedbackLabel: 'Feedback',
    askTitle: 'Interactive question',
    askSubtitle: 'AskUserQuestion · collects choices, not authorization',
    askSingle: 'Single select',
    askMulti: 'Multi-select',
    askSubmit: 'Submit answers',
    askAnsweredBadge: 'Answered · updatedInput.answers',
    askNeedAll: 'Please answer every question first',
    askSubmittedToast: 'Answers sent back through updatedInput.answers',
    askResultPrefix: 'Your questions have been answered:',
    sysInterrupted: 'Turn interrupted · result error_during_execution (queue kept, next item dispatched)',
    sysInterruptedNoQueue: 'Turn interrupted · error_during_execution',
    sysInterruptedSendNow: 'Current turn interrupted to send the queued message now',
    sysCompact: 'Context compacted · system/compact_boundary',
    sysCleared: 'Session cleared · conversation_reset (mock)',
    sysModeSynced: 'system/status → permissionMode: manual (mock)',
    queuedToast: 'Queued (command_lifecycle: queued)',
    queuedEditToast: 'Moved back to composer for editing',
    queuedWithdrawToast: 'Queued message withdrawn (cancel_async_message)',
    queuedSendNowToast: 'Turn interrupted; sending that message now',
    stopToast: 'Current turn stopped',
    filesTitle: 'File tree',
    previewTitle: 'Read-only preview',
    pickFileHint: 'Click a file to preview (read-only)',
    diffTitle: 'Changes',
    diffEmpty: 'No git changes recorded for this project',
    nonGitDiffNote: 'Non-git project: git diff is unavailable. Showing this session’s tool-call records instead (read-only).',
    gitDiffNote: 'git diff (working tree vs HEAD) · read-only',
    added: 'added',
    deleted: 'deleted',
    lines: 'lines',
    cmdModelDesc: 'Show current model / open model switcher',
    cmdCompactDesc: 'Compact current context',
    cmdClearDesc: 'Clear current session',
    cmdContextDesc: 'Show context usage',
    cmdDeployDesc: 'Custom command .claude/commands/deploy-check.md',
    cmdContextTitle: 'Context usage · /context',
    cmdContextRows: [
      ['System prompt', '8.2k'],
      ['Messages', '12.4k'],
      ['Tool results', '1.9k'],
      ['Remaining', '77.5k']
    ],
    cmdModelOpened: 'Opened model switcher (/model)',
    attachmentImage: 'Image',
    attachmentFile: 'File',
    dragOver: 'Release to attach files / images as context',
    claudeProxyNote: 'Thin proxy: forwards input to claude CLI and renders output; queue / stop / permissions / model switching all use claude’s own mechanisms',
    cliBadge: 'claude 2.1.316',
    noSessionHint: 'Create or pick a session to start',
    prototypeFooter: 'Frontend-only mock prototype · no real backend · refresh to reset',
    resetConfirm: 'Reset all prototype data?',
    wrapperQuickLinks: 'Quick style pick:'
  };

  const modes = [
    { id: 'manual', label: { zh: 'Manual', en: 'Manual' }, hint: { zh: 'default / 每次询问', en: 'default / ask each time' }, desc: { zh: '编辑与多数命令前询问', en: 'Asks before edits and most commands' } },
    { id: 'acceptEdits', label: { zh: 'Accept edits', en: 'Accept edits' }, hint: { zh: '自动允许文件编辑', en: 'Auto-approve file edits' }, desc: { zh: '自动批准文件编辑与常见文件命令', en: 'Auto-approves file edits and common file commands' } },
    { id: 'plan', label: { zh: 'Plan', en: 'Plan' }, hint: { zh: '只读探索并提交计划', en: 'Research and propose a plan' }, desc: { zh: '不直接改文件，通过计划审阅批准', en: 'Read-only; proposes changes for approval' } },
    { id: 'auto', label: { zh: 'Auto', en: 'Auto' }, hint: { zh: '评审模型筛选动作', en: 'Reviewer model screens actions' }, desc: { zh: '低风险动作直接放行，不发起 can_use_tool', en: 'Low-risk actions run without can_use_tool' } }
  ];

  // 与 claude CLI `control_request {subtype:"initialize"}` 返回的 models 字段一致（本机 2.1.316 实测值）
  const models = [
    { value: 'default', resolvedModel: 'deepseek-flash[1m]', displayName: 'Default (recommended)', description: 'Use the default model (currently deepseek-flash[1m])' },
    { value: 'opus', resolvedModel: 'deepseek-flash[1m]', displayName: 'deepseek-flash[1m]', description: 'Custom Opus model (1M context)' },
    { value: 'fable', resolvedModel: 'deepseek-v4-pro[1m]', displayName: 'deepseek-v4-pro[1m]', description: 'Custom Fable model' },
    { value: 'sonnet', resolvedModel: 'deepseek-flash[1m]', displayName: 'deepseek-flash[1m]', description: 'Custom Sonnet model (1M context)' },
    { value: 'haiku', resolvedModel: 'deepseek-flash', displayName: 'deepseek-flash', description: 'Custom Haiku model' }
  ];

  const unavailableModels = [];

  const slashCommands = [
    { cmd: '/model', descKey: 'cmdModelDesc' },
    { cmd: '/compact', descKey: 'cmdCompactDesc' },
    { cmd: '/clear', descKey: 'cmdClearDesc' },
    { cmd: '/context', descKey: 'cmdContextDesc' },
    { cmd: '/deploy-check', descKey: 'cmdDeployDesc' }
  ];

  const claudeInfo = {
    version: '2.1.316',
    path: 'C:\\Users\\XF\\AppData\\Roaming\\npm\\node_modules\\@anthropic-ai\\claude-code\\bin\\claude.exe'
  };

  // ---------- 可复用的代码 / diff 片段 ----------
  const callbackDiff = {
    path: 'src/pay/callback.ts',
    adds: 3,
    dels: 1,
    hunks: [
      {
        header: '@@ -38,9 +38,11 @@ export async function handleCallback(req: Request) {',
        lines: [
          { t: ' ', text: "  const nonce = req.headers['x-pay-nonce'];" },
          { t: ' ', text: '  const sign = req.headers[\'x-pay-sign\'];' },
          { t: '-', text: '  if (!verifySign(body, sign, nonce)) return fail(500, "SIGN_ERROR");' },
          { t: '+', text: '  const seen = await nonceStore.seen(nonce);' },
          { t: '+', text: '  if (seen && !verifySign(body, sign, nonce)) {' },
          { t: '+', text: '    return fail(409, "DUPLICATE_NONCE");' },
          { t: ' ', text: '  }' },
          { t: ' ', text: '  const order = await orders.byNo(body.orderNo);' },
          { t: ' ', text: '  if (!order) return fail(404, "ORDER_NOT_FOUND");' },
          { t: ' ', text: '  await nonceStore.mark(nonce);' }
        ]
      }
    ]
  };

  const exportDiff = {
    path: 'src/orders/export.ts',
    adds: 6,
    dels: 2,
    hunks: [
      {
        header: '@@ -14,8 +14,12 @@ export async function exportOrders(query: ExportQuery) {',
        lines: [
          { t: ' ', text: '  const rows = await orders.findAll(query);' },
          { t: '-', text: '  const csv = rows.map(toCsvLine).join("\\n");' },
          { t: '-', text: '  return { filename: "orders.csv", body: csv };' },
          { t: '+', text: '  const job = await exportJobs.create({ query, status: "pending" });' },
          { t: '+', text: '  for (const chunk of chunked(rows, 5000)) {' },
          { t: '+', text: '    await exportJobs.append(job.id, toCsvChunk(chunk));' },
          { t: '+', text: '  }' },
          { t: '+', text: '  await exportJobs.finish(job.id);' },
          { t: '+', text: '  return { jobId: job.id, status: "streaming" };' } ,
          { t: ' ', text: '}' }
        ]
      }
    ]
  };

  const pkgDiff = {
    path: 'package.json',
    adds: 1,
    dels: 0,
    hunks: [
      {
        header: '@@ -18,6 +18,7 @@',
        lines: [
          { t: ' ', text: '"scripts": {' },
          { t: ' ', text: '  "test:pay": "vitest run test/pay",' },
          { t: '+', text: '  "verify": "tsc --noEmit && vitest run",' },
          { t: ' ', text: '  "build": "tsup src/index.ts"' },
          { t: ' ', text: '}' }
        ]
      }
    ]
  };

  const notesDiff = {
    path: 'reading-notes.md',
    adds: 5,
    dels: 0,
    hunks: [
      {
        header: '@@ -1,4 +1,9 @@',
        lines: [
          { t: ' ', text: '# 本周读书笔记' },
          { t: '+', text: '' },
          { t: '+', text: '1. 先写出可验证的最小假设，再决定读什么。' },
          { t: '+', text: '2. 把输入转成自己的问题，而不是摘抄。' },
          { t: '+', text: '3. 每周留一个无产出的散步时间。' }
        ]
      }
    ]
  };

  const shellReadmeDiff = {
    path: 'README.md',
    adds: 12,
    dels: 0,
    hunks: [
      {
        header: '@@ -1,3 +1,15 @@',
        lines: [
          { t: ' ', text: '# Claude Code GUI' },
          { t: ' ', text: '' },
          { t: '+', text: '一款作为 Claude Code CLI 图形外壳的 Windows 桌面应用。' },
          { t: '+', text: '' },
          { t: '+', text: '## 设计原则：薄代理' },
          { t: '+', text: '' },
          { t: '+', text: '只接收、展示与转发，所有 claude CLI 已具备的能力都调用 claude 自身机制。' }
        ]
      }
    ]
  };

  const paymentsFiles = {
    'src/pay/callback.ts': [
      "import { Request } from 'express';",
      "import { orders } from '../db/orders';",
      "import { nonceStore } from './nonce-store';",
      "import { verifySign } from './sign';",
      '',
      'function fail(status: number, code: string) {',
      '  return { status, error: code };',
      '}',
      '',
      'export async function handleCallback(req: Request) {',
      '  const body = req.body;',
      "  const nonce = req.headers['x-pay-nonce'] as string;",
      "  const sign = req.headers['x-pay-sign'] as string;",
      "  const seen = await nonceStore.seen(nonce);",
      '  if (seen && !verifySign(body, sign, nonce)) {',
      '    return fail(409, "DUPLICATE_NONCE");',
      '  }',
      '  const order = await orders.byNo(body.orderNo);',
      '  if (!order) return fail(404, "ORDER_NOT_FOUND");',
      '  await nonceStore.mark(nonce);',
      '  await orders.updatePaid(order.id, body.amount);',
      '  return { status: 200, ok: true };',
      '}'
    ],
    'src/pay/sign.ts': [
      'export function verifySign(body: unknown, sign: string, nonce: string) {',
      "  if (!sign || !nonce) return false;",
      '  return hmacSha256(stableStringify(body), process.env.PAY_SECRET!) === sign;',
      '}'
    ],
    'src/orders/export.ts': [
      "import { orders } from '../db/orders';",
      "import { exportJobs } from './export-jobs';",
      '',
      'export type ExportQuery = { from: string; to: string; status?: string };',
      '',
      'export async function exportOrders(query: ExportQuery) {',
      '  const rows = await orders.findAll(query);',
      '  const job = await exportJobs.create({ query, status: "pending" });',
      '  for (const chunk of chunked(rows, 5000)) {',
      '    await exportJobs.append(job.id, toCsvChunk(chunk));',
      '  }',
      '  await exportJobs.finish(job.id);',
      '  return { jobId: job.id, status: "streaming" };',
      '}'
    ],
    'package.json': [
      '{',
      '  "name": "heimacloud-payments",',
      '  "workspaces": ["packages/*"],',
      '  "scripts": {',
      '    "dev": "tsx watch src/server.ts",',
      '    "test:pay": "vitest run test/pay",',
      '    "verify": "tsc --noEmit && vitest run",',
      '    "build": "tsup src/index.ts"',
      '  }',
      '}'
    ]
  };

  const shellFiles = {
    'README.md': [
      '# Claude Code GUI',
      '',
      '一款作为 Claude Code CLI 图形外壳的 Windows 桌面应用。',
      '',
      '## 设计原则：薄代理',
      '',
      '只接收、展示与转发，所有 claude CLI 已具备的能力都调用 claude 自身机制。'
    ],
    '.gitignore': ['node_modules/', 'dist/', 'out/', 'release/', '.env', '.env.*', '!.env.example', '*.log'],
    'docs/plan/design.md': ['# 设计文档', '', '详见仓库 docs/plan/2026-12-24-claude-cli-gui-design.md']
  };

  const notesFiles = {
    'reading-notes.md': [
      '# 本周读书笔记',
      '',
      '1. 先写出可验证的最小假设，再决定读什么。',
      '2. 把输入转成自己的问题，而不是摘抄。',
      '3. 每周留一个无产出的散步时间。'
    ],
    'inbox/ideas.md': ['# 灵感收件箱', '', '- 给导出任务加进度事件', '- 读《The Elements of Typographic Style》第 2 章']
  };

  const makeTree = () => [
    {
      type: 'dir', name: 'src', children: [
        {
          type: 'dir', name: 'pay', children: [
            { type: 'file', name: 'callback.ts', path: 'src/pay/callback.ts' },
            { type: 'file', name: 'sign.ts', path: 'src/pay/sign.ts' }
          ]
        },
        {
          type: 'dir', name: 'orders', children: [
            { type: 'file', name: 'export.ts', path: 'src/orders/export.ts' }
          ]
        }
      ]
    },
    { type: 'file', name: 'package.json', path: 'package.json' }
  ];

  const makeShellTree = () => [
    { type: 'file', name: 'README.md', path: 'README.md' },
    { type: 'file', name: '.gitignore', path: '.gitignore' },
    {
      type: 'dir', name: 'docs', children: [
        {
          type: 'dir', name: 'plan', children: [
            { type: 'file', name: 'design.md', path: 'docs/plan/design.md' }
          ]
        }
      ]
    }
  ];

  const makeNotesTree = () => [
    { type: 'file', name: 'reading-notes.md', path: 'reading-notes.md' },
    {
      type: 'dir', name: 'inbox', children: [
        { type: 'file', name: 'ideas.md', path: 'inbox/ideas.md' }
      ]
    }
  ];

  const makeProjects = () => [
    {
      id: 'p-pay',
      name: 'heimacloud-payments',
      path: 'E:\\Ai_app_llm\\develop_workspace\\heimacloud-payments',
      isGit: true,
      branch: 'fix/pay-callback-500',
      rules: ['Bash(npm run lint)', 'Edit(src/pay/**)'],
      tree: makeTree(),
      files: paymentsFiles,
      diffs: [callbackDiff, exportDiff, pkgDiff],
      sessions: [
        {
          id: 's-pay-1',
          title: { zh: '支付回调 500 排查', en: 'Payment callback 500 triage' },
          updated: '14:32',
          mode: 'manual',
          model: 'fable',
          queue: [],
          messages: [
            {
              id: 'm1', role: 'user',
              text: { zh: '订单支付回调偶发 500，帮我定位原因并修一下。', en: 'Order payment callbacks intermittently return 500. Find the cause and fix it.' },
              attachments: [{ name: 'callback-error.png', kind: 'image' }]
            },
            {
              id: 'm2', role: 'assistant',
              text: { zh: '我先读回调入口和验签逻辑，再对比最近的改动。', en: 'I’ll read the callback entry and signature check, then compare recent changes.' }
            },
            {
              id: 'm3', role: 'thinking',
              text: { zh: '需要查看 src/pay/callback.ts、src/pay/sign.ts，并搜索 SIGN_ERROR 的调用位置，确认重试场景下 nonce 是否被重复消费。', en: 'Need to inspect src/pay/callback.ts and sign.ts, then grep SIGN_ERROR to see whether the nonce is consumed twice on retries.' }
            },
            {
              id: 'm4', role: 'tool', tool: 'Read', status: 'done',
              input: 'src/pay/callback.ts',
              output: { zh: '读取 148 行', en: 'Read 148 lines' }
            },
            {
              id: 'm5', role: 'tool', tool: 'Bash', status: 'done',
              input: { zh: 'grep -rn "SIGN_ERROR" src/', en: 'grep -rn "SIGN_ERROR" src/' },
              output: { zh: 'src/pay/callback.ts:42:  return fail(500, "SIGN_ERROR")\n共 1 处命中', en: 'src/pay/callback.ts:42:  return fail(500, "SIGN_ERROR")\n1 match' }
            },
            {
              id: 'm6', role: 'tool', tool: 'Edit', status: 'done',
              input: 'src/pay/callback.ts',
              diff: callbackDiff,
              output: { zh: '已应用 3 处新增、1 处删除', en: 'Applied 3 additions, 1 deletion' }
            },
            {
              id: 'm7', role: 'tool', tool: 'mcp__docs__search', status: 'done',
              input: { zh: '{"query":"payment callback idempotency"}', en: '{"query":"payment callback idempotency"}' },
              output: { zh: '返回 2 条结果：\n- 支付回调幂等规范 v2\n- nonce 重试处理说明', en: '2 results:\n- Payment callback idempotency spec v2\n- Nonce retry handling notes' }
            },
            {
              id: 'm8', role: 'assistant',
              text: { zh: '定位到重试时 nonce 已被记录但分支仍按旧逻辑返回 500。已改为幂等判断，并保留首次验签失败时的拒绝路径。', en: 'On retries the nonce is already recorded, yet the old branch still returned 500. I changed it to an idempotent check while keeping the initial signature rejection path.' }
            },
            {
              id: 'm9', role: 'user',
              text: { zh: '改完跑一下回调相关测试。', en: 'Run the callback tests after the change.' }
            },
            {
              id: 'm10', role: 'permission', status: 'pending',
              tool: 'Bash',
              command: 'npm run test:pay -- --grep callback',
              description: { zh: '执行支付回调相关测试（Bash）', en: 'Run payment callback tests (Bash)' },
              suggestion: 'Bash(npm run test:pay)'
            }
          ]
        },
        {
          id: 's-pay-2',
          title: { zh: '计划：重构订单导出', en: 'Plan: refactor order export' },
          updated: '13:58',
          mode: 'plan',
          model: 'fable',
          queue: [],
          messages: [
            {
              id: 'p1', role: 'user',
              text: { zh: '请规划把订单导出从同步改成流式分片，先给方案，不要改代码。', en: 'Plan moving order export from synchronous to streamed chunks. Propose a plan first; don’t edit code.' }
            },
            {
              id: 'p2', role: 'assistant',
              text: { zh: '先看当前导出实现，再给出分步计划。', en: 'I’ll inspect the current export implementation, then propose a step-by-step plan.' }
            },
            {
              id: 'p3', role: 'tool', tool: 'Read', status: 'done',
              input: 'src/orders/export.ts',
              output: { zh: '读取 212 行', en: 'Read 212 lines' }
            },
            {
              id: 'p4', role: 'plan', status: 'pending',
              planPath: '~/.claude/plans/streaming-order-export.md',
              text: {
                zh: [
                  '1. 新增 ExportStreamWriter：按 5,000 行分片写入临时文件',
                  '2. 导出接口改为返回 job id，前端轮询或订阅进度',
                  '3. 保留旧同步接口一个版本，用开关灰度切换',
                  '4. 补充分片失败重试、断点续传与空数据测试'
                ].join('\n'),
                en: [
                  '1. Add ExportStreamWriter: write temp files in 5,000-row chunks',
                  '2. Export API returns a job id; client polls or subscribes for progress',
                  '3. Keep the old sync endpoint for one release behind a flag',
                  '4. Add chunk-failure retry, resume, and empty-data tests'
                ].join('\n')
              }
            }
          ]
        },
        {
          id: 's-pay-3',
          title: { zh: '导出依赖选型问答', en: 'Export dependency Q&A' },
          updated: '13:20',
          mode: 'manual',
          model: 'haiku',
          queue: [],
          messages: [
            {
              id: 'a1', role: 'user',
              text: { zh: '导出模块用哪个库还没定，先问下我的偏好。', en: 'Still undecided on the export library—ask my preferences first.' }
            },
            {
              id: 'a2', role: 'assistant',
              text: { zh: '好的，先确认两个问题。', en: 'Sure — two quick questions first.' }
            },
            {
              id: 'a3', role: 'ask', status: 'pending',
              questions: [
                {
                  header: { zh: '导出用途', en: 'Audience' },
                  question: { zh: '导出文件主要给谁用？', en: 'Who mainly uses the exported files?' },
                  multiSelect: false,
                  options: [
                    { label: { zh: '运营后台下载', en: 'Ops dashboard download' }, description: { zh: '浏览器直接下载，文件不宜过大', en: 'Direct browser download; keep files small' } },
                    { label: { zh: '对账系统接口', en: 'Reconciliation API' }, description: { zh: '下游系统拉取，需要稳定格式', en: 'Consumed downstream; stable format required' } }
                  ]
                },
                {
                  header: { zh: '文件格式', en: 'Formats' },
                  question: { zh: '需要支持哪些格式？（可多选）', en: 'Which formats are needed? (multi-select)' },
                  multiSelect: true,
                  options: [
                    { label: { zh: 'CSV', en: 'CSV' }, description: { zh: '通用、体积小', en: 'Universal and compact' } },
                    { label: { zh: 'XLSX', en: 'XLSX' }, description: { zh: '运营直接打开', en: 'Opens directly in Excel' } },
                    { label: { zh: 'NDJSON', en: 'NDJSON' }, description: { zh: '方便系统消费', en: 'Easy for services to consume' } }
                  ]
                }
              ]
            }
          ]
        },
        {
          id: 's-pay-4',
          title: { zh: '发布前自检（运行中）', en: 'Pre-release checks (running)' },
          updated: '14:41',
          mode: 'manual',
          model: 'haiku',
          seedBusy: true,
          queue: [
            { id: 'q1', text: { zh: '另外检查 CHANGELOG 是否需要更新', en: 'Also check whether CHANGELOG needs an update' } },
            { id: 'q2', text: { zh: '把版本号从 1.4.2 改成 1.4.3', en: 'Bump version from 1.4.2 to 1.4.3' } }
          ],
          messages: [
            {
              id: 'r1', role: 'user',
              text: { zh: '跑一遍发布前检查：类型检查、单测、构建。', en: 'Run pre-release checks: types, tests, build.' }
            },
            {
              id: 'r2', role: 'assistant',
              text: { zh: '开始执行发布前检查，先跑类型检查和单测。', en: 'Starting pre-release checks with type-check and tests.' }
            },
            {
              id: 'r3', role: 'tool', tool: 'Bash', status: 'running',
              input: { zh: 'npm run verify && npm run build', en: 'npm run verify && npm run build' },
              output: { zh: '正在执行…（mock 长任务，可用下方按钮测试停止 / 排队）', en: 'Running… (mock long task; use the controls below to test stop / queue)' }
            }
          ]
        }
      ]
    },
    {
      id: 'p-shell',
      name: 'claudecode-cli-gui-software',
      path: 'E:\\Ai_app_llm\\develop_workspace\\java-agent-workspace\\trae-project\\claudecode-cli-gui-software',
      isGit: true,
      branch: 'master',
      rules: [],
      tree: makeShellTree(),
      files: shellFiles,
      diffs: [shellReadmeDiff],
      sessions: [
        {
          id: 's-shell-1',
          title: { zh: 'README 与 .gitignore 补齐', en: 'Add README and .gitignore' },
          updated: '12:10',
          mode: 'manual',
          model: 'fable',
          queue: [],
          messages: [
            {
              id: 'g1', role: 'user',
              text: { zh: '补齐 README 与 .gitignore。', en: 'Add README and .gitignore.' }
            },
            {
              id: 'g2', role: 'tool', tool: 'Edit', status: 'done',
              input: 'README.md',
              diff: shellReadmeDiff,
              output: { zh: '已应用 7 处新增', en: 'Applied 7 additions' }
            },
            {
              id: 'g3', role: 'assistant',
              text: { zh: '已完成：补充 .gitignore 与 README 项目说明，并保持文档风格与仓库一致。', en: 'Done: added .gitignore and README project overview consistent with the repo’s docs.' }
            }
          ]
        }
      ]
    },
    {
      id: 'p-notes',
      name: 'notes-sandbox',
      path: 'D:\\notes',
      isGit: false,
      branch: '',
      rules: [],
      tree: makeNotesTree(),
      files: notesFiles,
      diffs: [notesDiff],
      sessions: [
        {
          id: 's-notes-1',
          title: { zh: '整理读书笔记', en: 'Tidy reading notes' },
          updated: '昨天',
          mode: 'acceptEdits',
          model: 'haiku',
          queue: [],
          messages: [
            {
              id: 'n1', role: 'user',
              text: { zh: '把本周读书笔记整理成三条要点写进 reading-notes.md。', en: 'Turn this week’s reading notes into three takeaways in reading-notes.md.' }
            },
            {
              id: 'n2', role: 'tool', tool: 'Write', status: 'done',
              input: 'reading-notes.md',
              diff: notesDiff,
              output: { zh: '写入 5 行', en: 'Wrote 5 lines' }
            },
            {
              id: 'n3', role: 'assistant',
              text: { zh: '已经整理成三条要点并写入 reading-notes.md。非 git 项目不会产生 git diff，可在右侧查看工具调用记录。', en: 'Three takeaways written to reading-notes.md. Non-git projects have no git diff; see the right panel for tool-call records.' }
            }
          ]
        }
      ]
    }
  ];

  return { zh, en, modes, models, unavailableModels, slashCommands, claudeInfo, makeProjects };
})();

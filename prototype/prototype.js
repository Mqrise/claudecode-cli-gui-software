/* Claude Code GUI 纯前端原型：状态、交互与三套变体渲染（刷新即重置，无持久化） */
(() => {
  const PV = window.PV;

  let timers = {};
  const state = {
    lang: 'zh',
    theme: 'light',
    projects: [],
    projectId: 'p-pay',
    sessionId: 's-pay-1',
    draft: '',
    attachments: [],
    menus: { mode: false, model: false },
    modal: null,
    rightTab: 'files',
    activeTab: 'chat',
    expanded: new Set(),
    previewPath: null,
    diffSel: {},
    termLogs: {},
    askDrafts: {},
    planRejecting: {},
    planFeedback: {},
    acItems: [],
    toast: '',
    autoScroll: false,
    focusComposer: false,
    timersVersion: 0
  };

  let toastTimer = null;
  const appEl = document.getElementById('app');

  // ---------- 基础工具 ----------
  function uid() { return 'id-' + Math.random().toString(36).slice(2, 9); }
  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function t(key, vars) {
    const dict = PV[state.lang] || PV.zh;
    let v = dict[key];
    if (v === undefined) v = PV.zh[key];
    if (v === undefined) return key;
    if (typeof v === 'string' && vars) {
      v = v.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : ''));
    }
    return v;
  }
  function L(obj) {
    if (obj == null) return '';
    if (typeof obj === 'string') return obj;
    return obj[state.lang] != null ? obj[state.lang] : (obj.zh != null ? obj.zh : (obj.en != null ? obj.en : ''));
  }
  function snippetOf(text) {
    const s = L(text).replace(/\s+/g, ' ').trim();
    return s.length > 42 ? s.slice(0, 42) + '…' : (s || '…');
  }
  function nowHM() {
    const d = new Date();
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function cloneAtts(atts) { return (atts || []).map(a => ({ name: a.name, kind: a.kind || 'file' })); }

  const ICONS = {
    folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    chevronDown: '<path d="M6 9l6 6 6-6"/>',
    chevronRight: '<path d="M9 6l6 6-6 6"/>',
    chevronLeft: '<path d="M15 6l-6 6 6 6"/>',
    arrowLeft: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    paperclip: '<path d="M20.5 11.5l-7.8 7.8a5 5 0 0 1-7.1-7.1L13.5 4.3a3.4 3.4 0 0 1 4.8 4.8l-7.8 7.8a1.8 1.8 0 0 1-2.6-2.6l7.1-7.1"/>',
    send: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="1.5"/>',
    sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>',
    pencil: '<path d="M4 20l4-1 11-11-3-3L5 16z"/>',
    file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>',
    terminal: '<rect x="3" y="5" width="18" height="14" rx="1.5"/><path d="M7 10l2.5 2.5L7 15M12 15h5"/>',
    chat: '<path d="M4 5h16v11H9l-5 4z"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13"/>',
    check: '<path d="M5 12l5 5L20 7"/>',
    alert: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.6"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2 6M20 5v6h-6"/>',
    chevronUp: '<path d="M6 15l6-6 6 6"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="1.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    code: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13 5l-2 14"/>',
    cpu: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>'
  };
  function icon(name, size = 16, cls = '') {
    const inner = ICONS[name] || '';
    return `<svg class="ic ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
  }

  // ---------- 数据访问 ----------
  function currentProject() { return state.projects.find(p => p.id === state.projectId) || state.projects[0]; }
  function currentSession() {
    const p = currentProject();
    return p && (p.sessions.find(s => s.id === state.sessionId) || p.sessions[0]);
  }
  function getProject(pid) { return state.projects.find(p => p.id === pid); }
  function getSession(pid, sid) {
    const p = getProject(pid);
    return p ? p.sessions.find(s => s.id === sid) : null;
  }
  function modeDef(id) { return PV.modes.find(m => m.id === id) || PV.modes[0]; }
  function titleOf(s) {
    if (!s) return '';
    if (s.titleKey) return t(s.titleKey);
    if (typeof s.title === 'string') return s.title;
    return L(s.title);
  }
  function modelDisplay(value) {
    const m = (PV.models || []).find(x => x.value === value);
    return m ? (m.displayName || value) : value;
  }
  function resolveModel(input) {
    const key = String(input || '').trim().replace(/^['"]|['"]$/g, '');
    if (!key) return null;
    const lower = key.toLowerCase();
    const m = (PV.models || []).find(x =>
      x.value.toLowerCase() === lower ||
      String(x.resolvedModel || '').toLowerCase() === lower ||
      String(x.displayName || '').toLowerCase() === lower
    );
    if (m) return m.value;
    if (/^[a-z0-9._:\[\]-]+$/i.test(key)) return key;
    return null;
  }
  function invalidModelMsg() {
    return state.lang === 'zh' ? '模型名无效（mock: check_rejected）' : 'Invalid model (mock: check_rejected)';
  }

  // ---------- Toast ----------
  function showToast(msg) {
    state.toast = msg || '';
    const el = document.getElementById('toast');
    if (el) {
      el.textContent = state.toast;
      el.classList.add('show');
    }
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      state.toast = '';
      const cur = document.getElementById('toast');
      if (cur) cur.classList.remove('show');
    }, 2800);
  }

  // ---------- 初始化 / 重置 ----------
  function resetAll() {
    Object.values(timers).forEach(id => clearTimeout(id));
    timers = {};
    state.projects = PV.makeProjects();
    state.projectId = 'p-pay';
    state.sessionId = 's-pay-1';
    state.draft = '';
    state.attachments = [];
    state.menus = { mode: false, model: false };
    state.modal = null;
    state.rightTab = 'files';
    state.activeTab = 'chat';
    state.previewPath = null;
    state.diffSel = {};
    state.termLogs = {};
    state.askDrafts = {};
    state.planRejecting = {};
    state.planFeedback = {};
    state.acItems = [];
    state.expanded = new Set(['p-pay:src', 'p-pay:src/pay', 'p-pay:src/orders', 'p-shell:docs', 'p-shell:docs/plan', 'p-notes:inbox']);
    state.autoScroll = true;
    for (const p of state.projects) {
      for (const s of p.sessions) {
        s.queue = s.queue || [];
        s.busy = false;
        s.turnToken = 0;
        if (s.seedBusy) {
          s.busy = true;
          s.turnToken = 1;
          const pid = p.id, sid = s.id;
          timers[sid] = setTimeout(() => finishTurn(pid, sid, 1), 300000);
        }
      }
    }
  }

  function busyHintText(s) {
    return s && s.seedBusy && s.busy ? t('busySeedHint') : t('busyHint');
  }

  // ---------- 回合模拟 ----------
  function mockReplyObj(snippet, seed) {
    if (seed) {
      return {
        zh: '（mock 回复）发布前检查已完成：类型检查、单测、构建全部通过。',
        en: '(mock reply) Pre-release checks finished: types, tests, and build all passed.'
      };
    }
    return {
      zh: `（mock 回复）已收到「${snippet}」。这是纯前端原型回复；真实软件会把同样的请求转发给本机 claude CLI 处理。`,
      en: `(mock reply) Received “${snippet}”. Frontend-only prototype reply; the real app forwards it to the local claude CLI.`
    };
  }

  function startTurn(pid, sid, item, opts = {}) {
    const s = getSession(pid, sid);
    if (!s) return;
    const raw = L(item.text).trim();
    s.messages.push({ id: uid(), role: 'user', text: item.text, attachments: cloneAtts(item.attachments) });
    if (s.titleKey || !s.title) {
      s.titleKey = null;
      s.title = raw.slice(0, 30) || t('newSessionTitle');
    }
    s.updated = nowHM();
    s.busy = true;
    s.turnToken = (s.turnToken || 0) + 1;
    const token = s.turnToken;
    if (timers[sid]) clearTimeout(timers[sid]);
    const delay = opts.delay != null ? opts.delay : 9000;
    timers[sid] = setTimeout(() => finishTurn(pid, sid, token), delay);
    if (state.projectId === pid && state.sessionId === sid) {
      state.autoScroll = true;
      render();
    }
  }

  function finishTurn(pid, sid, token) {
    const s = getSession(pid, sid);
    if (!s || !s.busy || s.turnToken !== token) return;
    delete timers[sid];
    s.messages.forEach(m => {
      if (m.role === 'tool' && m.status === 'running') {
        m.status = 'done';
        m.output = { zh: '执行完成（mock）', en: 'Finished (mock)' };
      }
    });
    const lastUser = [...s.messages].reverse().find(m => m.role === 'user');
    const snippet = lastUser ? snippetOf(lastUser.text) : '…';
    const wasSeed = !!s.seedBusy;
    s.seedBusy = false;
    s.messages.push({ id: uid(), role: 'assistant', text: mockReplyObj(snippet, wasSeed) });
    s.busy = false;
    const isCurrent = state.projectId === pid && state.sessionId === sid;
    if (isCurrent) state.autoScroll = true;
    if (s.queue.length) {
      const next = s.queue.shift();
      startTurn(pid, sid, { text: next.text, attachments: next.attachments || [] }, { delay: 4500 });
    } else if (isCurrent) {
      render();
    }
  }

  function stopTurn() {
    const p = currentProject();
    const s = currentSession();
    if (!s || !s.busy) return;
    if (timers[s.id]) { clearTimeout(timers[s.id]); delete timers[s.id]; }
    s.turnToken = (s.turnToken || 0) + 1;
    s.busy = false;
    s.messages.forEach(m => {
      if (m.role === 'tool' && m.status === 'running') {
        m.status = 'failed';
        m.output = { zh: '已停止（user interrupt）', en: 'Stopped (user interrupt)' };
      }
    });
    const hasQueue = s.queue.length > 0;
    s.messages.push({ id: uid(), role: 'system', i18nKey: hasQueue ? 'sysInterrupted' : 'sysInterruptedNoQueue' });
    state.autoScroll = true;
    if (hasQueue) {
      const next = s.queue.shift();
      startTurn(p.id, s.id, { text: next.text, attachments: next.attachments || [] }, { delay: 5000 });
      showToast(t('stopToast'));
    } else {
      render();
      showToast(t('stopToast'));
    }
  }

  // ---------- 发送 / 斜杠命令 ----------
  function clearComposer() {
    state.draft = '';
    state.attachments = [];
    state.menus = { mode: false, model: false };
    state.acItems = [];
  }

  function handleSlash(raw) {
    const parts = raw.split(/\s+/);
    const cmd = parts[0];
    const rest = parts.slice(1).join(' ').trim();
    const p = currentProject();
    const s = currentSession();
    if (cmd === '/model') {
      if (rest) {
        const resolved = resolveModel(rest);
        if (resolved) {
          s.model = resolved;
          clearComposer();
          render();
          showToast(t('modelSwitched', { m: modelDisplay(resolved) }));
        } else {
          showToast(invalidModelMsg());
        }
        return true;
      }
      clearComposer();
      state.menus = { mode: false, model: true };
      render();
      showToast(t('cmdModelOpened'));
      return true;
    }
    if (cmd === '/compact') {
      s.messages.push({ id: uid(), role: 'user', text: raw });
      s.messages.push({ id: uid(), role: 'system', i18nKey: 'sysCompact' });
      clearComposer();
      state.autoScroll = true;
      render();
      return true;
    }
    if (cmd === '/clear') {
      if (timers[s.id]) { clearTimeout(timers[s.id]); delete timers[s.id]; }
      s.turnToken = (s.turnToken || 0) + 1;
      s.busy = false;
      s.queue = [];
      s.messages = [{ id: uid(), role: 'system', i18nKey: 'sysCleared' }];
      clearComposer();
      state.autoScroll = true;
      render();
      return true;
    }
    if (cmd === '/context') {
      s.messages.push({ id: uid(), role: 'user', text: raw });
      s.messages.push({ id: uid(), role: 'context' });
      clearComposer();
      state.autoScroll = true;
      render();
      return true;
    }
    if (cmd === '/deploy-check') {
      return false; // 当普通消息交给模拟回合
    }
    return false;
  }

  function handleSendOrQueue() {
    const p = currentProject();
    const s = currentSession();
    if (!s) return;
    const raw = state.draft.trim();
    const atts = cloneAtts(state.attachments);
    if (!raw && atts.length === 0) return;
    if (raw.startsWith('/') && handleSlash(raw)) return;
    if (s.busy) {
      s.queue.push({ id: uid(), text: raw, attachments: atts });
      clearComposer();
      state.focusComposer = true;
      render();
      showToast(t('queuedToast'));
      return;
    }
    clearComposer();
    startTurn(p.id, s.id, { text: raw, attachments: atts });
  }

  // ---------- 队列操作 ----------
  function queueEdit(qid) {
    const s = currentSession();
    const idx = s.queue.findIndex(q => q.id === qid);
    if (idx < 0) return;
    const item = s.queue.splice(idx, 1)[0];
    state.draft = L(item.text);
    state.attachments = cloneAtts(item.attachments);
    state.focusComposer = true;
    state.menus = { mode: false, model: false };
    render();
    showToast(t('queuedEditToast'));
  }
  function queueWithdraw(qid) {
    const s = currentSession();
    const idx = s.queue.findIndex(q => q.id === qid);
    if (idx < 0) return;
    s.queue.splice(idx, 1);
    render();
    showToast(t('queuedWithdrawToast'));
  }
  function queueSendNow(qid) {
    const p = currentProject();
    const s = currentSession();
    const idx = s.queue.findIndex(q => q.id === qid);
    if (idx < 0) return;
    const item = s.queue.splice(idx, 1)[0];
    if (s.busy) {
      if (timers[s.id]) { clearTimeout(timers[s.id]); delete timers[s.id]; }
      s.turnToken = (s.turnToken || 0) + 1;
      s.busy = false;
      s.messages.forEach(m => {
        if (m.role === 'tool' && m.status === 'running') {
          m.status = 'failed';
          m.output = { zh: '已停止（send now）', en: 'Stopped (send now)' };
        }
      });
      s.messages.push({ id: uid(), role: 'system', i18nKey: 'sysInterruptedSendNow' });
    }
    state.autoScroll = true;
    startTurn(p.id, s.id, { text: item.text, attachments: item.attachments || [] }, { delay: 7000 });
    showToast(t('queuedSendNowToast'));
  }

  // ---------- 权限 / 计划 / 问答 ----------
  function findMessage(pid, sid, msgId) {
    const s = getSession(pid, sid);
    return s ? s.messages.find(m => m.id === msgId) : null;
  }
  function decidePermission(msgId, decision) {
    const p = currentProject();
    const m = findMessage(p.id, state.sessionId, msgId);
    if (!m || m.role !== 'permission' || m.status !== 'pending') return;
    m.status = decision; // allowed | always | denied
    if (decision === 'always') {
      const rule = m.suggestion || (m.tool + '(...)');
      if (!p.rules.includes(rule)) p.rules.push(rule);
      showToast(t('permRuleAdded', { rule }));
    } else if (decision === 'allowed') {
      showToast(t('permAllowed'));
    } else {
      showToast(t('permDenied'));
    }
    render();
  }
  function approvePlan(msgId) {
    const p = currentProject();
    const s = currentSession();
    const m = findMessage(p.id, s.id, msgId);
    if (!m || m.role !== 'plan' || m.status !== 'pending') return;
    m.status = 'approved';
    s.mode = 'manual';
    s.messages.push({ id: uid(), role: 'system', i18nKey: 'sysModeSynced' });
    state.autoScroll = true;
    render();
    showToast(t('planApprovedToast'));
  }
  function submitPlanReject(msgId) {
    const p = currentProject();
    const s = currentSession();
    const m = findMessage(p.id, s.id, msgId);
    if (!m || m.role !== 'plan' || m.status !== 'pending') return;
    const ta = document.getElementById('plan-feedback');
    const fb = ta ? ta.value.trim() : (state.planFeedback[msgId] || '').trim();
    if (!fb) return;
    m.status = 'rejected';
    m.feedback = fb;
    delete state.planRejecting[msgId];
    delete state.planFeedback[msgId];
    s.messages.push({
      id: uid(), role: 'assistant',
      text: {
        zh: `（mock）已收到计划反馈，我会按意见调整后重新提交计划：${fb}`,
        en: `(mock) Plan feedback received; I’ll revise and resubmit the plan: ${fb}`
      }
    });
    state.autoScroll = true;
    render();
    showToast(t('planRejectedToast'));
  }
  function submitAsk(msgId) {
    const p = currentProject();
    const s = currentSession();
    const m = findMessage(p.id, s.id, msgId);
    if (!m || m.role !== 'ask' || m.status !== 'pending') return;
    const draft = state.askDrafts[msgId] || {};
    const answers = {};
    for (let qi = 0; qi < m.questions.length; qi++) {
      const q = m.questions[qi];
      const picks = draft[qi] || {};
      const labels = q.options.map((o, oi) => picks[oi] ? L(o.label) : null).filter(Boolean);
      if (!labels.length) { showToast(t('askNeedAll')); return; }
      answers[L(q.question)] = labels.join(', ');
    }
    m.answers = answers;
    m.status = 'answered';
    s.messages.push({
      id: uid(), role: 'assistant',
      text: {
        zh: '（mock）已记录你的选择，将按该偏好继续配置导出模块。',
        en: '(mock) Choices recorded; continuing the export setup with those preferences.'
      }
    });
    state.autoScroll = true;
    render();
    showToast(t('askSubmittedToast'));
  }

  // ---------- 会话 / 项目操作 ----------
  function cleanupEmptySession() {
    const p = currentProject();
    const s = currentSession();
    if (!p || !s) return false;
    if ((!s.messages || s.messages.length === 0) && !s.busy && (!s.queue || s.queue.length === 0) && p.sessions.length > 1) {
      p.sessions = p.sessions.filter(x => x.id !== s.id);
      return true;
    }
    return false;
  }
  function switchSession(pid, sid) {
    const p = getProject(pid);
    if (!p) return;
    if (pid === state.projectId && sid === state.sessionId) return;
    let discarded = false;
    if (pid === state.projectId) discarded = cleanupEmptySession();
    state.projectId = pid;
    state.sessionId = sid;
    state.activeTab = 'chat';
    state.previewPath = null;
    state.menus = { mode: false, model: false };
    render();
    if (discarded) showToast(t('emptySessionDiscarded'));
  }
  function switchProject(pid) {
    const p = getProject(pid);
    if (!p) return;
    if (pid === state.projectId) return;
    const discarded = cleanupEmptySession();
    state.projectId = pid;
    if (!p.sessions.length) {
      p.sessions.push(newSessionObj());
    }
    state.sessionId = p.sessions[0].id;
    state.activeTab = 'chat';
    state.previewPath = null;
    state.menus = { mode: false, model: false };
    render();
    if (discarded) showToast(t('emptySessionDiscarded'));
  }
  function newSessionObj() {
    return {
      id: uid(),
      titleKey: 'newSessionTitle',
      updated: nowHM(),
      mode: 'manual',
      model: 'default',
      queue: [],
      busy: false,
      turnToken: 0,
      messages: []
    };
  }
  function createSession() {
    const discarded = cleanupEmptySession();
    const p = currentProject();
    const s = newSessionObj();
    p.sessions.unshift(s);
    state.sessionId = s.id;
    state.activeTab = 'chat';
    state.previewPath = null;
    state.menus = { mode: false, model: false };
    state.focusComposer = true;
    render();
    if (discarded) showToast(t('emptySessionDiscarded'));
  }
  function renameCurrentSession() {
    const s = currentSession();
    if (!s) return;
    state.modal = { type: 'rename' };
    state.menus = { mode: false, model: false };
    render();
  }
  function applyRename() {
    const input = document.getElementById('rename-input');
    const v = input ? input.value.trim() : '';
    if (!v) return;
    const s = currentSession();
    s.titleKey = null;
    s.title = v;
    state.modal = null;
    render();
    showToast(t('sessionRenamed'));
  }
  function addProject() {
    const nameEl = document.getElementById('np-name');
    const pathEl = document.getElementById('np-path');
    const gitEl = document.getElementById('np-git');
    const name = (nameEl && nameEl.value.trim()) || 'new-project';
    const path = (pathEl && pathEl.value.trim()) || 'E:\\work\\new-project';
    const isGit = !!(gitEl && gitEl.checked);
    const p = {
      id: uid(),
      name,
      path,
      isGit,
      branch: isGit ? 'main' : '',
      rules: [],
      tree: [],
      files: {},
      diffs: [],
      sessions: [newSessionObj()]
    };
    cleanupEmptySession();
    state.projects.push(p);
    state.projectId = p.id;
    state.sessionId = p.sessions[0].id;
    state.activeTab = 'chat';
    state.previewPath = null;
    state.modal = null;
    state.menus = { mode: false, model: false };
    render();
    showToast(t('projectAdded'));
  }

  // ---------- 文件附件 ----------
  function addFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    files.forEach(f => {
      state.attachments.push({ name: f.name || 'file', kind: /^image\//.test(f.type || '') ? 'image' : 'file' });
    });
    render();
  }

  // ---------- 自动补全（斜杠 / @ 文件） ----------
  function computeAutocomplete() {
    const draft = state.draft;
    let items = [];
    const slashMatch = /^\/([\w-]*)$/.exec(draft);
    if (slashMatch) {
      items = PV.slashCommands
        .filter(c => c.cmd.slice(1).startsWith(slashMatch[1]))
        .map(c => ({ type: 'slash', value: c.cmd, label: c.cmd, desc: t(c.descKey) }));
    } else {
      const mention = /(?:^|\s)@([\w./-]*)$/.exec(draft);
      if (mention) {
        const q = mention[1].toLowerCase();
        const p = currentProject();
        items = Object.keys((p && p.files) || {})
          .filter(path => path.toLowerCase().includes(q))
          .slice(0, 8)
          .map(path => ({ type: 'file', value: path, label: '@' + path, desc: '' }));
      }
    }
    state.acItems = items;
  }

  function updateAutocomplete() {
    computeAutocomplete();
    const pop = document.getElementById('ac-popup');
    if (!pop) return;
    if (!state.acItems.length) {
      pop.innerHTML = '';
      pop.classList.remove('show');
      return;
    }
    const title = state.acItems[0].type === 'slash' ? t('tabChat') + ' / ' : '@';
    pop.innerHTML = state.acItems.map((it, i) =>
      `<button type="button" class="ac-item" data-action="ac-pick" data-ac-index="${i}">
        <span class="ac-label">${esc(it.label)}</span>
        ${it.desc ? `<span class="ac-desc">${esc(it.desc)}</span>` : ''}
      </button>`
    ).join('');
    pop.classList.add('show');
    pop.dataset.kind = title;
  }

  function applyAcItem(item) {
    if (!item) return;
    if (item.type === 'slash') {
      state.draft = item.value + ' ';
    } else {
      if (/(?:^|\s)@([\w./-]*)$/.test(state.draft)) {
        state.draft = state.draft.replace(/(^|\s)@([\w./-]*)$/, (_, sp) => `${sp}@${item.value} `);
      } else {
        state.draft += (state.draft ? ' ' : '') + '@' + item.value + ' ';
      }
    }
    state.acItems = [];
    state.focusComposer = true;
    render();
  }

  // ============================================================
  // 渲染片段
  // ============================================================
  function globalControlsHTML() {
    return `<div class="global-controls">
      <button type="button" class="ctl-btn ctl-lang" data-action="toggle-lang" title="${esc(t('language'))}">
        ${icon('globe', 15)}<span class="lang-opt ${state.lang === 'zh' ? 'on' : ''}">中</span><i>/</i><span class="lang-opt ${state.lang === 'en' ? 'on' : ''}">EN</span>
      </button>
      <button type="button" class="ctl-btn" data-action="toggle-theme" title="${esc(t('themeToggle'))}">
        ${icon(state.theme === 'dark' ? 'sun' : 'moon', 15)}<span>${esc(state.theme === 'dark' ? t('themeLight') : t('themeDark'))}</span>
      </button>
      <button type="button" class="ctl-btn" data-action="open-settings" title="${esc(t('settings'))}">
        ${icon('sliders', 15)}<span>${esc(t('settings'))}</span>
      </button>
    </div>`;
  }

  function attachmentsInlineHTML(atts, removable) {
    if (!atts || !atts.length) return '';
    return `<div class="att-list">${atts.map((a, i) => `
      <span class="att-chip">
        <span class="att-kind">${esc(a.kind === 'image' ? t('attachmentImage') : t('attachmentFile'))}</span>
        <span class="att-name">${esc(a.name)}</span>
        ${removable ? `<button type="button" class="att-x" data-action="remove-attachment" data-index="${i}" title="${esc(t('removeAttachment'))}">${icon('x', 12)}</button>` : ''}
      </span>`).join('')}</div>`;
  }

  function diffBlockHTML(diff, opts = {}) {
    if (!diff) return '';
    const lines = [];
    diff.hunks.forEach(h => {
      lines.push(`<div class="diff-line hunk"><span class="diff-ln"></span><span class="diff-sign"></span><span class="diff-code">${esc(h.header)}</span></div>`);
      let oldLn = 1, newLn = 1;
      const m = /\+(\d+)/.exec(h.header);
      if (m) { oldLn = Number(m[1]); newLn = Number(m[1]); }
      h.lines.forEach(l => {
        const cls = l.t === '+' ? 'add' : l.t === '-' ? 'del' : 'ctx';
        let ln = '';
        if (l.t === '+') { ln = String(newLn); newLn++; }
        else if (l.t === '-') { ln = String(oldLn); oldLn++; }
        else { ln = String(newLn); oldLn++; newLn++; }
        lines.push(`<div class="diff-line ${cls}"><span class="diff-ln">${ln}</span><span class="diff-sign">${esc(l.t === ' ' ? ' ' : l.t)}</span><span class="diff-code">${esc(l.text)}</span></div>`);
      });
    });
    return `<div class="diff-block ${opts.compact ? 'compact' : ''}">
      <div class="diff-head">
        <span class="diff-file">${icon('file', 13)} ${esc(diff.path)}</span>
        <span class="diff-stat"><span class="diff-add">+${diff.adds}</span> <span class="diff-del">−${diff.dels}</span></span>
      </div>
      <div class="diff-body">${lines.join('')}</div>
    </div>`;
  }

  function toolCardHTML(m) {
    let toolLabel = '';
    let isMcp = false;
    if (String(m.tool).startsWith('mcp__')) {
      isMcp = true;
      toolLabel = 'MCP · ' + String(m.tool).replace(/^mcp__/, '').replace(/__/g, ' / ');
    } else if (m.tool === 'Read') toolLabel = t('toolRead') + ' · Read';
    else if (m.tool === 'Bash') toolLabel = 'Bash';
    else if (m.tool === 'Edit') toolLabel = t('toolEdit') + ' · Edit';
    else if (m.tool === 'Write') toolLabel = t('toolWrite') + ' · Write';
    else toolLabel = m.tool || 'Tool';
    const inputText = typeof m.input === 'string' ? m.input : L(m.input);
    let statusLabel = t('toolDone');
    if (m.status === 'running') statusLabel = t('toolRunning');
    if (m.status === 'failed') statusLabel = t('toolFailed');
    const statusCls = m.status === 'running' ? 'running' : m.status === 'failed' ? 'failed' : 'done';
    const output = m.output ? `<div class="tool-output"><span class="tool-output-label">${esc(t('outputLabel'))}</span><pre>${esc(L(m.output))}</pre></div>` : '';
    return `<div class="tool-card status-${statusCls}">
      <div class="tool-head">
        <span class="tool-badge">${icon(isMcp ? 'cpu' : m.tool === 'Bash' ? 'terminal' : 'code', 13)} ${esc(toolLabel)}</span>
        ${isMcp ? `<span class="mcp-tag">${esc(t('mcpServer'))}</span>` : ''}
        <code class="tool-input">${esc(inputText)}</code>
        <span class="tool-status"><i class="st-dot"></i>${esc(statusLabel)}</span>
      </div>
      <div class="tool-body">
        ${m.diff ? diffBlockHTML(m.diff, { compact: true }) : ''}
        ${output}
      </div>
    </div>`;
  }

  function permissionCardHTML(m) {
    const pending = m.status === 'pending';
    const badge = pending
      ? `<span class="card-badge pending">${esc(t('permTitle'))}</span>`
      : m.status === 'allowed' ? `<span class="card-badge ok">${esc(t('permAllowed'))}</span>`
      : m.status === 'always' ? `<span class="card-badge ok">${esc(t('permAlwaysDone'))}</span>`
      : `<span class="card-badge bad">${esc(t('permDenied'))}</span>`;
    let resolved = '';
    if (!pending) {
      const txt = m.status === 'allowed' ? t('permResultAllowed') : m.status === 'always' ? t('permResultAlways') : t('permResultDenied');
      resolved = `<div class="resolved-row">${icon(m.status === 'denied' ? 'x' : 'check', 14)} <span>${esc(txt)}</span></div>`;
    }
    return `<section class="action-card perm-card ${pending ? 'is-pending' : 'is-resolved'}" data-card="permission">
      <div class="card-head">
        <div>
          <div class="card-kicker">${icon('lock', 13)} ${esc(t('permSubtitle'))}</div>
          <h4 class="card-title">${esc(t('permTitle'))} · ${esc(m.tool)}</h4>
        </div>
        ${badge}
      </div>
      <p class="card-desc">${esc(L(m.description))}</p>
      <code class="command-line">$ ${esc(m.command)}</code>
      ${pending ? `
        <div class="card-actions">
          <button type="button" class="btn primary" data-action="perm-allow" data-msg="${m.id}">${esc(t('permAllow'))}</button>
          <button type="button" class="btn" data-action="perm-always" data-msg="${m.id}">${esc(t('permAlways'))}</button>
          <button type="button" class="btn danger" data-action="perm-deny" data-msg="${m.id}">${esc(t('permDeny'))}</button>
        </div>
        <div class="card-hint">${esc(t('permHint'))}</div>
      ` : resolved}
    </section>`;
  }

  function planCardHTML(m) {
    const pending = m.status === 'pending';
    const rejecting = !!state.planRejecting[m.id];
    const badge = pending
      ? `<span class="card-badge pending">${esc(t('planTitle'))}</span>`
      : m.status === 'approved'
        ? `<span class="card-badge ok">${esc(t('planApprovedBadge'))}</span>`
        : `<span class="card-badge bad">${esc(t('planRejectedBadge'))}</span>`;
    let body = '';
    if (pending) {
      if (rejecting) {
        body = `<div class="feedback-box">
          <label class="feedback-label" for="plan-feedback">${esc(t('planFeedbackLabel'))}</label>
          <textarea id="plan-feedback" class="field-input" rows="3" placeholder="${esc(t('planRejectPlaceholder'))}">${esc(state.planFeedback[m.id] || '')}</textarea>
          <div class="card-actions">
            <button type="button" class="btn danger" data-action="plan-reject-submit" data-msg="${m.id}">${esc(t('planSubmitReject'))}</button>
            <button type="button" class="btn ghost" data-action="plan-reject-cancel" data-msg="${m.id}">${esc(t('cancel'))}</button>
          </div>
        </div>`;
      } else {
        body = `<div class="card-actions">
          <button type="button" class="btn primary" data-action="plan-approve" data-msg="${m.id}">${esc(t('planApprove'))}</button>
          <button type="button" class="btn" data-action="plan-reject-open" data-msg="${m.id}">${esc(t('planReject'))}</button>
        </div>`;
      }
    } else if (m.status === 'rejected' && m.feedback) {
      body = `<div class="plan-feedback-out"><span class="feedback-label">${esc(t('planFeedbackLabel'))}</span> ${esc(m.feedback)}</div>`;
    }
    return `<section class="action-card plan-card ${pending ? 'is-pending' : 'is-resolved'}" data-card="plan">
      <div class="card-head">
        <div>
          <div class="card-kicker">${icon('file', 13)} ${esc(t('planSubtitle'))}</div>
          <h4 class="card-title">${esc(t('planTitle'))} · ExitPlanMode</h4>
        </div>
        ${badge}
      </div>
      <div class="plan-path"><span>${esc(t('planPath'))}</span> <code>${esc(m.planPath)}</code></div>
      <pre class="plan-text">${esc(L(m.text))}</pre>
      ${body}
    </section>`;
  }

  function askCardHTML(m) {
    const pending = m.status === 'pending';
    const badge = pending ? `<span class="card-badge pending">${esc(t('askTitle'))}</span>` : `<span class="card-badge ok">${esc(t('askAnsweredBadge'))}</span>`;
    const draft = state.askDrafts[m.id] || {};
    const qHTML = m.questions.map((q, qi) => {
      const qDraft = draft[qi] || {};
      const opts = q.options.map((o, oi) => {
        const checked = !!qDraft[oi];
        const type = q.multiSelect ? 'checkbox' : 'radio';
        const name = `ask-${m.id}-q${qi}`;
        return `<label class="ask-opt ${checked ? 'is-checked' : ''}">
          <input type="${type}" name="${name}" ${checked ? 'checked' : ''} ${pending ? '' : 'disabled'}
            data-ask-msg="${m.id}" data-ask-q="${qi}" data-ask-opt="${oi}" data-ask-multi="${q.multiSelect ? '1' : '0'}">
          <span class="ask-opt-main">
            <span class="ask-opt-label">${esc(L(o.label))}</span>
            <span class="ask-opt-desc">${esc(L(o.description))}</span>
          </span>
        </label>`;
      }).join('');
      return `<div class="ask-q">
        <div class="ask-q-head">
          <span class="ask-q-header">${esc(L(q.header))}</span>
          <span class="ask-type">${esc(q.multiSelect ? t('askMulti') : t('askSingle'))}</span>
        </div>
        <div class="ask-q-text">${esc(L(q.question))}</div>
        <div class="ask-options">${opts}</div>
      </div>`;
    }).join('');
    let footer = '';
    if (pending) {
      footer = `<div class="card-actions"><button type="button" class="btn primary" data-action="ask-submit" data-msg="${m.id}">${esc(t('askSubmit'))}</button></div>`;
    } else {
      const lines = Object.entries(m.answers || {}).map(([k, v]) =>
        `<div class="ask-answer"><span class="ask-answer-q">"${esc(k)}"</span> = <span class="ask-answer-a">"${esc(v)}"</span></div>`
      ).join('');
      footer = `<div class="ask-answers-out"><div class="ask-result-prefix">${esc(t('askResultPrefix'))}</div>${lines}</div>`;
    }
    return `<section class="action-card ask-card ${pending ? 'is-pending' : 'is-resolved'}" data-card="ask">
      <div class="card-head">
        <div>
          <div class="card-kicker">${icon('chat', 13)} ${esc(t('askSubtitle'))}</div>
          <h4 class="card-title">${esc(t('askTitle'))} · AskUserQuestion</h4>
        </div>
        ${badge}
      </div>
      <div class="ask-questions">${qHTML}</div>
      ${footer}
    </section>`;
  }

  function contextCardHTML() {
    const rows = t('cmdContextRows') || [];
    return `<section class="action-card context-card">
      <div class="card-head"><div><div class="card-kicker">/context</div><h4 class="card-title">${esc(t('cmdContextTitle'))}</h4></div></div>
      <div class="context-table">${(Array.isArray(rows) ? rows : []).map(r => `<div class="context-row"><span>${esc(r[0])}</span><span>${esc(r[1])}</span></div>`).join('')}</div>
    </section>`;
  }

  function roleBodyHTML(m) {
    if (m.role === 'user') {
      return `<div class="msg-text">${esc(L(m.text))}</div>${attachmentsInlineHTML(m.attachments, false)}`;
    }
    if (m.role === 'assistant') {
      return `<div class="msg-text">${esc(L(m.text))}</div>`;
    }
    if (m.role === 'thinking') {
      return `<details class="thinking"><summary>${icon('cpu', 13)} <span>${esc(t('roleThinking'))}</span><span class="think-toggle">${esc(t('thinkingToggle'))}</span></summary><div class="msg-text">${esc(L(m.text))}</div></details>`;
    }
    if (m.role === 'tool') return toolCardHTML(m);
    if (m.role === 'permission') return permissionCardHTML(m);
    if (m.role === 'plan') return planCardHTML(m);
    if (m.role === 'ask') return askCardHTML(m);
    if (m.role === 'context') return contextCardHTML();
    if (m.role === 'system') return `<div class="sys-line"><span>${esc(t(m.i18nKey))}</span></div>`;
    return '';
  }

  function streamHTML() {
    const s = currentSession();
    if (!s) return '';
    if (!s.messages.length) {
      return `<div class="empty-chat">${icon('chat', 26)}<p>${esc(t('noSessionHint'))}</p></div>`;
    }
    const entries = s.messages.map(m => {
      if (m.role === 'user') {
        return `<div class="bubble-row from-user"><div class="bubble bubble-user">${roleBodyHTML(m)}</div></div>`;
      }
      if (m.role === 'assistant') {
        return `<div class="bubble-row from-assistant"><div class="bubble-avatar">${icon('cpu', 14)}</div><div class="bubble bubble-assistant">${roleBodyHTML(m)}</div></div>`;
      }
      if (m.role === 'system') {
        return roleBodyHTML(m);
      }
      if (m.role === 'thinking' || m.role === 'tool' || m.role === 'permission' || m.role === 'plan' || m.role === 'ask' || m.role === 'context') {
        return `<div class="bubble-row from-assistant aux"><div class="bubble-avatar">${icon(m.role === 'thinking' ? 'cpu' : m.role === 'tool' ? 'code' : m.role === 'permission' ? 'lock' : m.role === 'plan' ? 'file' : 'chat', 14)}</div><div class="bubble bubble-aux">${roleBodyHTML(m)}</div></div>`;
      }
      return `<div class="bubble-row from-assistant"><div class="bubble bubble-assistant">${roleBodyHTML(m)}</div></div>`;
    }).join('');
    return `<div class="stream stream-c">${entries}</div>`;
  }

  function queueHTML() {
    const s = currentSession();
    if (!s || !s.queue.length) return '';
    const items = s.queue.map(q => `<div class="queue-item">
      <div class="queue-text">
        <span class="queue-mark">${icon('chevronRight', 12)}</span>
        <span>${esc(L(q.text))}</span>
      </div>
      <div class="queue-actions">
        <button type="button" class="q-act" data-action="queue-edit" data-qid="${q.id}">${icon('pencil', 12)} ${esc(t('editQueued'))}</button>
        <button type="button" class="q-act" data-action="queue-sendnow" data-qid="${q.id}">${icon('send', 12)} ${esc(t('sendNow'))}</button>
        <button type="button" class="q-act danger" data-action="queue-withdraw" data-qid="${q.id}">${icon('x', 12)} ${esc(t('withdraw'))}</button>
      </div>
    </div>`).join('');
    return `<div class="queue">
      <div class="queue-head">
        <span class="queue-title">${icon('chevronUp', 13)} ${esc(t('queuedTitle'))} <b>${s.queue.length}</b></span>
        <span class="queue-hint">${esc(t('queuedHint'))}</span>
      </div>
      <div class="queue-list">${items}</div>
    </div>`;
  }

  function modeMenuHTML() {
    const s = currentSession();
    return `<div class="menu-panel mode-menu" data-menu="mode">
      <div class="menu-title">${esc(t('modeLabel'))} · set_permission_mode</div>
      ${PV.modes.map(m => `<button type="button" class="menu-item ${s.mode === m.id ? 'active' : ''}" data-action="mode-select" data-mode="${m.id}">
        <span class="mode-dot mode-${m.id}"></span>
        <span class="menu-item-main">
          <span class="menu-item-label">${esc(L(m.label))} <em>${esc(L(m.hint))}</em></span>
          <span class="menu-desc">${esc(L(m.desc))}</span>
        </span>
        ${s.mode === m.id ? `<span class="menu-check">${icon('check', 14)}</span>` : ''}
      </button>`).join('')}
    </div>`;
  }

  function modelMenuHTML() {
    const s = currentSession();
    const unavailable = PV.unavailableModels || [];
    const rows = PV.models.map(mod => {
      const active = s.model === mod.value;
      return `<button type="button" class="menu-item ${active ? 'active' : ''}" data-action="model-select" data-model="${esc(mod.value)}">
        <span class="menu-item-main">
          <span class="menu-item-label">${esc(mod.displayName || mod.value)}</span>
          <span class="menu-desc">${esc(mod.description || mod.resolvedModel || '')}</span>
        </span>
        ${active ? `<span class="menu-check">${icon('check', 14)}</span>` : ''}
      </button>`;
    }).join('');
    const unavailRows = unavailable.map(mod => `<div class="menu-item is-unavailable" aria-disabled="true">
        <span class="menu-item-main">
          <span class="menu-item-label">${esc(mod.displayName || mod.value)}</span>
          <span class="menu-desc">${esc(mod.description || mod.resolvedModel || '')}</span>
        </span>
        <span class="menu-check" title="${esc(t('modelUnavailable'))}">${icon('lock', 13)}</span>
      </div>`).join('');
    const hasAny = PV.models.length > 0 || unavailable.length > 0;
    return `<div class="menu-panel model-menu" data-menu="model">
      <div class="menu-title">${esc(t('modelLabel'))} <em>${esc(t('modelMenuHint'))}</em></div>
      ${hasAny ? rows + unavailRows : `<div class="menu-empty">${esc(t('modelEmpty'))}</div>`}
    </div>`;
  }

  function composerHTML() {
    const s = currentSession();
    const busy = !!(s && s.busy);
    const mode = modeDef(s ? s.mode : 'manual');
    const modeLabel = L(mode.label);
    const modelLabel = s ? modelDisplay(s.model) : '';
    const attachments = attachmentsInlineHTML(state.attachments, true);
    return `<div class="composer" data-composer>
      ${attachments ? `<div class="composer-atts">${attachments}</div>` : ''}
      <div class="composer-box">
        <div id="ac-popup" class="ac-popup" role="listbox"></div>
        <textarea id="composer-input" class="composer-input" rows="2"
          placeholder="${esc(busy ? t('placeholderBusy') : t('placeholderIdle'))}"
          spellcheck="false" autocomplete="off">${esc(state.draft)}</textarea>
        <input id="file-input" type="file" multiple hidden>
        <div class="composer-foot">
          <div class="composer-left">
            <button type="button" class="icon-btn attach-btn" data-action="attach" title="${esc(t('attachTip'))}">
              ${icon('paperclip', 15)}<span class="btn-text">${esc(t('attach'))}</span>
            </button>
            <div class="menu-wrap" data-menu-wrap="mode">
              <button type="button" class="chip-btn mode-chip mode-${esc(s ? s.mode : 'manual')} ${state.menus.mode ? 'open' : ''}" data-action="mode-toggle" title="${esc(L(mode.desc))}">
                <span class="mode-dot mode-${esc(s ? s.mode : 'manual')}"></span>
                <span class="chip-label">${esc(modeLabel)}</span>
                ${icon('chevronDown', 12, 'chip-caret')}
              </button>
              ${state.menus.mode ? modeMenuHTML() : ''}
            </div>
          </div>
          <div class="composer-right">
            <div class="menu-wrap" data-menu-wrap="model">
              <button type="button" class="chip-btn model-chip ${state.menus.model ? 'open' : ''}" data-action="model-toggle" title="${esc(modelLabel)}">
                ${icon('cpu', 14)}
                <span class="chip-label">${esc(modelLabel)}</span>
                ${icon('chevronDown', 12, 'chip-caret')}
              </button>
              ${state.menus.model ? modelMenuHTML() : ''}
            </div>
            <button type="button" class="send-btn ${busy ? 'is-stop' : ''}" data-action="primary">
              ${icon(busy ? 'stop' : 'send', 15)}
              <span>${esc(busy ? t('stop') : t('send'))}</span>
            </button>
          </div>
        </div>
      </div>
    </div>`;
  }

  function busyBannerHTML() {
    const s = currentSession();
    if (!s || !s.busy) return '';
    return `<div class="busy-banner"><span class="spin"></span><span>${esc(busyHintText(s))}</span></div>`;
  }

  // ---------- 右侧：文件 / diff / 终端 ----------
  function renderTree(nodes, basePrefix, project) {
    if (!nodes || !nodes.length) return `<div class="empty-note">${esc(t('pickFileHint'))}</div>`;
    return nodes.map(n => {
      if (n.type === 'dir') {
        const p = basePrefix ? basePrefix + '/' + n.name : n.name;
        const key = project.id + ':' + p;
        const open = state.expanded.has(key);
        return `<div class="tree-node">
          <button type="button" class="tree-folder" data-action="toggle-folder" data-key="${esc(key)}">
            ${icon(open ? 'chevronDown' : 'chevronRight', 12)}${icon('folder', 14)}<span class="tree-name">${esc(n.name)}</span>
          </button>
          ${open ? `<div class="tree-children">${renderTree(n.children, p, project)}</div>` : ''}
        </div>`;
      }
      return `<div class="tree-node">
        <button type="button" class="tree-file ${state.previewPath === n.path ? 'active' : ''}" data-action="open-file" data-path="${esc(n.path)}">
          ${icon('file', 14)}<span class="tree-name">${esc(n.name)}</span>
        </button>
      </div>`;
    }).join('');
  }

  function previewHTML(project) {
    const lines = project.files && project.files[state.previewPath];
    if (lines == null) return '';
    return `<div class="file-preview">
      <div class="preview-head">
        <button type="button" class="back-btn" data-action="close-preview">${icon('arrowLeft', 13)} ${esc(t('back'))}</button>
        <span class="preview-path">${esc(state.previewPath)}</span>
        <span class="ro-badge">${icon('lock', 11)} ${esc(t('previewTitle'))}</span>
      </div>
      <pre class="code-view">${lines.map((ln, i) => `<span class="code-line"><span class="code-ln">${i + 1}</span><span class="code-txt">${esc(ln)}</span></span>`).join('')}</pre>
    </div>`;
  }

  function filesPaneHTML(project) {
    if (state.previewPath) return previewHTML(project);
    return `<div class="tree">${renderTree(project.tree || [], '', project)}</div>
      <div class="pane-hint">${icon('lock', 12)} ${esc(t('pickFileHint'))}</div>`;
  }

  function diffPaneHTML(project) {
    const diffs = project.diffs || [];
    const note = project.isGit ? t('gitDiffNote') : t('nonGitDiffNote');
    if (!diffs.length) {
      return `<div class="diff-note">${icon('file', 13)} <span>${esc(note)}</span></div><div class="empty-note">${esc(t('diffEmpty'))}</div>`;
    }
    let sel = state.diffSel[project.id];
    if (!diffs.some(d => d.path === sel)) sel = diffs[0].path;
    const active = diffs.find(d => d.path === sel) || diffs[0];
    const picker = diffs.map(d => `<button type="button" class="diff-file-btn ${d.path === active.path ? 'active' : ''}" data-action="select-diff" data-path="${esc(d.path)}">
      <span class="diff-file-name">${esc(d.path)}</span>
      <span class="diff-stat"><span class="diff-add">+${d.adds}</span> <span class="diff-del">−${d.dels}</span></span>
    </button>`).join('');
    return `<div class="diff-note ${project.isGit ? '' : 'warn'}">${icon('file', 13)} <span>${esc(note)}</span></div>
      <div class="diff-picker">${picker}</div>
      ${diffBlockHTML(active)}`;
  }

  function renderTerminal(project, session) {
    const sid = session.id;
    if (!state.termLogs[sid]) {
      const welcome = t('terminalWelcome');
      state.termLogs[sid] = (Array.isArray(welcome) ? welcome : []).map(line => ({
        cls: 'dim',
        text: String(line).replace('{path}', project.path)
      }));
    }
    const lines = state.termLogs[sid].map(l => `<div class="term-line ${l.cls || ''}">${esc(l.text)}</div>`).join('');
    return `<div class="term-wrap">
      <div class="term-note">${icon('alert', 14)} <span>${esc(t('escapeHatchNote'))}</span></div>
      <div class="term" id="term-panel">
        <div class="term-head"><span class="term-dots"><i></i><i></i><i></i></span><span class="term-title">claude — interactive TUI (escape hatch)</span></div>
        <div class="term-body" id="term-lines">${lines}</div>
        <div class="term-input-row"><span class="term-prompt">›</span>
          <input id="terminal-input" class="term-input" type="text" placeholder="${esc(t('terminalPlaceholder'))}" autocomplete="off" spellcheck="false">
        </div>
      </div>
    </div>`;
  }

  function terminalSubmit() {
    const input = document.getElementById('terminal-input');
    const out = document.getElementById('term-lines');
    if (!input || !out) return;
    const text = input.value.trim();
    if (!text) return;
    const s = currentSession();
    const log = state.termLogs[s.id] || [];
    const l1 = { cls: 'user', text: '› ' + text };
    const l2 = { cls: 'accent', text: t('terminalMockReply', { text }) };
    log.push(l1, l2);
    state.termLogs[s.id] = log;
    const d1 = document.createElement('div');
    d1.className = 'term-line user';
    d1.textContent = l1.text;
    const d2 = document.createElement('div');
    d2.className = 'term-line accent';
    d2.textContent = l2.text;
    out.appendChild(d1);
    out.appendChild(d2);
    out.scrollTop = out.scrollHeight;
    input.value = '';
    input.focus();
  }

  // ---------- 列表片段 ----------
  function projectListHTML() {
    return state.projects.map(p => {
      const active = p.id === state.projectId;
      const busyCount = p.sessions.filter(s => s.busy).length;
      return `<button type="button" class="proj-item ${active ? 'active' : ''}" data-action="switch-project" data-project="${p.id}">
        <span class="proj-icon">${icon(active ? 'folder' : 'folder', 15)}</span>
        <span class="proj-main">
          <span class="proj-name">${esc(p.name)}</span>
          <span class="proj-path">${esc(p.path)}</span>
        </span>
        <span class="proj-side">
          ${busyCount ? `<span class="busy-dot" title="${esc(t('running'))}"></span>` : ''}
          <span class="proj-tag">${p.isGit ? 'git' : 'local'}</span>
        </span>
      </button>`;
    }).join('');
  }

  function sessionListHTML() {
    const p = currentProject();
    return p.sessions.map(s => {
      const active = s.id === state.sessionId;
      return `<div class="session-item ${active ? 'active' : ''} ${s.busy ? 'busy' : ''}">
        <button type="button" class="session-main" data-action="switch-session" data-session="${s.id}">
          <span class="session-title">${esc(titleOf(s))}</span>
          <span class="session-meta">
            ${s.busy ? `<span class="session-busy"><span class="spin tiny"></span>${esc(t('running'))}</span>` : ''}
            ${s.queue && s.queue.length ? `<span class="session-q">${s.queue.length}</span>` : ''}
            <span class="session-time">${esc(s.updated || '')}</span>
          </span>
        </button>
        ${active ? `<button type="button" class="session-rename" data-action="rename-session" title="${esc(t('rename'))}">${icon('pencil', 13)}</button>` : ''}
      </div>`;
    }).join('');
  }

  function centerTabsHTML() {
    return `<div class="center-tabs">
      <button type="button" class="center-tab ${state.activeTab === 'chat' ? 'active' : ''}" data-action="center-tab" data-tab="chat">${icon('chat', 14)}<span>${esc(t('tabChat'))}</span></button>
      <button type="button" class="center-tab ${state.activeTab === 'terminal' ? 'active' : ''}" data-action="center-tab" data-tab="terminal">${icon('terminal', 14)}<span>${esc(t('tabTerminal'))}</span></button>
    </div>`;
  }

  function rightTabsHTML() {
    return `<div class="right-tabs">
      <button type="button" class="right-tab ${state.rightTab === 'files' ? 'active' : ''}" data-action="right-tab" data-tab="files">${icon('folder', 14)}<span>${esc(t('tabFiles'))}</span></button>
      <button type="button" class="right-tab ${state.rightTab === 'changes' ? 'active' : ''}" data-action="right-tab" data-tab="changes">${icon('code', 14)}<span>${esc(t('tabChanges'))}</span></button>
    </div>`;
  }

  function modalHTML() {
    if (!state.modal) return '';
    const p = currentProject();
    const type = state.modal.type;
    if (type === 'settings') {
      const rules = p.rules.length
        ? p.rules.map((r, i) => `<div class="rule-row"><code class="rule-code">${esc(r)}</code><button type="button" class="btn small danger ghost" data-action="delete-rule" data-index="${i}">${icon('trash', 13)} ${esc(t('deleteRule'))}</button></div>`).join('')
        : `<div class="empty-note">${esc(t('noRules'))}</div>`;
      return `<div class="modal-overlay" data-action="modal-overlay">
        <div class="modal modal-settings" role="dialog" aria-modal="true">
          <div class="modal-head"><h3 class="modal-title">${esc(t('settingsTitle'))} · ${esc(p.name)}</h3>
            <button type="button" class="modal-x" data-action="modal-close" title="${esc(t('close'))}">${icon('x', 16)}</button></div>
          <div class="modal-body">
            <div class="settings-block">
              <div class="settings-label">${icon('cpu', 14)} ${esc(t('claudeDetection'))} <span class="ok-pill">${icon('check', 11)} ${esc(t('claudeFound'))}</span></div>
              <div class="kv"><span>${esc(t('claudeVersion'))}</span><code>${esc(PV.claudeInfo.version)}</code></div>
              <div class="kv"><span>${esc(t('claudePath'))}</span><code class="break">${esc(PV.claudeInfo.path)}</code></div>
            </div>
            <div class="settings-block">
              <div class="settings-label">${icon('lock', 14)} ${esc(t('permissionRules'))}</div>
              <div class="rules-list">${rules}</div>
              <p class="settings-hint">${esc(t('projectSettingsHint'))}</p>
            </div>
          </div>
          <div class="modal-foot">
            <button type="button" class="btn danger" data-action="reset-demo">${icon('refresh', 13)} ${esc(t('resetDemo'))}</button>
            <button type="button" class="btn primary" data-action="modal-close">${esc(t('close'))}</button>
          </div>
        </div>
      </div>`;
    }
    if (type === 'rename') {
      const s = currentSession();
      const val = titleOf(s);
      return `<div class="modal-overlay" data-action="modal-overlay">
        <div class="modal modal-small" role="dialog" aria-modal="true">
          <div class="modal-head"><h3 class="modal-title">${esc(t('renameTitle'))}</h3>
            <button type="button" class="modal-x" data-action="modal-close">${icon('x', 16)}</button></div>
          <div class="modal-body">
            <label class="field"><span class="field-label">${esc(state.lang === 'zh' ? '会话标题' : 'Session title')}</span>
              <input id="rename-input" class="field-input" type="text" value="${esc(val)}" maxlength="60"></label>
          </div>
          <div class="modal-foot">
            <button type="button" class="btn ghost" data-action="modal-close">${esc(t('cancel'))}</button>
            <button type="button" class="btn primary" data-action="save-rename">${esc(t('save'))}</button>
          </div>
        </div>
      </div>`;
    }
    if (type === 'addProject') {
      return `<div class="modal-overlay" data-action="modal-overlay">
        <div class="modal modal-small" role="dialog" aria-modal="true">
          <div class="modal-head"><h3 class="modal-title">${esc(t('addProjectTitle'))}</h3>
            <button type="button" class="modal-x" data-action="modal-close">${icon('x', 16)}</button></div>
          <div class="modal-body">
            <label class="field"><span class="field-label">${esc(t('projectName'))}</span>
              <input id="np-name" class="field-input" type="text" placeholder="my-project" value=""></label>
            <label class="field"><span class="field-label">${esc(t('projectPath'))}</span>
              <input id="np-path" class="field-input" type="text" placeholder="E:\\work\\my-project" value=""></label>
            <label class="field check-field"><input id="np-git" type="checkbox" checked><span>${esc(t('isGit'))}</span></label>
          </div>
          <div class="modal-foot">
            <button type="button" class="btn ghost" data-action="modal-close">${esc(t('cancel'))}</button>
            <button type="button" class="btn primary" data-action="save-add-project">${esc(t('add'))}</button>
          </div>
        </div>
      </div>`;
    }
    return '';
  }

  function overlaysHTML() {
    return `${modalHTML()}
      <div id="drop-overlay" class="drop-overlay"><div class="drop-card">${icon('paperclip', 22)}<span>${esc(t('dropHint'))}</span></div></div>
      <div id="toast" class="toast ${state.toast ? 'show' : ''}">${esc(state.toast || '')}</div>`;
  }

  // ============================================================
  // 原型 C · 苔藓笔记（Field Notes）
  // ============================================================
  function renderVariantC() {
    const p = currentProject();
    const s = currentSession();
    const centerBody = state.activeTab === 'terminal'
      ? renderTerminal(p, s)
      : `<div class="c-scroll" id="msg-scroll">${busyBannerHTML()}${streamHTML()}</div>
         <div class="c-dock">${queueHTML()}${composerHTML()}</div>`;
    const rightBody = state.rightTab === 'files' ? filesPaneHTML(p) : diffPaneHTML(p);
    return `<div class="v-c">
      <aside class="c-rail">
        <div class="c-brand">
          <span class="c-logo">${icon('chat', 18)}</span>
          <div class="c-brand-text"><strong>Claude Code GUI</strong><span>${esc(t('prototypeTag'))}</span></div>
        </div>
        <section class="c-rail-section">
          <div class="c-rail-head"><h2>${esc(t('projects'))}</h2>
            <button type="button" class="c-rail-add" data-action="open-add-project" title="${esc(t('openFolder'))}">${icon('plus', 14)}</button></div>
          <div class="proj-list">${projectListHTML()}</div>
        </section>
        <section class="c-rail-section c-sessions-section">
          <div class="c-rail-head"><h2>${esc(t('sessions'))}</h2>
            <button type="button" class="c-rail-add" data-action="new-session" title="${esc(t('newSession'))}">${icon('plus', 14)}</button></div>
          <div class="session-list">${sessionListHTML()}</div>
        </section>
        <div class="c-rail-foot">
          <span class="c-cli-pill"><i class="live-dot"></i>${esc(t('cliBadge'))}</span>
          <p>${esc(t('claudeProxyNote'))}</p>
        </div>
      </aside>
      <main class="c-main">
        <header class="c-top">
          <div class="c-breadcrumb">
            <span class="c-project-name">${icon('folder', 14)} ${esc(p.name)}</span>
            ${p.branch ? `<span class="c-branch">⎇ ${esc(p.branch)}</span>` : `<span class="c-branch local">local</span>`}
            <span class="c-saved">${icon('check', 12)} ${esc(t('savedAt'))} · ${esc(s.updated || '')}</span>
          </div>
          ${globalControlsHTML()}
        </header>
        <div class="c-session-bar">
          <div class="c-title-wrap">
            <h1 class="session-h1">${esc(titleOf(s))}</h1>
            <div class="c-title-meta"><span class="meta-mode mode-${esc(s.mode)}">${esc(L(modeDef(s.mode).label))}</span><span class="meta-model">${esc(modelDisplay(s.model))}</span></div>
          </div>
          ${centerTabsHTML()}
        </div>
        ${centerBody}
      </main>
      <aside class="c-drawer">
        <div class="c-drawer-head">
          ${rightTabsHTML()}
          <span class="ro-badge">${icon('lock', 11)} read-only</span>
        </div>
        <div class="c-drawer-body">${rightBody}</div>
      </aside>
      ${overlaysHTML()}
    </div>`;
  }

  // ============================================================
  // 主渲染
  // ============================================================
  function render() {
    const prevScrollEl = document.querySelector('#msg-scroll');
    const prevScroll = prevScrollEl ? prevScrollEl.scrollTop : null;
    appEl.innerHTML = renderVariantC();
    document.body.dataset.theme = state.theme;
    document.body.dataset.lang = state.lang;
    document.documentElement.style.colorScheme = state.theme === 'dark' ? 'dark' : 'light';
    // 滚动位置恢复
    const scrollEl = document.querySelector('#msg-scroll');
    if (scrollEl) {
      if (state.autoScroll) {
        scrollEl.scrollTop = scrollEl.scrollHeight;
        state.autoScroll = false;
      } else if (prevScroll !== null) {
        scrollEl.scrollTop = prevScroll;
      }
    }
    // 恢复焦点 / 更新自动补全
    const modalInput = document.querySelector('.modal input.field-input');
    if (state.modal && modalInput) {
      setTimeout(() => { try { modalInput.focus(); modalInput.select && modalInput.select(); } catch (_) {} }, 0);
      state.focusComposer = false;
    } else if (state.focusComposer) {
      const ci = document.getElementById('composer-input');
      if (ci) {
        setTimeout(() => {
          try { ci.focus(); ci.setSelectionRange(ci.value.length, ci.value.length); } catch (_) {}
        }, 0);
      }
      state.focusComposer = false;
    }
    updateAutocomplete();
    const termOut = document.getElementById('term-lines');
    if (termOut) termOut.scrollTop = termOut.scrollHeight;
  }

  // ============================================================
  // 事件绑定
  // ============================================================
  document.addEventListener('click', (e) => {
    if (e.target.closest && e.target.closest('.modal-overlay') === e.target) {
      state.modal = null;
      render();
      return;
    }
    const el = e.target.closest && e.target.closest('[data-action]');
    if (!el) {
      if ((state.menus.mode || state.menus.model) && !(e.target.closest && e.target.closest('.menu-wrap'))) {
        state.menus = { mode: false, model: false };
        render();
      }
      return;
    }
    const action = el.dataset.action;
    const s = currentSession();
    const p = currentProject();
    switch (action) {
      case 'toggle-lang':
        state.lang = state.lang === 'zh' ? 'en' : 'zh';
        state.termLogs = {};
        state.menus = { mode: false, model: false };
        render();
        break;
      case 'toggle-theme':
        state.theme = state.theme === 'dark' ? 'light' : 'dark';
        render();
        break;
      case 'open-settings':
        state.modal = { type: 'settings' };
        state.menus = { mode: false, model: false };
        render();
        break;
      case 'open-add-project':
        state.modal = { type: 'addProject' };
        state.menus = { mode: false, model: false };
        render();
        break;
      case 'modal-overlay':
        break;
      case 'modal-close':
        state.modal = null;
        render();
        break;
      case 'save-rename':
        applyRename();
        break;
      case 'save-add-project':
        addProject();
        break;
      case 'delete-rule': {
        const idx = Number(el.dataset.index);
        if (p && Number.isInteger(idx)) {
          p.rules.splice(idx, 1);
          render();
          showToast(t('ruleDeleted'));
        }
        break;
      }
      case 'reset-demo':
        resetAll();
        state.modal = null;
        render();
        showToast(t('demoResetDone'));
        break;
      case 'switch-project':
        switchProject(el.dataset.project);
        break;
      case 'switch-session':
        switchSession(state.projectId, el.dataset.session);
        break;
      case 'new-session':
        createSession();
        break;
      case 'rename-session':
        renameCurrentSession();
        break;
      case 'center-tab':
        state.activeTab = el.dataset.tab;
        state.autoScroll = true;
        render();
        break;
      case 'right-tab':
        state.rightTab = el.dataset.tab;
        state.previewPath = null;
        render();
        break;
      case 'toggle-folder': {
        const key = el.dataset.key;
        if (state.expanded.has(key)) state.expanded.delete(key);
        else state.expanded.add(key);
        render();
        break;
      }
      case 'open-file':
        state.previewPath = el.dataset.path;
        state.rightTab = 'files';
        render();
        break;
      case 'close-preview':
        state.previewPath = null;
        render();
        break;
      case 'select-diff':
        state.diffSel[state.projectId] = el.dataset.path;
        render();
        break;
      case 'mode-toggle':
        state.menus.mode = !state.menus.mode;
        state.menus.model = false;
        render();
        break;
      case 'model-toggle':
        state.menus.model = !state.menus.model;
        state.menus.mode = false;
        render();
        break;
      case 'mode-select': {
        if (!s) break;
        s.mode = el.dataset.mode;
        state.menus = { mode: false, model: false };
        render();
        const def = modeDef(s.mode);
        showToast(t('modeSwitched', { m: L(def.label) }));
        break;
      }
      case 'model-select': {
        if (!s) break;
        s.model = el.dataset.model;
        state.menus = { mode: false, model: false };
        render();
        showToast(t('modelSwitched', { m: modelDisplay(s.model) }));
        break;
      }
      case 'attach': {
        const fi = document.getElementById('file-input');
        if (fi) fi.click();
        break;
      }
      case 'remove-attachment': {
        const idx = Number(el.dataset.index);
        if (Number.isInteger(idx)) state.attachments.splice(idx, 1);
        render();
        break;
      }
      case 'primary':
        if (s && s.busy) stopTurn();
        else handleSendOrQueue();
        break;
      case 'queue-edit':
        queueEdit(el.dataset.qid);
        break;
      case 'queue-sendnow':
        queueSendNow(el.dataset.qid);
        break;
      case 'queue-withdraw':
        queueWithdraw(el.dataset.qid);
        break;
      case 'perm-allow':
        decidePermission(el.dataset.msg, 'allowed');
        break;
      case 'perm-always':
        decidePermission(el.dataset.msg, 'always');
        break;
      case 'perm-deny':
        decidePermission(el.dataset.msg, 'denied');
        break;
      case 'plan-approve':
        approvePlan(el.dataset.msg);
        break;
      case 'plan-reject-open':
        state.planRejecting[el.dataset.msg] = true;
        render();
        break;
      case 'plan-reject-cancel':
        delete state.planRejecting[el.dataset.msg];
        render();
        break;
      case 'plan-reject-submit':
        submitPlanReject(el.dataset.msg);
        break;
      case 'ask-submit':
        submitAsk(el.dataset.msg);
        break;
      case 'ac-pick': {
        const idx = Number(el.dataset.acIndex);
        applyAcItem(state.acItems[idx]);
        break;
      }
      default:
        break;
    }
  });

  document.addEventListener('input', (e) => {
    const target = e.target;
    if (!target) return;
    if (target.id === 'composer-input') {
      state.draft = target.value;
      updateAutocomplete();
    } else if (target.id === 'plan-feedback') {
      const card = target.closest('.plan-card');
      const msgId = target.closest('[data-action="plan-reject-submit"]') ? '' : '';
      // 找到所属消息 id（通过提交按钮或卡片）
      const btn = target.closest('.feedback-box') && target.closest('.feedback-box').querySelector('[data-action="plan-reject-submit"]');
      if (btn) state.planFeedback[btn.dataset.msg] = target.value;
      else if (msgId) state.planFeedback[msgId] = target.value;
    }
  });

  document.addEventListener('change', (e) => {
    const target = e.target;
    if (!target) return;
    if (target.id === 'file-input') {
      addFiles(target.files);
      target.value = '';
      return;
    }
    if (target.dataset && target.dataset.askMsg !== undefined) {
      const msgId = target.dataset.askMsg;
      const qi = Number(target.dataset.askQ);
      const oi = Number(target.dataset.askOpt);
      const multi = target.dataset.askMulti === '1';
      if (!state.askDrafts[msgId]) state.askDrafts[msgId] = {};
      if (!state.askDrafts[msgId][qi]) state.askDrafts[msgId][qi] = {};
      if (multi) {
        if (target.checked) state.askDrafts[msgId][qi][oi] = true;
        else delete state.askDrafts[msgId][qi][oi];
      } else {
        state.askDrafts[msgId][qi] = {};
        if (target.checked) state.askDrafts[msgId][qi][oi] = true;
      }
      // 更新选项高亮（不重绘整页）
      const card = target.closest('.ask-card');
      if (card) {
        const sameName = card.querySelectorAll(`input[name="${target.name}"]`);
        sameName.forEach(inp => {
          const lbl = inp.closest('.ask-opt');
          if (lbl) lbl.classList.toggle('is-checked', inp.checked);
        });
      }
    }
  });

  document.addEventListener('keydown', (e) => {
    const target = e.target;
    if (target && target.id === 'composer-input') {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        if (state.acItems.length) {
          applyAcItem(state.acItems[0]);
        } else {
          handleSendOrQueue();
        }
      } else if (e.key === 'Escape') {
        if (state.acItems.length) {
          state.acItems = [];
          updateAutocomplete();
        }
        if (state.menus.mode || state.menus.model) {
          state.menus = { mode: false, model: false };
          render();
        }
      }
    } else if (target && target.id === 'terminal-input') {
      if (e.key === 'Enter') {
        e.preventDefault();
        terminalSubmit();
      }
    } else if (target && target.id === 'rename-input') {
      if (e.key === 'Enter') {
        e.preventDefault();
        applyRename();
      }
    } else if (e.key === 'Escape' && state.modal) {
      state.modal = null;
      render();
    }
  });

  // 拖拽上传
  const dropOverlay = () => document.getElementById('drop-overlay');
  window.addEventListener('dragover', (e) => {
    if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) {
      e.preventDefault();
      const el = dropOverlay();
      if (el) el.classList.add('show');
    }
  });
  window.addEventListener('dragleave', (e) => {
    if (!e.relatedTarget) {
      const el = dropOverlay();
      if (el) el.classList.remove('show');
    }
  });
  window.addEventListener('drop', (e) => {
    e.preventDefault();
    const el = dropOverlay();
    if (el) el.classList.remove('show');
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
      addFiles(e.dataTransfer.files);
    }
  });

  // 启动
  resetAll();
  state.theme = 'light';
  render();
})();

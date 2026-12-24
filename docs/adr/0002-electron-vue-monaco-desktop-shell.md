# 桌面壳选 Electron + Vue 3 + Monaco

claude 是 Node 生态的 CLI，Electron 主进程即 Node，`spawn` 子进程并解析 `stream-json` 路径最短、零翻译层；Monaco、diff2html、xterm.js 均有现成 Web 组件。Tauri 体积更小，但 spawn 与 JSON 流解析要经 Rust 侧，多一层维护成本；本地 Web 服务 + 浏览器缺少独立桌面软件的文件系统与进程体验。

## Considered Options

- Tauri（Rust）：体积与内存更优，但需要跨语言桥接 claude 的 Node 生态与流协议。
- 本地 Web 服务 + 浏览器：轻量，但不像独立应用。

# Domain Docs

工程类 skills 在探索代码库时应如何消费本仓库的领域文档。

## 探索之前先读这些

- **`GLOSSARY.md`**（仓库根目录），或
- **`GLOSSARY-MAP.md`**（仓库根目录，若存在）：它指向每个上下文各自的 `GLOSSARY.md`。读取与当前主题相关的那些。
- **`docs/adr/`**：读取涉及你即将动手区域的 ADR。多上下文仓库还要检查 `src/<context>/docs/adr/` 中上下文级决策。

如果这些文件不存在，**静默继续**。不要指出其缺失，也不要主动建议提前创建。它们会在术语或决策真正被敲定时，由 `/domain-modeling` skill（经 `/grill-with-docs` 与 `/improve-codebase-architecture` 触达）惰性创建。

## 文件结构

单上下文仓库（大多数仓库）：

```
/
├── GLOSSARY.md
├── docs/adr/
│   ├── 0001-event-sourced-orders.md
│   └── 0002-postgres-for-write-model.md
└── src/
```

多上下文仓库（根目录存在 `GLOSSARY-MAP.md`）：

```
/
├── GLOSSARY-MAP.md
├── docs/adr/                          ← 系统级决策
└── src/
    ├── ordering/
    │   ├── GLOSSARY.md
    │   └── docs/adr/                  ← 上下文级决策
    └── billing/
        ├── GLOSSARY.md
        └── docs/adr/
```

## 使用词汇表的术语

当你的输出提到某个领域概念（issue 标题、重构提案、假设、测试名）时，使用 `GLOSSARY.md` 中定义的术语，不要漂移到词汇表明确规避的同义词。

如果你需要的概念还不在词汇表中，这是个信号：要么你在发明项目不使用的语言（重新考虑），要么存在真实缺口（记为待 `/domain-modeling` 处理）。

## 标注 ADR 冲突

如果你的输出与现有 ADR 相矛盾，明确指出来而不是悄悄覆盖：

> _与 ADR-0007（event-sourced orders）冲突，但值得重开讨论，因为……_

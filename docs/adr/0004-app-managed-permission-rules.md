# 权限规则由应用自管，不写入 claude 配置

「总是允许」产生的放行规则保存在本软件 `userData` 下（按项目分文件），不写入 claude 自身的 `.claude/settings.local.json`；下次启动以 `--allowedTools` 注入，会话内通过 `updatedPermissions`（`destination: "session"`）只对当前会话生效。实测 claude 会把回传的 `updatedPermissions` 写入项目配置，但那样会改动 claude 的配置（违反不修改 claude 配置的约束），也会让规则脱离本软件的管理与撤销入口。

## Consequences

- 项目设置需提供规则列表与删除入口；删除对下次启动生效。

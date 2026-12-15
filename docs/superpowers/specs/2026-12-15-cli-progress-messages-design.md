# CLI 执行过程提示信息设计

## 意图与原因

`magpie-docker-sync` 的 `claude` / `codex` 命令目前全程静默，首次通过 `npx` 运行需要等待 20–30 秒，用户无法判断程序是否在正常工作。使用 `node:util` 的 `styleText` 为大部分执行过程增加带颜色的提示信息，提供进度反馈。

## 目标

- 在 `claude` / `codex` 同步过程的主要阶段输出中文提示：开始同步、请求 magpie、获取文件、逐文件写入/合并、完成。
- 用 `styleText` 区分信息（cyan）、成功（green）、次要细节（dim）、错误（red）。
- 错误信息输出到 stderr，并以非零退出码结束。
- 非 TTY（管道/重定向）下颜色自动降级（`styleText` 默认行为）。

## 非目标

- 不新增 `--quiet` / `--verbose` 等开关。
- 不改变同步逻辑与生成文件内容。
- 不引入第三方日志库。

## 约束

- Node.js 22.18+ / 24.11+ / 26+（`styleText` 可用）。
- 保持现有代码风格（ESLint antfu 配置，`@keep-sorted` 注释）。
- 现有测试继续通过。

## 方案

- **方案 A（已选）**：新增 `src/core/log.ts` 封装 `styleText`，在 `index.ts`、`getAgentConfig.ts`、`claude.ts`、`codex.ts` 各层输出提示。逐阶段/逐文件反馈，适合 `npx` 首次运行的长等待场景。
- **方案 B（未选）**：仅在入口层输出开始/完成/错误，core 层通过返回值提供摘要。测试更干净，但看不到逐文件进度，改动更大。

## 设计

- `src/core/log.ts`：导出提示函数（info / success / detail / error 等），内部 `import { styleText } from 'node:util'`；信息类写 stdout，错误写 stderr。
- `src/index.ts`：开始时提示 agent、目标目录、magpie 地址；成功后提示完成；捕获错误后以红色输出错误并设置 `process.exitCode = 1`。
- `src/core/getAgentConfig.ts`：请求前提示目标 URL，返回后提示获取到的文件数量。
- `src/core/claude.ts` / `src/core/codex.ts`：每个文件写入前提示路径；`claude` 合并已有 `.claude.json` 时给出提示。
- 测试中静默 console 输出，保持测试输出整洁。

## 留给实现者

- 具体提示文案与符号（如 `ℹ`、`✔`、`✖`）。
- 测试中静默 console 的具体方式。

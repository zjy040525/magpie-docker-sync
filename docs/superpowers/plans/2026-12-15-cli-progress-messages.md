# CLI 执行过程提示信息 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 用 `node:util` 的 `styleText` 为 `magpie-docker-sync` 的 `claude` / `codex` 同步过程输出分阶段、分文件的中文提示信息。

**Architecture:** 新增 `src/core/log.ts` 封装 `styleText` 的四个输出函数；`getAgentConfig`、`claude`、`codex` 在关键节点调用 `log`；`src/index.ts` 负责开始/完成/错误提示与退出码。

**Tech Stack:** TypeScript、Node.js（`node:util` `styleText`）、Vitest、tsdown、ESLint（antfu）

**Spec:** [docs/superpowers/specs/2026-12-15-cli-progress-messages-design.md](../specs/2026-12-15-cli-progress-messages-design.md)

## Global Constraints

- 运行环境 Node.js 22.18+ / 24.11+ / 26+（`styleText` 可用，非 TTY 下自动去色）。
- 不新增 `--quiet` / `--verbose` 开关，不引入第三方依赖，不改同步逻辑与生成文件内容。
- 提示文案为中文；info cyan `ℹ`、success green `✔`、detail dim `  • `、error red `✖`（写 stderr）。
- 保持现有代码风格：无分号、单引号、2 空格缩进，对象键按 `@keep-sorted` 排序。
- 本计划不包含 git 提交/推送步骤：实现完成后由用户确认是否提交推送。
- 每个任务先写失败测试再实现（TDD）。

## Review Focus

- magpie 返回 `{ error: { message } }` 时不应输出成功提示（Task 2 测试）。
- `files: []` 时输出 `已获取 0 个文件` 且正常完成（Task 2 测试）。
- 本地不存在 `.claude.json` 时不应出现"合并已有"提示（Task 3 测试）。
- 本地存在 `.claude.json` 时应同时出现合并与写入提示（Task 3 测试）。
- 连接失败时入口输出红色错误并以退出码 1 结束；无子命令时保持静默、退出码 0（Task 4 手动验证）。

---

### Task 1: 日志模块 `src/core/log.ts`

**Files:**
- Create: `src/core/log.ts`
- Test: `tests/log.test.ts`

**Interfaces:**
- Consumes: 无
- Produces: `log.info(message: string): void`、`log.success(message: string): void`、`log.detail(message: string): void`、`log.error(message: string): void`

- [ ] **Step 1: Write the failing test** — 创建 `tests/log.test.ts`

```ts
import { styleText } from 'node:util'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { log } from '../src/core/log'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('log', () => {
  it('info 用 cyan 输出到 stdout', () => {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {})
    log.info('开始同步')
    expect(spy).toHaveBeenCalledWith(styleText('cyan', 'ℹ 开始同步'))
  })

  it('success 用 green 输出到 stdout', () => {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {})
    log.success('完成')
    expect(spy).toHaveBeenCalledWith(styleText('green', '✔ 完成'))
  })

  it('detail 用 dim 输出到 stdout', () => {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {})
    log.detail('写入 a.json')
    expect(spy).toHaveBeenCalledWith(styleText('dim', '  • 写入 a.json'))
  })

  it('error 用 red 输出到 stderr', () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    log.error('失败')
    expect(errorSpy).toHaveBeenCalledWith(styleText('red', '✖ 失败'))
    expect(logSpy).not.toHaveBeenCalled()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run tests/log.test.ts`
Expected: FAIL，无法解析 `../src/core/log`

- [ ] **Step 3: Implement `src/core/log.ts`**

```ts
import { styleText } from 'node:util'

// @keep-sorted
export const log = {
  detail(message: string): void {
    console.log(styleText('dim', `  • ${message}`))
  },
  error(message: string): void {
    console.error(styleText('red', `✖ ${message}`))
  },
  info(message: string): void {
    console.log(styleText('cyan', `ℹ ${message}`))
  },
  success(message: string): void {
    console.log(styleText('green', `✔ ${message}`))
  },
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm exec vitest run tests/log.test.ts`
Expected: PASS（4 个测试）

---

### Task 2: `getAgentConfig` 请求与文件数提示

**Files:**
- Modify: `src/core/getAgentConfig.ts`
- Test: `tests/getAgentConfig.test.ts`

**Interfaces:**
- Consumes: `log.info`、`log.success`（Task 1）
- Produces: `getAgentConfig(config: MagpieConfig, agent: MagpieSupportAgent): Promise<MagpieResponse>` 签名不变

- [ ] **Step 1: Write the failing test** — 创建 `tests/getAgentConfig.test.ts`

```ts
import { styleText } from 'node:util'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getAgentConfig } from '../src/core/getAgentConfig'
import { startMockMagpie } from './helpers'

const magpieConfig = (gatewayUrl: string) => ({
  baseUrl: 'http://magpie.internal:3425',
  gatewayKey: 'test-key',
  gatewayModel: 'magpie',
  gatewayUrl,
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('getAgentConfig', () => {
  it('输出请求地址与获取文件数提示', async () => {
    const server = await startMockMagpie({ files: [{}, {}] })
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {})
    try {
      await getAgentConfig(magpieConfig(server.url), 'claude')
      expect(spy).toHaveBeenCalledWith(styleText('cyan', `ℹ 请求 magpie 配置: ${server.url}/v1/magpie/agent-config`))
      expect(spy).toHaveBeenCalledWith(styleText('green', '✔ 已获取 2 个文件'))
    }
    finally {
      await server.close()
    }
  })

  it('files 为空时提示 0 个文件', async () => {
    const server = await startMockMagpie({ files: [] })
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {})
    try {
      await getAgentConfig(magpieConfig(server.url), 'codex')
      expect(spy).toHaveBeenCalledWith(styleText('green', '✔ 已获取 0 个文件'))
    }
    finally {
      await server.close()
    }
  })

  it('magpie 返回错误时不输出成功提示', async () => {
    const server = await startMockMagpie({ error: { message: 'boom' } })
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {})
    try {
      await expect(getAgentConfig(magpieConfig(server.url), 'claude')).rejects.toThrow('boom')
      expect(spy).toHaveBeenCalledTimes(1)
    }
    finally {
      await server.close()
    }
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run tests/getAgentConfig.test.ts`
Expected: FAIL，`console.log` 调用次数为 0

- [ ] **Step 3: Implement in `src/core/getAgentConfig.ts`**

- 顶部增加 `import { log } from './log'`。
- 在 `PROTOCOL` 之后计算一次 URL 并输出请求提示：

```ts
const url = new URL('/v1/magpie/agent-config', config.gatewayUrl).href
log.info(`请求 magpie 配置: ${url}`)
```

- `PROTOCOL.request(...)` 的第一个参数改用 `url`。
- 在 `if ('error' in parsedData) { ... }` 之后、`resolve(parsedData)` 之前增加：

```ts
log.success(`已获取 ${parsedData.files.length} 个文件`)
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm exec vitest run tests/getAgentConfig.test.ts`
Expected: PASS（3 个测试）

---

### Task 3: `claude` / `codex` 逐文件提示与测试静默

**Files:**
- Modify: `src/core/claude.ts`
- Modify: `src/core/codex.ts`
- Modify: `tests/claude.test.ts`
- Modify: `tests/codex.test.ts`

**Interfaces:**
- Consumes: `log.detail`（Task 1）
- Produces: `claude(config: Config): Promise<void>`、`codex(config: Config): Promise<void>` 签名不变

- [ ] **Step 1: Write failing tests and silence console output**

`tests/claude.test.ts`：
- 增加 `import { styleText } from 'node:util'`，从 vitest 导入 `vi`。
- `beforeEach` 中增加 `vi.spyOn(console, 'log').mockImplementation(() => {})`。
- `afterEach` 中增加 `vi.restoreAllMocks()`。
- 新增两个测试：

```ts
  it('输出逐文件写入与合并提示', async () => {
    fs.writeFileSync(path.join(home, '.claude.json'), JSON.stringify({ custom: 'keep' }))
    const server = await startMockMagpie({
      files: [
        { content: JSON.stringify({ model: 'opus' }), mode: 0o600, path: '.claude/settings.json' },
        { content: JSON.stringify({ theme: 'light' }), mode: 0o600, path: '.claude.json' },
      ],
    })
    magpie = server

    await claude(createConfig(server.url))

    expect(console.log).toHaveBeenCalledWith(styleText('dim', '  • 写入 .claude/settings.json'))
    expect(console.log).toHaveBeenCalledWith(styleText('dim', '  • 合并已有 .claude.json'))
    expect(console.log).toHaveBeenCalledWith(styleText('dim', '  • 写入 .claude.json'))
  })

  it('本地没有 .claude.json 时不输出合并提示', async () => {
    const server = await startMockMagpie({
      files: [
        { content: JSON.stringify({ theme: 'light' }), mode: 0o600, path: '.claude.json' },
      ],
    })
    magpie = server

    await claude(createConfig(server.url))

    expect(console.log).toHaveBeenCalledWith(styleText('dim', '  • 写入 .claude.json'))
    expect(console.log).not.toHaveBeenCalledWith(styleText('dim', '  • 合并已有 .claude.json'))
  })
```

`tests/codex.test.ts`：
- 增加 `import { styleText } from 'node:util'`，从 vitest 导入 `vi`。
- `beforeEach` 中增加 `vi.spyOn(console, 'log').mockImplementation(() => {})`。
- `afterEach` 中增加 `vi.restoreAllMocks()`。
- 新增测试：

```ts
  it('输出逐文件写入提示', async () => {
    const server = await startMockMagpie({
      files: [
        { content: 'answer = 42\n', mode: 0o600, path: '.codex/extra.toml' },
      ],
    })
    magpie = server

    await codex(createConfig(server.url))

    expect(console.log).toHaveBeenCalledWith(styleText('dim', '  • 写入 .codex/extra.toml'))
  })
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm exec vitest run tests/claude.test.ts tests/codex.test.ts`
Expected: FAIL，缺少写入/合并提示的 `console.log` 调用

- [ ] **Step 3: Implement**

`src/core/claude.ts`：
- 顶部增加 `import { log } from './log'`。
- 在 `.claude.json` 合并分支内，`if (fs.existsSync(...))` 的第一行增加 `log.detail(\`合并已有 ${file.path}\`)`。
- 在 `fs.writeFileSync(...)` 之前增加 `log.detail(\`写入 ${file.path}\`)`。

`src/core/codex.ts`：
- 顶部增加 `import { log } from './log'`。
- 在 `fs.writeFileSync(...)` 之前增加 `log.detail(\`写入 ${file.path}\`)`。

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm exec vitest run`
Expected: PASS（全部测试，且无 console 输出噪音）

---

### Task 4: `index.ts` 开始/完成/错误提示与退出码

**Files:**
- Modify: `src/index.ts`

**Interfaces:**
- Consumes: `log.info`、`log.detail`、`log.success`、`log.error`（Task 1）
- Produces: 无新导出；CLI 行为增加提示与失败退出码

- [ ] **Step 1: Implement in `src/index.ts`**

- 顶部增加 `import { log } from './core/log'`。
- 将 `main` 与错误处理改为：

```ts
async function main(): Promise<void> {
  if (command !== 'claude' && command !== 'codex') {
    return
  }
  log.info(`开始同步 ${command} 配置到 ${config.home}`)
  log.detail(`magpie: ${config.magpie.gatewayUrl}`)
  if (command === 'claude') {
    await claude(config)
  }
  else {
    await codex(config)
  }
  log.success(`${command} 配置同步完成`)
}

main().catch((error: unknown) => {
  log.error(`同步失败: ${error instanceof Error ? error.message : String(error)}`)
  process.exitCode = 1
})
```

- [ ] **Step 2: Run static checks and build**

Run: `pnpm typecheck && pnpm lint && pnpm build`
Expected: 全部通过，`dist/index.mjs` 重新生成

- [ ] **Step 3: Manually verify CLI success path**

```bash
node -e "
const http = require('node:http');
const server = http.createServer((req, res) => {
  res.setHeader('content-type', 'application/json');
  res.end(JSON.stringify({ agent: 'claude', files: [], model: 'magpie', notes: [] }));
});
server.listen(3999, '127.0.0.1');
setTimeout(() => server.close(), 10000);
" &
sleep 0.5
node dist/index.mjs claude --gateway-url http://127.0.0.1:3999 --cwd "$(mktemp -d)"
echo "exit=$?"
```

Expected: 依次输出 `ℹ 开始同步 claude 配置到 ...`、`  • magpie: http://127.0.0.1:3999`、`ℹ 请求 magpie 配置: http://127.0.0.1:3999/v1/magpie/agent-config`、`✔ 已获取 0 个文件`、`✔ claude 配置同步完成`；`exit=0`。

- [ ] **Step 4: Manually verify CLI error path and no-command path**

```bash
node dist/index.mjs claude --gateway-url http://127.0.0.1:3998 --cwd "$(mktemp -d)"
echo "exit=$?"
node dist/index.mjs
echo "exit=$?"
```

Expected: 第一条在 stderr 输出红色 `✖ 同步失败: ...` 且 `exit=1`；第二条无输出且 `exit=0`。

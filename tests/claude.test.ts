import type { Config } from '../src/types'
import type { MockMagpie } from './helpers'
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { claude } from '../src/core/claude'
import { createTempHome, startMockMagpie } from './helpers'

let home: string
let magpie: MockMagpie | undefined

const baseUrl = 'http://magpie.internal:3425'

function createConfig(gatewayUrl: string): Config {
  return {
    home,
    magpie: {
      baseUrl,
      gatewayKey: 'test-key',
      gatewayModel: 'magpie',
      gatewayUrl,
    },
  }
}

async function waitForFile(filePath: string) {
  await vi.waitFor(() => expect(fs.existsSync(filePath)).toBe(true))
}

beforeEach(() => {
  home = createTempHome()
})

afterEach(async () => {
  await magpie?.close()
  magpie = undefined
  fs.rmSync(home, { force: true, recursive: true })
  vi.restoreAllMocks()
})

describe('claude', () => {
  it('向 magpie 发送同步请求', async () => {
    const server = await startMockMagpie({ files: [] })
    magpie = server

    claude(createConfig(server.url))

    await vi.waitFor(() => expect(server.requests).toHaveLength(1))

    expect(server.requests[0]).toMatchObject({
      authorization: 'Bearer test-key',
      url: '/v1/magpie/agent-config',
    })
    expect(server.requests[0].body).toEqual({
      agent: 'claude',
      gateway: baseUrl,
      key_env: 'MAGPIE_KEY',
      model: 'magpie',
    })
  })

  it('改写 .claude/settings.json', async () => {
    const server = await startMockMagpie({
      files: [
        {
          content: JSON.stringify({
            apiKeyHelper: 'stale-helper',
            env: { FOO: 'bar' },
            model: 'opus',
          }),
          mode: 0o600,
          path: '.claude/settings.json',
        },
      ],
    })
    magpie = server

    claude(createConfig(server.url))

    const settingsPath = path.join(home, '.claude/settings.json')
    await waitForFile(settingsPath)

    const settings = JSON.parse(fs.readFileSync(settingsPath, 'utf-8'))
    expect(settings.apiKeyHelper).toBeUndefined()
    expect(settings.model).toBe('opus')
    expect(settings.language).toBe('chinese')
    expect(settings.theme).toBe('auto')
    expect(settings.env).toEqual({
      ANTHROPIC_AUTH_TOKEN: 'test-key',
      CLAUDE_CODE_EFFORT_LEVEL: 'max',
      FOO: 'bar',
    })
    expect(settings.enabledPlugins).toEqual({
      'chrome-devtools-mcp@chrome-devtools-plugins': true,
      'figma@claude-plugins-official': true,
      'gitlab-flow@zjy040525-coding-agents': true,
      'modern-web-guidance@googlechrome': true,
      'superpowers@claude-plugins-official': true,
    })
    expect(settings.extraKnownMarketplaces).toEqual({
      'chrome-devtools-plugins': {
        source: { repo: 'ChromeDevTools/chrome-devtools-mcp', source: 'github' },
      },
      'claude-plugins-official': {
        source: { repo: 'anthropics/claude-plugins-official', source: 'github' },
      },
      'googlechrome': {
        source: { repo: 'GoogleChrome/modern-web-guidance', source: 'github' },
      },
      'zjy040525-coding-agents': {
        source: { repo: 'zjy040525/coding-agents', source: 'github' },
      },
    })
    expect(fs.statSync(settingsPath).mode & 0o777).toBe(0o600)
  })

  it('合并用户已有的 .claude.json', async () => {
    fs.writeFileSync(
      path.join(home, '.claude.json'),
      JSON.stringify({
        custom: 'keep',
        nested: { a: 1 },
        theme: 'dark',
      }),
    )

    const server = await startMockMagpie({
      files: [
        {
          content: JSON.stringify({
            nested: { b: 2 },
            theme: 'light',
          }),
          mode: 0o600,
          path: '.claude.json',
        },
      ],
    })
    magpie = server

    claude(createConfig(server.url))

    const claudeJsonPath = path.join(home, '.claude.json')
    await vi.waitFor(() => {
      const current = JSON.parse(fs.readFileSync(claudeJsonPath, 'utf-8'))
      expect(current.theme).toBe('light')
    })

    const merged = JSON.parse(fs.readFileSync(claudeJsonPath, 'utf-8'))
    expect(merged).toEqual({
      custom: 'keep',
      nested: { a: 1, b: 2 },
      theme: 'light',
    })
  })

  it('原样写入非 JSON 文件并递归创建目录', async () => {
    const content = '# 项目指令\n'
    const server = await startMockMagpie({
      files: [
        { content, mode: 0o600, path: '.claude/plugins/instructions/CLAUDE.md' },
      ],
    })
    magpie = server

    claude(createConfig(server.url))

    const filePath = path.join(home, '.claude/plugins/instructions/CLAUDE.md')
    await waitForFile(filePath)

    expect(fs.readFileSync(filePath, 'utf-8')).toBe(content)
    expect(fs.statSync(filePath).mode & 0o777).toBe(0o600)
  })

  it('magpie 返回错误时输出错误且不写文件', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const server = await startMockMagpie({
      error: { message: 'boom' },
    })
    magpie = server

    claude(createConfig(server.url))

    await vi.waitFor(() => expect(errorSpy).toHaveBeenCalled())

    const [error] = errorSpy.mock.calls[0]
    expect(error).toBeInstanceOf(Error)
    expect((error as Error).message).toBe('boom')
    expect(fs.readdirSync(home)).toEqual([])
  })
})

import type { MockInstance } from 'vitest'
import type { Config } from '../src/types'
import type { MockMagpie } from './helpers'
import fs from 'node:fs'
import path from 'node:path'
import { styleText } from 'node:util'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { claude } from '../src/core/claude'
import { createTempHome, startMockMagpie } from './helpers'

let home: string
let logSpy: MockInstance<typeof console.log>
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

beforeEach(() => {
  home = createTempHome()
  logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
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

    await claude(createConfig(server.url))

    expect(server.requests).toHaveLength(1)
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

    await claude(createConfig(server.url))

    const settingsPath = path.join(home, '.claude/settings.json')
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
      'superpowers@claude-plugins-official': true,
    })
    expect(settings.extraKnownMarketplaces).toEqual({
      'chrome-devtools-plugins': {
        source: { repo: 'ChromeDevTools/chrome-devtools-mcp', source: 'github' },
      },
      'claude-plugins-official': {
        source: { repo: 'anthropics/claude-plugins-official', source: 'github' },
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

    await claude(createConfig(server.url))

    const merged = JSON.parse(fs.readFileSync(path.join(home, '.claude.json'), 'utf-8'))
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
        { content, mode: '0640', path: '.claude/plugins/instructions/CLAUDE.md' },
      ],
    })
    magpie = server

    await claude(createConfig(server.url))

    const filePath = path.join(home, '.claude/plugins/instructions/CLAUDE.md')
    expect(fs.readFileSync(filePath, 'utf-8')).toBe(content)
    expect(fs.statSync(filePath).mode & 0o777).toBe(0o640)
  })

  it('magpie 返回错误时拒绝且不写文件', async () => {
    const server = await startMockMagpie({
      error: { message: 'boom' },
    })
    magpie = server

    await expect(claude(createConfig(server.url))).rejects.toThrow('boom')
    expect(fs.readdirSync(home)).toEqual([])
  })

  it('输出逐文件写入与合并提示', async () => {
    fs.writeFileSync(path.join(home, '.claude.json'), JSON.stringify({ custom: 'keep' }))
    const server = await startMockMagpie({
      files: [
        {
          content: JSON.stringify({ model: 'opus' }),
          mode: 0o600,
          path: '.claude/settings.json',
        },
        {
          content: JSON.stringify({ theme: 'light' }),
          mode: 0o600,
          path: '.claude.json',
        },
      ],
    })
    magpie = server

    await claude(createConfig(server.url))

    expect(logSpy).toHaveBeenCalledWith(styleText('dim', '  • 写入 .claude/settings.json'))
    expect(logSpy).toHaveBeenCalledWith(styleText('dim', '  • 合并已有 .claude.json'))
    expect(logSpy).toHaveBeenCalledWith(styleText('dim', '  • 写入 .claude.json'))
  })

  it('本地没有 .claude.json 时不输出合并提示', async () => {
    const server = await startMockMagpie({
      files: [
        {
          content: JSON.stringify({ theme: 'light' }),
          mode: 0o600,
          path: '.claude.json',
        },
      ],
    })
    magpie = server

    await claude(createConfig(server.url))

    expect(logSpy).toHaveBeenCalledWith(styleText('dim', '  • 写入 .claude.json'))
    expect(logSpy).not.toHaveBeenCalledWith(styleText('dim', '  • 合并已有 .claude.json'))
  })
})

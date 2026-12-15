import type { MockInstance } from 'vitest'
import type { Config } from '../src/types'
import type { MockMagpie } from './helpers'
import fs from 'node:fs'
import path from 'node:path'
import { styleText } from 'node:util'
import { parse } from 'smol-toml'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { codex } from '../src/core/codex'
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

describe('codex', () => {
  it('向 magpie 发送同步请求', async () => {
    const server = await startMockMagpie({ files: [] })
    magpie = server

    await codex(createConfig(server.url))

    expect(server.requests).toHaveLength(1)
    expect(server.requests[0]).toMatchObject({
      authorization: 'Bearer test-key',
      url: '/v1/magpie/agent-config',
    })
    expect(server.requests[0].body).toEqual({
      agent: 'codex',
      gateway: baseUrl,
      key_env: 'MAGPIE_KEY',
      model: 'magpie',
    })
  })

  it('改写 .codex/config.toml', async () => {
    const server = await startMockMagpie({
      files: [
        {
          content: [
            'model = "gpt-5"',
            'model_reasoning_effort = "medium"',
            '',
            '[model_providers.magpie]',
            'name = "magpie"',
            'base_url = "https://gateway.example.com/v1"',
            'env_key = "MAGPIE_KEY"',
            '',
            '[projects."/workspace"]',
            'trust_level = "trusted"',
            '',
          ].join('\n'),
          mode: 0o600,
          path: '.codex/config.toml',
        },
      ],
    })
    magpie = server

    await codex(createConfig(server.url))

    const configPath = path.join(home, '.codex/config.toml')
    const content = parse(fs.readFileSync(configPath, 'utf-8')) as Record<string, any>
    expect(content.model).toBe('gpt-5')
    expect(content.model_reasoning_effort).toBe('max')
    expect(content.model_providers.magpie).toEqual({
      base_url: 'https://gateway.example.com/v1',
      experimental_bearer_token: 'test-key',
      name: 'magpie',
    })
    expect(content.projects['/workspace'].trust_level).toBe('trusted')
    expect(fs.statSync(configPath).mode & 0o777).toBe(0o600)
  })

  it('其他 .toml 文件仅做解析与序列化', async () => {
    const server = await startMockMagpie({
      files: [
        {
          content: [
            'answer = 42',
            '',
            '[profile.fast]',
            'model = "gpt-5-mini"',
            '',
          ].join('\n'),
          mode: 0o600,
          path: '.codex/extra.toml',
        },
      ],
    })
    magpie = server

    await codex(createConfig(server.url))

    const filePath = path.join(home, '.codex/extra.toml')
    expect(parse(fs.readFileSync(filePath, 'utf-8'))).toEqual({
      answer: 42,
      profile: {
        fast: { model: 'gpt-5-mini' },
      },
    })
  })

  it('magpie 返回错误时拒绝且不写文件', async () => {
    const server = await startMockMagpie({
      error: { message: 'boom' },
    })
    magpie = server

    await expect(codex(createConfig(server.url))).rejects.toThrow('boom')
    expect(fs.readdirSync(home)).toEqual([])
  })

  it('输出逐文件写入提示', async () => {
    const server = await startMockMagpie({
      files: [
        { content: 'answer = 42\n', mode: 0o600, path: '.codex/extra.toml' },
      ],
    })
    magpie = server

    await codex(createConfig(server.url))

    expect(logSpy).toHaveBeenCalledWith(styleText('dim', '  • 写入 .codex/extra.toml'))
  })
})

import { styleText } from 'node:util'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getAgentConfig } from '../src/core/getAgentConfig'
import { startMockMagpie } from './helpers'

function magpieConfig(gatewayUrl: string) {
  return {
    baseUrl: 'http://magpie.internal:3425',
    gatewayKey: 'test-key',
    gatewayModel: 'magpie',
    gatewayUrl,
  }
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('getAgentConfig', () => {
  it('输出请求地址与获取文件数提示', async () => {
    const server = await startMockMagpie({
      files: [{}, {}],
    })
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
    const server = await startMockMagpie({
      error: { message: 'boom' },
    })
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

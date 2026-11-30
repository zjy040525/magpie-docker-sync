import type { AddressInfo } from 'node:net'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'

export interface CapturedRequest {
  authorization: string | undefined
  body: any
  url: string | undefined
}

export interface MockMagpie {
  close: () => Promise<void>
  requests: CapturedRequest[]
  url: string
}

export type MagpieResponder
  = | ((request: CapturedRequest) => unknown)
    | unknown

/**
 * 启动一个本地 HTTP 服务，模拟 magpie 的 `/v1/magpie/agent-config` 接口，
 * 并记录收到的请求，便于断言请求头与请求体。
 */
export async function startMockMagpie(respond: MagpieResponder): Promise<MockMagpie> {
  const requests: CapturedRequest[] = []

  const server = http.createServer((req, res) => {
    let raw = ''
    req.on('data', chunk => raw += chunk)
    req.on('end', () => {
      const captured: CapturedRequest = {
        authorization: req.headers.authorization,
        body: raw
          ? JSON.parse(raw)
          : undefined,
        url: req.url,
      }
      requests.push(captured)

      const payload = typeof respond === 'function'
        ? (respond as (request: CapturedRequest) => unknown)(captured)
        : respond

      res.setHeader('content-type', 'application/json')
      res.end(JSON.stringify(payload))
    })
  })

  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as AddressInfo

  return {
    close: () => new Promise<void>((resolve, reject) => {
      server.close(error => (error
        ? reject(error)
        : resolve()))
      // 关闭 keep-alive 连接，避免 afterEach 中等待连接超时
      server.closeAllConnections()
    }),
    requests,
    url: `http://127.0.0.1:${port}`,
  }
}

export function createTempHome(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'magpie-docker-sync-'))
}

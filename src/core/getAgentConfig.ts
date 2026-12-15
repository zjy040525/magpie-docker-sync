import type { MagpieConfig, MagpieError, MagpieResponse, MagpieSupportAgent } from '../types'
import http from 'node:http'
import https from 'node:https'
import { log } from './log'

export async function getAgentConfig(config: MagpieConfig, agent: MagpieSupportAgent): Promise<MagpieResponse> {
  const PROTOCOL = config.gatewayUrl.startsWith('https://')
    ? https
    : http
  const url = new URL('/v1/magpie/agent-config', config.gatewayUrl).href
  log.info(`请求 magpie 配置: ${url}`)

  return new Promise<MagpieResponse>((resolve, reject) => {
    const req = PROTOCOL.request(
      url,
      {
        method: 'POST',
        headers: {
          authorization: `Bearer ${config.gatewayKey}`,
        },
      },
      (res) => {
        let data = ''
        res.on('data', chunk => data += chunk)
        res.on('end', () => {
          try {
            const parsedData = JSON.parse(data) as MagpieResponse | MagpieError
            if ('error' in parsedData) {
              throw new Error(parsedData.error.message)
            }
            log.success(`已获取 ${parsedData.files.length} 个文件`)
            resolve(parsedData)
          }
          catch (err) {
            reject(err)
          }
        })
      },
    )

    req.on('error', reject)
    req.write(JSON.stringify({
      agent,
      gateway: config.baseUrl,
      key_env: 'MAGPIE_KEY',
      model: config.gatewayModel,
    }))
    req.end()
  })
}

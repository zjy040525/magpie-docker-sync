import type { Config } from '../types'
import fs from 'node:fs'
import http from 'node:http'
import https from 'node:https'
import path from 'node:path'
import { parse, stringify } from 'smol-toml'

export function codex(config: Config) {
  const PROTOCOL = config.magpie.gatewayUrl.startsWith('https://')
    ? https
    : http

  const req = PROTOCOL.request(
    new URL('/v1/magpie/agent-config', config.magpie.gatewayUrl).href,
    {
      method: 'POST',
      headers: {
        authorization: `Bearer ${config.magpie.gatewayKey}`,
      },
    },
    (res) => {
      let data = ''
      res.on('data', chunk => data += chunk)
      res.on('end', () => {
        try {
          const parsedData = JSON.parse(data)
          if (parsedData.error) {
            throw new Error(parsedData.error.message)
          }
          for (const file of parsedData.files) {
            fs.mkdirSync(path.join(config.home, path.dirname(file.path)), { recursive: true })
            if (file.path.endsWith('.toml')) {
              const content = parse(file.content) as any
              if (file.path.endsWith('.codex/config.toml')) {
                delete content.model_providers.magpie.env_key
                content.model_providers.magpie.experimental_bearer_token = config.magpie.gatewayKey
                content.model_reasoning_effort = 'max'
              }
              file.content = stringify(content)
            }
            fs.writeFileSync(path.join(config.home, file.path), file.content, { mode: file.mode })
          }
        }
        catch (err) {
          console.error(err)
        }
      })
    },
  )

  req.on('error', console.error)
  req.write(JSON.stringify({
    agent: 'codex',
    gateway: config.magpie.baseUrl,
    key_env: 'MAGPIE_KEY',
    model: config.magpie.gatewayModel,
  }))
  req.end()
}

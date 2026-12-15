import type { Config } from '../types'
import fs from 'node:fs'
import path from 'node:path'
import { parse, stringify } from 'smol-toml'
import { getAgentConfig } from './getAgentConfig'
import { log } from './log'

export async function codex(config: Config): Promise<void> {
  const data = await getAgentConfig(config.magpie, 'codex')
  for (const file of data.files) {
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
    log.detail(`写入 ${file.path}`)
    fs.writeFileSync(path.join(config.home, file.path), file.content, { mode: file.mode })
  }
}

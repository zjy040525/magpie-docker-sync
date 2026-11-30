import type { Config } from '../types'
import fs from 'node:fs'
import http from 'node:http'
import https from 'node:https'
import path from 'node:path'
import { defu } from 'defu'

export function claude(config: Config) {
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
            if (file.path.endsWith('.json')) {
              let content = JSON.parse(file.content)
              if (file.path.endsWith('.claude/settings.json')) {
                delete content.apiKeyHelper
                // @keep-sorted
                content = {
                  ...content,
                  // @keep-sorted
                  enabledPlugins: {
                    'chrome-devtools-mcp@chrome-devtools-plugins': true,
                    'figma@claude-plugins-official': true,
                    'gitlab-flow@zjy040525-coding-agents': true,
                    'modern-web-guidance@googlechrome': true,
                    'superpowers@claude-plugins-official': true,
                  },
                  // @keep-sorted
                  env: {
                    ...content.env,
                    ANTHROPIC_AUTH_TOKEN: config.magpie.gatewayKey,
                    CLAUDE_CODE_EFFORT_LEVEL: 'max',
                  },
                  // @keep-sorted
                  extraKnownMarketplaces: {
                    'chrome-devtools-plugins': {
                    // @keep-sorted
                      source: {
                        repo: 'ChromeDevTools/chrome-devtools-mcp',
                        source: 'github',
                      },
                    },
                    'claude-plugins-official': {
                    // @keep-sorted
                      source: {
                        repo: 'anthropics/claude-plugins-official',
                        source: 'github',
                      },
                    },
                    'googlechrome': {
                    // @keep-sorted
                      source: {
                        repo: 'GoogleChrome/modern-web-guidance',
                        source: 'github',
                      },
                    },
                    'zjy040525-coding-agents': {
                    // @keep-sorted
                      source: {
                        repo: 'zjy040525/coding-agents',
                        source: 'github',
                      },
                    },
                  },
                  language: 'chinese',
                  theme: 'auto',
                }
              }
              if (file.path.endsWith('.claude.json')) {
                if (fs.existsSync(path.join(config.home, file.path))) {
                  const userContent = JSON.parse(fs.readFileSync(path.join(config.home, file.path), 'utf-8'))
                  content = defu(content, userContent)
                }
              }
              file.content = JSON.stringify(content, null, 2)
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
    agent: 'claude',
    gateway: config.magpie.baseUrl,
    key_env: 'MAGPIE_KEY',
    model: config.magpie.gatewayModel,
  }))
  req.end()
}

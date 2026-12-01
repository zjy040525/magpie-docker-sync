import type { Config } from '../types'
import fs from 'node:fs'
import path from 'node:path'
import { defu } from 'defu'
import { getAgentConfig } from './getAgentConfig'

export async function claude(config: Config): Promise<void> {
  const data = await getAgentConfig(config.magpie, 'claude')
  for (const file of data.files) {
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
          permissions: {
            deny: [
              'Artifact',
            ],
          },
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

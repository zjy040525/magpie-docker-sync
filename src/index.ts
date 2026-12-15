#!/usr/bin/env node
import type { Config } from './types'
import os from 'node:os'
import process from 'node:process'
import { parseArgs } from 'node:util'
import { claude } from './core/claude'
import { codex } from './core/codex'
import { log } from './core/log'

const { values, positionals } = parseArgs({
  // @keep-sorted
  options: {
    // @keep-sorted
    'base-url': {
      type: 'string',
    },
    // @keep-sorted
    'cwd': {
      default: os.homedir(),
      type: 'string',
    },
    // @keep-sorted
    'gateway-key': {
      default: 'magpie',
      type: 'string',
    },
    // @keep-sorted
    'gateway-model': {
      default: 'magpie',
      type: 'string',
    },
    // @keep-sorted
    'gateway-url': {
      default: 'http://127.0.0.1:3425',
      type: 'string',
    },
  },
  allowPositionals: true,
})

const [command] = positionals
const gatewayUrl = values['gateway-url']

// @keep-sorted
const config: Config = {
  home: values.cwd,
  // @keep-sorted
  magpie: {
    baseUrl: values['base-url'] ?? gatewayUrl,
    gatewayKey: values['gateway-key'],
    gatewayModel: values['gateway-model'],
    gatewayUrl,
  },
}

async function main(): Promise<void> {
  if (command === 'claude') {
    log.info(`开始同步 ${command} 配置到 ${config.home}`)
    log.detail(`magpie: ${config.magpie.gatewayUrl}`)
    await claude(config)
  }
  else if (command === 'codex') {
    log.info(`开始同步 ${command} 配置到 ${config.home}`)
    log.detail(`magpie: ${config.magpie.gatewayUrl}`)
    await codex(config)
  }
  else {
    if (command) {
      log.error(`未知命令: ${command}`)
    }
    else {
      log.error('未指定命令')
    }
    log.detail('可用命令: claude、codex')
    return
  }
  log.success(`${command} 配置同步完成`)
}

main().catch((error: unknown) => {
  const message = error instanceof Error
    ? error.message
    : String(error)
  log.error(`同步失败: ${message}`)
  process.exitCode = 1
})

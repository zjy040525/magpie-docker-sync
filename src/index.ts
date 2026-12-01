#!/usr/bin/env node
import type { Config } from './types'
import os from 'node:os'
import { parseArgs } from 'node:util'
import { claude } from './core/claude'
import { codex } from './core/codex'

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
    await claude(config)
  }
  else if (command === 'codex') {
    await codex(config)
  }
}

main().catch(console.error)

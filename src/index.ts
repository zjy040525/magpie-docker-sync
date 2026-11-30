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
      default: 'http://127.0.0.1:3425',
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

// @keep-sorted
const config: Config = {
  home: values.cwd,
  // @keep-sorted
  magpie: {
    baseUrl: values['base-url'],
    gatewayKey: values['gateway-key'],
    gatewayModel: values['gateway-model'],
    gatewayUrl: values['gateway-url'],
  },
}

if (command === 'claude') {
  claude(config)
}
else if (command === 'codex') {
  codex(config)
}

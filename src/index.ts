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
    cwd: {
      default: os.homedir(),
      type: 'string',
    },
    // @keep-sorted
    key: {
      default: 'magpie',
      type: 'string',
    },
    // @keep-sorted
    model: {
      default: 'magpie',
      type: 'string',
    },
    // @keep-sorted
    url: {
      default: 'http://127.0.0.1:3425',
      type: 'string',
    },
  },
  allowPositionals: true,
})

const [command] = positionals

const config: Config = {
  home: values.cwd,
  magpie: {
    gatewayKey: values.key,
    model: values.model,
    publicUrl: values.url,
  },
}

if (command === 'claude') {
  claude(config)
}
else if (command === 'codex') {
  codex(config)
}

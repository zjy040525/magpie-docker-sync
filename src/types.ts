// @keep-sorted
export interface Config {
  home: string
  magpie: MagpieConfig
}

// @keep-sorted
export interface MagpieConfig {
  baseUrl: string
  gatewayKey: string
  gatewayModel: string
  gatewayUrl: string
}

export type MagpieSupportAgent = 'claude' | 'codex'

// @keep-sorted
export interface MagpieFile {
  content: string
  mode: string
  path: string
}

// @keep-sorted
export interface MagpieResponse {
  agent: string
  files: MagpieFile[]
  model: string
  notes: string[]
}

export interface MagpieError {
  error: {
    message: string
  }
}

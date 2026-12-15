import { styleText } from 'node:util'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { log } from '../src/core/log'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('log', () => {
  it('info 用 cyan 输出到 stdout', () => {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {})
    log.info('开始同步')
    expect(spy).toHaveBeenCalledWith(styleText('cyan', 'ℹ 开始同步'))
  })

  it('success 用 green 输出到 stdout', () => {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {})
    log.success('完成')
    expect(spy).toHaveBeenCalledWith(styleText('green', '✔ 完成'))
  })

  it('detail 用 dim 输出到 stdout', () => {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {})
    log.detail('写入 a.json')
    expect(spy).toHaveBeenCalledWith(styleText('dim', '  • 写入 a.json'))
  })

  it('error 用 red 输出到 stderr', () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    log.error('失败')
    expect(errorSpy).toHaveBeenCalledWith(styleText('red', '✖ 失败'))
    expect(logSpy).not.toHaveBeenCalled()
  })
})

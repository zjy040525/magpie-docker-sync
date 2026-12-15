import { styleText } from 'node:util'

// @keep-sorted
export const log = {
  detail(message: string): void {
    // eslint-disable-next-line no-console
    console.log(styleText('dim', `  • ${message}`))
  },
  error(message: string): void {
    console.error(styleText('red', `✖ ${message}`))
  },
  info(message: string): void {
    // eslint-disable-next-line no-console
    console.log(styleText('cyan', `ℹ ${message}`))
  },
  success(message: string): void {
    // eslint-disable-next-line no-console
    console.log(styleText('green', `✔ ${message}`))
  },
}

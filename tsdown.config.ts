import { defineConfig } from 'tsdown'

export default defineConfig({
  dts: {
    generator: 'tsgo',
    tsgo: {
      // 使用 npm 别名安装的 TypeScript 7，避免影响 typescript-eslint（仍用 TS 6）
      moduleUrl: import.meta.resolve('typescript7'),
    },
  },
  exports: true,
  // ...config options
})

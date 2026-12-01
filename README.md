# magpie-docker-sync

从 Docker 部署的 magpie 同步 Claude Code / Codex 配置到本机。

## 功能

- `claude`：拉取配置并写入 `.claude/settings.json` 等文件，自动注入网关密钥、插件市场与环境变量；已有的 `.claude.json` 会与远端配置合并（远端优先，本地独有字段保留）
- `codex`：拉取并改写 `.codex/config.toml`，移除 `env_key`、写入 `experimental_bearer_token`、将 `model_reasoning_effort` 设为 `max`，其余配置保持不变

## 环境要求

- Node.js 22.18+、24.11+ 或 26+（安装时构建依赖 tsdown 的版本要求）
- git（从 GitHub 安装时需要）

## 快速开始

项目未发布到 npm，直接通过 GitHub 运行。确保 magpie 的 `3425` 端口已映射到宿主机，或通过 `--gateway-url` 指定实际地址：

```bash
npx https://github.com/zjy040525/magpie-docker-sync claude \
  --gateway-url http://127.0.0.1:3425 \
  --gateway-key <your-gateway-key>

npx https://github.com/zjy040525/magpie-docker-sync codex \
  --gateway-url http://127.0.0.1:3425 \
  --gateway-key <your-gateway-key>
```

首次运行会克隆源码、安装依赖并构建，约需 20–30 秒；之后同一版本会复用 npx 缓存。

> 只执行 `npx <仓库地址>` 而不带子命令时不会做任何事，需要跟 `claude` 或 `codex`。

### 参数

| 参数              | 默认值                  | 说明                                                    |
| ----------------- | ----------------------- | ------------------------------------------------------- |
| `--gateway-url`   | `http://127.0.0.1:3425` | magpie 服务地址，CLI 向该地址请求配置                   |
| `--gateway-key`   | `magpie`                | 网关密钥，写入生成的鉴权配置                            |
| `--gateway-model` | `magpie`                | 模型名称，随请求发送给 magpie                           |
| `--base-url`      | 同 `--gateway-url`      | 写入 agent 配置的网关地址；未传时回退为 `--gateway-url` |
| `--cwd`           | 用户主目录              | 配置文件写入的根目录                                    |

`--gateway-url` 与 `--base-url` 的区别：前者是 CLI 访问 magpie 的地址；后者会随请求发送并写入生成的 agent 配置。两者可以不同，例如容器内的 agent 需要通过 `host.docker.internal` 访问宿主机时。

## 写入的文件

`claude`：

- `.claude/settings.json`：移除 `apiKeyHelper`，注入 `ANTHROPIC_AUTH_TOKEN`、`CLAUDE_CODE_EFFORT_LEVEL`、插件市场与启用项
- `.claude.json`：与本地已有文件合并，本地独有字段保留
- 其他由 magpie 返回的文件按原样写入

`codex`：

- `.codex/config.toml`：删除 `model_providers.magpie.env_key`，写入 `experimental_bearer_token`，设置 `model_reasoning_effort = "max"`
- 其他 `.toml` 文件仅做解析与序列化

## 开发

```bash
pnpm install
pnpm test
pnpm typecheck
pnpm lint
pnpm build
```

> 声明文件（dts）由 TypeScript 7（`tsgo`）生成；`typecheck` 和 `typescript-eslint` 仍使用 TypeScript 6。TypeScript 7 通过 `typescript7` 别名安装，避免版本冲突。

## License

MIT © [zjy040525](https://github.com/zjy040525)

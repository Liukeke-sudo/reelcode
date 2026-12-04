# 贡献指南

感谢你想参与 reelcode。这份文档只讲三件事：**怎么跑起来、怎么提、我们看什么。**

## 1. 本地开发

```bash
git clone https://github.com/<your-org>/reelcode.git
cd reelcode
node src/cli.js doctor          # 环境必须全绿
node src/cli.js render examples/hello-world
```

没有 `npm install` 这一步——内核零依赖。你需要的只有 Node ≥ 20、FFmpeg、一个 Chromium 系浏览器。

## 2. 提交前自检

```bash
node src/cli.js doctor
node src/cli.js inspect examples/hello-world
node src/cli.js render examples/hello-world --out /tmp/check.mp4
```

改变渲染逻辑的 PR，请附上**渲染前后的对比帧**（各一张图即可），比文字描述有用十倍。

## 3. 提 PR

- 分支命名：`feat/xxx`、`fix/xxx`、`plugin/xxx`
- 提交信息：`feat: 加入卡拉OK字幕预设`（Conventional Commits）
- 一个 PR 只做一件事。混合重构 + 新功能的 PR 会被要求拆分。

### 插件 PR 的额外要求

| 项 | 要求 |
|---|---|
| manifest | 字段齐全，`license` 必须声明 |
| fixtures | 至少一个输入/期望输出用例 |
| 依赖 | **零 npm 依赖**。插件是纯函数，不许 `fetch` / `child_process` |
| 体积 | 单个插件 < 200 KB（不含素材） |

## 4. 代码风格

- ESM，不用 CommonJS
- 不引入构建步骤（`src/` 直接可跑）
- 不引入运行时依赖，除非有压倒性理由并在 PR 里说明
- 面向用户的文案：中文优先，可附英文

## 5. 我们在 review 里看什么

1. **可复现**：别人 clone 下来能不能跑出一样的结果
2. **降级而非崩溃**：插件失败不该让整个渲染挂掉
3. **隐私边界**：任何新增的网络请求都要被质疑
4. **许可干净**：没有来路不明的素材

## 6. 报告问题

请附：`node src/cli.js doctor` 输出、`project.json`（脱敏）、报错日志、你的平台。

## 7. 行为准则

参与本项目即表示同意遵守 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)。

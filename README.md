# reelcode

**本地优先 · 插件化 · 可商用的竖屏视频生产管线**

[English](README.en.md) · [插件规范](docs/PLUGIN-SPEC.md) · [路线图](docs/ROADMAP.md) · [贡献指南](CONTRIBUTING.md)

---

## 这是什么

reelcode 把「一条口播 → 一条能发的竖屏短视频」这件事，拆成三个可复用的层次：

1. **项目文件**（`project.json`）—— 时间轴、字幕、场景、音效触发点，纯 JSON，可版本控制、可 diff、可被程序生成。
2. **渲染内核**（`src/`）—— 把 JSON 变成 HTML 舞台，用无头浏览器逐帧截图，再交给 ffmpeg 编码成 MP4。零运行时依赖，只用 Node 内置能力 + 本机浏览器 + ffmpeg。
3. **素材库**（`plugins/`）—— 动画、字幕预设、转场、音效都是独立插件，通过统一的 manifest 接入。插件只负责"生产素材"，是否使用由用户决定。

一句话：**同一个 `project.json`，既能被脚本生成，也能被 Web UI 拖出来，最终输出完全一致。**

![demo](docs/demo-frame.jpg)

---

## 快速开始（5 分钟）

### 前置条件

| 依赖 | 版本 | 说明 |
|---|---|---|
| Node.js | ≥ 20 | 内核用到内置 `fetch` / `WebSocket` |
| FFmpeg | ≥ 5 | 编码与音频处理 |
| Chromium 系浏览器 | Chrome / Edge / Chromium 任一 | 用于逐帧渲染 |

安装：

```bash
# macOS
brew install node ffmpeg
# Ubuntu / Debian
sudo apt install nodejs npm ffmpeg chromium-browser
# Windows（推荐 winget）
winget install OpenJS.NodeJS.LTS Gyan.FFmpeg
winget install Microsoft.Edge          # 或者装 Chrome
```

### 跑通示例

```bash
git clone https://github.com/<your-org>/reelcode.git
cd reelcode
node src/cli.js doctor          # 应该看到 node / browser / ffmpeg 三项都是绿的
node src/cli.js render examples/hello-world
# → examples/hello-world/out/hello-world.mp4
```

`doctor` 里如果浏览器或 ffmpeg 显示未找到，用环境变量指定绝对路径：

```bash
REELCODE_BROWSER="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
REELCODE_FFMPEG="/opt/homebrew/bin/ffmpeg" \
node src/cli.js render examples/hello-world
```

---

## 命令

```bash
reelcode doctor                     # 环境自检
reelcode inspect <项目目录>          # 打印时间轴结构
reelcode render <项目目录>           # 渲染成 MP4
       --out <文件>                  # 自定义输出路径
       --keep-frames                 # 保留中间帧（调试用）
```

---

## 项目文件格式

```json
{
  "name": "hello-world",
  "width": 1080, "height": 1920, "fps": 60, "duration": 6,
  "safeArea": { "top": 10, "bottom": 20, "x": 8 },
  "scenes": [
    { "start": 0, "end": 2, "kicker": "REELCODE", "title": "标题", "body": "副标题" }
  ],
  "subtitles": [
    { "start": 0, "end": 2, "text": "关键词用 *星号* 包起来会高亮" }
  ],
  "audio": { "file": "voice.m4a" }
}
```

**安全区是硬约束**：`top 10% / bottom 20% / x 8%` 对应抖音、小红书的按钮与状态栏遮挡区。字幕永远压在 80% 线以上。

---

## 目录结构

```
reelcode/
├── src/
│   ├── render.js          舞台 HTML 生成 + CDP 逐帧截图 + ffmpeg 编码
│   └── cli.js             doctor / inspect / render
├── templates/             舞台主题（默认 paper-tech）
├── plugins/               素材库插件（动画 / 字幕预设 / 转场 / 音效）
├── examples/hello-world/  最小可运行示例
├── docs/                  插件规范、路线图
├── SKILL.md               给 AI 编码助手看的技能说明（Harness / Claude Code 等）
└── ui/                    Web 可视化编辑器（AGPL-3.0，见路线图第二阶段）
```

---

## 许可证

**open-core 双许可**：

| 范围 | 许可证 | 原因 |
|---|---|---|
| `src/` `templates/` `plugins/` CLI | **MIT** | 采用门槛尽量低，便于被集成与二次分发 |
| `ui/`（Web 编辑器） | **AGPL-3.0** | 防止被直接包装成闭源托管服务；我们自己保留商业授权 |

第三方插件沿用自身许可证，需在 manifest 的 `license` 字段声明。

---

## 路线图

| 阶段 | 目标 | 状态 |
|---|---|---|
| 一 | 开源化封装：目录结构、CLI、最小示例、文档 | ✅ 本仓库 |
| 二 | Web 可视化界面（React + Remotion），操作序列化为 JSON | 📋 规划中，见 [ROADMAP](docs/ROADMAP.md) |
| 三 | 插件素材库：三层库、使用频率个性化、本地优先隐私边界 | 📋 规范已定，见 [PLUGIN-SPEC](docs/PLUGIN-SPEC.md) |

---

## 为什么不是又一个剪映插件

剪映、CapCut 的问题是**没有真相源**：你在时间轴上拖出来的东西，无法被版本控制、无法被脚本批量生成、无法被另一个人复现。

reelcode 的立场是：**先有 JSON，再有界面。** 时间轴是一份可读的文件，UI 只是这份文件的一个视图。这样"人工微调"和"程序生成"才能共用同一套真相源。

---

## 贡献

见 [CONTRIBUTING.md](CONTRIBUTING.md)。我们特别欢迎**插件**贡献——一个字幕预设、一个转场、一个音效包，都是独立可合并的小 PR。

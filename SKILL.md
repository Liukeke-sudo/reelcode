---
name: reelcode
description: 用 reelcode 生产竖屏短视频。当需要把口播/文案做成 9:16 MP4、写 project.json 时间轴、或扩展字幕/转场/音效插件时使用。本仓库是渲染内核 + CLI，Web UI 在 ui/ 分支规划中。
---

# reelcode · 技能说明

## 什么时候用

- 把一条口播录音/视频 + 文案，做成可发布的竖屏短视频
- 需要**可版本控制**的时间轴（不是拖拽出来的黑盒工程文件）
- 需要批量生成同版式、不同文案的系列视频

## 三条硬规则（先记住）

1. **安全区是硬约束**：顶 10% / 底 20% / 左右各 8%。字幕底边永远不低于 80% 线。
2. **一份真相源**：所有视觉状态都来自 `project.json`。不要绕过它去改 HTML。
3. **插件只生产素材**：插件不碰时间轴，是否使用由项目决定。

## 最短路径

```bash
node src/cli.js doctor                     # 环境自检
node src/cli.js inspect examples/hello-world
node src/cli.js render examples/hello-world
```

渲染管线：`project.json` → 舞台 HTML → 无头浏览器逐帧截图 → ffmpeg 编码。

## 写 project.json 的要点

- `duration` 必须覆盖所有 scene 和 subtitle
- scene 的 `title` 支持 `\n` 换行
- 字幕里用 `*词*` 标记高亮，渲染时自动套荧光笔底
- 字幕字号按字数自适应（46–68px），不要手动指定
- 有旁白时把音频放进项目目录，`audio.file` 写相对路径

## 常见问题

| 现象 | 原因 | 处理 |
|---|---|---|
| `doctor` 报 browser 未找到 | 没装 Chromium 系浏览器 | 设 `REELCODE_BROWSER` |
| 渲染卡在 0 帧 | 浏览器启动超时 | 关掉杀软/降低并发，或换 Chrome |
| 字体不对 | 缺中文字体 | 装 Noto Sans CJK |
| 成片发虚 | crf 太高 | 改 `encode()` 的 `-crf 18` 为 14 |

## 扩展点

- 新字幕预设 → `plugins/<id>/`，照 `caption-pop` 抄
- 新主题 → `templates/<id>/`
- 新 CLI 命令 → `src/cli.js`，保持零依赖

## 不要做的事

- 不要在 `src/` 里引入 npm 依赖（除非有压倒性理由）
- 不要让插件执行网络请求或起子进程
- 不要破坏"降级而非崩溃"：单个插件出错，成片仍要能出

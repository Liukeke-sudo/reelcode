# reelcode Web UI

本目录采用 **AGPL-3.0**（见 LICENSE）。核心引擎是 MIT，两者边界清晰。

## 状态

未实现。当前是占位符，规划见 ../docs/ROADMAP.md 阶段二。

## 架构（已定）

    project.json  ← 唯一真相源
         │
    ┌────┴────┐
 读 │         │ 写
Remotion    可视化编辑器
Composition  (拖拽/属性)
    │         │
    └──► MP4 ◄┘

Remotion Composition 由 project.json **生成**，不手写。
UI 每次拖拽都写回 JSON，保证"人拖的"和"脚本生的"永远一致。

## 规划中的技术栈

- React 19 + Vite
- @remotion/player 做预览（帧级精确）
- Zustand 管理状态，直接序列化为 project.json
- Radix + Tailwind 做 UI

## 里程碑

2.1 脚手架  3 天
2.2 多轨时间轴  5 天
2.3 字幕预设面板  3 天
2.4 素材库面板  3 天
2.5 一键导出  2 天
2.6 导入导出 JSON  1 天
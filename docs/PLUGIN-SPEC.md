# reelcode 插件规范 v0.1

> 本文是插件的**唯一契约**。核心只依赖这份契约，不依赖任何具体插件。

## 1. 设计立场

插件**不直接操作时间轴**。

它只做两件事：
1. 声明自己能生产什么（`manifest.json`）
2. 在给定输入下产出一个**素材对象**

是否使用这个素材、插入到第几秒、叠在哪条轨——全部由项目作者（人或脚本）决定。这条规则换来三件事：插件可独立测试、可被禁用而不影响成片、可以安全地失败（产不出素材就跳过）。

## 2. 目录结构

```
plugins/<plugin-id>/
├── manifest.json     必填
├── index.js          必填，默认导出 { produce }
├── README.md         建议
└── fixtures/         建议：一组输入/期望输出，供 CI 校验
```

## 3. manifest.json

```json
{
  "id": "caption-pop",
  "name": "逐字弹入字幕",
  "version": "0.1.0",
  "type": "caption",
  "license": "MIT",
  "author": "reelcode",
  "description": "逐字上浮 + 缩放回弹，关键词自动高亮",
  "inputs": ["text", "timeRange", "keywords"],
  "outputs": ["layer"],
  "params": {
    "stagger":   { "type": "number", "default": 0.028, "min": 0.01, "max": 0.1, "unit": "s" },
    "bounce":    { "type": "number", "default": 1.4,   "min": 1.0,  "max": 2.0 },
    "highlight": { "type": "boolean", "default": true }
  },
  "peakTier": "free",
  "engines": { "reelcode": ">=0.1.0" }
}
```

### 字段约定

| 字段 | 必填 | 说明 |
|---|---|---|
| `id` | ✅ | 全局唯一，小写短横线 |
| `version` | ✅ | semver |
| `type` | ✅ | `caption` \| `transition` \| `animation` \| `sfx` \| `theme` |
| `license` | ✅ | SPDX 标识；缺失的插件不应被加载 |
| `inputs` / `outputs` | ✅ | 用于校验与 UI 连线 |
| `params` | — | 声明式参数，UI 直接据此生成控件 |
| `peakTier` | — | `free` \| `pro`，为 open-core 预留 |

## 4. 插件接口

```js
// plugins/caption-pop/index.js
export default {
  /**
   * @param {object} input   由核心传入，结构见下
   * @param {object} params  用户在 UI 里调过的参数（已合并默认值）
   * @returns {object} 素材对象；返回 null 表示"本段不适合我"，属于正常结果
   */
  produce(input, params) { ... }
};
```

### 输入

```ts
type Input = {
  text: string;              // 已去掉标记的纯文本
  timeRange: [number, number];
  keywords?: { text: string; start: number }[];
  width: number; height: number;
  safeArea: { top: number; bottom: number; x: number };
  theme?: Record<string, string>;
};
```

### 输出（素材对象）

```ts
type Material = {
  kind: 'layer';
  id: string;
  // 只描述"长什么样、什么时候出现"，不描述"放在第几轨"
  render: {
    html: string;            // 片段 HTML
    css?: string;            // 注入到舞台的 CSS
    enterAt: number;         // 相对项目起点的秒
    exitAt: number;
  };
  meta: { pluginId: string; version: string; cost?: 'low' | 'mid' | 'high' };
};
```

**核心会对 `html` 做一次白名单清洗**（允许标签：`div span b i u em strong br`；禁止 `script` / 内联事件 / `url()`），插件不需要也不应该关心安全性。

## 5. 三层素材库

| 层 | 位置 | 来源 | 是否上传 |
|---|---|---|---|
| **内置** | `plugins/`（随仓库） | 官方维护 | 随仓库分发 |
| **本地** | `~/.reelcode/library/` | 用户新增/改过的预设，自动落盘 | ❌ 永不上传 |
| **社区** | 远程索引（可选） | 用户主动发布非私密素材 | 仅 manifest + 预览图 |

加载优先级：**本地 > 内置**（用户覆盖是预期行为）。社区层需要显式开启，默认关闭。

## 6. "越用越不一样"

素材库里维护一份**本地使用记录** `~/.reelcode/usage.json`：

```json
{ "caption-pop": { "uses": 42, "lastUsed": "2025-12-01", "pinned": false } }
```

排序权重 = `使用频率 × 0.6 + 最近使用 × 0.3 + 用户置顶 × 0.1`。

**这份记录只留在本地**，不参与任何网络请求。隐私边界就是：出你机器的只有你主动点"发布"的那些素材。

## 7. 校验

```bash
node src/cli.js plugin check plugins/caption-pop
```

会检查：manifest 必填字段、`index.js` 能否导入、`fixtures/` 里每个用例的产出是否符合 Material 结构。

## 8. 版本兼容

- 插件声明 `engines.reelcode`，核心不满足时**跳过加载并告警**，不中断渲染。
- `produce` 抛异常时，核心记录错误并跳过该插件，成片继续输出（降级而非崩溃）。

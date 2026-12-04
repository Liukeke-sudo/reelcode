/**
 * caption-pop · 逐字弹入字幕
 * 契约见 docs/PLUGIN-SPEC.md：只产出素材，不碰时间轴。
 */
const esc = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export default {
  produce(input, params = {}) {
    const { text, timeRange } = input;
    if (!text || !Array.isArray(timeRange)) return null;

    const stagger = params.stagger ?? 0.028;
    const bounce = params.bounce ?? 1.4;
    const highlight = params.highlight !== false;

    const kw = new Set((input.keywords || []).map((k) => k.text));
    const chars = [...text];
    const total = stagger * chars.length;

    // 弹入总时长不能超过这一条的时长，否则会拖到下一句
    const dur = timeRange[1] - timeRange[0];
    const scale = Math.min(1, dur * 0.45 / Math.max(total, 0.001));
    const step = stagger * scale;

    const spans = chars
      .map((ch, i) => {
        const isKw = highlight && kw.has(ch);
        const cls = 'ch' + (isKw ? ' hl' : '');
        const txt = ch === ' ' ? '&nbsp;' : esc(ch);
        const delay = (i * step).toFixed(4);
        return `<span class="${cls}" style="animation-delay:${delay}s">${txt}</span>`;
      })
      .join('');

    return {
      kind: 'layer',
      id: `caption-pop-${timeRange[0].toFixed(2)}`,
      render: {
        html: `<div class="rc-caption-pop">${spans}</div>`,
        css: `
.rc-caption-pop{display:inline-flex;flex-wrap:wrap;justify-content:center}
.rc-caption-pop .ch{display:inline-block;white-space:pre;opacity:0;
  animation:rcPop .20s cubic-bezier(.2,${bounce.toFixed(2)},.4,1) forwards}
.rc-caption-pop .ch.hl{background:linear-gradient(transparent 48%,#FFEE63 48%);border-radius:4px;color:#12463F}
@keyframes rcPop{from{opacity:0;transform:translateY(22px) scale(.55)}
  to{opacity:1;transform:translateY(0) scale(1)}}`,
        enterAt: timeRange[0],
        exitAt: timeRange[1]
      },
      meta: { pluginId: 'caption-pop', version: '0.1.0', cost: 'low' }
    };
  }
};

#!/usr/bin/env node
/**
 * reelcode CLI
 *   reelcode doctor                 检查环境
 *   reelcode inspect <project>      查看项目结构
 *   reelcode render <project> [--out file.mp4] [--keep-frames]
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { buildStage, capture, encode, findBrowser, findFfmpeg } from './render.js';

const argv = process.argv.slice(2);
const cmd = argv[0];
const flags = {};
const pos = [];
for (let i = 1; i < argv.length; i++) {
  if (argv[i].startsWith('--')) {
    const k = argv[i].slice(2);
    const next = argv[i + 1];
    if (next && !next.startsWith('--')) { flags[k] = next; i++; } else { flags[k] = true; }
  } else pos.push(argv[i]);
}

function die(msg) { console.error('✖ ' + msg); process.exit(1); }
function ok(msg) { console.log('✔ ' + msg); }

function loadProject(dir) {
  const file = path.join(dir, 'project.json');
  if (!fs.existsSync(file)) die(`找不到 ${file}`);
  const p = JSON.parse(fs.readFileSync(file, 'utf8'));
  const errs = [];
  if (!p.duration || p.duration <= 0) errs.push('duration 必须大于 0');
  if (!Array.isArray(p.scenes) || !p.scenes.length) errs.push('scenes 不能为空');
  if (!p.fps) p.fps = 60;
  if (!p.width) p.width = 1080;
  if (!p.height) p.height = 1920;
  for (const s of p.scenes || []) {
    if (typeof s.start !== 'number' || typeof s.end !== 'number') errs.push(`场景 ${s.title || '?'} 缺少 start/end`);
  }
  for (const s of p.subtitles || []) {
    if (typeof s.start !== 'number' || typeof s.end !== 'number') errs.push('字幕缺少 start/end');
  }
  if (errs.length) die('project.json 校验失败:\n  - ' + errs.join('\n  - '));
  return p;
}

if (!cmd || cmd === 'help' || cmd === '--help') {
  console.log(`reelcode · 本地优先的竖屏视频生产管线

用法:
  reelcode doctor                     检查 node / 浏览器 / ffmpeg
  reelcode inspect <项目目录>          打印时间轴结构
  reelcode render <项目目录>           渲染成 MP4
       --out <文件>                    输出路径（默认 ./out/<name>.mp4）
       --keep-frames                   保留中间帧

示例:
  node src/cli.js render examples/hello-world
`);
  process.exit(0);
}

if (cmd === 'doctor') {
  const browser = findBrowser();
  const ff = spawnSync(findFfmpeg(), ['-version'], { stdio: 'ignore' });
  console.log('reelcode doctor');
  console.log('  node      ', process.version);
  console.log('  platform  ', process.platform);
  console.log('  browser   ', browser || '✖ 未找到（设置 REELCODE_BROWSER）');
  console.log('  ffmpeg    ', ff.status === 0 ? 'ok (' + findFfmpeg() + ')' : '✖ 未找到（设置 REELCODE_FFMPEG）');
  process.exit(browser && ff.status === 0 ? 0 : 1);
}

if (cmd === 'inspect') {
  const dir = pos[0] || die('缺少项目目录');
  const p = loadProject(dir);
  console.log(`${p.name || dir}  ${p.width}x${p.height} @ ${p.fps}fps  ${p.duration}s`);
  console.log('场景:');
  for (const s of p.scenes) console.log(`  ${String(s.start).padStart(6)}–${String(s.end).padEnd(6)}  ${s.title || ''}`);
  if (p.subtitles?.length) {
    console.log(`字幕: ${p.subtitles.length} 条`);
    for (const s of p.subtitles) console.log(`  ${String(s.start).padStart(6)}–${String(s.end).padEnd(6)}  ${s.text}`);
  }
  process.exit(0);
}

if (cmd === 'render') {
  const dir = pos[0] || die('缺少项目目录');
  const project = loadProject(dir);
  const out = flags.out || path.join(dir, 'out', (project.name || 'output') + '.mp4');
  fs.mkdirSync(path.dirname(out), { recursive: true });

  const framesDir = flags['keep-frames']
    ? path.join(dir, 'frames')
    : path.join(os.tmpdir(), 'reelcode-frames-' + Date.now());

  const htmlFile = path.join(os.tmpdir(), 'reelcode-stage-' + Date.now() + '.html');
  fs.writeFileSync(htmlFile, buildStage(project), 'utf8');

  (async () => {
    ok(`项目 ${project.name || dir}`);
    console.log(`   ${project.width}x${project.height} @ ${project.fps}fps  ${project.duration}s`);
    console.log('→ 逐帧截图…');
    const t0 = Date.now();
    const res = await capture({
      project, htmlFile, outDir: framesDir,
      onProgress: (i, total, el) => {
        const rate = i / Math.max(el, 0.001);
        process.stdout.write(`\r   ${i}/${total} 帧  ${rate.toFixed(1)} fps  `);
      }
    });
    console.log(`\r   ${res.frames} 帧完成，用时 ${((Date.now() - t0) / 1000).toFixed(0)}s   `);

    const audio = project.audio && project.audio.file
      ? path.resolve(dir, project.audio.file) : null;
    console.log('→ 编码…');
    await encode({ project, framesDir, outFile: out, audioFile: audio && fs.existsSync(audio) ? audio : null });
    if (!flags['keep-frames']) fs.rmSync(framesDir, { recursive: true, force: true });
    ok('完成: ' + out);
    const st = fs.statSync(out);
    console.log(`   ${(st.size / 1048576).toFixed(1)} MB`);
  })().catch((e) => die(e.message));
}

if (cmd !== 'render') die('未知命令: ' + cmd);

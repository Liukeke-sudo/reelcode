/**
 * reelcode · render core
 * 把 project.json 变成 MP4：生成 HTML 舞台 → 无头浏览器逐帧截图 → ffmpeg 编码
 * 零运行时依赖，只用 Node 内置能力 + 本机 ffmpeg / Chromium。
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------------- 浏览器探测 ---------------- */
const CANDIDATES = {
  win32: [
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'
  ],
  darwin: [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'
  ],
  linux: ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']
};

export function findBrowser() {
  if (process.env.REELCODE_BROWSER && fs.existsSync(process.env.REELCODE_BROWSER)) {
    return process.env.REELCODE_BROWSER;
  }
  for (const p of CANDIDATES[process.platform] || []) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

export function findFfmpeg() {
  if (process.env.REELCODE_FFMPEG) return process.env.REELCODE_FFMPEG;
  return process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg';
}

/* ---------------- 舞台 HTML ---------------- */
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function buildStage(project) {
  const W = project.width || 1080;
  const H = project.height || 1920;
  const px = (pct) => Math.round((pct / 100) * H);
  const sx = Math.round((project.safeArea?.x ?? 8) / 100 * W);
  const sb = Math.round((project.safeArea?.bottom ?? 20) / 100 * H);
  const st = Math.round((project.safeArea?.top ?? 10) / 100 * H);

  const data = JSON.stringify({
    scenes: project.scenes || [],
    subtitles: project.subtitles || [],
    duration: project.duration
  });

  return `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8">
<title>${esc(project.name || 'reelcode')}</title>
<style>
:root{--paper:#F4EFE4;--ink:#17211C;--cy:#0E8C7F;--am:#C9761F;--hl:#FFEE63;--dim:#7C7263;
  --mono:ui-monospace,"Cascadia Mono",Consolas,monospace}
*{box-sizing:border-box;-webkit-font-smoothing:antialiased;margin:0}
html,body{width:${W}px;height:${H}px;overflow:hidden;background:var(--paper)}
#stage{position:relative;width:${W}px;height:${H}px;overflow:hidden;
  font-family:"HarmonyOS Sans SC","PingFang SC","Microsoft YaHei",system-ui,sans-serif;color:var(--ink)}
.grid{position:absolute;inset:0;
  background-image:linear-gradient(rgba(14,140,127,.10) 1px,transparent 1px),
  linear-gradient(90deg,rgba(14,140,127,.10) 1px,transparent 1px);background-size:54px 54px}
.corner{position:absolute;width:46px;height:46px;border:3px solid rgba(14,140,127,.55)}
.c1{left:44px;top:44px;border-right:0;border-bottom:0}.c2{right:44px;top:44px;border-left:0;border-bottom:0}
.c3{left:44px;bottom:44px;border-right:0;border-top:0}.c4{right:44px;bottom:44px;border-left:0;border-top:0}
#live{position:absolute;left:${sx}px;right:${sx}px;top:${st + 120}px;bottom:${sb + 320}px;
  display:flex;flex-direction:column;justify-content:center}
#title{font-size:72px;font-weight:900;line-height:1.24;white-space:pre-line}
#body{margin-top:20px;font-size:34px;font-weight:800;color:var(--dim);line-height:1.5}
#kicker{font-family:var(--mono);font-size:19px;letter-spacing:5px;color:var(--cy);font-weight:800;margin-bottom:16px}
#sub{position:absolute;left:${sx}px;right:${sx}px;bottom:${sb}px;text-align:center;
  font-size:60px;font-weight:900;line-height:1.3;min-height:170px;
  display:flex;align-items:flex-end;justify-content:center;flex-wrap:wrap}
.ch{display:inline-block;white-space:pre}
.ch.hl{background:linear-gradient(transparent 48%,var(--hl) 48%);border-radius:4px;color:#12463F}
</style></head><body>
<div id="stage">
  <div class="grid"></div>
  <div class="corner c1"></div><div class="corner c2"></div>
  <div class="corner c3"></div><div class="corner c4"></div>
  <div id="live"><div id="kicker"></div><div id="title"></div><div id="body"></div></div>
  <div id="sub"></div>
</div>
<script>
var D=${data};
function seg(t,a,b){return b<=a?(t>=a?1:0):Math.max(0,Math.min(1,(t-a)/(b-a)))}
function eo(x){return 1-Math.pow(1-x,3)}
function eb(x){var c1=1.4,c3=c1+1;return 1+c3*Math.pow(x-1,3)+c1*Math.pow(x-1,2)}
var lastSub='';
function tick(t){
  var sc=null;
  for(var i=0;i<D.scenes.length;i++){var s=D.scenes[i];if(t>=s.start&&t<s.end){sc=s;break}}
  if(sc){
    document.getElementById('kicker').textContent=sc.kicker||'';
    document.getElementById('title').textContent=sc.title||'';
    document.getElementById('body').textContent=sc.body||'';
    var p=eo(seg(t,sc.start,sc.start+0.45));
    document.getElementById('title').style.opacity=p;
    document.getElementById('title').style.transform='translateY('+((1-p)*26).toFixed(1)+'px)';
    document.getElementById('body').style.opacity=eo(seg(t,sc.start+0.25,sc.start+0.75));
  }else{
    document.getElementById('kicker').textContent='';
    document.getElementById('title').textContent='';
    document.getElementById('body').textContent='';
  }
  var line=null;
  for(var j=0;j<D.subtitles.length;j++){var x=D.subtitles[j];if(t>=x.start&&t<x.end){line=x;break}}
  var subEl=document.getElementById('sub');
  if(!line){subEl.innerHTML='';return}
  if(line.text!==lastSub){
    lastSub=line.text;
    var out='',open=false;
    for(var k=0;k<line.text.length;k++){
      var ch=line.text[k];
      if(ch==='*'){open=!open;continue}
      out+='<span class="ch'+(open?' hl':'')+'">'+(ch===' '?'&nbsp;':ch)+'</span>';
    }
    subEl.innerHTML=out;
    subEl.style.fontSize=Math.max(46,Math.min(68,Math.round(900/Math.max(1,line.text.replace(/\\*/g,'').length))))+'px';
    subEl.__chars=[].slice.call(subEl.children);
    subEl.__start=line.start;
  }
  var chars=subEl.__chars||[];
  for(var m=0;m<chars.length;m++){
    var pp=Math.max(0,Math.min(1,(t-subEl.__start-m*0.028)/0.20));
    chars[m].style.opacity=Math.min(1,pp*2.2);
    chars[m].style.transform='translateY('+((1-pp)*22).toFixed(1)+'px) scale('+(0.55+0.45*eb(pp)).toFixed(3)+')';
  }
}
window.__seek=function(t){return new Promise(function(res){tick(t);requestAnimationFrame(function(){res()})})};
window.__ready=true;
tick(0);
</script></body></html>`;
}

/* ---------------- CDP ---------------- */
class CDP {
  constructor(url) {
    this.ws = new WebSocket(url);
    this.id = 0;
    this.pending = new Map();
    this.opened = new Promise((res, rej) => {
      this.ws.addEventListener('open', res);
      this.ws.addEventListener('error', () => rej(new Error('CDP 连接失败')));
    });
    this.ws.addEventListener('message', (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && this.pending.has(m.id)) {
        const { resolve, reject } = this.pending.get(m.id);
        this.pending.delete(m.id);
        m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result);
      }
    });
  }
  async send(method, params = {}, timeout = 60000) {
    await this.opened;
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      const to = setTimeout(() => { this.pending.delete(id); reject(new Error('timeout ' + method)); }, timeout);
      this.pending.set(id, {
        resolve: (v) => { clearTimeout(to); resolve(v); },
        reject: (e) => { clearTimeout(to); reject(e); }
      });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expr, awaitPromise = true) {
    const r = await this.send('Runtime.evaluate', { expression: expr, awaitPromise, returnByValue: true });
    if (r.exceptionDetails) throw new Error('page error: ' + JSON.stringify(r.exceptionDetails.text || r.exceptionDetails));
    return r.result && r.result.value;
  }
}

/* ---------------- 逐帧截图 ---------------- */
export async function capture({ project, htmlFile, outDir, onProgress }) {
  const browser = findBrowser();
  if (!browser) throw new Error('找不到 Chromium 浏览器，请设置 REELCODE_BROWSER 指向 chrome/edge 可执行文件');

  const W = project.width || 1080, H = project.height || 1920;
  const fps = project.fps || 60;
  const total = Math.round(project.duration * fps);
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  const port = 9400 + Math.floor(Math.random() * 200);
  const profile = path.join(os.tmpdir(), 'reelcode-' + Date.now());
  const proc = spawn(browser, [
    '--headless=new', '--remote-debugging-port=' + port, '--remote-allow-origins=*',
    '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--mute-audio',
    '--force-device-scale-factor=1', `--window-size=${W},${H}`,
    '--user-data-dir=' + profile, 'file:///' + htmlFile.replace(/\\/g, '/')
  ], { stdio: 'ignore', windowsHide: true });
  process.on('exit', () => { try { proc.kill(); } catch {} });

  let ws;
  for (let i = 0; i < 160; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/json/list`);
      const list = await r.json();
      const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      if (page) { ws = page.webSocketDebuggerUrl; break; }
    } catch { /* 等待启动 */ }
    await sleep(250);
  }
  if (!ws) { try { proc.kill(); } catch {} throw new Error('浏览器启动超时'); }

  const cdp = new CDP(ws);
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: W, height: H, deviceScaleFactor: 1, mobile: false, screenWidth: W, screenHeight: H
  });
  await sleep(300);
  for (let i = 0; i < 120; i++) {
    if (await cdp.eval('!!window.__ready').catch(() => false)) break;
    await sleep(120);
  }

  const t0 = Date.now();
  for (let i = 0; i < total; i++) {
    await cdp.eval(`window.__seek(${(i / fps).toFixed(5)})`);
    const shot = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 92 });
    fs.writeFileSync(path.join(outDir, 'f' + String(i).padStart(5, '0') + '.jpg'), Buffer.from(shot.data, 'base64'));
    if (onProgress && (i % 30 === 0 || i === total - 1)) {
      onProgress(i + 1, total, (Date.now() - t0) / 1000);
    }
  }
  try { proc.kill(); } catch {}
  return { frames: total, outDir };
}

/* ---------------- 编码 ---------------- */
export function encode({ project, framesDir, outFile, audioFile, onLog }) {
  const fps = project.fps || 60;
  const args = ['-hide_banner', '-y', '-framerate', String(fps), '-start_number', '0',
    '-i', path.join(framesDir, 'f%05d.jpg')];
  if (audioFile) args.push('-i', audioFile);
  args.push('-vf', 'scale=in_range=pc:out_range=tv,format=yuv420p');
  if (audioFile) args.push('-map', '0:v:0', '-map', '1:a:0', '-c:a', 'aac', '-ar', '48000', '-b:a', '192k', '-ac', '2');
  args.push('-c:v', 'libx264', '-preset', 'medium', '-crf', '18',
    '-r', String(fps), '-pix_fmt', 'yuv420p', '-color_range', 'tv',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
    '-movflags', '+faststart');
  if (audioFile) args.push('-shortest');
  args.push(outFile);

  const logFile = path.join(os.tmpdir(), 'reelcode-ffmpeg-' + Date.now() + '.log');
  const out = fs.openSync(logFile, 'w');
  return new Promise((resolve, reject) => {
    const p = spawn(findFfmpeg(), args, { stdio: ['ignore', 'ignore', out] });
    p.on('close', (code) => {
      try { fs.closeSync(out); } catch {}
      if (code === 0) return resolve(outFile);
      let err = '';
      try { err = fs.readFileSync(logFile, 'utf8'); } catch {}
      reject(new Error('ffmpeg 失败:\n' + err.slice(-1500)));
    });
  });
}

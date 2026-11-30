// 2D 画布：背景纹样、包装印花、吊卡、草莓切片
import { mix, hexToRgb } from './data.js';

export function rgba(hex, a) { const [r, g, b] = hexToRgb(hex); return `rgba(${r},${g},${b},${a})`; }
export function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; }
function lum(hex) { const [r, g, b] = hexToRgb(hex); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; }

// ---------- 小图案 ----------
export function drawMotif(ctx, type, x, y, s, color, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.fillStyle = color; ctx.strokeStyle = color;
  ctx.beginPath();
  switch (type) {
    case 'star': {
      for (let i = 0; i < 10; i++) { const r = i % 2 ? s * 0.42 : s; const a = -Math.PI / 2 + i * Math.PI / 5; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      ctx.closePath(); ctx.lineJoin = 'round'; ctx.lineWidth = s * 0.25; ctx.stroke(); ctx.fill(); break; }
    case 'sparkle': {
      for (let i = 0; i < 8; i++) { const r = i % 2 ? s * 0.22 : s; const a = -Math.PI / 2 + i * Math.PI / 4; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      ctx.closePath(); ctx.fill(); break; }
    case 'bubble': {
      ctx.lineWidth = s * 0.22; ctx.arc(0, 0, s * 0.8, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(-s * 0.28, -s * 0.28, s * 0.18, 0, Math.PI * 2); ctx.fill(); break; }
    case 'drop': {
      ctx.moveTo(0, -s); ctx.bezierCurveTo(s * 0.35, -s * 0.4, s * 0.75, 0, s * 0.75, s * 0.32);
      ctx.arc(0, s * 0.32, s * 0.75, 0, Math.PI); ctx.bezierCurveTo(-s * 0.75, 0, -s * 0.35, -s * 0.4, 0, -s); ctx.fill(); break; }
    case 'heart': {
      ctx.moveTo(0, s * 0.85); ctx.bezierCurveTo(-s * 1.2, 0, -s * 0.7, -s * 1.0, 0, -s * 0.38);
      ctx.bezierCurveTo(s * 0.7, -s * 1.0, s * 1.2, 0, 0, s * 0.85); ctx.fill(); break; }
    case 'confetti': {
      const w = s * 1.4, h = s * 0.5; roundRect(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.fill(); break; }
    case 'petal': {
      ctx.moveTo(0, -s); ctx.quadraticCurveTo(s * 0.95, -s * 0.2, 0, s); ctx.quadraticCurveTo(-s * 0.95, -s * 0.2, 0, -s); ctx.fill(); break; }
    case 'ticket': {
      ctx.moveTo(0, -s); ctx.lineTo(s * 0.7, 0); ctx.lineTo(0, s); ctx.lineTo(-s * 0.7, 0); ctx.closePath(); ctx.fill(); break; }
    default: ctx.arc(0, 0, s * 0.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
export function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// ---------- 背景 ----------
export function drawBg(ctx, w, h, pattern, cw, unit = 56) {
  ctx.save();
  ctx.fillStyle = cw.base; ctx.fillRect(0, 0, w, h);
  if (pattern === 'plaid') {
    const c = unit; const band = c;
    ctx.fillStyle = rgba(cw.a, cw.dark ? 0.55 : 0.42);
    for (let x = 0; x < w + c * 2; x += c * 2) ctx.fillRect(x, 0, band, h);
    for (let y = 0; y < h + c * 2; y += c * 2) ctx.fillRect(0, y, w, band);
    // 交叉处的斜纹
    ctx.save(); ctx.beginPath();
    for (let x = 0; x < w + c * 2; x += c * 2) ctx.rect(x, 0, band, h);
    ctx.clip();
    ctx.strokeStyle = rgba(cw.b, cw.dark ? 0.18 : 0.35); ctx.lineWidth = Math.max(1, c * 0.08);
    for (let k = -h; k < w + h; k += c * 0.28) { ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k + h, h); ctx.stroke(); }
    ctx.restore();
    ctx.save(); ctx.beginPath();
    for (let y = 0; y < h + c * 2; y += c * 2) ctx.rect(0, y, w, band);
    ctx.clip();
    ctx.strokeStyle = rgba(cw.b, cw.dark ? 0.14 : 0.28); ctx.lineWidth = Math.max(1, c * 0.08);
    for (let k = -h; k < w + h; k += c * 0.28) { ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k + h, h); ctx.stroke(); }
    ctx.restore();
    ctx.fillStyle = rgba(cw.b, cw.dark ? 0.35 : 0.7);
    const lw = Math.max(1, c * 0.05);
    for (let x = c * 1.5; x < w + c * 2; x += c * 2) ctx.fillRect(x - lw / 2, 0, lw, h);
    for (let y = c * 1.5; y < h + c * 2; y += c * 2) ctx.fillRect(0, y - lw / 2, w, lw);
  } else if (pattern === 'dots') {
    const c = unit * 1.15; let row = 0;
    for (let y = c * 0.5; y < h + c; y += c * 0.75, row++) {
      for (let x = (row % 2 ? c * 0.5 : 0) + c * 0.25; x < w + c; x += c) {
        if (cw.dark) drawMotif(ctx, 'sparkle', x, y, c * 0.2, rgba(cw.b, 0.85));
        else { ctx.fillStyle = rgba(cw.a, 0.85); ctx.beginPath(); ctx.arc(x, y, c * 0.19, 0, Math.PI * 2); ctx.fill(); }
        ctx.fillStyle = rgba(cw.dark ? cw.b : cw.b, cw.dark ? 0.35 : 0.9);
        ctx.beginPath(); ctx.arc(x + c * 0.5, y + c * 0.02, c * 0.055, 0, Math.PI * 2); ctx.fill();
      }
    }
  } else {
    ctx.fillStyle = cw.dark ? cw.base : mix(cw.base, cw.a, 0.3); ctx.fillRect(0, 0, w, h);
    const g = ctx.createRadialGradient(w * 0.5, h * 0.42, 0, w * 0.5, h * 0.45, Math.max(w, h) * 0.75);
    g.addColorStop(0, rgba('#FFFFFF', cw.dark ? 0.12 : 0.45)); g.addColorStop(0.55, rgba('#FFFFFF', 0)); g.addColorStop(1, rgba(cw.dark ? '#000000' : cw.a, cw.dark ? 0.35 : 0.22));
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
}

// ---------- 贴纸（带白边的角色小像） ----------
export function drawSticker(ctx, img, cx, cy, size, rot = 0, outline = 10) {
  if (!img) return;
  const s = makeCanvas(size + outline * 4, size + outline * 4);
  const g = s.getContext('2d');
  const iw = img.width, ih = img.height, k = size / Math.max(iw, ih);
  const dx = (s.width - iw * k) / 2, dy = (s.height - ih * k) / 2;
  // 白边：多次偏移绘制剪影
  const sil = makeCanvas(s.width, s.height); const sg = sil.getContext('2d');
  sg.drawImage(img, dx, dy, iw * k, ih * k); sg.globalCompositeOperation = 'source-in'; sg.fillStyle = '#fff'; sg.fillRect(0, 0, sil.width, sil.height);
  for (let a = 0; a < 16; a++) { const ang = a / 16 * Math.PI * 2; g.drawImage(sil, Math.cos(ang) * outline, Math.sin(ang) * outline); }
  g.drawImage(img, dx, dy, iw * k, ih * k);
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot);
  ctx.shadowColor = 'rgba(0,0,0,0.12)'; ctx.shadowBlur = outline * 1.6; ctx.shadowOffsetY = outline * 0.4;
  ctx.drawImage(s, -s.width / 2, -s.height / 2); ctx.restore();
}

function crimpBand(ctx, x, y, w, h, color, vertical, motif, teethSide) {
  ctx.save();
  ctx.fillStyle = color; ctx.fillRect(x, y, w, h);
  const light = lum(color) > 0.6;
  ctx.fillStyle = light ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.13)';
  const step = 9;
  if (vertical) for (let yy = y; yy < y + h; yy += step) ctx.fillRect(x, yy, w, 3);
  else for (let xx = x; xx < x + w; xx += step) ctx.fillRect(xx, y, 3, h);
  if (motif) {
    const r = rng(7);
    const n = vertical ? Math.floor(h / (w * 0.9)) : Math.floor(w / (h * 0.9));
    for (let i = 0; i < n; i++) {
      const px = vertical ? x + w / 2 + (r() - 0.5) * w * 0.25 : x + (i + 0.5) * w / n;
      const py = vertical ? y + (i + 0.5) * h / n : y + h / 2;
      drawMotif(ctx, motif, px, py, Math.min(w, h) * 0.17, light ? rgba('#FFFFFF', 0.85) : rgba('#FFFFFF', 0.75), r() * 0.6 - 0.3);
    }
  }
  // 锯齿边
  if (teethSide) {
    ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = '#000';
    const tooth = 26, depth = 16;
    ctx.beginPath();
    if (teethSide === 'left' || teethSide === 'right') {
      const ex = teethSide === 'left' ? x : x + w; const dir = teethSide === 'left' ? 1 : -1;
      for (let yy = y; yy < y + h; yy += tooth) { ctx.moveTo(ex - dir * 2, yy); ctx.lineTo(ex + dir * depth, yy + tooth / 2); ctx.lineTo(ex - dir * 2, yy + tooth); }
    } else {
      const ey = teethSide === 'top' ? y : y + h; const dir = teethSide === 'top' ? 1 : -1;
      for (let xx = x; xx < x + w; xx += tooth) { ctx.moveTo(xx, ey - dir * 2); ctx.lineTo(xx + tooth / 2, ey + dir * depth); ctx.lineTo(xx + tooth, ey - dir * 2); }
    }
    ctx.fill();
  }
  ctx.restore();
}

function glossStreaks(ctx, W, H, a = 0.14) {
  ctx.save();
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0.18, 'rgba(255,255,255,0)'); g.addColorStop(0.24, `rgba(255,255,255,${a})`); g.addColorStop(0.27, 'rgba(255,255,255,0)');
  g.addColorStop(0.31, `rgba(255,255,255,${a * 0.6})`); g.addColorStop(0.33, 'rgba(255,255,255,0)');
  g.addColorStop(0.72, 'rgba(255,255,255,0)'); g.addColorStop(0.76, `rgba(255,255,255,${a * 0.7})`); g.addColorStop(0.8, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore();
}

// ---------- 款式一：透明吊卡袋 ----------
export function bagClearMap(dim, seal, pal, motif) {
  const W = 1536, H = Math.round(W * dim.h / dim.w), ppu = W / dim.w;
  const c = makeCanvas(W, H), ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(255,255,255,0.045)'; ctx.fillRect(0, 0, W, H);
  // 侧边热封
  const fin = dim.sealL * ppu;
  ctx.fillStyle = 'rgba(255,255,255,0.42)'; ctx.fillRect(0, 0, fin, H); ctx.fillRect(W - fin, 0, fin, H);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let y = 0; y < H; y += 10) { ctx.fillRect(0, y, fin, 2); ctx.fillRect(W - fin, y, fin, 2); }
  glossStreaks(ctx, W, H, 0.22);
  // 底部封口
  const sb = dim.sealB * ppu;
  crimpBand(ctx, 0, H - sb, W, sb, seal, false, motif, 'bottom');
  // 顶部封口（被吊卡压住）
  const st = dim.sealT * ppu;
  ctx.fillStyle = rgba(seal, 0.9); ctx.fillRect(0, 0, W, st);
  return c;
}

export function headerMap(w, h, seal, pal, motif, img) {
  const W = 1024, H = Math.round(W * h / w);
  const c = makeCanvas(W, H), ctx = c.getContext('2d');
  const top = mix(seal, '#FFFFFF', 0.18), bot = mix(seal, '#000000', 0.06);
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, top); g.addColorStop(1, bot);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const light = lum(seal) > 0.62;
  // 同色系小图案
  const r = rng(11);
  for (let y = 18; y < H; y += 46) for (let x = (y / 46 % 2) * 23 + 12; x < W; x += 46)
    drawMotif(ctx, motif, x, y, 9, light ? rgba(pal.main, 0.16) : rgba('#FFFFFF', 0.14), r() * 0.8);
  // 内框
  ctx.strokeStyle = light ? rgba(pal.main, 0.45) : 'rgba(255,255,255,0.75)'; ctx.lineWidth = 5; ctx.setLineDash([16, 10]);
  ctx.beginPath(); roundRect(ctx, 22, 22, W - 44, H - 44, 26); ctx.stroke(); ctx.setLineDash([]);
  // 中间柔光面板 + 角色贴纸
  const pw = W * 0.5, ph = H * 0.5, px = (W - pw) / 2, py = H * 0.42;
  ctx.fillStyle = light ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.22)';
  ctx.beginPath(); roundRect(ctx, px, py, pw, ph - 12, ph / 2); ctx.fill();
  drawMotif(ctx, motif, px + 50, py + ph / 2 - 6, 22, light ? pal.main : '#FFFFFF', -0.3);
  drawMotif(ctx, motif, px + pw - 50, py + ph / 2 - 6, 22, light ? pal.main : '#FFFFFF', 0.3);
  drawMotif(ctx, 'sparkle', px + 100, py + 22, 10, light ? pal.acc : pal.acc);
  drawMotif(ctx, 'sparkle', px + pw - 100, py + ph - 34, 10, light ? pal.acc : pal.acc);
  if (img) drawSticker(ctx, img, W / 2, py + ph / 2 - 6, ph * 1.05, 0, 6);
  return c;
}

// ---------- 款式二：印花开窗袋 ----------
export function windowRect(dim) {
  // 窗口（以袋面坐标计，中心为原点）
  return { cx: 0, cy: 0, hw: 1.16, hh: 1.06, r: 0.5 };
}
export function bagPrintMap(dim, seal, pal, motif, imgs, back = false) {
  const W = 2048, H = Math.round(W * dim.h / dim.w), ppu = W / dim.w;
  const c = makeCanvas(W, H), ctx = c.getContext('2d');
  const base = back ? mix(pal.light, '#FFFFFF', 0.35) : mix(pal.sub, '#FFFFFF', 0.28);
  ctx.fillStyle = base; ctx.fillRect(0, 0, W, H);
  const r = rng(back ? 3 : 5);
  // 底纹
  const step = 92;
  for (let y = step / 2; y < H; y += step) for (let x = ((y / step) % 2) * step / 2 + step / 2; x < W; x += step)
    drawMotif(ctx, motif, x, y, 18, back ? rgba(pal.sub, 0.35) : rgba('#FFFFFF', 0.7), r() * 0.8 - 0.4);
  const sl = dim.sealL * ppu, st = dim.sealT * ppu;
  if (!back) {
    const win = windowRect(dim);
    const wx = W / 2 + (win.cx - win.hw) * ppu, wy = H / 2 - (win.cy + win.hh) * ppu, ww = win.hw * 2 * ppu, wh = win.hh * 2 * ppu, wr = win.r * ppu;
    // 窗口外的装饰框（彩色描边 + 白色虚线）
    ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); roundRect(ctx, wx - 112, wy - 112, ww + 224, wh + 224, wr + 112); ctx.fill();
    ctx.fillStyle = pal.main; ctx.beginPath(); roundRect(ctx, wx - 88, wy - 88, ww + 176, wh + 176, wr + 88); ctx.fill();
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 10; ctx.setLineDash([26, 18]);
    ctx.beginPath(); roundRect(ctx, wx - 46, wy - 46, ww + 92, wh + 92, wr + 46); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = rgba('#FFFFFF', 0.9); ctx.beginPath(); roundRect(ctx, wx - 16, wy - 16, ww + 32, wh + 32, wr + 16); ctx.fill();
    // 挖空透明窗
    ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = '#000'; ctx.beginPath(); roundRect(ctx, wx, wy, ww, wh, wr); ctx.fill(); ctx.restore();
    ctx.save(); ctx.globalCompositeOperation = 'destination-over'; ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.beginPath(); roundRect(ctx, wx, wy, ww, wh, wr); ctx.fill(); ctx.restore();
    ctx.save(); ctx.beginPath(); roundRect(ctx, wx, wy, ww, wh, wr); ctx.clip(); glossStreaks(ctx, W, H, 0.22); ctx.restore();
    // 撕口三角
    ctx.save(); ctx.translate(W / 2, st + 46); ctx.fillStyle = pal.acc; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 8; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(-26, -18); ctx.lineTo(26, -18); ctx.lineTo(0, 22); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore();
    // 小装饰
    const spots = [[0.17, 0.2], [0.86, 0.55], [0.3, 0.12], [0.12, 0.48], [0.7, 0.9], [0.5, 0.92]];
    spots.forEach(([u, v], i) => drawMotif(ctx, i % 2 ? 'sparkle' : motif, u * W, v * H, i % 2 ? 30 : 38, i % 2 ? pal.acc : pal.main, r() - 0.5));
    // 角色贴纸
    if (imgs) {
      drawSticker(ctx, imgs.l, sl + 230, H - st - 250, 470, -0.12, 14);
      drawSticker(ctx, imgs.r, W - sl - 215, st + 230, 380, 0.12, 14);
      drawSticker(ctx, imgs.f, W - sl - 175, H - st - 200, 300, 0.08, 12);
    }
  } else {
    // 背面：内衬颜色
    ctx.fillStyle = rgba('#FFFFFF', 0.25); ctx.fillRect(sl, st, W - sl * 2, H - st * 2);
  }
  // 上下窄封口
  ctx.fillStyle = rgba(mix(base, '#000000', 0.08), 1); ctx.fillRect(0, 0, W, st); ctx.fillRect(0, H - st, W, st);
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; for (let x = 0; x < W; x += 10) { ctx.fillRect(x, 0, 3, st); ctx.fillRect(x, H - st, 3, st); }
  // 左右锯齿封口
  crimpBand(ctx, 0, 0, sl, H, seal, true, motif === 'confetti' ? 'star' : (motif === 'ticket' ? 'star' : motif), 'left');
  crimpBand(ctx, W - sl, 0, sl, H, seal, true, motif === 'confetti' ? 'star' : (motif === 'ticket' ? 'star' : motif), 'right');
  return c;
}

// ---------- 草莓切片 ----------
export function heartPoints(n = 48) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const tt = i / n * Math.PI * 2;
    const x = 16 * Math.pow(Math.sin(tt), 3);
    const y = 13 * Math.cos(tt) - 5 * Math.cos(2 * tt) - 2 * Math.cos(3 * tt) - Math.cos(4 * tt);
    pts.push([x / 34, -(y + 2.5) / 34]); // 尖朝上：倒过来更像草莓
  }
  return pts;
}
export function berryMap() {
  const S = 256, c = makeCanvas(S, S), ctx = c.getContext('2d');
  const pts = heartPoints(64);
  const path = (k) => { ctx.beginPath(); pts.forEach(([x, y], i) => { const px = (x * k + 0.5) * S, py = (0.5 - y * k) * S; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }); ctx.closePath(); };
  ctx.fillStyle = '#D9283E'; ctx.fillRect(0, 0, S, S);
  path(1.0); ctx.fillStyle = '#E8384C'; ctx.fill();
  path(0.82); const g = ctx.createRadialGradient(S / 2, S * 0.48, 4, S / 2, S * 0.5, S * 0.4); g.addColorStop(0, '#FFF1F0'); g.addColorStop(0.55, '#FF9DA6'); g.addColorStop(1, '#F45468');
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 3;
  for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * 0.28; ctx.beginPath(); ctx.moveTo(S / 2, S * 0.62); ctx.lineTo(S / 2 + Math.cos(a) * S * 0.24, S * 0.62 + Math.sin(a) * S * 0.34); ctx.stroke(); }
  ctx.fillStyle = '#FFE680';
  pts.forEach(([x, y], i) => { if (i % 4) return; ctx.beginPath(); ctx.ellipse((x * 0.9 + 0.5) * S, (0.5 - y * 0.9) * S, 3, 5, Math.atan2(-y, x), 0, Math.PI * 2); ctx.fill(); });
  return c;
}

// 帮手：贴图 → 平均色
export function averageColor(img) {
  const c = makeCanvas(24, 24), ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0, 24, 24);
  const d = ctx.getImageData(0, 0, 24, 24).data; let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 128) continue; r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
  n = n || 1; return '#' + [r / n, g / n, b / n].map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
}

import { t, nm, applyI18n } from './i18n.js';
import { PATTERNS } from './data.js';
import { drawBg, makeCanvas, roundRect, drawSticker, rgba } from './textures.js';
import { sfx, unlock } from './audio.js';
import { hasApi, call, toFilePath, postNote } from './platform.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));
const LOCK_SVG = '<svg viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>';
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

export function initUI(app, icons) {
  applyI18n();
  const S = app.S;

  // ---------- 提示 ----------
  let toastTimer = 0;
  app.toast = (msg) => { const el = $('#toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 1800); };

  // ---------- 标签页 ----------
  const ink = $('.tab-ink');
  function setTab(id) {
    $$('.tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === id));
    $$('.page').forEach(p => p.classList.toggle('active', p.dataset.page === id));
    const b = $(`.tabs button[data-tab="${id}"]`); if (b) { ink.style.left = (b.offsetLeft + b.offsetWidth / 2 - 4) + 'px'; }
  }
  $$('.tabs button').forEach(b => b.addEventListener('click', () => { setTab(b.dataset.tab); sfx.tap(); }));
  const reTab = () => setTab($('.tabs button.active').dataset.tab);
  if (window.ResizeObserver) new ResizeObserver(reTab).observe($('#panel')); else window.addEventListener('resize', reTab);
  app.setTab = setTab;

  // ---------- 主题色 ----------
  function theme() {
    const c = app.currentChar(); document.documentElement.style.setProperty('--char', c.pal.main);
  }

  // ---------- 角色 ----------
  function renderChars() {
    const box = $('#char-list'); box.innerHTML = '';
    const list = [...app.CHARS]; if (app.custom) list.push(app.custom.char);
    list.forEach(c => {
      const b = document.createElement('button'); b.className = 'char-tile' + (c.id === S.char ? ' active' : '') + (c.id === 'custom' ? ' custom' : '');
      b.style.setProperty('--c-light', c.pal.light); b.style.setProperty('--c-main', c.pal.main); b.style.setProperty('--c-ink', c.pal.ink);
      const img = document.createElement('img'); img.alt = nm(c.name);
      img.src = c.id === 'custom' ? app.custom.imgs.f.toDataURL('image/png') : `img/${c.id}_f.webp`;
      const s = document.createElement('span'); s.textContent = nm(c.name);
      b.append(img, s);
      if (app.isLocked('char', c.id)) { b.classList.add('locked'); const lk = document.createElement('i'); lk.className = 'lock'; lk.innerHTML = LOCK_SVG; b.append(lk); }
      b.addEventListener('click', () => {
        unlock(); sfx.tap();
        if (app.isLocked('char', c.id)) { openGate(() => app.setChar(c.id)); return; }
        if (c.id !== S.char) app.setChar(c.id);
      });
      box.append(b);
    });
    const up = document.createElement('button'); up.className = 'char-tile upload'; up.id = 'btn-upload';
    up.innerHTML = `<i class="plus">+</i><span>${t('upload')}</span>`;
    up.addEventListener('click', () => { unlock(); $('#file-input').click(); });
    box.append(up);
  }

  // ---------- 配料 ----------
  function renderTools() {
    const box = $('#tool-list'); box.innerHTML = '';
    app.TOOLS.forEach(td => {
      const b = document.createElement('button'); b.className = 'tool' + (app.tool === td.id ? ' active' : ''); b.dataset.tool = td.id;
      if (td.kind === 'hand') b.innerHTML = `<i class="hand"><svg viewBox="0 0 48 48"><path d="M24 7c2 0 3 1.4 3 3.2V21l.1-7.6c0-1.8 1.3-3 3-3s3 1.2 3 3V23l.1-5c0-1.7 1.3-2.9 2.9-2.9S39 16.3 39 18v10.5C39 36 33.8 41 26.6 41h-1.4c-4.7 0-7.6-2-10-5.6l-5.4-8.2c-1-1.5-.6-3.4.9-4.3 1.4-.8 3.2-.4 4.1.9l2.2 3.2V12.5c0-1.7 1.3-3 3-3s3 1.3 3 3V20V10.2C21 8.4 22 7 24 7z" fill="#fff" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/></svg></i>`; else { const im = document.createElement('img'); im.src = icons[td.id]; im.alt = ''; b.append(im); }
      const s = document.createElement('span'); s.textContent = t('t_' + td.id); b.append(s);
      if (app.isLocked('tool', td.id)) { b.classList.add('locked'); const lk = document.createElement('i'); lk.className = 'lock'; lk.innerHTML = LOCK_SVG; b.append(lk); }
      b.addEventListener('click', () => {
        unlock(); sfx.tap();
        if (app.isLocked('tool', td.id)) { openGate(() => app.setTool(td.id)); return; }
        app.setTool(td.id);
      });
      box.append(b);
    });
  }
  app.onTool = (id) => {
    $$('.tool').forEach(b => b.classList.toggle('active', b.dataset.tool === id));
    const td = app.TOOLS.find(x => x.id === id); const pill = $('#mode-pill');
    if (td.kind === 'hand') { pill.classList.add('hidden'); $('#gl').style.cursor = 'grab'; return; }
    pill.classList.remove('hidden'); $('#mode-icon').src = icons[id]; $('#mode-name').textContent = t('t_' + id);
    $('#mode-tip').textContent = t(td.kind === 'sauce' ? 'm_sauce' : 'm_sprinkle'); $('#gl').style.cursor = 'crosshair';
  };
  $('#mode-done').addEventListener('click', () => app.setTool('squish'));
  $('#mode-undo').addEventListener('click', () => app.undo());
  $('#btn-undo').addEventListener('click', () => app.undo());
  $('#btn-clear').addEventListener('click', () => app.clearDeco());

  // ---------- 包装 ----------
  function styleThumb(style, c, seal, imgs) {
    const W = 300, H = 225, cv = makeCanvas(W, H), x = cv.getContext('2d');
    x.save();
    if (style === 'clear') {
      const bw = 150, bh = 150, bx = (W - bw) / 2, by = 62;
      x.fillStyle = 'rgba(0,0,0,0.06)'; x.beginPath(); roundRect(x, bx + 6, by + 8, bw, bh, 14); x.fill();
      const g = x.createLinearGradient(bx, by, bx + bw, by + bh); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.5, 'rgba(240,244,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,.95)');
      x.fillStyle = g; x.beginPath(); roundRect(x, bx, by, bw, bh, 14); x.fill();
      x.strokeStyle = 'rgba(0,0,0,.08)'; x.lineWidth = 2; x.stroke();
      if (imgs && imgs.f) drawSticker(x, imgs.f, W / 2, by + bh / 2 + 2, 104, 0, 0);
      x.fillStyle = 'rgba(255,255,255,.55)'; x.beginPath(); x.ellipse(bx + 36, by + 40, 10, 34, -0.5, 0, Math.PI * 2); x.fill();
      x.fillStyle = seal; x.beginPath(); roundRect(x, bx, by + bh - 16, bw, 16, 6); x.fill();
      x.fillStyle = seal; x.beginPath(); roundRect(x, bx, by - 50, bw, 58, 10); x.fill();
      x.fillStyle = 'rgba(255,255,255,.35)'; x.beginPath(); roundRect(x, bx + 40, by - 22, bw - 80, 22, 11); x.fill();
      x.fillStyle = '#f6f6fa'; x.beginPath(); roundRect(x, W / 2 - 22, by - 42, 44, 10, 5); x.fill();
    } else {
      const bw = 236, bh = 168, bx = (W - bw) / 2, by = (H - bh) / 2;
      x.fillStyle = 'rgba(0,0,0,0.06)'; x.beginPath(); roundRect(x, bx + 6, by + 8, bw, bh, 12); x.fill();
      x.fillStyle = c.pal.light; x.beginPath(); roundRect(x, bx, by, bw, bh, 12); x.fill();
      x.fillStyle = seal; x.fillRect(bx, by, 22, bh); x.fillRect(bx + bw - 22, by, 22, bh);
      x.fillStyle = 'rgba(255,255,255,.3)'; for (let yy = by; yy < by + bh; yy += 6) { x.fillRect(bx, yy, 22, 2); x.fillRect(bx + bw - 22, yy, 22, 2); }
      x.fillStyle = c.pal.main; x.beginPath(); roundRect(x, bx + 52, by + 22, bw - 104, bh - 44, 40); x.fill();
      x.fillStyle = 'rgba(232,240,250,1)'; x.beginPath(); roundRect(x, bx + 58, by + 28, bw - 116, bh - 56, 34); x.fill();
      if (imgs && imgs.f) drawSticker(x, imgs.f, W / 2, H / 2 + 2, 104, 0, 0);
      if (imgs && imgs.l) drawSticker(x, imgs.l, bx + 52, by + bh - 34, 58, -0.1, 4);
      x.fillStyle = 'rgba(255,255,255,.5)'; x.beginPath(); x.ellipse(bx + 92, by + 50, 7, 22, -0.5, 0, Math.PI * 2); x.fill();
    }
    x.restore(); return cv;
  }
  async function renderBag() {
    const c = app.currentChar(); const imgs = await app.charImgs(c); const seal = app.sealOf(c);
    const sl = $('#style-list'); sl.innerHTML = '';
    [['clear', 'style1'], ['window', 'style2']].forEach(([id, key]) => {
      const b = document.createElement('button'); b.className = 'style-card' + (S.style === id ? ' active' : ''); b.dataset.style = id;
      b.append(styleThumb(id, c, seal, imgs)); const s = document.createElement('span'); s.textContent = t(key); b.append(s);
      if (app.isLocked('style', id)) { b.classList.add('locked'); const lk = document.createElement('i'); lk.className = 'lock'; lk.innerHTML = LOCK_SVG; b.append(lk); }
      b.addEventListener('click', () => { unlock(); sfx.tap(); if (app.isLocked('style', id)) { openGate(() => app.setStyle(id)); return; } app.setStyle(id); });
      sl.append(b);
    });
    const se = $('#seal-list'); se.innerHTML = '';
    c.seals.forEach((col, i) => {
      const b = document.createElement('button'); b.className = 'swatch' + ((S.seals[c.id] ?? 0) === i ? ' active' : '');
      b.style.backgroundColor = col; b.setAttribute('aria-label', col);
      b.addEventListener('click', () => { app.setSeal(i); sfx.tap(); });
      se.append(b);
    });
  }

  // ---------- 背景 ----------
  function renderBg() {
    const seg = $('#pattern-seg'); seg.innerHTML = '';
    PATTERNS.forEach(p => {
      const b = document.createElement('button'); b.textContent = t('p_' + p); b.className = S.pattern === p ? 'active' : '';
      b.addEventListener('click', () => { app.setBg(p, null); sfx.tap(); }); seg.append(b);
    });
    const box = $('#bg-list'); box.innerHTML = ''; const rec = app.currentChar().bgs;
    app.COLORWAYS.forEach((cw, i) => {
      const b = document.createElement('button'); b.className = 'bg-tile' + (S.cw === i ? ' active' : ''); b.title = nm(cw.name); b.setAttribute('aria-label', nm(cw.name));
      const cv = makeCanvas(120, 120); drawBg(cv.getContext('2d'), 120, 120, S.pattern, cw, 22); b.append(cv);
      if (rec.includes(i)) { const h = document.createElement('i'); h.className = 'heart'; h.textContent = '♥'; b.append(h); }
      b.addEventListener('click', () => { app.setBg(null, i); sfx.tap(); }); box.append(b);
    });
  }

  app.onChange = () => { theme(); renderChars(); renderBag(); renderBg(); renderWorks(); };

  // ---------- 顶栏按钮 ----------
  const soundBtn = $('#btn-sound');
  soundBtn.classList.toggle('muted', !!S.muted);
  soundBtn.addEventListener('click', () => { unlock(); app.setMuted(!S.muted); soundBtn.classList.toggle('muted', !!S.muted); if (!S.muted) sfx.tap(); });
  $('#btn-reset').addEventListener('click', () => { app.resetView(); sfx.tap(); });
  $('#btn-help').addEventListener('click', () => { unlock(); startCoach(); });

  // ---------- 拍照 · 保存 · 分享到小红书 · 录制视频一键发布 ----------
  let lastShot = null, lastShotUrl = '', working = false;
  function noteText(kind) {
    const c = app.currentChar(); const nmz = nm(c.name);
    const title = kind === 'video' ? `捏捏${nmz}汤圆的全过程` : `我的${nmz}汤圆捏捏袋`;
    const content = kind === 'video'
      ? `给${nmz}汤圆撒满配料、挤上果酱，再捏一捏、拉一拉～软乎乎的超解压！你也来做一袋吧`
      : `做了一袋${nmz}汤圆捏捏，按下去扁扁的，松手还会弹回来～你也来捏一袋吧`;
    return { title, content };
  }
  async function guard(fn) { if (working || app.busy) { app.toast('正在处理上一步，请稍候…'); return; } working = true; try { await fn(); } finally { working = false; } }
  $('#btn-photo').addEventListener('click', () => {
    unlock(); if (app.busy) return;
    const f = $('#flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go');
    const c = app.capture(); lastShot = c; lastShotUrl = c.toDataURL('image/jpeg', 0.92);
    $('#photo-img').src = lastShotUrl;
    setTimeout(() => $('#photo-modal').classList.remove('hidden'), 220);
  });
  $('#p-close').addEventListener('click', () => $('#photo-modal').classList.add('hidden'));
  $('#photo-modal').addEventListener('click', (e) => { if (e.target === $('#photo-modal')) $('#photo-modal').classList.add('hidden'); });
  $('#p-save').addEventListener('click', () => guard(async () => {
    if (!lastShotUrl) return;
    if (!__XHS__) { app.toast('长按（电脑上右键）图片就能保存'); return; }
    if (__XHS__) {
      if (!hasApi('saveImageToPhotosAlbum')) { app.toast('当前版本暂不支持，请长按图片保存'); return; }
      try { await call('saveImageToPhotosAlbum', { filePath: await toFilePath(lastShotUrl) }, 15000); app.toast('照片已保存到相册'); }
      catch (e) { app.toast(e && e.errCode === -1 ? '保存超时，请稍后重试' : '保存失败：请允许访问相册后重试'); }
    }
  }));
  if (__XHS__) {
  $('#p-share').addEventListener('click', () => guard(async () => {
    if (!lastShotUrl) return;
    if (!hasApi('postNote')) { app.toast('在小红书 App 里打开小工具，就能一键发笔记'); return; }
    const n = noteText('photo');
    try { await postNote({ pages: [await toFilePath(lastShotUrl)], title: n.title, content: n.content }); }
    catch (e) { if (!(e && (e.errCode === -1 || e.errCode === 20002))) app.toast('暂时无法打开发布页，请稍后重试'); }
  }));
  }
  // 录视频
  let lastVideo = null;
  $('#rec-cancel').addEventListener('click', () => app.cancelRecording('已取消录制'));
  $('#p-video').addEventListener('click', () => guard(async () => {
    if (!app.canRecord()) { app.toast(__XHS__ ? '当前系统暂不支持录制视频，已为你改发照片' : '当前浏览器暂不支持录制视频'); if (__XHS__ && hasApi('postNote') && lastShotUrl) { working = false; await sleep(500); $('#p-share').click(); } return; }
    $('#photo-modal').classList.add('hidden');
    $('#rec').classList.remove('hidden'); $('#rec-bar').style.width = '0%'; $('#rec-txt').textContent = '正在录制制作过程，请停留在当前页面…';
    let out = null;
    try { out = await app.recordMaking((k) => { $('#rec-bar').style.width = Math.round(k * 100) + '%'; }); }
    catch (e) { out = null; app.toast('视频生成失败，请稍后重试'); }
    $('#rec').classList.add('hidden');
    if (!out) { $('#photo-modal').classList.remove('hidden'); return; }
    if (__XHS__) {
      if (!hasApi('postNote')) { app.toast('视频已生成，请升级小红书后发布'); return; }
      app.toast('正在打开发布页…');
      const n = noteText('video');
      try {
        const videoPath = await toFilePath(out.dataUrl), coverPath = await toFilePath(lastShotUrl);
        await postNote({ video: videoPath, cover: coverPath, title: n.title, content: n.content });
      } catch (e) { if (!(e && (e.errCode === -1 || e.errCode === 20002))) app.toast('暂时无法打开发布页，请稍后重试'); }
    } else {
      // 网页版：预览视频，长按 / 右键保存
      if (lastVideo) URL.revokeObjectURL(lastVideo);
      lastVideo = URL.createObjectURL(out.blob);
      const v = $('#video-el'); v.src = lastVideo; $('#video-modal').classList.remove('hidden'); try { v.play(); } catch (e) { /* 忽略 */ }
    }
  }));
  $('#v-close').addEventListener('click', () => { const v = $('#video-el'); v.pause(); $('#video-modal').classList.add('hidden'); });

  // ---------- 关注作者（仅小红书小工具） ----------
  let gateAfter = null;
  let renderFollow = () => { };
  let openGate = (after) => { if (after) after(); };
  if (__XHS__) {
  renderFollow = function () {
    const f = app.follow; const on = f.following();
    $$('[data-follow]').forEach(b => {
      b.textContent = f.pending ? '等待确认…' : f.status === 2 ? '作者本人' : on ? '已关注' : '+ 关注';
      b.classList.toggle('done', on);
    });
    const go = $('#gate-go'); go.textContent = f.pending ? '等待关注确认…' : f.unlocked() ? '已解锁，去玩' : '关注并解锁';
    document.body.classList.toggle('all-unlocked', f.unlocked());
  }
  app.follow.listeners.push(() => { renderFollow(); renderChars(); renderTools(); renderBag(); });
  openGate = function (after) {
    gateAfter = after || null; renderFollow();
    $('#gate').classList.remove('hidden');
  }
  function closeGate(run) {
    $('#gate').classList.add('hidden');
    const fn = gateAfter; gateAfter = null;
    if (run && fn) fn();
  }
  async function doFollow() {
    if (!app.follow.supported()) { app.toast(__XHS__ ? '当前版本暂不支持关注，已为你直接解锁' : '在小红书搜索「布丁爱吃布丁」就能关注我'); return true; }
    if (app.follow.pending) { app.toast('请在弹出的窗口中确认关注'); return false; }
    const r = await app.follow.request();
    if (r.msg) app.toast(r.msg);
    return r.ok;
  }
  $('#gate-go').addEventListener('click', async () => { if (app.follow.unlocked()) { closeGate(true); return; } if (await doFollow()) setTimeout(() => closeGate(true), 600); });
  $('#gate-later').addEventListener('click', () => closeGate(false));
  $('#gate-x').addEventListener('click', () => closeGate(false));
  $('#gate').addEventListener('click', (e) => { if (e.target === $('#gate')) closeGate(false); });
  $$('[data-follow]').forEach(b => b.addEventListener('click', () => {
    if (app.follow.following()) { app.toast('你已经关注布丁啦，感谢支持！'); return; }
    doFollow();
  }));
  // 关注弹层里展示可解锁的内容
  (function fillGate() {
    const box = $('#gate-items'); box.innerHTML = '';
    app.CHARS.filter(c => !c.free).forEach(c => { const im = new Image(); im.src = `./img/${c.id}_f.webp`; im.alt = nm(c.name); box.append(im); });
    app.TOOLS.filter(x => !x.free).forEach(x => { const im = new Image(); im.src = icons[x.id]; im.alt = t('t_' + x.id); im.className = 'ic'; box.append(im); });
    const wb = document.createElement('span'); wb.className = 'gate-chip'; wb.textContent = '印花开窗袋'; box.append(wb);
  })();

  }

  // ---------- 我的作品 ----------
  function fmtTime(ts) { const d = new Date(ts); const p = (n) => (n < 10 ? '0' : '') + n; return `${d.getMonth() + 1}月${d.getDate()}日 ${p(d.getHours())}:${p(d.getMinutes())}`; }
  function renderWorks() {
    const cur = S.curWork && app.works.find(w => w.id === S.curWork);
    $('#work-now').textContent = cur ? `正在编辑：${cur.name}${app.dirty ? '（有改动未保存）' : ''}` : '当前是新作品，还没有保存';
    $('#w-save').textContent = cur ? '保存修改' : '保存作品';
    $('#w-saveas').classList.toggle('hidden', !cur);
    const box = $('#works-list'); box.innerHTML = '';
    if (!app.works.length) { const e = document.createElement('div'); e.className = 'works-empty'; e.textContent = '还没有作品。做好一袋汤圆后，点「保存作品」收进这里，下次打开还在，随时能继续编辑。'; box.append(e); return; }
    app.works.forEach(w => {
      const it = document.createElement('div'); it.className = 'work-item' + (w.id === S.curWork ? ' active' : ''); it.dataset.id = w.id;
      it.innerHTML = '<div class="w-thumb"></div><div class="w-info"><b></b><span></span></div><div class="w-acts"><button class="w-edit">编辑</button><button class="w-del" aria-label="删除">删除</button></div>';
      const th = it.querySelector('.w-thumb'); if (w.thumb) th.style.backgroundImage = `url(${w.thumb})`;
      it.querySelector('b').textContent = w.name; it.querySelector('span').textContent = fmtTime(w.t);
      box.append(it);
    });
  }
  app.onWorksChange = renderWorks;
  $('#works-list').addEventListener('click', async (e) => {
    const it = e.target.closest('.work-item'); if (!it || app.busy) return;
    const id = it.dataset.id; const w = app.works.find(x => x.id === id); if (!w) return;
    if (e.target.closest('.w-del')) { if (window.confirm(`删除作品「${w.name}」？删除后无法恢复。`)) app.deleteWork(id); return; }
    if (app.dirty && id !== S.curWork && !window.confirm('当前改动还没保存，确定打开另一个作品吗？')) return;
    if (app.isLocked('char', w.char) || (w.style && app.isLocked('style', w.style))) { openGate(() => app.openWork(id)); return; }
    app.openWork(id);
  });
  $('#w-save').addEventListener('click', () => guard(() => app.saveWork(false)));
  $('#w-saveas').addEventListener('click', () => guard(() => app.saveWork(true)));
  $('#w-new').addEventListener('click', () => { if (app.dirty && !window.confirm('当前改动还没保存，确定新建吗？')) return; app.newWork(); });

  // ---------- 上传照片 ----------
  const crop = { img: null, zoom: 1, x: 0, y: 0, color: '#FFFFFF' };
  const cc = $('#crop-canvas'), cx = cc.getContext('2d');
  function drawCrop() {
    const W = cc.width; cx.clearRect(0, 0, W, W); cx.fillStyle = '#222'; cx.fillRect(0, 0, W, W);
    if (!crop.img) return;
    const base = Math.max(W / crop.img.width, W / crop.img.height) * crop.zoom;
    const iw = crop.img.width * base, ih = crop.img.height * base;
    cx.drawImage(crop.img, W / 2 - iw / 2 + crop.x, W / 2 - ih / 2 + crop.y, iw, ih);
    cx.save(); cx.fillStyle = 'rgba(0,0,0,0.55)'; cx.beginPath(); cx.rect(0, 0, W, W); cx.arc(W / 2, W / 2, W * 0.42, 0, Math.PI * 2, true); cx.fill('evenodd');
    cx.strokeStyle = '#fff'; cx.lineWidth = 4; cx.setLineDash([14, 10]); cx.beginPath(); cx.arc(W / 2, W / 2, W * 0.42, 0, Math.PI * 2); cx.stroke(); cx.restore();
  }
  function cropResult() {
    const W = cc.width, R = W * 0.42, out = makeCanvas(512, 512), o = out.getContext('2d');
    const base = Math.max(W / crop.img.width, W / crop.img.height) * crop.zoom;
    const iw = crop.img.width * base, ih = crop.img.height * base; const k = 512 / (R * 2);
    o.fillStyle = crop.color; o.fillRect(0, 0, 512, 512);
    o.drawImage(crop.img, (W / 2 - iw / 2 + crop.x - (W / 2 - R)) * k, (W / 2 - ih / 2 + crop.y - (W / 2 - R)) * k, iw * k, ih * k);
    return out;
  }
  const BODY = ['#FFFFFF', '#FFE3EA', '#FFF1C9', '#DDF3EA', '#E6DEFF', '#DDEEFF'];
  function renderCropColors() {
    const box = $('#crop-colors'); box.innerHTML = '';
    BODY.forEach(col => { const b = document.createElement('button'); b.className = 'swatch' + (crop.color === col ? ' active' : ''); b.style.backgroundColor = col; b.addEventListener('click', () => { crop.color = col; renderCropColors(); }); box.append(b); });
  }
  $('#file-input').addEventListener('change', (e) => {
    const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
    const url = URL.createObjectURL(f); const im = new Image();
    im.onload = () => {
      // 先缩小到 1400px
      const k = Math.min(1, 1400 / Math.max(im.width, im.height)); const c = makeCanvas(im.width * k, im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      crop.img = c; crop.zoom = 1; crop.x = 0; crop.y = 0; $('#crop-zoom').value = 1; URL.revokeObjectURL(url);
      renderCropColors(); $('#crop-modal').classList.remove('hidden'); drawCrop();
    };
    im.src = url;
  });
  let drag = null; const pts = new Map(); let pinch0 = null;
  cc.addEventListener('pointerdown', e => { cc.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 1) drag = { x: e.clientX, y: e.clientY, ox: crop.x, oy: crop.y }; else { const [a, b] = [...pts.values()]; pinch0 = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: crop.zoom }; drag = null; } });
  cc.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]);
    const k = cc.width / cc.getBoundingClientRect().width;
    if (pinch0 && pts.size >= 2) { const [a, b] = [...pts.values()]; crop.zoom = Math.max(1, Math.min(4, pinch0.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch0.d)); $('#crop-zoom').value = crop.zoom; drawCrop(); }
    else if (drag) { crop.x = drag.ox + (e.clientX - drag.x) * k; crop.y = drag.oy + (e.clientY - drag.y) * k; drawCrop(); }
  });
  const upP = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch0 = null; if (!pts.size) drag = null; };
  cc.addEventListener('pointerup', upP); cc.addEventListener('pointercancel', upP);
  cc.addEventListener('wheel', e => { e.preventDefault(); crop.zoom = Math.max(1, Math.min(4, crop.zoom * (e.deltaY < 0 ? 1.08 : 0.93))); $('#crop-zoom').value = crop.zoom; drawCrop(); }, { passive: false });
  $('#crop-zoom').addEventListener('input', e => { crop.zoom = +e.target.value; drawCrop(); });
  $('#crop-cancel').addEventListener('click', () => $('#crop-modal').classList.add('hidden'));
  $('#crop-ok').addEventListener('click', async () => {
    if (!crop.img) return; const out = cropResult(); $('#crop-modal').classList.add('hidden');
    await app.useCustom(out, crop.color, out.toDataURL('image/jpeg', 0.85)); setTab('char');
  });

  // ---------- 按压提示 ----------
  const hint = $('#press-hint'); let hinted = false;
  app.dismissHint = () => { if (!hinted) { hinted = true; hint.classList.add('hidden'); } };
  function showHint() { if (!hinted) hint.classList.remove('hidden'); }

  // ---------- 欢迎 + 分步引导 ----------
  const STEPS = [
    { key: 'c1', target: () => $('#stage'), pad: -40, tab: null },
    { key: 'c2', target: () => $('#panel'), tab: 'char' },
    { key: 'c3', target: () => $('#panel'), tab: 'top' },
    { key: 'c4', target: () => $('#panel'), tab: 'bag' },
    { key: 'c5', target: () => $('#panel'), tab: 'bg' },
    { key: 'c7', target: () => $('#panel'), tab: 'works' },
    { key: 'c6', target: () => $('#btn-photo'), pad: 6, tab: 'char' },
  ];
  let ci = 0;
  function placeCoach() {
    const st = STEPS[ci]; if (st.tab) setTab(st.tab);
    const el = st.target(); const r = el.getBoundingClientRect(); const pad = st.pad != null ? st.pad : 4;
    let x = r.left - pad, y = r.top - pad, w = r.width + pad * 2, h = r.height + pad * 2;
    if (st.key === 'c1') { const s = Math.min(r.width, r.height) * 0.62; x = r.left + r.width / 2 - s / 2; y = r.top + r.height * 0.52 - s / 2; w = s; h = s; }
    const spot = $('#coach-spot'); Object.assign(spot.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', borderRadius: st.key === 'c1' ? '50%' : '22px' });
    $('#coach-step').textContent = `${ci + 1} / ${STEPS.length}`; $('#coach-text').textContent = t(st.key);
    $('#c-next').textContent = ci === STEPS.length - 1 ? t('gotIt') : t('next');
    const bub = $('#coach-bubble'); const bw = bub.offsetWidth, bh = bub.offsetHeight; const vw = innerWidth, vh = innerHeight;
    let bx = Math.min(vw - bw - 14, Math.max(14, x + w / 2 - bw / 2)), by;
    if (y + h + bh + 16 < vh) by = y + h + 12; else if (y - bh - 12 > 0) by = y - bh - 12; else { by = Math.max(14, y + 14); bx = Math.max(14, x - bw - 14); if (bx < 14) bx = 14; }
    bub.style.left = bx + 'px'; bub.style.top = by + 'px';
  }
  function startCoach() { ci = 0; app.setTool('squish'); $('#coach').classList.remove('hidden'); placeCoach(); }
  function endCoach() { $('#coach').classList.add('hidden'); app.setTutDone(); setTab('char'); showHint(); }
  $('#c-next').addEventListener('click', () => { sfx.tap(); if (++ci >= STEPS.length) endCoach(); else placeCoach(); });
  $('#c-skip').addEventListener('click', endCoach);
  addEventListener('resize', () => { if (!$('#coach').classList.contains('hidden')) placeCoach(); });

  const faces = $('#welcome-faces'); ['aha', 'xingkong', 'pamu'].forEach(id => { const im = new Image(); im.src = `./img/${id}_f.webp`; im.alt = ''; faces.append(im); });
  $('#w-start').addEventListener('click', () => { unlock(); $('#welcome').classList.add('hidden'); startCoach(); });
  $('#w-skip').addEventListener('click', () => { unlock(); $('#welcome').classList.add('hidden'); app.setTutDone(); showHint(); });

  renderTools(); if (__XHS__) renderFollow(); app.onChange();
  setTab('char');
  if (!S.tut) $('#welcome').classList.remove('hidden'); else showHint();
}

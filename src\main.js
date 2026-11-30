import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { U, deformMaterial } from './deform.js';
import { CHARS, COLORWAYS, TOOLS, paletteFromColor, hexToHsl } from './data.js';
import { buildBag, updateBagLook, disposeBag, fitScale, bulgeAt, inner } from './bag.js';
import { Toppings, Sauces } from './toppings.js';
import { drawBg, makeCanvas } from './textures.js';
import { sfx, unlock, setMuted, recordTap, suspendAudio } from './audio.js';
import { initUI } from './ui.js';
import { t } from './i18n.js';
import { kv, follow, isXhs } from './platform.js';

const stage = document.getElementById('stage');
const glc = document.getElementById('gl');
const bgc = document.getElementById('bg');
const bgx = bgc.getContext('2d');

// ---------- 状态（异步持久化：小红书 Storage → 浏览器存储） ----------
const defaults = { char: 'xingkong', style: 'clear', seals: {}, pattern: 'plaid', cw: 2, bgLocked: false, muted: false, tut: false, curWork: null };
const S = Object.assign({}, defaults, { deco: {} });
let saveTimer = 0;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { const o = {}; Object.keys(defaults).forEach(k => { o[k] = S[k]; }); kv.set('state', o); }, 300);
}
const decoTimers = {};
function saveDeco(id) { clearTimeout(decoTimers[id]); decoTimers[id] = setTimeout(() => { kv.set('deco:' + id, S.deco[id] || null); }, 400); }

// ---------- 渲染器（WebGL 预算：DPR ≤ 1.5、缓冲 ≤ 200 万像素） ----------
let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: true, alpha: true, powerPreference: 'default' });
} catch (e) { renderer = null; }
if (!renderer) {
  document.getElementById('nogl').classList.remove('hidden');
  document.getElementById('loading').classList.add('hidden');
  throw new Error('WebGL unavailable');
}
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0;
renderer.setClearColor(0x000000, 0);
let dprCap = Math.min(window.devicePixelRatio || 1, 1.5);
let dpr = dprCap;
const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
pmrem.dispose();
scene.environment = envTex;
scene.add(new THREE.HemisphereLight(0xffffff, 0x9aa0b8, 0.55));
const key = new THREE.DirectionalLight(0xffffff, 1.25); key.position.set(2.2, 3.2, 5); scene.add(key);
const rim = new THREE.DirectionalLight(0xffffff, 0.5); rim.position.set(-3, 1.5, -2); scene.add(rim);
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);

const root = new THREE.Group(); scene.add(root);
const toy = new THREE.Group(); root.add(toy);
const yuanMat = deformMaterial(new THREE.MeshStandardMaterial({ roughness: 0.58, metalness: 0, envMapIntensity: 0.55 }));
const yuan = new THREE.Mesh(new THREE.BufferGeometry(), yuanMat); yuan.name = 'yuan'; toy.add(yuan);
const decor = new THREE.Group(); toy.add(decor);
const toppings = new Toppings(decor);
const sauces = new Sauces(decor);
let bag = null;

// ---------- 自定义照片汤圆的材质 ----------
const mochiUniforms = { uBase: { value: new THREE.Color('#ffffff') } };
const mochiMat = deformMaterial(new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0, envMapIntensity: 0.5 }), {
  key: 'mochi',
  extra(sh) {
    sh.uniforms.uBase = mochiUniforms.uBase;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aFront; varying float vFront;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvFront = aFront;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uBase; varying float vFront;')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = mix(uBase, diffuseColor.rgb, vFront);');
  },
});

// ---------- 角色模型：包内 .js 数据 + .webp 贴图（不发网络请求） ----------
const geoCache = {};
const imgCache = {};
function loadImg(src) { return new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; }); }
function loadScript(src) {
  return new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = src; s.async = true;
    s.onload = () => res(); s.onerror = () => rej(new Error('load ' + src));
    document.head.appendChild(s);
  });
}
async function charImgs(c) {
  if (c.id === 'custom') return custom && custom.imgs;
  if (!imgCache[c.id]) imgCache[c.id] = Promise.all(['f', 'l', 'r'].map(k => loadImg(`./img/${c.id}_${k}.webp`))).then(([f, l, r]) => ({ f, l, r }));
  return imgCache[c.id];
}
function normalize(geo) {
  geo.computeBoundingBox(); const b = geo.boundingBox; const c = new THREE.Vector3(); b.getCenter(c);
  geo.translate(-c.x, -c.y, -c.z);
  const sz = new THREE.Vector3(); b.getSize(sz); const k = 1.9 / Math.max(sz.x, sz.y, sz.z); geo.scale(k, k, k);
  return geo;
}
function sampleOf(geo) {
  const p = geo.attributes.position.array, out = [];
  for (let i = 0; i < p.length; i += 3 * 5) out.push(p[i], p[i + 1], p[i + 2]);
  return out;
}
function b64(str) { const bin = atob(str); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); return u8.buffer; }
function decodeModel(d) {
  const n = d.n;
  const qp = new Uint16Array(b64(d.pos)), qn = new Int8Array(b64(d.nor)), qu = new Uint16Array(b64(d.uv));
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  for (let i = 0; i < n * 3; i++) { const k = i % 3; pos[i] = d.pmin[k] + qp[i] / 65535 * (d.pmax[k] - d.pmin[k]); nor[i] = qn[i] / 127; }
  for (let i = 0; i < n * 2; i++) { const k = i % 2; uv[i] = d.umin[k] + qu[i] / 65535 * (d.umax[k] - d.umin[k]); }
  const idx = d.i32 ? new Uint32Array(b64(d.idx)) : new Uint16Array(b64(d.idx));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}
const texLoader = new THREE.TextureLoader();
function getModel(id) {
  if (!geoCache[id]) {
    geoCache[id] = (async () => {
      if (!(window.TY_MODELS && window.TY_MODELS[id])) await loadScript(`./models/${id}.js`);
      const data = window.TY_MODELS[id];
      const geo = normalize(decodeModel(data));
      delete window.TY_MODELS[id]; // 解码后释放 base64 字符串
      const map = await new Promise((res, rej) => texLoader.load(`./tex/${id}.webp`, res, undefined, rej));
      map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
      return { geo, map, sample: sampleOf(geo) };
    })();
    geoCache[id].catch(() => { delete geoCache[id]; });
  }
  return geoCache[id];
}

// 照片汤圆
let custom = null; // {char, geo, map, sample, imgs, base, src}
function mochiGeometry() {
  const g = new THREE.SphereGeometry(1, 96, 72); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    y *= 0.82; if (y < -0.46) y = -0.46 + (y + 0.46) * 0.32;
    const widen = 1 + 0.08 * Math.max(0, -y);
    x *= 0.98 * widen; z *= 0.84 * widen;
    p.setXYZ(i, x, y, z);
  }
  normalize(g); g.computeVertexNormals();
  const uv = g.attributes.uv, front = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    uv.setXY(i, 0.5 + x / 2.0, 0.5 - y / 2.0);
    front[i] = THREE.MathUtils.smoothstep(z, 0.08, 0.3);
  }
  g.setAttribute('aFront', new THREE.BufferAttribute(front, 1));
  return g;
}
function circleImg(photo, size) {
  const c = makeCanvas(size, size), x = c.getContext('2d');
  x.save(); x.beginPath(); x.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2); x.clip(); x.drawImage(photo, 0, 0, size, size); x.restore();
  return c;
}
function nearestColorways(hex) {
  const [h] = hexToHsl(hex);
  return COLORWAYS.map((cw, i) => ({ i, d: cw.dark ? 999 : Math.min(Math.abs(hexToHsl(cw.a)[0] - h), 360 - Math.abs(hexToHsl(cw.a)[0] - h)) }))
    .sort((a, b) => a.d - b.d).slice(0, 3).map(o => o.i);
}
function avgOf(c) { const s = makeCanvas(16, 16), x = s.getContext('2d'); x.drawImage(c, 0, 0, 16, 16); const d = x.getImageData(0, 0, 16, 16).data; let r = 0, g = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; } const n = d.length / 4; return '#' + [r / n, g / n, b / n].map(v => Math.round(v).toString(16).padStart(2, '0')).join(''); }
function buildCustom(photoCanvas, baseHex, src) {
  const pal = paletteFromColor(baseHex.toUpperCase() === '#FFFFFF' ? avgOf(photoCanvas) : baseHex);
  const C = makeCanvas(1024, 1024), x = C.getContext('2d');
  x.fillStyle = baseHex; x.fillRect(0, 0, 1024, 1024);
  const R = 340, cx = 512, cy = 484;
  const ph = makeCanvas(R * 2, R * 2), px = ph.getContext('2d');
  px.drawImage(photoCanvas, 0, 0, R * 2, R * 2);
  const g = px.createRadialGradient(R, R, R * 0.82, R, R, R); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  px.globalCompositeOperation = 'destination-in'; px.fillStyle = g; px.fillRect(0, 0, R * 2, R * 2);
  x.drawImage(ph, cx - R, cy - R);
  const map = new THREE.CanvasTexture(C); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; map.flipY = false;
  const geo = mochiGeometry();
  const sticker = circleImg(photoCanvas, 300);
  const char = { id: 'custom', free: true, name: { zh: '我的照片', en: 'My photo' }, motif: 'heart', pal, seals: [pal.main, pal.sub, pal.acc, '#FFFFFF'], bgs: nearestColorways(pal.main) };
  if (custom && custom.map) custom.map.dispose();
  custom = { char, geo, map, sample: sampleOf(geo), imgs: { f: sticker, l: sticker, r: sticker }, base: baseHex, src };
  return custom;
}
async function customFromSaved(cs) {
  if (!cs || !cs.img) return false;
  const im = await loadImg(cs.img); if (!im) return false;
  const c = makeCanvas(512, 512); c.getContext('2d').drawImage(im, 0, 0, 512, 512);
  buildCustom(c, cs.base || '#FFFFFF', cs.img); return true;
}

function charById(id) { return id === 'custom' ? (custom && custom.char) : CHARS.find(c => c.id === id); }
function currentChar() { return charById(S.char) || CHARS[0]; }
function sealOf(c) { const i = S.seals[c.id] != null ? S.seals[c.id] : 0; return c.seals[i] || c.seals[0]; }

// ---------- 关注解锁 ----------
function isLocked(kind, id) {
  if (follow.unlocked()) return false;
  if (kind === 'char') { const c = charById(id); return !(c && c.free); }
  if (kind === 'style') return id === 'window';
  const td = TOOLS.find(x => x.id === id); return !(td && td.free);
}

// ---------- 场景装配 ----------
let model = null; let yuanScale = 1;
async function look() { const c = currentChar(); return { seal: sealOf(c), pal: c.pal, motif: c.motif, imgs: await charImgs(c) }; }
function applyYuan() {
  if (!model) return;
  yuanScale = fitScale(S.style, model.sample);
  const g = model.geo.clone(); g.scale(yuanScale, yuanScale, yuanScale); g.computeBoundingSphere();
  if (yuan.geometry) yuan.geometry.dispose();
  yuan.geometry = g;
  toppings.setScale(yuanScale); sauces.setScale(yuanScale);
}
function swapBag(l) {
  if (bag) { toy.remove(bag.group); root.remove(bag.shadow); disposeBag(bag); }
  bag = buildBag(S.style, l, envTex);
  toy.add(bag.group); root.add(bag.shadow);
  const d = bag.d, I = inner(d);
  toppings.freeAt = (u, v, sd, size) => {
    const x = u * I.hw, y = v * I.hh;
    const z = d.depth * bulgeAt(d, x, y) - 0.03 - size * 1.4;
    return { p: [x, y, sd * Math.max(0.02, z)] };
  };
  applyYuan(); fit();
}
const history = {}; // 每个角色一条撤销链
function hist() { return (history[S.char] = history[S.char] || []); }
function loadDeco() {
  const d = S.deco[S.char] || { tops: [], sauces: [] };
  toppings.items = (d.tops || []).slice(); toppings.rebuild();
  sauces.load(d.sauces || []);
}
function storeDeco() { S.deco[S.char] = { tops: toppings.serialize(), sauces: sauces.serialize() }; saveDeco(S.char); markDirty(); }

let loadingEl = document.getElementById('loading');
let charToken = 0;
async function setChar(id, opts = {}) {
  const c = charById(id); if (!c) return false;
  const my = ++charToken;
  loadingEl.classList.remove('hidden');
  let m, imgs;
  try {
    m = id === 'custom' ? { geo: custom.geo, map: custom.map, sample: custom.sample } : await getModel(id);
    imgs = await charImgs(c);
  } catch (e) { if (my === charToken) loadingEl.classList.add('hidden'); app.toast('加载失败，请再点一次'); return false; }
  if (my !== charToken) return false; // 期间又点了别的角色，以最后一次为准
  // 以下全部同步完成，中途不会出现旧模型配新贴图的画面
  if (!opts.keepDeco) storeDeco();
  S.char = id; model = m;
  if (id === 'custom') { yuan.material = mochiMat; mochiMat.map = model.map; mochiUniforms.uBase.value.set(custom.base); mochiMat.needsUpdate = true; }
  else { yuan.material = yuanMat; yuanMat.map = model.map; yuanMat.needsUpdate = true; }
  if (!S.bgLocked && !opts.keepBg) S.cw = c.bgs[0];
  swapBag({ seal: sealOf(c), pal: c.pal, motif: c.motif, imgs });
  loadDeco();
  drawBackground();
  save();
  loadingEl.classList.add('hidden');
  app.onChange && app.onChange();
  return true;
}
async function setStyle(st) { if (S.style === st) return; const l = await look(); S.style = st; swapBag(l); save(); markDirty(); app.onChange && app.onChange(); }
async function setSeal(i) { const c = currentChar(); S.seals[c.id] = i; updateBagLook(bag, await look()); save(); markDirty(); app.onChange && app.onChange(); }
function setBg(pattern, cw) { if (pattern) S.pattern = pattern; if (cw != null) { S.cw = cw; S.bgLocked = true; } drawBackground(); save(); markDirty(); app.onChange && app.onChange(); }

// ---------- 背景与取景 ----------
function bgUnit(w, h, k) { return Math.max(34, Math.min(w, h) / 8.5) * k; }
function drawBackground() {
  const w = bgc.width, h = bgc.height; if (!w) return;
  drawBg(bgx, w, h, S.pattern, COLORWAYS[S.cw] || COLORWAYS[0], bgUnit(stage.clientWidth, stage.clientHeight, dpr));
}
const camTarget = new THREE.Vector3();
function budgetDpr(w, h, want) { return Math.max(0.75, Math.min(want, Math.sqrt(2000000 / Math.max(1, w * h)))); }
function fit() {
  const w = Math.max(1, stage.clientWidth), h = Math.max(1, stage.clientHeight);
  const d = budgetDpr(w, h, dpr);
  renderer.setPixelRatio(d); renderer.setSize(w, h, false);
  bgc.width = Math.round(w * d); bgc.height = Math.round(h * d);
  camera.aspect = w / h;
  if (bag) {
    const b = bag.bounds; const vt = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const topPad = 104, botPad = 14; const usable = (h - topPad - botPad) / h;
    const distH = (b.h * 1.1 / 2) / (vt * usable); const distW = (b.w * 1.12 / 2) / (vt * camera.aspect);
    const dist = Math.max(distH, distW) + 1.15;
    const perPx = 2 * dist * vt / h;
    camTarget.set(0, b.cy + (topPad - botPad) / 2 * perPx, 0);
    const el = THREE.MathUtils.degToRad(7);
    camera.position.set(0, camTarget.y + Math.sin(el) * dist, Math.cos(el) * dist);
    camera.lookAt(camTarget);
  }
  camera.updateProjectionMatrix();
  drawBackground();
}
if (window.ResizeObserver) new ResizeObserver(() => fit()).observe(stage);
else window.addEventListener('resize', () => fit());

// ---------- 交互 ----------
const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2();
function setRay(cx, cy) {
  const r = glc.getBoundingClientRect();
  ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
}
function cast(cx, cy, objs) {
  setRay(cx, cy);
  const hits = ray.intersectObjects(objs.filter(Boolean), false);
  return hits[0] || null;
}
const press = { on: false, t0: 0, target: new THREE.Vector2(), id: null, auto: false };
const pull = { on: false, plane: new THREE.Plane(), tgt: new THREE.Vector3(), v: new THREE.Vector3(), cur: new THREE.Vector3(), lastSnd: 0, max: 0 };
const spring = { amt: 0, amtV: 0, sq: 0, sqV: 0 };
let rot = null; let tool = 'squish'; let sprinkle = null; let stroke = null; let strokeDirty = false; let lastTap = 0;
const local = new THREE.Vector3();
const _v3 = new THREE.Vector3(), _n3 = new THREE.Vector3();
let busy = false; // 录视频时锁住交互

function hitToNorm(hit) {
  local.copy(hit.point); toy.worldToLocal(local);
  const n = hit.face.normal;
  return { p: [local.x / yuanScale, local.y / yuanScale, local.z / yuanScale], n: [n.x, n.y, n.z] };
}
function camSide() { _v3.copy(camera.position); toy.worldToLocal(_v3); return _v3.z >= 0 ? 1 : -1; }
function bagSpot(cx, cy) {
  if (!bag) return null;
  const hit = cast(cx, cy, [bag.front, bag.back]); if (!hit) return null;
  local.copy(hit.point); toy.worldToLocal(local);
  const I = inner(bag.d); const u = local.x / I.hw, v = local.y / I.hh;
  if (Math.abs(u) > 0.93 || Math.abs(v) > 0.93) return null;
  return { u, v, sd: camSide() };
}
function inBag(cx, cy) { return !!(cast(cx, cy, [yuan]) || bagSpot(cx, cy)); }
function sprinkleAt(cx, cy, kind) {
  const conf = { glitter: [42, 34], choco: [3, 24], candy: [8, 28], berry: [1, 0] }[kind];
  const list = [];
  for (let i = 0; i < conf[0]; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * conf[1];
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    const hit = cast(x, y, [yuan]);
    if (hit) { const { p, n } = hitToNorm(hit); list.push(toppings.make(kind, p, n)); continue; }
    const sp = bagSpot(x, y); if (sp) list.push(toppings.makeFree(kind, sp.u, sp.v, sp.sd));
  }
  if (!list.length) return false;
  if (!toppings.canAdd(kind, list.length)) { app.toast(t('full')); return false; }
  toppings.add(list); hist().push({ k: 'top', n: list.length }); sfx.sprinkle(kind); storeDeco();
  return true;
}
function toolDef() { return TOOLS.find(x => x.id === tool); }

function startPress(lx, ly, worldPoint) {
  U.uSide.value = camSide();
  press.on = true; press.t0 = performance.now(); press.target.set(lx, ly);
  U.uPress.value.copy(press.target); U.uGrab.value.set(lx, ly);
  // 拉伸平面：过抓点、朝向镜头一侧
  _n3.set(0, 0, U.uSide.value).transformDirection(toy.matrixWorld);
  pull.plane.setFromNormalAndCoplanarPoint(_n3, worldPoint);
  pull.on = true; pull.tgt.set(0, 0, 0); pull.max = 0; pull.lastSnd = 0;
  sfx.press();
}
function movePull(cx, cy) {
  setRay(cx, cy);
  if (!ray.ray.intersectPlane(pull.plane, _v3)) return;
  toy.worldToLocal(_v3);
  let dx = _v3.x - U.uGrab.value.x, dy = _v3.y - U.uGrab.value.y; const len = Math.hypot(dx, dy);
  const lim = 0.9, soft = lim * Math.tanh(len / lim); const k = len > 1e-5 ? soft / len : 0;
  dx *= k; dy *= k;
  pull.tgt.set(dx, dy, Math.min(0.55, soft * 0.6));
  pull.max = Math.max(pull.max, soft);
  if (soft - pull.lastSnd > 0.14) { sfx.stretch(Math.min(1, soft / lim)); pull.lastSnd = soft; }
  else if (soft < pull.lastSnd - 0.2) pull.lastSnd = soft;
}
function releasePress() {
  if (!press.on) return;
  press.on = false; press.id = null; pull.on = false; pull.tgt.set(0, 0, 0);
  U.uRip.value = Math.max(0.35, spring.amt, Math.min(1, pull.max * 1.2)); U.uRipT.value = 0; U.uRipP.value.copy(U.uPress.value);
  if (pull.max > 0.25) sfx.snap(); else sfx.release();
}

glc.addEventListener('pointerdown', (e) => {
  unlock();
  if (busy || press.id !== null || rot || sprinkle || stroke) return;
  try { glc.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
  const td = toolDef(); app.dismissHint && app.dismissHint();
  if (td.kind === 'hand') {
    const hit = cast(e.clientX, e.clientY, [yuan, bag && bag.front, bag && bag.header]);
    if (hit && hit.object !== (bag && bag.header)) {
      local.copy(hit.point); toy.worldToLocal(local);
      press.id = e.pointerId; startPress(local.x, local.y, hit.point);
      return;
    }
  } else if (td.kind === 'sprinkle') {
    if (inBag(e.clientX, e.clientY)) { sprinkle = { id: e.pointerId, last: performance.now(), x: e.clientX, y: e.clientY, kind: tool }; sprinkleAt(e.clientX, e.clientY, tool); return; }
  } else if (td.kind === 'sauce') {
    const hit = cast(e.clientX, e.clientY, [yuan]);
    if (hit) {
      if (sauces.full) { app.toast(t('full')); return; }
      const { p, n } = hitToNorm(hit); stroke = { id: e.pointerId, s: sauces.start(tool), lx: e.clientX, ly: e.clientY, lt: performance.now() };
      sauces.push(stroke.s, p, n); strokeDirty = true; sfx.sauceStart(); return;
    }
  }
  const now = performance.now();
  if (now - lastTap < 320) { resetView(); lastTap = 0; return; }
  lastTap = now;
  rot = { id: e.pointerId, x: e.clientX, y: e.clientY, ry: toy.rotation.y, rx: toy.rotation.x };
});
glc.addEventListener('pointermove', (e) => {
  if (press.on && e.pointerId === press.id) {
    movePull(e.clientX, e.clientY);
  } else if (rot && e.pointerId === rot.id) {
    toy.rotation.y = rot.ry + (e.clientX - rot.x) * 0.011;
    toy.rotation.x = THREE.MathUtils.clamp(rot.rx + (e.clientY - rot.y) * 0.004, -0.35, 0.35);
  } else if (sprinkle && e.pointerId === sprinkle.id) {
    const gap = { glitter: 45, candy: 60, choco: 90, berry: 150 }[sprinkle.kind];
    const now = performance.now(); const dd = Math.hypot(e.clientX - sprinkle.x, e.clientY - sprinkle.y);
    if (now - sprinkle.last > gap && dd > (sprinkle.kind === 'berry' ? 34 : 10)) { if (sprinkleAt(e.clientX, e.clientY, sprinkle.kind)) { sprinkle.last = now; sprinkle.x = e.clientX; sprinkle.y = e.clientY; } }
  } else if (stroke && e.pointerId === stroke.id) {
    const hit = cast(e.clientX, e.clientY, [yuan]);
    const now = performance.now(); const sp = Math.hypot(e.clientX - stroke.lx, e.clientY - stroke.ly) / Math.max(1, now - stroke.lt);
    stroke.lx = e.clientX; stroke.ly = e.clientY; stroke.lt = now; sfx.sauceMove(sp * 0.5);
    if (!hit) return;
    const { p, n } = hitToNorm(hit); const s = stroke.s; const last = s.pts[s.pts.length - 1];
    if (last && Math.hypot(p[0] - last.p[0], p[1] - last.p[1], p[2] - last.p[2]) > 0.3) {
      if (s.pts.length) { sauces.build(s); hist().push({ k: 'sauce' }); }
      if (sauces.full) return;
      stroke.s = sauces.start(tool);
    }
    if (sauces.push(stroke.s, p, n)) strokeDirty = true;
  }
});
function endPointer(e) {
  if (press.on && e.pointerId === press.id) releasePress();
  if (rot && e.pointerId === rot.id) rot = null;
  if (sprinkle && e.pointerId === sprinkle.id) sprinkle = null;
  if (stroke && e.pointerId === stroke.id) {
    if (stroke.s.pts.length) { sauces.build(stroke.s); hist().push({ k: 'sauce' }); } else sauces.strokes.pop();
    stroke = null; sfx.sauceEnd(); storeDeco();
  }
}
glc.addEventListener('pointerup', endPointer);
glc.addEventListener('pointercancel', endPointer);
glc.addEventListener('contextmenu', e => e.preventDefault());

let viewAnim = null;
function resetView() { const y = THREE.MathUtils.euclideanModulo(toy.rotation.y + Math.PI, Math.PI * 2) - Math.PI; toy.rotation.y = y; viewAnim = { y, x: toy.rotation.x, t: 0 }; }
function undo() {
  const h = hist(); const a = h.pop(); if (!a) { app.toast(t('nothingUndo')); return; }
  if (a.k === 'top') toppings.removeLast(a.n); else sauces.removeLast();
  storeDeco(); sfx.tap();
}
function clearDeco() { toppings.clear(); sauces.clear(); history[S.char] = []; storeDeco(); app.toast(t('cleared')); }

// ---------- 主循环（页面隐藏时暂停；掉帧时逐级降分辨率） ----------
const clock = new THREE.Clock(); let slow = 0;
let running = false, rafId = 0, ctxLost = false;
let frameHook = null;
function step(dt) {
  const pl = Math.hypot(pull.cur.x, pull.cur.y);
  const relax = 1 - Math.min(1, pl / 0.22) * 0.85;
  const amtT = press.on ? Math.min(1, 0.6 + (performance.now() - press.t0) / 650 * 0.4) * relax : 0;
  const sqT = press.on ? Math.min(1, 0.55 + (performance.now() - press.t0) / 650 * 0.45) * (0.4 + 0.6 * relax) : 0;
  const h = dt / 3;
  for (let i = 0; i < 3; i++) {
    spring.amtV += (220 * (amtT - spring.amt) - 18 * spring.amtV) * h; spring.amt += spring.amtV * h;
    spring.sqV += (150 * (sqT - spring.sq) - 9 * spring.sqV) * h; spring.sq += spring.sqV * h;
    // 拉伸弹簧：拉住时跟手，松开时“啵”地弹回并晃几下
    const ks = pull.on ? 260 : 150, kd = pull.on ? 26 : 7.5;
    pull.v.x += (ks * (pull.tgt.x - pull.cur.x) - kd * pull.v.x) * h; pull.cur.x += pull.v.x * h;
    pull.v.y += (ks * (pull.tgt.y - pull.cur.y) - kd * pull.v.y) * h; pull.cur.y += pull.v.y * h;
    pull.v.z += (ks * (pull.tgt.z - pull.cur.z) - kd * pull.v.z) * h; pull.cur.z += pull.v.z * h;
  }
  spring.amt = THREE.MathUtils.clamp(spring.amt, -0.6, 1.2); spring.sq = THREE.MathUtils.clamp(spring.sq, -0.5, 1.2);
  U.uAmt.value = spring.amt; U.uSq.value = spring.sq;
  U.uPull.value.copy(pull.cur);
  U.uPress.value.lerp(press.target, press.on ? 0.35 : 0.1);
  U.uRipT.value += dt; U.uTime.value += dt;
  if (viewAnim) { viewAnim.t = Math.min(1, viewAnim.t + dt * 3); const k = 1 - Math.pow(1 - viewAnim.t, 3); toy.rotation.y = viewAnim.y * (1 - k); toy.rotation.x = viewAnim.x * (1 - k); if (viewAnim.t >= 1) viewAnim = null; }
  if (strokeDirty && stroke) { sauces.build(stroke.s); strokeDirty = false; }
}
function render() { renderer.render(scene, camera); }
function loop() {
  if (!running) return;
  const dt = Math.min(clock.getDelta(), 1 / 30);
  step(dt);
  if (frameHook) frameHook(dt);
  render();
  if (frameHook && frameHook.after) frameHook.after();
  if (!frameHook) {
    if (dt > 0.03) slow++; else slow = Math.max(0, slow - 1);
    if (slow > 45 && dpr > 0.75) { dpr = Math.max(0.75, dpr - 0.25); slow = 0; fit(); }
  }
  rafId = requestAnimationFrame(loop);
}
function startLoop() { if (running || ctxLost) return; running = true; clock.getDelta(); rafId = requestAnimationFrame(loop); }
function stopLoop() { running = false; cancelAnimationFrame(rafId); }
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { stopLoop(); suspendAudio(true); if (recorder && recorder.state === 'recording') cancelRecording('切到后台，录制已取消'); }
  else { suspendAudio(false); startLoop(); }
});
glc.addEventListener('webglcontextlost', (e) => { e.preventDefault(); ctxLost = true; stopLoop(); document.getElementById('ctxlost').classList.remove('hidden'); }, false);
glc.addEventListener('webglcontextrestored', () => { ctxLost = false; document.getElementById('ctxlost').classList.add('hidden'); startLoop(); }, false);
document.getElementById('ctxlost-btn').addEventListener('click', () => { location.reload(); });

// ---------- 拍照 ----------
function composite(maxSide) {
  const w = stage.clientWidth, h = stage.clientHeight; const k = Math.min(2, maxSide / Math.max(w, h));
  const prev = dpr; dpr = k; fit(); render();
  const c = makeCanvas(glc.width, glc.height), x = c.getContext('2d');
  x.drawImage(bgc, 0, 0, c.width, c.height); x.drawImage(glc, 0, 0);
  dpr = prev; fit(); render();
  return c;
}
function capture() { const c = composite(1600); sfx.shutter(); return c; }

// ---------- 录制制作视频（MediaRecorder → mp4） ----------
let recorder = null, recCancelled = false;
function pickMime(needMp4) {
  if (!window.MediaRecorder || typeof MediaRecorder.isTypeSupported !== 'function') return '';
  const mp4 = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4;codecs=avc1', 'video/mp4'];
  const all = needMp4 ? mp4 : mp4.concat(['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']);
  for (let i = 0; i < all.length; i++) { try { if (MediaRecorder.isTypeSupported(all[i])) return all[i]; } catch (e) { /* 下一个 */ } }
  return '';
}
function canRecord() { const c = document.createElement('canvas'); return !!(c.captureStream && pickMime(isXhs())); }
function cancelRecording(msg) { recCancelled = true; if (recorder && recorder.state !== 'inactive') { try { recorder.stop(); } catch (e) { /* 忽略 */ } } if (msg) app.toast(msg); }
function blobToDataUrl(blob) { return new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => rej(fr.error); fr.readAsDataURL(blob); }); }

async function recordMaking(onProgress) {
  const mime = pickMime(isXhs()); if (!mime) return null;
  busy = true; recCancelled = false;
  if (press.on) releasePress(); rot = null; sprinkle = null;
  const sw = stage.clientWidth, sh = stage.clientHeight;
  let W = 720, H = Math.round(720 * sh / sw); if (H > 1280) { H = 1280; W = Math.round(1280 * sw / sh); }
  W -= W % 2; H -= H % 2;
  const rc = makeCanvas(W, H), rx = rc.getContext('2d');
  const stream = rc.captureStream(30);
  const tap = recordTap(); if (tap) tap.stream.getAudioTracks().forEach(tr => stream.addTrack(tr));
  const chunks = [];
  recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 2500000, audioBitsPerSecond: 96000 });
  recorder.ondataavailable = (ev) => { if (ev.data && ev.data.size) chunks.push(ev.data); };
  const stopped = new Promise(r => { recorder.onstop = r; });

  // 编排：空袋入场 → 配料一点点落进袋子 → 挤果酱 → 捏一下 → 拉一下 → 转一圈
  const savedTops = toppings.items.slice(), savedSauces = sauces.serialize();
  const savedRot = { y: toy.rotation.y, x: toy.rotation.x };
  toppings.items = []; toppings.rebuild(); sauces.clear();
  const strokes = savedSauces.map(s => ({ t: s.t, pts: s.pts }));
  let curStroke = null, curIdx = -1;
  const T = { intro: 0.8, tops: 3.6, sauce: savedSauces.length ? 2.4 : 0, squish: 1.6, pull: 1.9, spin: 2.6, hold: 0.8 };
  const T1 = T.intro, T2 = T1 + T.tops, T3 = T2 + T.sauce, T4 = T3 + T.squish, T5 = T4 + T.pull, T6 = T5 + T.spin, TOTAL = T6 + T.hold;
  let tt = 0, lastK = -1, didSquish = false, didPull = false, lastSprSnd = 0;
  const center = new THREE.Vector3();
  const brand = '汤圆捏捏袋';

  const done = new Promise((resolve) => {
    const t0 = performance.now();
    frameHook = () => {
      if (recCancelled) { resolve(); return; }
      tt = (performance.now() - t0) / 1000;
      // 镜头：入场时从侧面转过来
      if (tt < T1) { const k = tt / T1; toy.rotation.y = -0.7 * Math.pow(1 - k, 2); toy.rotation.x = 0; }
      // 配料
      if (tt >= T1 && savedTops.length) {
        const k = Math.min(1, (tt - T1) / T.tops); const n = Math.round(savedTops.length * k);
        if (n !== lastK) { toppings.items = savedTops.slice(0, n); toppings.rebuild(); lastK = n; if (tt - lastSprSnd > 0.18 && k < 1) { sfx.sprinkle(savedTops[Math.max(0, n - 1)].t); lastSprSnd = tt; } }
      }
      // 果酱：一笔一笔挤出来
      if (T.sauce && tt >= T2 && tt < T3 + 0.05) {
        const k = Math.min(1, (tt - T2) / T.sauce); const totalPts = strokes.reduce((a, s) => a + s.pts.length, 0); let want = Math.round(totalPts * k);
        let si = 0; while (si < strokes.length && want > strokes[si].pts.length) { want -= strokes[si].pts.length; si++; }
        while (curIdx < Math.min(si, strokes.length - 1)) {
          if (curStroke) { curStroke.pts = strokes[curIdx].pts.slice(); sauces.build(curStroke); }
          curIdx++; curStroke = sauces.start(strokes[curIdx].t);
        }
        if (curStroke && si < strokes.length) { const m = Math.max(1, want); if (m !== curStroke.pts.length) { curStroke.pts = strokes[si].pts.slice(0, m); sauces.build(curStroke); } }
      }
      // 捏
      if (!didSquish && tt >= T3 + 0.1) { didSquish = true; center.set(0, 0.05, 0.9); _v3.copy(center); toy.localToWorld(_v3); startPress(0, 0.05, _v3); press.auto = true; }
      if (press.auto && !didPull && tt >= T3 + 0.9 && tt < T4) { releasePress(); press.auto = false; }
      // 拉
      if (!didPull && tt >= T4) { didPull = true; center.set(0.25, 0.25, 0.9); _v3.copy(center); toy.localToWorld(_v3); startPress(0.25, 0.25, _v3); press.auto = true; }
      if (press.auto && didPull && tt < T4 + 1.1) { const k = Math.min(1, (tt - T4) / 0.9); const e = 1 - Math.pow(1 - k, 3); pull.tgt.set(0.5 * e, 0.42 * e, 0.38 * e); pull.max = Math.max(pull.max, 0.66 * e); }
      if (press.auto && didPull && tt >= T4 + 1.1) { releasePress(); press.auto = false; }
      // 转一圈
      if (tt >= T5 && tt < T6) { const k = (tt - T5) / T.spin; const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; toy.rotation.y = e * Math.PI * 2; }
      if (tt >= T6) toy.rotation.y = 0;
      onProgress && onProgress(Math.min(1, tt / TOTAL));
      if (tt >= TOTAL) resolve();
    };
    frameHook.after = () => {
      rx.drawImage(bgc, 0, 0, W, H); rx.drawImage(glc, 0, 0, W, H);
      // 角标
      rx.save(); rx.font = `900 ${Math.round(W * 0.04)}px "Songti SC","Noto Serif SC",serif`; const tw = rx.measureText(brand).width;
      const px = Math.round(W * 0.04), py = H - Math.round(W * 0.06), bh = Math.round(W * 0.065);
      rx.fillStyle = 'rgba(27,21,23,0.85)'; rx.fillRect(px, py - bh, tw + bh, bh);
      rx.fillStyle = '#fff'; rx.textBaseline = 'middle'; rx.fillText(brand, px + bh / 2, py - bh / 2); rx.restore();
    };
  });
  rx.drawImage(bgc, 0, 0, W, H);
  recorder.start(500);
  await done;
  frameHook = null;
  if (recorder.state !== 'inactive') recorder.stop();
  await stopped;
  stream.getTracks().forEach(tr => tr.stop()); if (tap) tap.done();
  recorder = null;
  // 还原
  if (press.on) releasePress(); press.auto = false;
  toppings.items = savedTops; toppings.rebuild(); sauces.load(savedSauces);
  toy.rotation.y = savedRot.y; toy.rotation.x = savedRot.x;
  busy = false;
  if (recCancelled || !chunks.length) return null;
  const blob = new Blob(chunks, { type: mime.split(';')[0] });
  return { blob, mime, size: blob.size, dataUrl: isXhs() ? await blobToDataUrl(blob) : null };
}

// ---------- 我的作品：保存 / 打开继续编辑 / 删除 ----------
let works = []; let dirty = false;
function markDirty() { dirty = true; app.onWorksChange && app.onWorksChange(); }
function pad(n) { return (n < 10 ? '0' : '') + n; }
function workName(c) { const d = new Date(); return `${c.name.zh} · ${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`; }
async function saveWork(asNew) {
  storeDeco();
  const c = currentChar();
  const thumbC = composite(560); const tc = makeCanvas(240, Math.round(240 * thumbC.height / thumbC.width)); tc.getContext('2d').drawImage(thumbC, 0, 0, tc.width, tc.height);
  const existing = !asNew && S.curWork && works.find(w => w.id === S.curWork);
  const id = existing ? existing.id : 'w' + Date.now().toString(36);
  const rec = {
    id, name: existing ? existing.name : workName(c), t: Date.now(), char: S.char, style: S.style, seal: S.seals[c.id] || 0,
    pattern: S.pattern, cw: S.cw, deco: S.deco[S.char], thumb: tc.toDataURL('image/jpeg', 0.78),
    custom: S.char === 'custom' && custom ? { img: custom.src, base: custom.base } : null,
  };
  const ok = await kv.set('work:' + id, rec);
  if (!ok) { app.toast('保存失败：存储空间不足，可以删掉几个旧作品再试'); return false; }
  const meta = { id, style: rec.style, name: rec.name, t: rec.t, char: rec.char, thumb: rec.thumb };
  works = [meta].concat(works.filter(w => w.id !== id));
  await kv.set('works', works);
  S.curWork = id; dirty = false; save();
  app.onWorksChange && app.onWorksChange();
  app.toast(existing ? '作品已更新' : '已保存到「我的作品」');
  return true;
}
async function openWork(id) {
  const rec = await kv.get('work:' + id);
  if (!rec) { app.toast('这个作品找不到了'); return false; }
  if (rec.char === 'custom') {
    if (!rec.custom || !(await customFromSaved(rec.custom))) { app.toast('作品里的照片丢失了'); return false; }
    kv.set('custom', rec.custom);
  }
  storeDeco();
  S.style = rec.style || 'clear'; S.pattern = rec.pattern || 'plaid'; S.cw = rec.cw != null ? rec.cw : S.cw; S.bgLocked = true;
  S.seals[rec.char] = rec.seal || 0;
  S.deco[rec.char] = rec.deco || { tops: [], sauces: [] }; saveDeco(rec.char);
  history[rec.char] = [];
  const ok = await setChar(rec.char, { keepDeco: true, keepBg: true });
  if (!ok) return false;
  S.curWork = id; dirty = false; save();
  app.onWorksChange && app.onWorksChange();
  app.toast('已打开「' + rec.name + '」，可以继续编辑');
  return true;
}
async function deleteWork(id) {
  works = works.filter(w => w.id !== id);
  await kv.set('works', works); await kv.remove('work:' + id);
  if (S.curWork === id) { S.curWork = null; save(); }
  app.onWorksChange && app.onWorksChange();
  app.toast('已删除');
}
async function newWork() {
  toppings.clear(); sauces.clear(); history[S.char] = [];
  S.curWork = null; storeDeco(); dirty = false; save();
  app.onWorksChange && app.onWorksChange();
  app.toast('已新建：配料清空了，开始做新的一袋吧');
}

// ---------- 工具图标（用真实 3D 配料渲染） ----------
function renderToolIcons() {
  const icons = {}; const sc = new THREE.Scene(); sc.environment = envTex;
  sc.add(new THREE.HemisphereLight(0xffffff, 0x9aa0b8, 0.7)); const k2 = new THREE.DirectionalLight(0xffffff, 1.3); k2.position.set(2, 3, 5); sc.add(k2);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 20); cam.position.set(0, 0.35, 2.35); cam.lookAt(0, -0.02, 0);
  const ballGeo = new THREE.SphereGeometry(0.5, 48, 32), ballMat = new THREE.MeshStandardMaterial({ color: '#F7E4E2', roughness: 0.55 });
  const ball = new THREE.Mesh(ballGeo, ballMat); ball.scale.set(1.15, 0.9, 0.95); sc.add(ball);
  const g = new THREE.Group(); sc.add(g);
  const tp = new Toppings(g); const sa = new Sauces(g); tp.setScale(1.4);
  const onBall = (u, v) => { const x = u * 0.5 * 1.15, y = v * 0.5 * 0.9; const zz = Math.sqrt(Math.max(0, 1 - u * u - v * v)) * 0.5 * 0.95; const n = new THREE.Vector3(x / (1.15 * 1.15), y / (0.81), zz / (0.95 * 0.95)).normalize(); return { p: [x / 1.4, y / 1.4, zz / 1.4], n: [n.x, n.y, n.z] }; };
  const prevSize = new THREE.Vector2(); renderer.getSize(prevSize); const prevDpr = renderer.getPixelRatio();
  renderer.setPixelRatio(1); renderer.setSize(144, 144, false);
  const savedIdle = U.uIdle.value; U.uIdle.value = 0;
  const shot = () => { renderer.render(sc, cam); return glc.toDataURL('image/png'); };
  const counts = { glitter: 46, choco: 8, candy: 18, berry: 3 };
  ['glitter', 'choco', 'candy', 'berry'].forEach((kind) => {
    tp.items = [];
    for (let i = 0; i < counts[kind]; i++) {
      let u, v; if (kind === 'berry') { u = [-0.42, 0.38, 0.0][i]; v = [0.05, 0.12, 0.5][i]; } else { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 0.78; u = Math.cos(a) * r; v = Math.sin(a) * r * 0.9 + 0.05; }
      const { p, n } = onBall(u, v); const it = tp.make(kind, p, n); it.s *= kind === 'glitter' ? 3.4 : kind === 'candy' ? 1.35 : 1.1; tp.items.push(it);
    }
    tp.rebuild(); icons[kind] = shot();
  });
  tp.items = []; tp.rebuild(); sa.scale = 1.4;
  ['sauceChoco', 'sauceBerry', 'sauceMatcha'].forEach((kind) => {
    sa.clear(); const s = sa.start(kind);
    for (let i = 0; i <= 40; i++) { const u = -0.75 + i / 40 * 1.5; const v = 0.12 + Math.sin(i / 40 * Math.PI * 3) * 0.28; const { p, n } = onBall(u, v); s.pts.push({ p, n }); }
    sa.build(s); icons[kind] = shot();
  });
  sa.clear(); U.uIdle.value = savedIdle;
  Object.values(tp.meshes).forEach(m => { m.geometry.dispose(); m.material.dispose(); });
  ballGeo.dispose(); ballMat.dispose();
  renderer.setPixelRatio(prevDpr); renderer.setSize(prevSize.x, prevSize.y, false);
  return icons;
}

// ---------- 对外接口 ----------
const app = {
  S, CHARS, COLORWAYS, TOOLS,
  get custom() { return custom; },
  get works() { return works; },
  get dirty() { return dirty; },
  get busy() { return busy; },
  currentChar, sealOf, charImgs, isLocked, follow,
  setChar, setStyle, setSeal, setBg,
  setTool(id) { tool = id; app.onTool && app.onTool(id); },
  get tool() { return tool; },
  undo, clearDeco, capture, resetView,
  saveWork, openWork, deleteWork, newWork,
  canRecord, recordMaking, cancelRecording,
  async useCustom(photoCanvas, baseHex, dataUrl) {
    if (S.char === 'custom') { toppings.clear(); sauces.clear(); }
    buildCustom(photoCanvas, baseHex, dataUrl);
    await kv.set('custom', { img: dataUrl, base: baseHex });
    S.deco.custom = { tops: [], sauces: [] }; history.custom = []; saveDeco('custom');
    await setChar('custom');
  },
  setMuted(m) { S.muted = m; setMuted(m); save(); },
  setTutDone() { S.tut = true; save(); },
  toast: () => { }, onChange: null, onWorksChange: null,
  saveState: save,
};

// ---------- 启动 ----------
(async function boot() {
  fit();
  // 读档（含旧版网页存档迁移）
  let st = await kv.get('state');
  if (!st) {
    try {
      const old = JSON.parse(localStorage.getItem('tangyuanSquishy.v1') || 'null');
      if (old) { st = old; Object.keys(old.deco || {}).forEach(id => { S.deco[id] = old.deco[id]; saveDeco(id); }); }
    } catch (e) { /* 忽略 */ }
  }
  if (st) Object.keys(defaults).forEach(k => { if (st[k] !== undefined) S[k] = st[k]; });
  const ids = CHARS.map(c => c.id).concat(['custom']);
  const decos = await Promise.all(ids.map(id => (S.deco[id] ? Promise.resolve(S.deco[id]) : kv.get('deco:' + id))));
  ids.forEach((id, i) => { if (decos[i]) S.deco[id] = decos[i]; });
  works = (await kv.get('works')) || [];
  if (S.curWork && !works.find(w => w.id === S.curWork)) S.curWork = null;
  setMuted(S.muted);
  try { await customFromSaved(await kv.get('custom')); } catch (e) { /* 忽略 */ }
  if (S.char === 'custom' && !custom) S.char = 'xingkong';
  await Promise.race([follow.refresh(), new Promise(r => setTimeout(r, 2500))]);
  if (isLocked('char', S.char)) S.char = 'xingkong';
  if (isLocked('style', S.style)) S.style = 'clear';
  const icons = renderToolIcons();
  initUI(app, icons);
  await setChar(S.char, { keepDeco: true, keepBg: true });
  startLoop();
  // 后台分批预载其他角色
  setTimeout(async () => { for (const c of CHARS) { try { await charImgs(c); await getModel(c.id); } catch (e) { /* 忽略 */ } await new Promise(r => setTimeout(r, 400)); } }, 2500);
  window.__tangyuan = { app, U, spring, toy, camera, stage, pull, getBag: () => bag };
})();

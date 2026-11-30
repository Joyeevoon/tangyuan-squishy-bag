import * as THREE from 'three';
import { deformMaterial } from './deform.js';
import { bagClearMap, bagPrintMap, headerMap, makeCanvas, roundRect } from './textures.js';

export const STYLES = {
  clear: { w: 2.9, h: 3.1, sealL: 0.1, sealR: 0.1, sealT: 0.22, sealB: 0.24, depth: 1.1, header: 0.95 },
  window: { w: 3.9, h: 3.0, sealL: 0.36, sealR: 0.36, sealT: 0.12, sealB: 0.12, depth: 1.1, header: 0 },
};

export function inner(d) {
  return { hw: (d.w - d.sealL - d.sealR) / 2, hh: (d.h - d.sealT - d.sealB) / 2, cy: (d.sealB - d.sealT) / 2 };
}
// 袋面鼓起量（以汤圆中心为原点）
export function bulgeAt(d, x, y) {
  const I = inner(d); const u = x / I.hw, v = y / I.hh;
  if (Math.abs(u) >= 1 || Math.abs(v) >= 1) return 0;
  return Math.pow(1 - u * u, 0.42) * Math.pow(1 - v * v, 0.42);
}

function sheet(d, side) {
  const I = inner(d); const sx = 110, sy = Math.round(110 * d.h / d.w);
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= sy; j++) for (let i = 0; i <= sx; i++) {
    const bx = -d.w / 2 + d.w * i / sx, by = -d.h / 2 + d.h * j / sy; // 袋中心坐标
    const x = bx, y = by - I.cy; // 汤圆中心坐标
    const b = bulgeAt(d, x, y);
    let z = d.depth * b + 0.006;
    z += 0.018 * Math.sin(x * 7.0 + y * 2.3 + side) * b * (1 - b) * 4.0;
    pos.push(x, y, side * z); uv.push(i / sx, j / sy);
  }
  for (let j = 0; j < sy; j++) for (let i = 0; i < sx; i++) {
    const a = j * (sx + 1) + i, b = a + 1, c = a + sx + 1, e = c + 1;
    if (side > 0) idx.push(a, b, e, a, e, c); else idx.push(a, e, b, a, c, e);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function headerGeo(d) {
  const w = d.w, h = d.header, r = 0.08;
  const s = new THREE.Shape(); const x0 = -w / 2, y0 = -h / 2;
  s.moveTo(x0 + r, y0); s.lineTo(x0 + w - r, y0); s.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r);
  s.lineTo(x0 + w, y0 + h - r); s.quadraticCurveTo(x0 + w, y0 + h, x0 + w - r, y0 + h);
  s.lineTo(x0 + r, y0 + h); s.quadraticCurveTo(x0, y0 + h, x0, y0 + h - r); s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0);
  const hole = new THREE.Path(); const hw = 0.24, hh = 0.065, hy = h / 2 - 0.2;
  hole.moveTo(-hw + hh, hy - hh); hole.lineTo(hw - hh, hy - hh); hole.absarc(hw - hh, hy, hh, -Math.PI / 2, Math.PI / 2, false);
  hole.lineTo(-hw + hh, hy + hh); hole.absarc(-hw + hh, hy, hh, Math.PI / 2, Math.PI * 1.5, false);
  s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2, curveSegments: 12 });
  g.translate(0, 0, -0.012);
  return g;
}

function shadowTex() {
  // 圆角矩形的有向距离 → 高斯式衰减；贴图边缘已完全透明，任何手机上都不会出现硬边
  const N = 256, c = makeCanvas(N, N), ctx = c.getContext('2d'), img = ctx.createImageData(N, N), d = img.data;
  const hw = 64, hh = 64, r = 22, cx = N / 2, cy = N / 2;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const qx = Math.abs(x + 0.5 - cx) - (hw - r), qy = Math.abs(y + 0.5 - cy) - (hh - r);
    const sd = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
    let a = sd <= -18 ? 1 : Math.exp(-Math.pow((sd + 18) / 30, 2));
    const edge = Math.min(x, y, N - 1 - x, N - 1 - y); if (edge < 6) a *= edge / 6;
    const i = (y * N + x) * 4; d[i] = d[i + 1] = d[i + 2] = 0; d[i + 3] = Math.round(a * 255);
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const SHADOW_TEX = { t: null };

export function buildBag(style, look, envMap) {
  const d = STYLES[style]; const I = inner(d);
  const group = new THREE.Group(); group.name = 'bag';
  const frontMat = deformMaterial(new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, roughness: 0.14, metalness: 0, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: style === 'clear' ? 1.35 : 0.9 }), { film: true });
  const backMat = style === 'clear'
    ? deformMaterial(new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, roughness: 0.12, metalness: 0, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.2 }), { film: true })
    : deformMaterial(new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0, side: THREE.DoubleSide }));
  const front = new THREE.Mesh(sheet(d, 1), frontMat); front.renderOrder = 5; front.name = 'bagFront';
  const back = new THREE.Mesh(sheet(d, -1), backMat); back.renderOrder = 2; back.name = 'bagBack';
  group.add(back, front);
  let header = null;
  if (d.header) {
    const hm = deformMaterial(new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0 }));
    header = new THREE.Mesh(headerGeo(d), hm); header.name = 'bagHeader';
    header.position.set(0, d.h / 2 - I.cy + d.header / 2 - 0.17, 0.02);
    group.add(header);
  }
  if (!SHADOW_TEX.t) SHADOW_TEX.t = shadowTex();
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: SHADOW_TEX.t, transparent: true, opacity: 0.2, depthWrite: false }));
  const totalH = d.h + (d.header ? d.header - 0.17 : 0);
  sh.scale.set(d.w * 1.92, totalH * 1.85, 1);
  sh.position.set(0.16, (d.header ? (d.header - 0.17) / 2 : 0) - I.cy - 0.22, -1.25);
  sh.renderOrder = -1;
  const bag = { style, d, group, front, back, header, shadow: sh, bounds: { w: d.w, h: totalH, cy: (d.header ? (d.header - 0.17) / 2 : 0) - I.cy } };
  updateBagLook(bag, look);
  return bag;
}

function tex(canvas, aniso = 4) { const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; }

export function updateBagLook(bag, look) {
  const { d } = bag; const { seal, pal, motif, imgs } = look;
  const old = [bag.front.material.map, bag.back.material.map, bag.header && bag.header.material.map];
  if (bag.style === 'clear') {
    const c = bagClearMap(d, seal, pal, motif);
    const t = tex(c); bag.front.material.map = t; bag.back.material.map = t;
    const hc = headerMap(d.w, d.header, seal, pal, motif, imgs && imgs.f);
    const ht = tex(hc); ht.repeat.set(1 / d.w, 1 / d.header); ht.offset.set(0.5, 0.5); ht.wrapS = ht.wrapT = THREE.ClampToEdgeWrapping;
    bag.header.material.map = ht; bag.header.material.needsUpdate = true;
  } else {
    bag.front.material.map = tex(bagPrintMap(d, seal, pal, motif, imgs, false), 8);
    bag.back.material.map = tex(bagPrintMap(d, seal, pal, motif, null, true));
  }
  bag.front.material.needsUpdate = true; bag.back.material.needsUpdate = true;
  old.forEach(t => t && t.dispose());
}

export function disposeBag(bag) {
  bag.group.traverse(o => { if (o.isMesh) { o.geometry.dispose(); if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
  bag.shadow.geometry.dispose(); bag.shadow.material.dispose();
}

// 让汤圆刚好装进袋子：返回缩放
export function fitScale(style, positions) {
  const d = STYLES[style];
  for (let s = style === 'window' ? 0.94 : 1.08; s > 0.4; s -= 0.01) {
    let ok = true;
    for (let i = 0; i < positions.length; i += 3) {
      const x = positions[i] * s, y = positions[i + 1] * s, z = Math.abs(positions[i + 2]) * s;
      if (z + 0.06 > d.depth * bulgeAt(d, x, y)) { ok = false; break; }
    }
    if (ok) return s;
  }
  return 0.4;
}

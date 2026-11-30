import * as THREE from 'three';
import { deformMaterial } from './deform.js';
import { berryMap, heartPoints } from './textures.js';

const yuanRef = { s: 1 };
const MAX = { glitter: 3000, choco: 400, candy: 1200, berry: 120 };
const GLITTER_COLORS = ['#FF9BD5', '#FFD95A', '#8FDFFF', '#BFA6FF', '#FFFFFF', '#FF8AA6', '#8CF5CB'];
const CANDY_COLORS = ['#FF7AA2', '#FFD54F', '#7ED6F7', '#A78BFA', '#7EE0B5', '#FFFFFF', '#FF9E6D'];
const CHOCO_COLORS = ['#3B1E12', '#4A2717', '#5C321D', '#F3E4CC'];

function chipGeo() {
  const pts = [[0, 0], [0.9, 0.0], [1.0, 0.18], [0.82, 0.48], [0.45, 0.85], [0.12, 1.12], [0, 1.18]].map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.LatheGeometry(pts, 14); return g;
}
function berryGeo() {
  const pts = heartPoints(40); const s = new THREE.Shape();
  pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y));
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 3, curveSegments: 6 });
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) + 0.5, p.getY(i) + 0.5);
  g.translate(0, 0, -0.08);
  g.computeVertexNormals();
  return g;
}

export class Toppings {
  constructor(parent) {
    this.parent = parent;
    this.items = []; // {t,p,n,r,s,c}
    this.meshes = {};
    const mk = (id, geo, mat) => { const m = new THREE.InstancedMesh(geo, mat, MAX[id]); m.count = 0; m.frustumCulled = false; m.name = 'top_' + id; parent.add(m); this.meshes[id] = m; };
    mk('glitter', new THREE.CircleGeometry(1, 6), deformMaterial(new THREE.MeshStandardMaterial({ metalness: 0.85, roughness: 0.22, side: THREE.DoubleSide, envMapIntensity: 1.6 }), { twinkle: true }));
    mk('choco', chipGeo(), deformMaterial(new THREE.MeshStandardMaterial({ roughness: 0.38, metalness: 0.05, envMapIntensity: 0.9 })));
    mk('candy', new THREE.CapsuleGeometry(0.28, 1, 4, 10), deformMaterial(new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0, envMapIntensity: 1.0 })));
    const bt = new THREE.CanvasTexture(berryMap()); bt.colorSpace = THREE.SRGBColorSpace;
    mk('berry', berryGeo(), deformMaterial(new THREE.MeshStandardMaterial({ map: bt, roughness: 0.32, metalness: 0, envMapIntensity: 1.1 })));
    this.scale = 1;
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._q2 = new THREE.Quaternion(); this._v = new THREE.Vector3(); this._s = new THREE.Vector3(); this._c = new THREE.Color();
  }
  count(t) { return this.items.filter(i => i.t === t).length; }
  canAdd(t, n) { return this.count(t) + n <= MAX[t]; }
  makeFree(t, u, v, sd) {
    const it = this.make(t, [0, 0, 0], [0, 0, 1]);
    const R = (x) => Math.round(x * 1000) / 1000;
    it.f = 1; it.u = R(u); it.v = R(v); it.sd = sd; it.tx = R(Math.random() * 1.2 - 0.6); it.ty = R(Math.random() * 1.2 - 0.6);
    return it;
  }
  make(t, p, n) {
    const r = Math.random() * Math.PI * 2;
    let s, c;
    if (t === 'glitter') { s = 0.0055 + Math.random() * 0.0055; c = Math.floor(Math.random() * GLITTER_COLORS.length); }
    else if (t === 'choco') { s = 0.052 + Math.random() * 0.02; c = Math.random() < 0.18 ? 3 : Math.floor(Math.random() * 3); }
    else if (t === 'candy') { s = 0.055 + Math.random() * 0.016; c = Math.floor(Math.random() * CANDY_COLORS.length); }
    else { s = 0.19 + Math.random() * 0.05; c = 0; }
    const R = (v) => Math.round(v * 1000) / 1000;
    return { t, p: p.map(R), n: n.map(R), r: R(r), s: R(s), c };
  }
  add(list) { this.items.push(...list); this.rebuild(); }
  removeLast(n) { this.items.splice(this.items.length - n, n); this.rebuild(); }
  clear() { this.items = []; this.rebuild(); }
  setScale(s) { this.scale = s; yuanRef.s = s; this.rebuild(); }
  rebuild() {
    const counts = { glitter: 0, choco: 0, candy: 0, berry: 0 };
    const up = new THREE.Vector3(), nrm = new THREE.Vector3(), S = this.scale;
    for (const it of this.items) {
      const m = this.meshes[it.t]; const k = counts[it.t]; if (k >= MAX[it.t]) continue;
      let P = it.p, sc0 = S;
      if (it.f) {
        if (!this.freeAt) continue;
        const fr = this.freeAt(it.u, it.v, it.sd, it.s);
        P = fr.p; sc0 = 1;
        nrm.set(it.tx, it.ty, it.sd * 1.4).normalize();
      } else nrm.set(it.n[0], it.n[1], it.n[2]).normalize();
      let off = 0;
      if (it.t === 'glitter' || it.t === 'berry') { up.set(0, 0, 1); off = it.t === 'berry' ? 0.012 : 0.004; }
      else if (it.t === 'choco') { up.set(0, 1, 0); off = -0.006; }
      else { up.set(0, 0, 1); off = 0.004; }
      this._q.setFromUnitVectors(up, nrm);
      this._q2.setFromAxisAngle(nrm, it.r); this._q.premultiply(this._q2);
      if (it.t === 'berry') { this._q2.setFromAxisAngle(new THREE.Vector3(1, 0, 0).applyQuaternion(this._q), 0.0); }
      if (it.f) this._v.set(P[0], P[1], P[2]);
      else this._v.set(P[0] + nrm.x * off, P[1] + nrm.y * off, P[2] + nrm.z * off).multiplyScalar(sc0);
      const sc = it.s * (it.f ? yuanRef.s : S);
      if (it.t === 'candy') this._s.set(sc * 0.75, sc, sc * 0.75); else if (it.t === 'berry') this._s.set(sc, sc, sc * 0.55); else this._s.set(sc, sc, sc);
      this._m.compose(this._v, this._q, this._s);
      m.setMatrixAt(k, this._m);
      const col = it.t === 'glitter' ? GLITTER_COLORS[it.c] : it.t === 'candy' ? CANDY_COLORS[it.c] : it.t === 'choco' ? CHOCO_COLORS[it.c] : '#FFFFFF';
      m.setColorAt(k, this._c.set(col));
      counts[it.t]++;
    }
    for (const t in this.meshes) { const m = this.meshes[t]; m.count = counts[t]; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }
  serialize() { return this.items; }
}

// ---------- 果酱线条 ----------
export class Sauces {
  constructor(parent) {
    this.parent = parent; this.strokes = []; this.scale = 1;
    this.mats = {};
    const mk = (id, col) => this.mats[id] = deformMaterial(new THREE.MeshStandardMaterial({ color: col, roughness: 0.16, metalness: 0, envMapIntensity: 1.35 }));
    mk('sauceChoco', '#3F1F12'); mk('sauceBerry', '#E4405C'); mk('sauceMatcha', '#8DB650');
  }
  get full() { return this.strokes.length >= 60; }
  start(t) { const s = { t, pts: [], mesh: null }; this.strokes.push(s); return s; }
  push(s, p, n) {
    const last = s.pts[s.pts.length - 1];
    if (last) { const dx = p[0] - last.p[0], dy = p[1] - last.p[1], dz = p[2] - last.p[2]; if (dx * dx + dy * dy + dz * dz < 0.018 * 0.018) return false; }
    const R = (v) => Math.round(v * 1000) / 1000;
    s.pts.push({ p: p.map(R), n: n.map(R) }); return true;
  }
  build(s) {
    if (s.mesh) { this.parent.remove(s.mesh); s.mesh.geometry.dispose(); s.mesh = null; }
    if (s.pts.length < 1) return;
    const S = this.scale, rad = 0.028;
    let pts = s.pts.map(({ p, n }) => new THREE.Vector3(p[0] + n[0] * 0.018, p[1] + n[1] * 0.018, p[2] + n[2] * 0.018).multiplyScalar(S));
    let geo;
    if (pts.length < 3) {
      geo = new THREE.SphereGeometry(rad * 1.25 * S, 14, 10); geo.translate(pts[0].x, pts[0].y, pts[0].z);
    } else {
      const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
      const segs = Math.min(600, pts.length * 4), rs = 10;
      geo = new THREE.TubeGeometry(curve, segs, rad * S, rs, false);
      // 两端收细 + 轻微粗细起伏，像挤出来的
      const pos = geo.attributes.position; const c = new THREE.Vector3(), v = new THREE.Vector3();
      for (let i = 0; i <= segs; i++) {
        const tt = i / segs; curve.getPointAt(tt, c);
        const len = curve.getLength();
        const endD = Math.min(tt, 1 - tt) * len;
        const taper = Math.min(1, 0.35 + endD / (0.05 * S) * 0.65) * (1 + 0.12 * Math.sin(tt * len * 40));
        for (let j = 0; j <= rs; j++) { const k = i * (rs + 1) + j; v.fromBufferAttribute(pos, k).sub(c).multiplyScalar(taper).add(c); pos.setXYZ(k, v.x, v.y, v.z); }
      }
      geo.computeVertexNormals();
      // 端点小圆头
      const capA = new THREE.SphereGeometry(rad * S * 0.62, 10, 8); capA.translate(pts[0].x, pts[0].y, pts[0].z);
      const capB = new THREE.SphereGeometry(rad * S * 0.62, 10, 8); const e = pts[pts.length - 1]; capB.translate(e.x, e.y, e.z);
      geo = mergeSimple([geo, capA, capB]);
    }
    s.mesh = new THREE.Mesh(geo, this.mats[s.t]); s.mesh.frustumCulled = false; this.parent.add(s.mesh);
  }
  removeLast() { const s = this.strokes.pop(); if (s && s.mesh) { this.parent.remove(s.mesh); s.mesh.geometry.dispose(); } }
  clear() { while (this.strokes.length) this.removeLast(); }
  setScale(sc) { this.scale = sc; this.strokes.forEach(s => this.build(s)); }
  load(list) { this.clear(); (list || []).forEach(d => { const s = { t: d.t, pts: d.pts, mesh: null }; this.strokes.push(s); this.build(s); }); }
  serialize() { return this.strokes.filter(s => s.pts.length).map(s => ({ t: s.t, pts: s.pts })); }
}

function mergeSimple(geos) {
  const ni = geos.map(g => g.index ? g : g); let vCount = 0, iCount = 0;
  ni.forEach(g => { vCount += g.attributes.position.count; iCount += g.index.count; });
  const pos = new Float32Array(vCount * 3), nor = new Float32Array(vCount * 3), idx = new Uint32Array(iCount);
  let vo = 0, io = 0;
  ni.forEach(g => {
    pos.set(g.attributes.position.array, vo * 3); nor.set(g.attributes.normal.array, vo * 3);
    const ia = g.index.array; for (let i = 0; i < ia.length; i++) idx[io + i] = ia[i] + vo;
    vo += g.attributes.position.count; io += ia.length; g.dispose();
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

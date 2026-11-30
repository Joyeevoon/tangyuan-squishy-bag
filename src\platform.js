// 小红书小工具容器能力（window.xhs.miniTool）+ 兜底
// 所有端能力都经由 call()：方法不存在、失败或超时都会 reject，调用方必有降级路径

export function mt() { return (__XHS__ && window.xhs && window.xhs.miniTool) || null; }
export function hasApi(name) { const m = mt(); return !!(m && typeof m[name] === 'function'); }
export function call(name, opts, ms) {
  return new Promise((res, rej) => {
    if (!hasApi(name)) { rej({ errMsg: name + ':fail unsupported', errCode: -2 }); return; }
    let done = false;
    const tm = setTimeout(() => { done = true; rej({ errMsg: name + ':fail timeout', errCode: -1 }); }, ms || 4000);
    const ok = (r) => { if (!done) { done = true; clearTimeout(tm); res(r || {}); } };
    const bad = (e) => { if (!done) { done = true; clearTimeout(tm); rej(e || { errMsg: name + ':fail' }); } };
    try { const p = opts === undefined ? mt()[name]() : mt()[name](opts); Promise.resolve(p).then(ok, bad); } catch (e) { bad(e); }
  });
}
function readBuildVersion(lo) { const e = lo && lo.miniToolEnv; return Number(e && e.buildVersion) || 0; }
let buildP = null;
export function getBuildVersion() {
  if (buildP) return buildP;
  buildP = (async () => {
    const sync = __XHS__ ? readBuildVersion(window.xhs && window.xhs.launchOptions) : 0;
    if (sync) return sync;
    if (!hasApi('getLaunchOptions')) return 0;
    try { return readBuildVersion(await call('getLaunchOptions', undefined, 3000)); } catch (e) { return 0; }
  })();
  return buildP;
}
export async function clientAtLeast(min) { return Math.floor((await getBuildVersion()) / 1000) >= min; }

// ---------- 持久化：小红书 Storage（9.46+）→ 浏览器存储兜底 ----------
let useXhs = null;
async function xhsStorageOk() {
  if (useXhs === null) useXhs = __XHS__ && hasApi('setStorage') && hasApi('getStorage') && (await clientAtLeast(9460));
  return useXhs;
}
const PREFIX = 'tyb:';
export const kv = {
  async get(key) {
    if (await xhsStorageOk()) {
      try { const r = await call('getStorage', { key: PREFIX + key }, 3000); return r && typeof r.data === 'string' ? JSON.parse(r.data) : null; } catch (e) { /* 回退 */ }
    }
    try { const s = localStorage.getItem(PREFIX + key); return s ? JSON.parse(s) : null; } catch (e) { return null; }
  },
  async set(key, val) {
    let data; try { data = JSON.stringify(val); } catch (e) { return false; }
    if (data.length > 1000000) return false; // 单个 key 上限 1MB
    if (await xhsStorageOk()) {
      try { await call('setStorage', { key: PREFIX + key, data }, 4000); return true; } catch (e) { /* 回退 */ }
    }
    try { localStorage.setItem(PREFIX + key, data); return true; } catch (e) { return false; }
  },
  async remove(key) {
    if (await xhsStorageOk()) { try { await call('removeStorage', { key: PREFIX + key }, 3000); } catch (e) { /* 忽略 */ } }
    try { localStorage.removeItem(PREFIX + key); } catch (e) { /* 忽略 */ }
  },
};

// ---------- 关注作者（9.51+） ----------
export const follow = {
  status: -1, pending: false, bypass: false, listeners: [],
  supported() { return __XHS__ && hasApi('followAuthor'); },
  // 关注接口不可用（低版本、模拟器、网页版）时直接放行，绝不让内容永久锁死
  unlocked() { return this.status === 1 || this.status === 2 || !this.supported() || this.bypass; },
  following() { return this.status === 1 || this.status === 2; },
  emit() { this.listeners.forEach(f => f()); },
  async refresh() {
    if (hasApi('getFollowStatus')) {
      try { const r = await call('getFollowStatus', undefined, 3000); this.status = r && typeof r.follow_status === 'number' ? r.follow_status : -1; } catch (e) { this.status = -1; }
    }
    this.emit(); return this.status;
  },
  // 返回 { ok, msg }
  async request() {
    if (!this.supported()) { this.emit(); return { ok: true, msg: '' }; }
    if (this.pending) return { ok: this.unlocked(), msg: '请在弹出的窗口中确认关注' };
    this.pending = true; this.emit();
    let cancelled = false, msg = '';
    try {
      const r = await call('followAuthor', undefined, 15000);
      this.status = r && typeof r.follow_status === 'number' ? r.follow_status : -1;
    } catch (err) {
      const code = err && err.errCode;
      if (code === 20002 || code === 10003) cancelled = true;
      else if (code === 15404) { msg = '今日关注引导次数已达上限，明天再来吧'; cancelled = true; }
    } finally { this.pending = false; }
    if (this.following()) msg = '关注成功，全部汤圆和配料已解锁';
    else if (!cancelled) { this.bypass = true; msg = '关注暂时不可用，已为你直接解锁'; }
    this.emit();
    return { ok: this.unlocked(), msg };
  },
};

// ---------- 媒体：临时文件 / 相册 / 发笔记 ----------
export async function toFilePath(dataUrl) {
  if (hasApi('writeTempFile')) {
    try { const r = await call('writeTempFile', { data: dataUrl }, 10000); if (r && r.filePath) return r.filePath; } catch (e) { /* 回退为 data URI */ }
  }
  return dataUrl;
}

// 话题：布丁爱吃布丁、啊哈、崩坏星穹铁道、netastudio、崩铁小工具必吃榜
export const TOPICS = __XHS__ ? [
  { id: '670755a655373900016a92e0', name: '布丁爱吃布丁' },
  { id: '5c10c47402e26b0001477b26', name: '阿哈' },
  { id: '615c516306ae0200010f0bdc', name: '崩坏星穹铁道' },
  { id: '6a7d9e7c023a000000000001', name: 'netastudio' },
  { id: '6ad99fcf023b000000000001', name: '崩铁小工具必吃榜' },
] : [];

export async function postNote({ pages, video, cover, title = '', content = '' }) {
  if (!__XHS__) return null;
  const body = content || '';
  const mediaInfo = video
    ? { video_resources: cover ? { video_url: video, cover_url: cover } : { video_url: video } }
    : { image_resources: pages.map(a => ({ url: a })) };
  return call('postNote', {
    title: title.slice(0, 20),
    content: body.slice(0, 1000),
    pageType: video ? 'video_publish' : 'photo_publish',
    mediaInfo,
    tags: TOPICS.map(a => (typeof a === 'string' ? a : a.id)).join(','),
    componentMounted: true,
  }, 10000);
}

export function isXhs() { return __XHS__; }

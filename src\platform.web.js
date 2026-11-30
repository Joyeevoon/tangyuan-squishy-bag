// neta 网页版的平台模块：只做本地存储，不含任何小红书接口与文案
export function mt() { return null; }
export function hasApi() { return false; }
export function call() { return Promise.reject({ errMsg: 'unsupported', errCode: -2 }); }
export function getBuildVersion() { return Promise.resolve(0); }
export async function clientAtLeast() { return false; }
const PREFIX = 'tyb:';
export const kv = {
  async get(key) { try { const s = localStorage.getItem(PREFIX + key); return s ? JSON.parse(s) : null; } catch (e) { return null; } },
  async set(key, val) { let data; try { data = JSON.stringify(val); } catch (e) { return false; } if (data.length > 1000000) return false; try { localStorage.setItem(PREFIX + key, data); return true; } catch (e) { return false; } },
  async remove(key) { try { localStorage.removeItem(PREFIX + key); } catch (e) { /* 忽略 */ } },
};
export const follow = {
  status: -1, pending: false, listeners: [],
  supported() { return false; }, unlocked() { return true; }, following() { return false; },
  emit() { this.listeners.forEach(f => f()); },
  async refresh() { return -1; },
  async request() { return { ok: true, msg: '' }; },
};
export async function toFilePath(dataUrl) { return dataUrl; }
export const TOPICS = [];
export async function postNote() { return null; }
export function isXhs() { return false; }

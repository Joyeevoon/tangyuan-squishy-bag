// 角色、配色与背景数据
export const CHARS = [
  { id: 'xingkong', free: true, name: { zh: '啊哈', en: 'Aha' }, motif: 'star',
    pal: { main: '#2C3068', sub: '#CBC3F2', acc: '#F4E19A', light: '#ECE9FA', ink: '#1E2148' },
    seals: ['#2C3068', '#B7ACEE', '#F1D782', '#8FA4E6'], bgs: [2, 10, 1] },
  { id: 'qishui', free: true, name: { zh: '砂金', en: 'Aventurine' }, motif: 'bubble',
    pal: { main: '#FF9474', sub: '#35BFAE', acc: '#FFD84A', light: '#FFF1E7', ink: '#7A3A2A' },
    seals: ['#FF9474', '#35BFAE', '#FFD84A', '#7FD3F0'], bgs: [7, 5, 6] },
  { id: 'kuku', free: true, name: { zh: '哭哭啊哈', en: 'Weeping Aha' }, motif: 'drop',
    pal: { main: '#E0464E', sub: '#78D0E0', acc: '#2B2B33', light: '#FFF0F2', ink: '#5A1A22' },
    seals: ['#E0464E', '#78D0E0', '#2B2B33', '#F6B4C2'], bgs: [8, 3, 4] },
  { id: 'beilei', name: { zh: '虚照', en: 'Xuzhao' }, motif: 'heart',
    pal: { main: '#363B60', sub: '#C7C1E8', acc: '#F4A3B6', light: '#EEF0F8', ink: '#22253F' },
    seals: ['#363B60', '#C7C1E8', '#F4A3B6', '#97A6DA'], bgs: [11, 10, 1] },
  { id: 'aha', name: { zh: '啊哈', en: 'Aha' }, motif: 'confetti',
    pal: { main: '#FF8A3D', sub: '#8E6BD8', acc: '#62C4F0', light: '#FFEBDA', ink: '#5B2C10' },
    seals: ['#FF8A3D', '#8E6BD8', '#62C4F0', '#FFC94D'], bgs: [0, 1, 8] },
  { id: 'meigui', name: { zh: '玫瑰啊哈', en: 'Rose Aha' }, motif: 'petal',
    pal: { main: '#C8283C', sub: '#B7A5E8', acc: '#2A2230', light: '#F8EEF8', ink: '#4A0F1A' },
    seals: ['#C8283C', '#B7A5E8', '#2A2230', '#F2B2C0'], bgs: [3, 1, 10] },
  { id: 'pamu', free: true, name: { zh: '帕姆列车长', en: 'Conductor Pom' }, motif: 'ticket',
    pal: { main: '#D2332E', sub: '#E8B746', acc: '#3A3A42', light: '#FFF6EC', ink: '#5A1512' },
    seals: ['#D2332E', '#E8B746', '#3A3A42', '#F3E3C6'], bgs: [4, 9, 6] },
];

// 12 套配色，每套都有 格纹 / 波点 / 纯色 三种款式
export const COLORWAYS = [
  { id: 'orange', name: { zh: '橘子汽水', en: 'Orange Pop' }, base: '#FFE2C6', a: '#FFAE73', b: '#FFFFFF' },
  { id: 'wisteria', name: { zh: '紫藤奶昔', en: 'Wisteria' }, base: '#ECE5FF', a: '#BFA8F4', b: '#FFFFFF' },
  { id: 'midnight', name: { zh: '午夜星河', en: 'Midnight' }, base: '#2B2F60', a: '#41478A', b: '#F4E3A0', dark: true },
  { id: 'rose', name: { zh: '玫瑰奶霜', en: 'Rose Cream' }, base: '#FFE1E6', a: '#F0899A', b: '#FFFFFF' },
  { id: 'cherry', name: { zh: '樱桃列车', en: 'Cherry' }, base: '#FFEAE3', a: '#E3574F', b: '#FFFFFF' },
  { id: 'mint', name: { zh: '薄荷苏打', en: 'Mint Soda' }, base: '#DDF5EE', a: '#73CDB5', b: '#FFFFFF' },
  { id: 'lemon', name: { zh: '柠檬硬糖', en: 'Lemon Drop' }, base: '#FFF5CA', a: '#F5CF4F', b: '#FFFFFF' },
  { id: 'peach', name: { zh: '蜜桃乌龙', en: 'Peach Tea' }, base: '#FFE7DB', a: '#FFA690', b: '#FFFFFF' },
  { id: 'tear', name: { zh: '泪珠冰蓝', en: 'Teardrop' }, base: '#E0F4FB', a: '#7FCFE9', b: '#FFFFFF' },
  { id: 'latte', name: { zh: '焦糖奶咖', en: 'Latte' }, base: '#F5EADD', a: '#CFA57C', b: '#FFFFFF' },
  { id: 'lilac', name: { zh: '银丁香', en: 'Silver Lilac' }, base: '#F0EDF7', a: '#ADA4CE', b: '#FFFFFF' },
  { id: 'navy', name: { zh: '水手蓝', en: 'Sailor' }, base: '#DFE5F5', a: '#4A5A94', b: '#FFFFFF' },
];

export const PATTERNS = ['plaid', 'dots', 'solid'];

export const TOOLS = [
  { id: 'squish', kind: 'hand', free: true },
  { id: 'glitter', kind: 'sprinkle', free: true },
  { id: 'choco', kind: 'sprinkle' },
  { id: 'candy', kind: 'sprinkle' },
  { id: 'berry', kind: 'sprinkle' },
  { id: 'sauceChoco', kind: 'sauce', color: '#3F1F12', free: true },
  { id: 'sauceBerry', kind: 'sauce', color: '#E4405C' },
  { id: 'sauceMatcha', kind: 'sauce', color: '#8DB650' },
];

// 自定义照片汤圆的调色
export function paletteFromColor(hex) {
  const [h, s, l] = hexToHsl(hex);
  const main = hslToHex(h, Math.max(0.45, Math.min(0.75, s + 0.15)), Math.min(0.62, Math.max(0.45, l)));
  const sub = hslToHex((h + 150) % 360, 0.5, 0.68);
  const acc = hslToHex((h + 40) % 360, 0.8, 0.66);
  const light = hslToHex(h, 0.6, 0.95);
  const ink = hslToHex(h, 0.5, 0.25);
  return { main, sub, acc, light, ink };
}
export function hexToRgb(hex) { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
export function rgbToHex(r, g, b) { return '#' + [r, g, b].map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join(''); }
export function hexToHsl(hex) {
  let [r, g, b] = hexToRgb(hex).map(v => v / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0; const l = (mx + mn) / 2;
  if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
  return [h, s, l];
}
export function hslToHex(h, s, l) {
  const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return rgbToHex(f(0) * 255, f(8) * 255, f(4) * 255);
}
export function mix(h1, h2, t) { const a = hexToRgb(h1), b = hexToRgb(h2); return rgbToHex(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t); }

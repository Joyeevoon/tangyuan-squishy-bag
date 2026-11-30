// 两套构建：
//   dist/       小红书小工具包（带关注、分享到小红书、话题）
//   dist-neta/  neta 网页版（不含任何小红书内容）
// 目标 ES2017 / Chrome 61；经典脚本，无外部请求
import { build } from '/home/node/tools/node_modules/esbuild/lib/main.js';
import fs from 'fs';
const W = '/workspace/works/webs/tangyuan-squishy-bag';

function pageHtml(xhs) {
  let h = fs.readFileSync(W + '/src/index.html', 'utf8');
  const keep = xhs ? 'xhs' : 'web', drop = xhs ? 'web' : 'xhs';
  // 去掉另一套构建的区块，保留本套构建的区块（去掉标记本身）
  h = h.replace(new RegExp(`<!--${drop}-->[\\s\\S]*?<!--/${drop}-->\\n?`, 'g'), '');
  h = h.replace(new RegExp(`<!--${keep}-->`, 'g'), '').replace(new RegExp(`<!--/${keep}-->`, 'g'), '');
  return h;
}
async function make(out, xhs) {
  fs.rmSync(W + '/' + out, { recursive: true, force: true });
  fs.mkdirSync(W + '/' + out, { recursive: true });
  await build({
    entryPoints: [W + '/src/main.js'], bundle: true, format: 'iife', target: ['es2017', 'chrome61'],
    minify: true, legalComments: 'none', outfile: W + '/' + out + '/app.js', logLevel: 'warning',
    nodePaths: ['/home/node/tools/node_modules'], define: { __XHS__: xhs ? 'true' : 'false' },
    plugins: xhs ? [] : [{ name: 'web-platform', setup(b) {
      // neta 网页版：平台模块换成纯本地存储的版本，整个小红书接口不进入产物
      b.onResolve({ filter: /(^|\/)platform\.js$/ }, () => ({ path: W + '/src/platform.web.js' }));
    } }],
  });
  fs.writeFileSync(W + '/' + out + '/index.html', pageHtml(xhs));
  fs.copyFileSync(W + '/src/style.css', W + '/' + out + '/style.css');
  for (const d of ['img', 'models', 'tex']) fs.cpSync(W + '/assets/' + d, W + '/' + out + '/' + d, { recursive: true });
  console.log(out, 'app.js', (fs.statSync(W + '/' + out + '/app.js').size / 1024).toFixed(0) + 'KB');
}
await make('dist', true);
await make('dist-neta', false);

const DICT = {
  zh: {
    title: '汤圆捏捏袋', loading: '汤圆正在装袋…', pressHint: '按住捏一捏',
    tabChar: '汤圆', tabTop: '配料', tabBag: '包装', tabBg: '背景', tabWorks: '作品',
    myPhoto: '我的照片', upload: '上传照片',
    t_squish: '捏捏', t_glitter: '亮亮粉', t_choco: '巧克力', t_candy: '糖果碎', t_berry: '草莓',
    t_sauceChoco: '巧克力酱', t_sauceBerry: '草莓酱', t_sauceMatcha: '抹茶酱',
    m_sprinkle: '在袋子里点一下或拖动来放', m_sauce: '在汤圆上拖动挤出线条',
    undo: '撤销', clear: '清空配料', done: '完成',
    styleLabel: '包装款式', sealLabel: '封口颜色', style1: '透明吊卡袋', style2: '印花开窗袋',
    p_plaid: '格纹', p_dots: '波点', p_solid: '纯色', matchTip: '♥ 和这只汤圆最配',
    photoTitle: '拍好啦', save: '保存到相册', close: '关闭', longPress: '手机上也可以长按图片保存',
    saved: '已保存', shareFail: '已为你下载图片',
    cropTitle: '做一只照片汤圆', cropTip: '拖动照片调整位置，滑动条缩放', bodyColor: '汤圆颜色', zoom: '缩放', confirm: '做好了', cancel: '取消',
    full: '这种配料已经撒满啦', cleared: '配料已清空', nothingUndo: '没有可以撤销的了',
    welcomeTitle: '汤圆捏捏袋', welcomeSub: '七只汤圆已经装进糖果袋，等你来捏', start: '开始玩', skip: '跳过', next: '下一步', gotIt: '知道了',
    w1: '按住汤圆会被压扁，松手就弹回来', w2: '按住往外拖能把汤圆拉长，再撒配料、挤果酱', w3: __XHS__ ? '保存作品、拍照分享，还能录视频一键发布' : '保存作品，拍照存相册，还能录视频',
    c1: '按住汤圆捏一捏：越按越扁；按住往外拖，汤圆会被拉长，松手“啵”地弹回来。拖动空白处可以 360° 转动。',
    c2: __XHS__ ? '在这里换一只汤圆，带锁的关注作者就能解锁；点“上传照片”可以用你自己的照片做汤圆。' : '在这里换一只汤圆；点“上传照片”可以用你自己的照片做汤圆。',
    c3: '选一种配料，在袋子里点一下或拖动就能放进去，可以放在汤圆上，也可以散在袋子里；三种果酱按住在汤圆上画线条。',
    c4: __XHS__ ? '两种包装袋：透明吊卡袋，和关注作者后解锁的印花开窗袋；封口颜色每只汤圆都配了四种。' : '两种包装袋：透明吊卡袋和印花开窗袋，封口颜色每只汤圆都配了四种。',
    c5: '格纹、波点、纯色，各 12 种配色，带 ♥ 的和当前汤圆最配。',
    c6: __XHS__ ? '点这里拍照：可以存进相册、一键分享到小红书，还能录一段制作视频直接发布。随时点 ? 再看一遍教程。' : '点这里拍照：可以存进相册，还能录一段制作视频。随时点 ? 再看一遍教程。',
    c7: '做好的汤圆点「保存作品」收进这里，下次打开还在，点「编辑」就能接着改。',
    sound: '声音', help: '教程', resetView: '摆正', photo: '拍照',
  },
  en: {
    title: 'Tangyuan Squishy', loading: 'Bagging your tangyuan…', pressHint: 'Press & hold',
    tabChar: 'Tangyuan', tabTop: 'Toppings', tabBag: 'Bag', tabBg: 'Backdrop',
    myPhoto: 'My photo', upload: 'Upload photo',
    t_squish: 'Squish', t_glitter: 'Glitter', t_choco: 'Choc chips', t_candy: 'Sprinkles', t_berry: 'Strawberry',
    t_sauceChoco: 'Choc sauce', t_sauceBerry: 'Berry sauce', t_sauceMatcha: 'Matcha sauce',
    m_sprinkle: 'Tap or drag on the tangyuan', m_sauce: 'Drag on the tangyuan to pipe a line',
    undo: 'Undo', clear: 'Clear toppings', done: 'Done',
    styleLabel: 'Bag style', sealLabel: 'Seal colour', style1: 'Clear header bag', style2: 'Window pillow pack',
    p_plaid: 'Plaid', p_dots: 'Dots', p_solid: 'Solid', matchTip: '♥ best match for this one',
    photoTitle: 'Snap!', save: 'Save to photos', close: 'Close', longPress: 'On phones you can also long-press the picture',
    saved: 'Saved', shareFail: 'Downloaded for you',
    cropTitle: 'Make a photo tangyuan', cropTip: 'Drag to move, slider to zoom', bodyColor: 'Body colour', zoom: 'Zoom', confirm: 'Make it', cancel: 'Cancel',
    full: 'That topping is full', cleared: 'Toppings cleared', nothingUndo: 'Nothing to undo',
    welcomeTitle: 'Tangyuan Squishy', welcomeSub: 'Seven tangyuan are bagged and waiting to be squished', start: 'Play', skip: 'Skip', next: 'Next', gotIt: 'Got it',
    w1: 'Press to squash it flat, let go and it bounces back', w2: 'Sprinkle toppings and pipe sauces', w3: 'Change bag and backdrop, snap a photo',
    c1: 'Press and hold the tangyuan: it flattens, and pops back when you let go. Drag empty space to spin it 360°.',
    c2: 'Pick a tangyuan here, or tap "Upload photo" to make one from your own picture.',
    c3: 'Tap a topping and it drops straight onto the tangyuan in the bag; pick a sauce and drag on the tangyuan to pipe it.',
    c4: 'Two bags: a clear header bag and a printed window pack, with four seal colours for each tangyuan.',
    c5: 'Plaid, dots and solid, 12 colourways each. ♥ marks the best match.',
    c6: 'Snap a photo and save it. Tap ? any time to see this again.',
    sound: 'Sound', help: 'Guide', resetView: 'Reset', photo: 'Photo',
  },
};
export const LANG = 'zh';
export const t = (k) => (DICT[LANG][k] ?? DICT.zh[k] ?? k);
export const nm = (o) => (o && (o[LANG] || o.zh)) || '';
export function applyI18n(root = document) {
  document.documentElement.lang = LANG === 'zh' ? 'zh-CN' : 'en';
  document.title = t('title');
  root.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-label]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.i18nLabel)); el.title = t(el.dataset.i18nLabel); });
}

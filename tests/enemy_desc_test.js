/* V408 敌人图鉴「特性」列排版：每条描述控制在 50 字以内（窄屏表格不爆版） */
const { setup, assert } = require('./_helper.js');
const { DATA, UI, elems } = setup();

const list = Object.entries(DATA.ZOMBIES);
const over = list.filter(([,Z]) => (Z.desc||'').length > 50);
assert(over.length === 0, `T1 全部 ${list.length} 种敌人特性 ≤50 字（超限：${over.map(([id,Z])=>Z.name+'('+Z.desc.length+')').join('、') || '无'}）`);
assert(list.every(([,Z]) => (Z.desc||'').trim().length > 0), 'T2 每种敌人仍有特性文字（未误删）');

UI.wikiTab = 'enemy';
UI.openWiki();
const html = Object.keys(elems).map(k=>elems[k].innerHTML||'').join('');
assert(html.includes('敌人图鉴') && html.includes('毒气丧尸') && html.includes('释放毒气'), 'T3 百科敌人页正常渲染（含毒气丧尸新特性）');
assert(!/自爆丧尸[\s\S]{0,400}?爆炸还会连锁引爆周围一圈的爆炸桶/.test(html), 'T4 旧的长篇自爆描述已被精简');

console.log('--- done ---');
process.exit(0);

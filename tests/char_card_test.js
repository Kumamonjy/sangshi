/* V306 人物信息卡排版：头像与名字同行（紧凑单列），血条/体力/经验全宽铺满，消除左头像列下方空白 */
const { setup, assert } = require('./_helper.js');
const { Game, UI, DATA, elems } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;

(async () => {
  UI.openChars();
  const h = elems['char-list'].innerHTML;
  assert(h.includes('flex-direction:column'), 'T1a 信息卡改纵向布局（取消左头像列）');
  assert(h.includes('width:44px;height:44px'), 'T1b 头像缩小为 44px 与名字/职业/天赋同行');
  assert(h.includes('style="margin-top:12px;min-width:0"'), 'T1c 后天天赋/血条/经验等内容区全宽');
  assert(h.includes('align-items:flex-start'), 'T1d 头部行顶部对齐');
  assert(h.includes('class="hpbar') && h.includes('class="attr-grid"'), 'T1e 血条与属性网格正常渲染');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message); process.exit(1); });

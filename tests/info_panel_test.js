/* V488 战斗信息卡：展开层信息完整（全名 / 词条 / 天赋 / 暴击）+ 悬浮层「收起」小按钮 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, html } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;
Battle.b = { units:[], terrain:[], ruins:{}, fire:{}, loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0},
  turn:1, phase:'player', weather:'sunny', stats:{}, log:[], over:false, speed:1, zone:DATA.ZONES[0], doubledReward:false };
const info = () => elems['b-unitinfo'].innerHTML;

(async () => {
  // ===== T1 结构：内容区滚动 + 收起按钮 =====
  assert(/\.b-unitinfo \.u-extra-body \{[^}]*overflow-y:auto/.test(html), 'T1a 展开内容区独立滚动，长信息不再被裁切');
  assert(/\.b-unitinfo \.u-extra \{[^}]*max-height:min\(56vh/.test(html), 'T1b 悬浮层限制最大高度');
  assert(html.includes('class="u-fold"') && html.includes('event.stopPropagation();Battle.toggleInfo()'), 'T1c 收起小按钮绑定 toggleInfo 且阻止冒泡');

  // ===== T2 敌方：全名 + 词条效果 + 暴击 =====
  const uZ = Battle.mkZombie('shrieker', 0, 0, 3);
  Battle.b.units.push(uZ);
  Battle.applyAffix(uZ, 'regen');
  Battle.renderInfo(uZ);
  const A = DATA.AFFIXES.regen, Z = DATA.ZOMBIES.shrieker;
  assert(info().includes(`【${A.name}】${Z.name}`), 'T2a 展开层显示完整单位名（不再省略）');
  assert(info().includes(A.desc), 'T2b 显示词条完整效果说明');
  assert(info().includes('暴击') && info().includes('暴伤'), 'T2c 显示暴击率与暴伤');
  assert(info().includes(Z.skill.name), 'T2d 技能信息仍在');

  // ===== T3 我方：天赋描述 =====
  const sol = Game.createChar('soldier');
  sol.talents = ['immortal'];
  g.chars.push(sol);
  const uA = Battle.mkAlly(sol, 5, 5);
  Battle.b.units.push(uA);
  Battle.renderInfo(uA);
  const T = DATA.TALENTS.find(t=>t.id==='immortal');
  assert(info().includes(`天赋`), 'T3a 我方展开层显示天赋区块');
  assert(info().includes(T.name+'（') && info().includes(T.desc), 'T3b 天赋名称与效果完整');

  // ===== T4 收起按钮：toggleInfo 只依赖当前展示单位 =====
  Battle.infoOpen = false;
  Battle.renderInfo(uA);
  assert(!elems['b-unitinfo'].classList.contains('open'), 'T4a 默认折叠');
  Battle.b.selected = null;
  Battle.toggleInfo();
  assert(Battle.infoOpen===true && elems['b-unitinfo'].classList.contains('open'), 'T4b 收起按钮可展开（不依赖 selected）');
  Battle.toggleInfo();
  assert(Battle.infoOpen===false && !elems['b-unitinfo'].classList.contains('open'), 'T4c 再次点击收起');

  // ===== T5 清空时重置缓存 =====
  Battle.renderInfo(null);
  assert(Battle.infoUnit===null && info()==='', 'T5 renderInfo(null) 重置信息缓存');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message); process.exit(1); });

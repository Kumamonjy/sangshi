/* V313 敌方移动范围预览：点击敌方暗红显示可达格（与 AI 机动同口径 reachable）；
   眩晕/冰冻/禁锢不显示；瘸腿/冰面按真实移动力计算；目标选择模式中不渲染；点空白清除 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, html } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;

const mkBattle = () => ({ units:[], selected:null, terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
  moveSet:null, targetSet:null, mode:null, turn:1, phase:'player', weather:'sunny', stats:{}, log:[], logEl:null,
  loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0}, ruins:{}, over:false, subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false, pendingSkill:null, targetMode:null });

(async () => {
  // ===== T1 静态：样式与实现 =====
  assert(html.includes('.cell.enemy-moveable'), 'T1a 暗红样式 CSS 存在');
  const ep = html.slice(html.indexOf('enemyPreview(u)'), html.indexOf('距离场：'));
  assert(ep.includes('Battle.reachable(u)'), 'T1b 预览复用 reachable（与 AI 机动同口径）');
  assert(ep.includes('u.sts.stun') && ep.includes('u.sts.frozen') && ep.includes('u.sts.root'), 'T1c 眩晕/冰冻/禁锢分支');

  // ===== T2 范围计算 =====
  const b = mkBattle(); Battle.b = b;
  const zom = Battle.mkZombie('walker', 5, 5, 1); zom.move = 3;
  b.units.push(zom);
  const ally = Battle.mkAlly(Game.createChar('soldier','兵',false), 5, 6);
  b.units.push(ally);
  const keys = Object.keys(Battle.enemyPreview(zom));
  assert(keys.length>0 && !keys.includes('5,5') && !keys.includes('5,6'), 'T2a 范围不含自身格与被占据格');
  const aiCells = Object.keys(Battle.reachable(zom)).map(k=>k.split(',').map(Number)).filter(([r,c])=>!Battle.unitAt(r,c));
  assert(aiCells.length===keys.length, 'T2b 与 AI 可停留格（aiPlanZombie 口径）数量一致');

  // ===== T3 异常状态按实际情况显示 =====
  zom.sts = { stun:{t:1} };   assert(Battle.enemyPreview(zom)===null, 'T3a 眩晕不显示');
  zom.sts = { frozen:{t:1} }; assert(Battle.enemyPreview(zom)===null, 'T3b 冰冻不显示');
  zom.sts = { root:{t:1} };   assert(Battle.enemyPreview(zom)===null, 'T3c 禁锢不显示');
  zom.sts = { lame:{t:2} };
  const lameN = Object.keys(Battle.enemyPreview(zom)).length;
  zom.sts = {};
  const fullN = Object.keys(Battle.enemyPreview(zom)).length;
  assert(lameN>0 && lameN<fullN, 'T3d 瘸腿减移按真实情况缩小范围');

  // ===== T4 冰面：移动力钳制为 1 =====
  b.ice = {}; b.ice['5,5'] = 2;
  const iceKeys = Object.keys(Battle.enemyPreview(zom)).map(k=>k.split(',').map(Number));
  assert(iceKeys.length>0 && iceKeys.every(([r,c])=>Math.abs(r-5)+Math.abs(c-5)<=1), 'T4a 冰面上只显示相邻格');
  delete b.ice;

  // ===== T5 selectUnit 行为 =====
  Battle.selectUnit(zom);
  assert(b._enemyPreview && b.selected===zom, 'T5a 点击敌方缓存预览');
  Battle.selectUnit(ally);
  assert(b._enemyPreview===null, 'T5b 点击我方清除');

  // ===== T6 渲染时机：查看态显示；操作模式隐藏 =====
  Battle.selectUnit(zom);
  Battle.renderMap();
  let h1 = elems['battle-map'].innerHTML;
  assert(h1.includes('enemy-moveable'), 'T6a 查看态渲染暗红标记');
  b.mode = 'attack'; b.targetSet = [[5,6]];
  Battle.renderMap();
  h1 = elems['battle-map'].innerHTML;
  assert(!h1.includes('enemy-moveable') && h1.includes('attackable'), 'T6b 目标选择模式中不渲染暗红');
  b.mode = null; b.targetSet = null;

  // ===== T7 点击空白清除 =====
  Battle.selectUnit(zom);
  await Battle.cellClick(0, 0);
  assert(b._enemyPreview===null, 'T7 点击空白格清除预览');

  // ===== T8 我方操作不受影响 =====
  Battle.selectUnit(ally);
  Battle.cmdMove();
  assert(b.mode==='move' && b.moveSet, 'T8a 我方移动模式正常');
  b.mode = null;

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message); process.exit(1); });

/* V414 新战斗状态「破甲」：防御 -80%、无回合限制持续整场；伤害/预览/爆炸/信息栏全链路生效 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;

function mkB(units) {
  Battle.b = { units, selected:null, pendingSkill:null,
    terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
    moveSet:null, targetSet:null, mode:null, turn:1, phase:'player', weather:'sunny',
    stats:{}, log:[], logEl:null, loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0},
    ruins:{}, over:false, subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false };
  return Battle.b;
}

const c = Game.createChar('soldier', '甲'); Game.g.chars.push(c);

// ===== T1 定义 =====
const S = DATA.STATUSES.sunder;
assert(S && S.name==='破甲' && S.icon==='🪓', 'T1a 状态注册：🪓 破甲');
assert(S.defMod===-0.8 && S.bad===true && S.perm===true, 'T1b 防御 -80%，负面，无回合限制');
assert(S.desc.includes('80%') && S.desc.includes('持续'), 'T1c 描述注明 -80% 与持续生效');

// ===== T2 有效防御 =====
const u = Battle.mkAlly(c, 5, 5); u.def = 50;
mkB([u]);
assert(Battle.effDef(u)===50, 'T2a 无破甲时防御不变');
Battle.applyStatus(u, 'sunder', 0, null);
assert(u.sts.sunder && u.sts.sunder.perm===true, 'T2b 状态带 perm 标记（无回合计时）');
assert(Battle.effDef(u)===10, 'T2c 破甲后防御 50 → 10');
u.def = 5;
assert(Battle.effDef(u)===1, 'T2d 低防取整：5 → 1（不会变 0 以下）');

// ===== T3 施加日志 =====
assert(Battle.b.log.some(e=>e.msgs.some(x=>x.m.includes('破甲') && x.m.includes('持续生效'))), 'T3 施加日志显示「持续生效」而非回合数');

// ===== T4 回合结算不递减 =====
u.def = 50;
for (let i=0;i<5;i++) Battle.tickStatuses('ally');
assert(u.sts.sunder, 'T4 连续 5 个回合结束仍保留破甲');

// ===== T5 伤害结算 / 预览 =====
const foe = Battle.mkZombie('walker', 5, 6, 1);
foe.def = 50; foe.critRate = 0;
u.atk = 100; u.critRate = 0;
mkB([u, foe]);
const noSunder = Battle.calcDamage(u, foe).dmg;
Battle.applyStatus(foe, 'sunder', 0, null);
const withSunder = Battle.calcDamage(u, foe).dmg;
assert(withSunder - noSunder === 40, `T5a 破甲让单次伤害 +40（${noSunder}→${withSunder}）`);
assert(Battle.expectedDamage(u, foe) === withSunder, 'T5b 期望伤害（AI / 预览）同样按破甲后的防御计算');
assert(Battle.calcDamage(u, foe, 1, 0.5).dmg === withSunder + 5, 'T5c 破甲与穿甲叠加（50% 穿甲再减 5）');

// ===== T6 信息栏展示 =====
Battle.renderInfo(foe);
const info = elems['b-unitinfo'].innerHTML;
assert(info.includes('🛡️<b>10</b>') && info.includes('破甲 持续生效'), 'T6 信息栏防御显示 10 且状态为「持续生效」');

// ===== T7 可被解负面（bad 标记）=====
assert(Object.keys(DATA.STATUSES).filter(k=>DATA.STATUSES[k].bad).includes('sunder'), 'T7 破甲属于负面状态，可被急救等解负面技能解除');

console.log('--- done ---');
process.exit(0);

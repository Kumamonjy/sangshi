/* V267 修复一：状态分阵营递减——敌方回合结束只递减敌方，我方回合结束只递减我方。
   修复敌人给我方上的 1 回合眩晕/禁锢在敌方回合结束瞬间被清空（形同虚设）的 bug；
   修复二：V265 常驻动画降载（砍水面流动/vignette 层/火光 box-shadow 动画改 opacity） */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, html } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

function mkB(units){
  return { units, selected:units[0], terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
    mode:null, turn:1, phase:'player', weather:'sunny', stats:{}, log:[], logEl:null, loot:{}, ruins:{}, over:false, subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false };
}

(async () => {
  // ===== T1 敌人给我方上眩晕 1 回合：完整时序（核心 bug 场景） =====
  const me = Battle.mkAlly(g.chars[0], 5, 5);
  const foe = Battle.mkZombie('walker', 5, 6, 1);
  Battle.b = mkB([me, foe]); Battle.b.log = [];
  me.sts = { stun:{ t:1, from:'z1' } };
  Battle.tickStatuses('enemy');   // 敌方回合结束：我方状态不动
  assert(me.sts.stun && me.sts.stun.t===1, 'T1a 敌方回合结束不清除我方眩晕（bug 修复点）');
  Battle.newRoundReset(me);
  assert(me.hasAttacked===true && me.hasMoved===true, 'T1b 我方回合开始：眩晕者被跳过（无法行动）');
  Battle.tickStatuses('ally');    // 我方回合结束：递减清除
  assert(!me.sts.stun, 'T1c 我方回合结束眩晕消退（下回合恢复正常）');

  // ===== T2 玩家眩晕敌人 2 回合：跳过两次敌方行动 =====
  const me2 = Battle.mkAlly(g.chars[1], 8, 5);
  const foe2 = Battle.mkZombie('walker', 8, 6, 1);
  Battle.b = mkB([me2, foe2]); Battle.b.log = [];
  foe2.sts = { stun:{ t:2, from:'p1' } };
  Battle.tickStatuses('ally');    // 我方回合结束：敌方状态不动
  assert(foe2.sts.stun && foe2.sts.stun.t===2, 'T2a 我方回合结束不递减敌方眩晕');
  await Battle.zombieAct(foe2);   // 敌方回合：跳过行动
  const logs = Battle.b.log.flatMap(e=>e.msgs).map(x=>x.m).join('|');
  assert(/眩晕中，无法行动/.test(logs), 'T2b 敌方回合跳过行动');
  assert(me2.hp===me2.maxHp, 'T2c 眩晕敌人未造成伤害');
  Battle.tickStatuses('enemy');   // 敌方回合结束：2→1
  assert(foe2.sts.stun && foe2.sts.stun.t===1, 'T2d 敌方回合结束递减 2→1');
  Battle.tickStatuses('enemy');   // 下一敌方回合结束：1→0 消退
  assert(!foe2.sts.stun, 'T2e 第二次敌方回合结束消退');

  // ===== T3 我方中毒：毒发改在我方回合结束结算 =====
  const me3 = Battle.mkAlly(g.chars[2], 3, 5);
  Battle.b = mkB([me3]); Battle.b.log = [];
  me3.sts = { poison:{ t:2, from:'z2' } };
  const hp0 = me3.hp;
  Battle.tickStatuses('enemy');
  assert(me3.hp===hp0, 'T3a 敌方回合结束不结算我方毒发');
  Battle.tickStatuses('ally');
  const po = DATA.STATUSES.poison;
  const dmg = Math.max(1, Math.round(me3.maxHp * po.dmgPct));
  assert(me3.hp===hp0-dmg, `T3b 我方回合结束毒发扣血（-${dmg}）`);
  assert(me3.sts.poison && me3.sts.poison.t===1, 'T3c 毒计时递减 2→1');

  // ===== T4 无参 tickStatuses() 保持全量兼容（旧测试/通用入口） =====
  const c4 = Game.createChar('soldier','测试员',false); c4.stamina=999; g.chars.push(c4);
  const a4 = Battle.mkAlly(c4, 1, 5), e4 = Battle.mkZombie('walker', 2, 5, 1);
  Battle.b = mkB([a4, e4]);
  a4.sts = { stun:{ t:1 } }; e4.sts = { stun:{ t:1 } };
  Battle.tickStatuses();
  assert(!a4.sts.stun && !e4.sts.stun, 'T4 无参调用双方都递减（向后兼容）');

  // ===== T5 回合流转挂点（源码锚点） =====
  assert(html.includes("Battle.tickStatuses('ally');") && html.includes('b.phase = \'enemy\'') &&
    html.indexOf("Battle.tickStatuses('ally');") < html.indexOf("b.phase = 'enemy';"), 'T5a 我方回合结束（进敌方回合前）递减我方状态');
  assert(html.includes("Battle.tickStatuses('enemy');"), 'T5b 敌方回合结束递减敌方状态');

  // ===== T6 V265 常驻动画降载（性能源码锚点） =====
  assert(!html.includes('waterFlow'), 'T6a 水面流动动画已移除（background-position 每帧重绘）');
  assert(!html.includes('#battle-map::after'), 'T6b 全图 vignette 叠加层已移除（inset shadow 承担）');
  assert(html.includes('0%,100%{opacity:.5;} 50%{opacity:1;}'), 'T6c 火光呼吸改 opacity 动画（GPU 合成零重绘）');
  assert(html.includes('inset 0 1px 0 rgba(255,255,255,.08), inset 0 -2px 3px rgba(0,0,0,.30);\n}') === false || !html.includes('0 1px 2px rgba(0,0,0,.25);\n}'), 'T6d 格子外落影已移除（143 格 × 外阴影渲染开销）');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.stack||e.message); process.exit(1); });

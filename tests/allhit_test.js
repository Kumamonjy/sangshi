/* V262 范围攻击技统一无差别：line / sweep / sweep2 / aoe 四形态全部命中范围内所有单位（敌我双方）。
   结算层（execSkill 四分支）+ 构造层（玩家端/AI 端 sweep victims）均移除 side 过滤；hitsAll 字段删除 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, html } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

(async () => {
  // ===== T1 定义层：desc 全部声明敌我双方，hitsAll 字段已删除 =====
  assert(html.includes('贯穿直线上 4 格内的所有单位（敌我双方'), 'T1a 百步穿杨 desc 敌我双方');
  assert(html.includes('对直线 3 格内的所有单位（敌我双方）'), 'T1b 毒刺飞射 desc 敌我双方');
  assert(html.includes('对身前 3×2 范围内的所有单位（敌我双方）'), 'T1c 斧王横扫 desc 敌我双方');
  assert(html.includes('上下左右四向）的所有单位（敌我双方）'), 'T1d 腐臭横扫/格斗横扫 desc 敌我双方');
  assert(!html.includes('hitsAll'), 'T1e hitsAll 字段已删除（结算层统一无差别）');
  assert(html.includes('范围攻击技一律无差别'), 'T1f 百科收录无差别规则');

  // ===== 战斗环境 =====
  const mkA = (uid,name,r,c) => { const u = Battle.mkAlly({ uid, name, cls:'civilian', level:1, exp:0, av:'🧍',
    hp:300, maxHp:300, stamina:100, maxStamina:100, atk:20, def:0, range:1, move:3, critRate:0, critDmg:150 }, r, c); Battle.b.units.push(u); return u; };
  const mkBattle = () => { Battle.b = { units:[], selected:null, terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
    mode:null, turn:1, phase:'player', weather:'sunny', stats:{}, log:[], logEl:null, loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0}, ruins:{}, over:false, subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false }; };
  const mkZ = (r,c) => { const z = Battle.mkZombie('walker', r, c, 1); z.def=0; z.critRate=0; Battle.b.units.push(z); return z; };

  // ===== T2 line 无差别：百步穿杨直线贯穿友军+敌人 =====
  mkBattle();
  const hunter = mkA('p1','猎人',5,2); hunter.atk=20;
  const mate1 = mkA('p2','队友',5,3);
  const foe1 = mkZ(5,4);
  const hpM1=mate1.hp, hpF1=foe1.hp;
  hunter.stamina = 100;
  await Battle.execSkill(hunter, { sk: DATA.CLASSES.hunter.skills[0], dir:[5,4] });
  const dLine = Math.max(1, Math.round(hunter.atk*0.8));
  assert(mate1.hp===hpM1-dLine, `T2a 直线上队友被贯穿（-${hpM1-mate1.hp}，无差别）`);
  assert(foe1.hp===hpF1-dLine, `T2b 敌人受贯穿伤害（-${hpF1-foe1.hp}）`);

  // ===== T3 sweep2 无差别：泼火锅汤 3×1 波及友军 =====
  mkBattle();
  const chef = mkA('p1','厨师',5,2); chef.atk=20;
  const mate2 = mkA('p2','队友',5,3);
  const foe2 = mkZ(5,5);
  const hpM2=mate2.hp, hpF2=foe2.hp;
  chef.stamina = 100;
  const soup = Object.values(DATA.CLASSES).flatMap(c=>c.skills||[]).find(s=>s.name==='泼火锅汤');
  assert(soup && soup.shape==='sweep2', 'T3a 泼火锅汤技能定义存在');
  await Battle.execSkill(chef, { sk: soup, dir:[5,5] });
  const dS2 = Math.max(1, Math.round(chef.atk*0.9));
  assert(mate2.hp===hpM2-dS2, `T3b 直线上队友被泼汤（-${hpM2-mate2.hp}，无差别）`);
  assert(foe2.hp===hpF2-dS2, 'T3c 敌人受泼汤伤害');

  // ===== T4 sweep 无差别：格斗家横扫千军 targets 含友军 =====
  mkBattle();
  const boxer = mkA('p1','格斗家',5,5); boxer.atk=20;
  const mate3 = mkA('p2','队友',5,6);
  const foe3 = mkZ(4,5);
  const hpM3=mate3.hp, hpF3=foe3.hp;
  const sweepSk = Object.values(DATA.CLASSES).flatMap(c=>c.skills||[]).find(s=>s.name==='横扫千军' && s.shape==='sweep');
  assert(sweepSk, 'T4a 格斗家横扫千军定义存在');
  const victims = Battle.cellsAround(5,5,1).map(([r,c])=>Battle.unitAt(r,c)).filter(t=>t&&t.hp>0);
  assert(victims.some(t=>t===mate3) && victims.some(t=>t===foe3), 'T4b sweep 构造层无差别（友军+敌人同入选）');
  await Battle.execSkill(boxer, { sk: sweepSk, targets:victims });
  const dSw = Math.max(1, Math.round(boxer.atk*1.0));
  assert(mate3.hp===hpM3-dSw && foe3.hp===hpF3-dSw, 'T4c 横扫友军/敌人各 100% 攻');

  // ===== T5 aoe 无差别：强酸喷吐十字波及友军 =====
  mkBattle();
  const acid = Battle.mkZombie('acid', 5, 2, 1); Battle.b.units.push(acid);
  acid.row=5; acid.col=2; acid.def=0; acid.critRate=0; acid.cds={};
  const mate4 = mkA('p2','队友',5,4);
  const foe4 = mkZ(5,5);
  const hpM4=mate4.hp, hpF4=foe4.hp;
  await Battle.execSkill(acid, { sk: DATA.ZOMBIES.acid.skills[0], cell:[5,4] });
  const dAoe = Math.max(1, Math.round(acid.atk*2.0));
  assert(mate4.hp===hpM4-dAoe, `T5a 十字内队友被强酸波及（-${hpM4-mate4.hp}，无差别）`);
  assert(foe4.hp===hpF4-dAoe, 'T5b 十字内敌人受强酸伤害');
  assert(Battle.b.gas['5,4']===3 && Battle.b.gas['5,3']===3, 'T5c 毒气残留照常（V348 3 回合）');

  // ===== T6 构造层源码断言：玩家端/AI 端 sweep、结算层三分支均无 side 过滤 =====
  assert(html.includes(".filter(t=>t&&t.hp>0&&t!==u);   // V262 无差别：友军同范围内也会被扫到（横扫不扫自己）"), 'T6a 玩家端 sweep 构造无差别（不含自己）');
  assert(html.includes('.filter(t=>t&&t.hp>0&&t!==u&&(!sk.hostileOnly||t.side!==u.side));   // V262 无差别（不扫自己）；V407 hostileOnly 只伤幸存者'), 'T6b AI 端 sweep 构造无差别（不含自己）');
  assert(html.includes('filter(t=>t&&t.hp>0);   // V262 无差别：直线贯穿所有单位'), 'T6c line 结算无差别');
  assert(html.includes('if (t && t.hp>0) victims.push(t);   // V262 无差别：范围内所有单位'), 'T6d sweep2 结算无差别');

  // ===== T7 百科规则 =====
  UI.wikiTab='map'; UI.openWiki();
  const wiki = elems['wiki-content'].innerHTML;
  assert(wiki.includes('范围攻击技一律无差别') && wiki.includes('敌我双方'), 'T7 百科探险规则收录无差别说明');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message); process.exit(1); });

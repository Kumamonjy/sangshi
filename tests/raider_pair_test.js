/* V393 新增两名劫掠者：小弟（1★，仅召唤）与大哥（3★，召唤小弟）
   小弟：生命 180 / 攻击 45 / 防御 5 / 移速 3 / 射程 1 / 暴击 5%·150%，只作为大哥的召唤物出现
   大哥：生命 200 / 攻击 40 / 防御 10 / 移速 2 / 射程 1 / 暴击 5%·150%，技能「召唤小弟」CD6，
         菱形 2 格内随机空位召唤 2 名小弟（仅 1 个空位则 1 名，无空位则本回合不放技能） */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, DATA } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

function freshBattle(allies, enemies) {
  Battle.b = { units:[...allies, ...enemies], selected:allies[0]||null,
    terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
    mode:null, turn:1, phase:'enemy', weather:'sunny', stats:{}, log:[], logEl:null,
    loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0}, ruins:{}, over:false, subtitleT:null,
    zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false, pendingSkill:null, targetMode:null };
  return Battle.b;
}
const mkAllyAt = (cls,name,r,c) => { const ch = Game.createChar(cls,name,false); g.chars.push(ch); return Battle.mkAlly(ch, r, c); };

(async () => {
  const ZM = DATA.ZOMBIES;
  // ===== T1 数值与字段 =====
  const grunt = ZM.raider_grunt, big = ZM.raider_bigbro;
  assert(grunt && grunt.species==='raider' && grunt.star===1 && grunt.summonOnly===true, 'T1a 小弟：劫掠者 / 1★ / summonOnly（不入刷怪池）');
  const gb = grunt.base;
  assert(gb.maxHp===180 && gb.atk===45 && gb.def===5 && gb.move===3 && gb.range===1 && gb.critRate===5 && gb.critDmg===150, 'T1b 小弟数值 180/45/5/3/1/5%/150%');
  assert(big && big.species==='raider' && big.star===3 && !big.summonOnly, 'T1c 大哥：劫掠者 / 3★ / 正常入池');
  const bb = big.base;
  assert(bb.maxHp===200 && bb.atk===40 && bb.def===10 && bb.move===2 && bb.range===1 && bb.critRate===5 && bb.critDmg===150, 'T1d 大哥数值 200/40/10/2/1/5%/150%');
  const sk = big.skills && big.skills[0];
  assert(sk && sk.type==='summon' && sk.summonType==='raider_grunt' && sk.summonCount===2 && sk.range===2 && sk.cd===6, 'T1e 召唤小弟：CD6 / 范围2 / 数量2 / 召唤 raider_grunt');
  assert(!sk.requireHpLost, 'T1f 大哥召唤不要求受伤（随时可召）');
  assert(big.desc.includes('召唤') && grunt.desc.includes('大哥'), 'T1g 图鉴描述互相说明来源关系');

  // ===== T2 刷怪池：大哥入 3★ 劫掠者池，小弟永不入池 =====
  const camp = DATA.ZONES.find(z=>z.id==='camp');
  assert(Battle.zoneStarPool(camp, 3).includes('raider_bigbro'), 'T2a 野外营地 3★ 池含大哥');
  const base = DATA.ZONES.find(z=>z.id==='base');
  assert(Battle.zoneStarPool(base, 3).includes('raider_bigbro'), 'T2b 军事基地 3★ 池含大哥');
  let leaked = [];
  DATA.ZONES.forEach(Z=>{ for (let st=1; st<=4; st++) { if (Battle.zoneStarPool(Z, st).includes('raider_grunt')) leaked.push(Z.id+':'+st); } });
  assert(leaked.length===0, `T2c 任何地图任何星级都不刷小弟（异常：${leaked.join(',')||'无'}）`);
  let hordeLeak = [];
  for (let st=1; st<=4; st++) { const p = Battle.hordeStarPool(st); if (p.includes('raider_grunt') || p.includes('raider_bigbro')) hordeLeak.push(st); }
  assert(hordeLeak.length===0, 'T2d 尸潮只抽丧尸，不含小弟/大哥');

  // ===== T3 AI 规划：技能优先、空位不足自动降级 =====
  const ally = mkAllyAt('soldier','测试兵',10,10);
  const u1 = Battle.mkZombie('raider_bigbro', 5, 5, 1);
  u1.move = 0;   // 固定原地评估空位（避免 AI 先移动到别的格子）
  freshBattle([ally], [u1]);
  let plan = Battle.aiPlanZombie(u1, [ally]);
  assert(plan && plan.act.type==='summon' && plan.act.n===2 && plan.act.spots.length>=2, `T3a 2 格内空位充足 → 召唤 2 名（n=${plan&&plan.act&&plan.act.n}）`);

  // 只留 1 个空位（用不可通行废墟填满其余菱形 2 格）
  const u2 = Battle.mkZombie('raider_bigbro', 5, 5, 1);
  u2.move = 0;
  freshBattle([ally], [u2]);
  const ring = Battle.cellsAround(5,5,2).filter(([r,c])=>!(r===5&&c===5));
  ring.slice(1).forEach(([r,c])=>{ Battle.b.terrain[r][c] = 'ruin'; });
  plan = Battle.aiPlanZombie(u2, [ally]);
  assert(plan && plan.act.type==='summon' && plan.act.n===1, `T3b 只有 1 个空位 → 只召唤 1 名（n=${plan&&plan.act&&plan.act.n}）`);

  const u3 = Battle.mkZombie('raider_bigbro', 5, 5, 1);
  u3.move = 0;
  freshBattle([ally], [u3]);
  ring.forEach(([r,c])=>{ Battle.b.terrain[r][c] = 'ruin'; });
  plan = Battle.aiPlanZombie(u3, [ally]);
  assert(!plan || plan.act.type!=='summon', `T3c 无空位 → 本回合不召唤（plan=${plan&&plan.act&&plan.act.type||'null'}）`);

  // ===== T4 执行召唤：生成的是 1★ 小弟，属性与配置一致 =====
  const u4 = Battle.mkZombie('raider_bigbro', 5, 5, 1);
  freshBattle([ally], [u4]);
  const before = Battle.b.units.length;
  const sk4 = ZM.raider_bigbro.skills[0];
  await Battle.aiExecuteZombie(u4, { type:'summon', sk:sk4, spots:[[4,4],[4,6]], n:2 });
  const spawned = Battle.b.units.slice(before);
  assert(spawned.length===2, `T4a 一次召唤 2 名（实际 ${spawned.length}）`);
  assert(spawned.every(z=>z.zombieType==='raider_grunt' && z.side==='enemy' && z.name==='小弟' && z.star===1), 'T4b 召唤物为敌方 1★「小弟」');
  assert(spawned.every(z=>z.maxHp===180 && z.atk===45 && z.def===5 && z.move===3 && z.range===1), 'T4c 召唤物属性与配置一致');
  assert(u4.cds && u4.cds[sk4.name]>0, `T4d 召唤后进入冷却（剩余 ${u4.cds&&u4.cds[sk4.name]} 回合）`);

  // 只给 1 个落点时只生成 1 名
  const u5 = Battle.mkZombie('raider_bigbro', 5, 5, 1);
  freshBattle([ally], [u5]);
  const before5 = Battle.b.units.length;
  u5.cds = {};
  await Battle.aiExecuteZombie(u5, { type:'summon', sk:sk4, spots:[[4,4]], n:1 });
  assert(Battle.b.units.length - before5 === 1, 'T4e 仅 1 个空位时只召唤 1 名');

  // ===== T5 攻击特效：两名新敌人都走「抓挠」 =====
  assert(Battle.fxOf({side:'enemy', zombieType:'raider_grunt', range:1})==='claw', 'T5a 小弟普攻 → 抓挠');
  assert(Battle.fxOf({side:'enemy', zombieType:'raider_bigbro', range:1})==='claw', 'T5b 大哥普攻 → 抓挠');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message); process.exit(1); });

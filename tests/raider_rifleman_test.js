/* V431 新增 4★ 劫掠步枪手：HP240 / 攻90 / 防10 / 暴击率5% / 暴伤150% / 射程5 / 移速3 / 无技能
   投放：仅军事基地 4★ 名额（0~1 只）；野外营地地形同步 树林+2 / 油桶+1 / 废墟+1 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;

const mkB = () => ({ units:[], selected:null, pendingSkill:null,
  terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
  moveSet:null, targetSet:null, mode:null, turn:1, phase:'player', weather:'sunny', stats:{}, log:[], logEl:null,
  loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0}, ruins:{}, over:false, subtitleT:null, zLevel:1, speed:1,
  zone:DATA.ZONES[0], doubledReward:false, fires:{}, ice:{} });
const Z = id => Battle.zoneDef(DATA.ZONES.find(z=>z.id===id));

(async () => {
  // ===== T1 定义：用户指定属性 =====
  const R = DATA.ZOMBIES.raider_rifleman;
  assert(R && R.name==='劫掠步枪手' && R.icon==='🔭', 'T1a 劫掠步枪手注册（🔭 图标）');
  assert(R.species==='raider' && R.star===4 && !R.boss && !R.summonOnly, 'T1b 劫掠者系 · ⭐4 王牌 · 非 Boss 非召唤物');
  assert(R.base.maxHp===240 && R.base.atk===90 && R.base.def===10, 'T1c 生命 240 / 攻击 90 / 防御 10');
  assert(R.base.range===5 && R.base.move===3, 'T1d 射程 5 / 移速 3');
  assert(R.base.critRate===5 && R.base.critDmg===150, 'T1e 暴击率 5% / 暴击伤害 150%');
  assert(!R.skills && !R.skill, 'T1f 无自带技能（纯远程普攻点杀）');

  // ===== T2 mkZombie：基础值 / 等级成长 / 图标 =====
  Battle.b = mkB();
  const z1 = Battle.mkZombie('raider_rifleman', 5, 5, 1);
  assert(z1.hp===240 && z1.maxHp===240 && z1.atk===90 && z1.def===10, 'T2a 1 级属性 = 基础值');
  assert(z1.range===5 && z1.move===3 && z1.critRate===5 && z1.critDmg===150, 'T2b 射程 5 / 移速 3 / 暴击 5%·150%');
  const z2 = Battle.mkZombie('raider_rifleman', 5, 6, 2);
  assert(z2.hp===264 && z2.atk===99 && z2.def===11, 'T2c 2 级成长 +10%（生命 264/攻 99/防 11）');
  assert(z1.side==='enemy' && z1.icon==='🔭', 'T2d 敌方单位图标 🔭');
  assert(DATA.ATK_FX.zombies.raider_rifleman==='gun', 'T2e 攻击特效登记为枪击（gun）');

  // ===== T3 射程 5 远程点杀：5 格外开枪 =====
  z1.critRate = 0;   // 固定不暴击，排除随机性
  const p1 = Battle.mkAlly({ uid:'p1', name:'幸存者', cls:'civilian', level:1, exp:0, av:'🧍',
    hp:300, maxHp:300, stamina:100, maxStamina:100, atk:20, def:10, range:1, move:3, critRate:0, critDmg:150 }, 5, 0);
  Battle.b.units.push(p1);
  const hp0 = p1.hp;
  await Battle.zombieAct(z1);
  assert(p1.hp===hp0-80, `T3a 5 格外开枪 = 攻 90 - 防 10（-80，实际 -${hp0-p1.hp}）`);
  assert(z1.row===5 && z1.col===5, 'T3b 射程内原地开枪不移动');
  const cells = Battle.attackCells(z1).map(([r,c])=>r+','+c);
  assert(cells.includes('5,0') && cells.includes('0,5') && !cells.includes('0,4'), 'T3c 攻击范围覆盖 5 格（切比雪夫距离）');

  // ===== T4 投放：仅军事基地 4★ 名额，营地/商业街不出现 =====
  const pool4 = Battle.zoneStarPool(Z('base'), 4).slice().sort();
  assert(pool4.join(',')==='acidspitter,raider_axe,raider_bomber,raider_mg,raider_rifleman', `T4a 军事基地 4★ 池收录（${pool4.join(',')}）`);
  assert(!Z('camp').starMix[4] && !Z('street').starMix[4], 'T4b 野外营地/商业街无 4★ 名额');
  let campStar4 = 0, baseRifle = 0, baseStar4 = 0;
  for (let i=0;i<120;i++) {
    Battle.b = mkB(); Battle.spawnEnemies(Battle.b, Z('camp'), 1);
    campStar4 += Battle.b.units.filter(u=>u.side==='enemy' && DATA.ZOMBIES[u.zombieType].star===4).length;
    Battle.b = mkB(); Battle.spawnEnemies(Battle.b, Z('base'), 1);
    const es = Battle.b.units.filter(u=>u.side==='enemy');
    baseStar4 += es.filter(u=>DATA.ZOMBIES[u.zombieType].star===4).length;
    if (es.some(u=>u.zombieType==='raider_rifleman')) baseRifle++;
  }
  assert(campStar4===0, 'T4c 野外营地实战永不刷出 4★（120 场 0 只）');
  assert(baseStar4>0 && baseRifle>0, `T4d 军事基地可刷出 4★（120 场 ${baseStar4} 只，其中步枪手出现于 ${baseRifle} 场）`);
  assert(!Battle.hordeStarPool(4).includes('raider_rifleman'), 'T4e 尸潮 4★ 池不收录（按需求只在军事基地出现）');

  // ===== T5 野外营地地形：树林 8 / 油桶 11 / 废墟 6 =====
  const camp = Z('camp');
  assert(camp.terrain.forest===8 && camp.terrain.barrel===11 && camp.terrain.ruin===6, 'T5a 营地配方 树林8 / 油桶11 / 废墟6（V431 +2/+1/+1）');
  g.chars.push(Game.createChar('soldier','兵',false));
  UI.teamSelected = g.chars.slice(0,1).map(c=>c.id);
  await Battle.start(camp);
  const cnt = t => Battle.b.terrain.flat().filter(x=>x===t).length;
  assert(cnt('forest')===8 && cnt('barrel')===11 && cnt('ruin')===6, `T5b 营地实战场地 树林${cnt('forest')}/油桶${cnt('barrel')}/废墟${cnt('ruin')}`);
  assert(Object.keys(Battle.b.ruins).length===14, `T5c 翻找点 = 废墟6 + 树林8 = 14（实际 ${Object.keys(Battle.b.ruins).length}）`);

  // ===== T6 百科收录 =====
  UI.wikiTab='enemy'; UI.openWiki();
  const wh = elems['wiki-content'].innerHTML;
  assert(wh.includes('劫掠步枪手') && wh.includes('🔭'), 'T6a 敌人图鉴收录劫掠步枪手（🔭）');
  assert(wh.indexOf('劫掠步枪手') > wh.indexOf('炸弹狂人'), 'T6b 归入 ⭐⭐⭐⭐ 王牌分组');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message); process.exit(1); });

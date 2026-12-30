/* V432 劫掠者数值调整：机枪手升 4★（HP240 / 攻100 / 射程4）· 劫掠医师攻击 30→40 · 劫掠枪手移速保持 3 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;

const mkB = () => ({ units:[], selected:null, pendingSkill:null,
  terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
  moveSet:null, targetSet:null, mode:null, turn:1, phase:'player', weather:'sunny', stats:{}, log:[], logEl:null,
  loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0}, ruins:{}, over:false, subtitleT:null, zLevel:1, speed:1,
  zone:DATA.ZONES[0], doubledReward:false, fires:{}, ice:{} });
const Z = id => Battle.zoneDef(DATA.ZONES.find(z=>z.id===id));

(async () => {
  // ===== T1 机枪手：4★ / HP240 / 攻100 / 射程4 =====
  const M = DATA.ZOMBIES.raider_mg;
  assert(M.name==='劫掠机枪手' && M.star===4 && M.species==='raider', 'T1a 机枪手升 ⭐4 王牌（劫掠者系）');
  assert(M.base.maxHp===240 && M.base.atk===100 && M.base.def===10, 'T1b 生命 240 / 攻击 100 / 防御 10');
  assert(M.base.range===4 && M.base.move===2 && M.base.critRate===10 && M.base.critDmg===180, 'T1c 射程 4（其余不变：移速2 / 暴击10%·180%）');
  const sk = M.skills[0];
  assert(sk.name==='机枪扫射' && sk.shape==='line' && sk.lineLen===4 && sk.mult===0.6 && sk.bleed && sk.bleed.turns===2, 'T1d 技能「机枪扫射」直线 4 格 60%（V434 70%→60%）+ 流血 2 回合');
  assert(sk.desc.includes('直线 4 格'), 'T1f 技能描述同步 4 格');
  assert(M.desc.includes('射程4'), 'T1e 图鉴描述同步射程 4');

  // ===== T2 mkZombie 生成与成长 =====
  Battle.b = mkB();
  const z1 = Battle.mkZombie('raider_mg', 5, 5, 1);
  assert(z1.hp===240 && z1.maxHp===240 && z1.atk===100 && z1.range===4 && z1.star===4, 'T2a 1 级属性 = 基础值（射程 4 / ⭐4）');
  const z2 = Battle.mkZombie('raider_mg', 5, 6, 2);
  assert(z2.hp===264 && z2.atk===110 && z2.def===11, 'T2b 2 级成长 +10%（生命 264/攻 110/防 11）');

  // ===== T3 射程 4 远程普攻：4 格外直接开火 =====
  z1.critRate = 0;
  const p1 = Battle.mkAlly({ uid:'p1', name:'幸存者', cls:'civilian', level:1, exp:0, av:'🧍',
    hp:400, maxHp:400, stamina:100, maxStamina:100, atk:20, def:0, range:1, move:3, critRate:0, critDmg:150 }, 5, 1);
  Battle.b.units.push(p1);
  const hp0 = p1.hp;
  await Battle.zombieAct(z1);
  assert(p1.hp===hp0-100, `T3a 4 格外开火 = 攻 100（防 0，实际 -${hp0-p1.hp}）`);
  assert(z1.row===5 && z1.col===5, 'T3b 射程内原地开火不移动');

  // ===== T4 劫掠医师：基础攻击 30→40 =====
  const MED = DATA.ZOMBIES.raider_medic;
  assert(MED.base.atk===40 && MED.base.maxHp===200 && MED.base.def===5, 'T4a 医师攻击 40（V491 生命 200 / 防御 5 不变）');
  const med = Battle.mkZombie('raider_medic', 6, 5, 1);
  assert(med.atk===40, 'T4b mkZombie 攻击 = 40');
  assert(Math.round(1.5*Battle.effAtk(med))===60, `T4c 「战地急救」回复量随攻提高（150%×40 = 60，实际 ${Math.round(1.5*Battle.effAtk(med))}）`);

  // ===== T5 劫掠枪手：移速 3（本次核对，无需改动） =====
  const G = DATA.ZOMBIES.raider_gunner;
  assert(G.base.move===3 && Battle.mkZombie('raider_gunner', 0, 5, 1).move===3, 'T5a 劫掠枪手移速 = 3（已符合要求）');
  assert(G.base.range===3 && G.base.critRate===10 && G.base.critDmg===180, 'T5b 其余属性不受影响（射程3 / 暴击10%·180%）');

  // ===== T6 投放：机枪手只从军事基地 4★ 名额出没 =====
  const pool = (id, st) => Battle.zoneStarPool(Z(id), st);
  assert(pool('base',4).includes('raider_mg'), 'T6a 军事基地 4★ 池含机枪手');
  assert(!pool('camp',3).includes('raider_mg') && !pool('street',3).includes('raider_mg'), 'T6b 营地/商业街 3★ 池不再含机枪手');
  assert(!Z('camp').starMix[4] && !Z('street').starMix[4], 'T6c 营地/商业街无 4★ 名额（机枪手不会在那里出现）');
  let campStar4 = 0, baseMg = 0;
  for (let i=0;i<120;i++) {
    Battle.b = mkB(); Battle.spawnEnemies(Battle.b, Z('camp'), 1);
    campStar4 += Battle.b.units.filter(u=>u.side==='enemy' && DATA.ZOMBIES[u.zombieType].star===4).length;
    Battle.b = mkB(); Battle.spawnEnemies(Battle.b, Z('base'), 1);
    if (Battle.b.units.some(u=>u.zombieType==='raider_mg')) baseMg++;
  }
  assert(campStar4===0, 'T6d 野外营地 120 场不刷 4★（机枪手已在营地绝迹）');
  assert(baseMg>0, `T6e 军事基地 120 场可刷出机枪手（${baseMg} 场）`);

  // ===== T7 机枪扫射 4 格实测：第 4 格目标也会被打到 =====
  Battle.b = mkB();
  const zG = Battle.mkZombie('raider_mg', 5, 5, 1); zG.critRate = 0;
  const line = [4,3,2,1].map((r,i)=>Battle.mkAlly({ uid:'l'+i, name:'靶'+i, cls:'civilian', level:1, exp:0, av:'🧍',
    hp:300, maxHp:300, stamina:100, maxStamina:100, atk:20, def:0, range:1, move:3, critRate:0, critDmg:150 }, r, 5));
  Battle.b.units.push(zG, ...line);
  await Battle.execSkill(zG, { sk: DATA.ZOMBIES.raider_mg.skills[0], dir: [1,5] });
  assert(line.every(a=>a.hp===300-60), `T7a 直线 4 格全部命中（各 -60，${line.map(a=>300-a.hp).join('/')}）`);
  assert(line.every(a=>a.sts.bleed && a.sts.bleed.t===2), 'T7b 4 个目标全部附加流血 2 回合');

  // ===== T8 图鉴：机枪手移入 ⭐⭐⭐⭐ 分组 =====
  UI.wikiTab='enemy'; UI.openWiki();
  const wh = elems['wiki-content'].innerHTML;
  const i = wh.indexOf('劫掠机枪手');
  assert(i>-1 && wh.slice(i, i+320).includes('4⭐'), 'T8a 敌人图鉴机枪手显示 4⭐');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message); process.exit(1); });

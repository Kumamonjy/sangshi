/* V391 攻击特效：按武器/敌种区分（gun 枪击 / arrow 弓箭 / throw 投掷 / spit 喷吐 / stab 突刺 /
   slash 劈砍 / blunt 钝击 / heavy 重击 / zap 电击 / whip 鞭击 / bite 撕咬 / claw 抓挠 / chill 寒霜） */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, html } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;

const TYPES = ['gun','arrow','throw','spit','stab','slash','blunt','heavy','zap','whip','bite','claw','chill'];

// ===== T1 数据表完整性 =====
assert(DATA.ATK_FX && DATA.ATK_FX.weapons && DATA.ATK_FX.zombies && DATA.ATK_FX.towers, 'T1a DATA.ATK_FX 存在（weapons / zombies / towers）');
const weapons = Object.values(DATA.EQUIPS).filter(e=>e.slot==='weapon').map(e=>e.id);
const missW = weapons.filter(id=>!DATA.ATK_FX.weapons[id]);
assert(missW.length===0, `T1b ${weapons.length} 件武器全部登记特效（缺失：${missW.join(',')||'无'}）`);
const missZ = Object.keys(DATA.ZOMBIES).filter(id=>!DATA.ATK_FX.zombies[id]);
assert(missZ.length===0, `T1c 全部敌种登记特效（缺失：${missZ.join(',')||'无'}）`);
const badVals = [...Object.values(DATA.ATK_FX.weapons), ...Object.values(DATA.ATK_FX.zombies), ...Object.values(DATA.ATK_FX.towers)]
  .filter(v=>!TYPES.includes(v));
assert(badVals.length===0, `T1d 特效类型都在合法集合内（非法：${badVals.join(',')||'无'}）`);

// ===== T2 我方武器 → 类型 =====
const ally = (wId, range) => ({ side:'ally', wId, range });
const W = (id, t) => assert(Battle.fxOf(ally(id, (DATA.EQUIPS[id]||{}).range||1))===t, `T2 ${DATA.EQUIPS[id].name} → ${t}`);
W('pistol','gun'); W('shotgun','gun');
W('bow','arrow'); W('compoundbow','arrow');
W('stick','blunt'); W('nunchaku','blunt'); W('woodshield','blunt');
W('hammer','heavy'); W('stunbaton','zap'); W('whip','whip');
W('spear','stab'); W('dagger','stab');
W('cleaver','slash'); W('fireaxe','slash'); W('shovel','slash');
W('slingshot','throw'); W('netgun','throw');

// ===== T3 敌方种族 → 类型 =====
const foe = (zt, range=1) => ({ side:'enemy', zombieType:zt, range });
assert(Battle.fxOf(foe('walker'))==='bite', 'T3a 游荡丧尸 → 撕咬');
assert(Battle.fxOf(foe('rat'))==='bite', 'T3b 丧尸老鼠 → 撕咬');
assert(Battle.fxOf(foe('brute'))==='heavy' && Battle.fxOf(foe('behemoth'))==='heavy', 'T3c 肥胖/暴君 → 重击');
assert(Battle.fxOf(foe('raider_gunner'))==='gun' && Battle.fxOf(foe('raider_mg'))==='gun', 'T3d 劫掠枪手/机枪手 → 枪击');
assert(Battle.fxOf(foe('licker'))==='whip', 'T3e 长舌丧尸 → 鞭击');
assert(Battle.fxOf(foe('acid'))==='spit' && Battle.fxOf(foe('gasbag'))==='spit', 'T3f 强酸/毒气 → 喷吐');
assert(Battle.fxOf(foe('chiller'))==='chill', 'T3g 寒颤尸 → 寒霜');
assert(Battle.fxOf(foe('raider_axe'))==='slash' && Battle.fxOf(foe('raider_thug'))==='claw', 'T3h 斧王劈砍 / 暴徒抓挠');
assert(Battle.fxOf({side:'enemy', zombieType:'__none__', range:1})==='claw', 'T3i 未登记敌种按射程兜底（近战→抓挠）');
assert(Battle.fxOf({side:'enemy', zombieType:'__none__', range:2})==='spit', 'T3j 未登记敌种按射程兜底（远程→喷吐）');

// ===== T4 防御工事 =====
assert(Battle.fxOf({isTower:true, towerType:'arrow'})==='arrow', 'T4 箭塔 → 箭矢');

// ===== T5 简易模式 / 3 倍速降级 =====
assert(Battle.fxSimple()===false, 'T5a 默认标准特效');
Game.g.fxSimple = true;
assert(Battle.fxSimple()===true, 'T5b 手动简易生效');
Game.g.fxSimple = false;
Battle.b = { speed:3 };
assert(Battle.fxSimple()===true, 'T5c 3 倍速自动降级');
Battle.b = { speed:1 };
assert(Battle.fxSimple()===false, 'T5d 恢复 1 倍速后为标准');

// ===== T6 开关按钮 =====
Battle.b = { speed:1, units:[] };
Battle.syncFxBtn();
assert(elems['btn-fx'].textContent==='✨' && !elems['btn-fx'].classList.contains('off'), 'T6a 标准态按钮 ✨');
Battle.toggleFx();
assert(Game.g.fxSimple===true && elems['btn-fx'].textContent==='✕' && elems['btn-fx'].classList.contains('off'), 'T6b 切简易：✕ + off 样式');
Battle.toggleFx();
assert(Game.g.fxSimple===false && elems['btn-fx'].textContent==='✨', 'T6c 再切回标准');

// ===== T7 fxAttack 在无 DOM 格子时安全跳过（不抛错、不等时长） =====
(async () => {
  Game.g.fxSimple = false;
  Battle.b = { speed:1, units:[] };
  for (const t of TYPES) {
    await Battle.fxAttack({row:0,col:0,side:'ally',wId:'pistol',range:3}, {row:3,col:3}, { fx:t });
  }
  assert(true, 'T7 13 种特效在空 DOM 下调用均安全（仅真实战斗渲染节点）');

  // ===== T8 样式与标记齐备 =====
  assert(TYPES.every(t=>html.includes('.fx-'+t)), 'T8a 每种类型都有对应 CSS 类');
  assert(html.includes('@keyframes fxArc') && html.includes('@keyframes fxRing') && html.includes('@keyframes fxZap'), 'T8b 关键动画帧存在');
  assert(Battle.strikeMarkup('bite').includes('jaw') && Battle.strikeMarkup('zap').includes('bolt'), 'T8c 打击印记标记正确');
  assert(Battle.strikeMarkup('heavy').includes('crack'), 'T8d 重击含地裂节点');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message); process.exit(1); });

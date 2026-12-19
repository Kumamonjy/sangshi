/* V415 职业头像池与职业含义对齐：军人/运动员/护士/探险家/小偷/猎人/厨师/音乐家/赌徒；旧档头像自动迁移 */
const { setup, assert } = require('./_helper.js');
const { Game, DATA } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;

// ===== T1 明显不符的头像已移出对应职业 =====
const av = k => DATA.CLASSES[k].avatars;
assert(!av('soldier').includes('🦺') && !av('soldier').includes('👨‍🚒') && av('soldier').includes('🪂'), 'T1a 军人移除工地背心/消防员，补伞兵');
assert(!av('scout').includes('🧭') && av('scout').includes('🚴'), 'T1b 运动员移除指南针，补自行车');
assert(!av('nurse').includes('🧴') && !av('nurse').includes('🧪') && av('nurse').includes('👩‍⚕️'), 'T1c 护士移除乳液/试管，补护理人员');
assert(!av('explorer').includes('📦') && av('explorer').includes('🏕️'), 'T1d 探险家移除纸箱，补营地');
assert(!av('thief').includes('🐈') && av('thief').includes('🧤'), 'T1e 小偷移除猫，补手套');
assert(!av('hunter').includes('🐗') && !av('hunter').includes('🦌') && !av('hunter').includes('🦅') && av('hunter').includes('🤠'), 'T1f 猎人移除猎物动物，补牛仔猎人');
assert(av('chef').includes('👩‍🍳') && av('chef').includes('🧑‍🍳'), 'T1g 厨师补充女/中性厨师人物头像');
assert(av('musician').includes('🧑‍🎤') && av('musician').includes('👨‍🎤'), 'T1h 音乐家补充歌手人物头像');
assert(av('gambler').includes('🤵'), 'T1i 赌徒补充礼服人物头像');

// ===== T2 全局规则 =====
const banned = ['🐈','📦','🦺'];
Object.keys(DATA.CLASSES).forEach(k=>{
  const C = DATA.CLASSES[k];
  assert(C.avatars.length>=4, `T2a ${C.name} 头像池至少 4 个（${C.avatars.length}）`);
  banned.forEach(b=>assert(!C.avatars.includes(b), `T2b ${C.name} 不含无关图标 ${b}`));
  assert(C.avatars.includes(C.icon), `T2c ${C.name} 头像池包含职业图标 ${C.icon}（列表/头像风格统一）`);
});
assert(DATA.CLASSES.explorer.avatars.includes('🧭') && !DATA.CLASSES.scout.avatars.includes('🧭'), 'T2d 指南针只属于探险家');

// ===== T3 旧档迁移：非法头像自动重随机 =====
const c = Game.createChar('thief', '旧档小偷');
c.av = '🐈';
const d = { state: Game.newGame(), uid: 1000 };
d.state.chars = [c];
Game.applySave(d, 1);
const saved = Game.g.chars[0];
assert(DATA.CLASSES.thief.avatars.includes(saved.av) && saved.av!=='🐈', `T3a 旧档的猫头像已迁移为合法头像（${saved.av}）`);
const c2 = Game.createChar('soldier', '旧档军人'); c2.av = '👨‍🚒';
const d2 = { state: Game.newGame(), uid: 1000 }; d2.state.chars = [c2];
Game.applySave(d2, 1);
assert(DATA.CLASSES.soldier.avatars.includes(Game.g.chars[0].av), 'T3b 旧档消防员头像已迁移');
const c3 = Game.createChar('hunter', '旧档猎人'); c3.av = '🏹';
const d3 = { state: Game.newGame(), uid: 1000 }; d3.state.chars = [c3];
Game.applySave(d3, 1);
assert(Game.g.chars[0].av==='🏹', 'T3c 合法头像保持不变（不打扰老玩家）');

// ===== T4 敌人头像完整性（全部 29 种都有图标与名称） =====
const zs = Object.entries(DATA.ZOMBIES);
assert(zs.length>=28, `T4a 敌人条目数量正常（${zs.length}）`);
zs.forEach(([id,z])=>{
  assert(z.name && z.icon && z.icon.length>0, `T4b ${id} 有名称与头像`);
  assert(!banned.includes(z.icon), `T4c ${id} 未复用无关图标 ${z.icon}`);
});

console.log('--- done ---');
process.exit(0);

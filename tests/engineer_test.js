/* V382 新职业「工程师」：铺设路障——1 格内空地生成石头（25⚡ / CD3），可被攻击清除 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;
const C = DATA.CLASSES.engineer;
const SK = C.skills[0];

// T1 职业与技能配置
assert(C && C.name==='工程师' && SK.name==='铺设路障', 'T1a 工程师及其技能存在');
assert(C.base.maxHp===280 && C.base.maxStamina===120 && C.base.atk===35 && C.base.def===15 && C.base.move===3, 'T1b 耐打工程兵数值 280/120/35/15/3');
assert(C.price===160 && C.food===2, 'T1c 招募价 160、饭量 2');
assert(SK.cost===25 && SK.cd===3 && SK.type==='build' && SK.build==='rubble' && SK.range===1, 'T1d 消耗 25⚡ / CD3 / 1 格 / 生成石头');

(async () => {
  const c = Game.createChar('engineer','工头老陈'); g.chars.push(c); c.stamina=100;
  UI.teamSelected = [c.id];
  await Battle.start(DATA.ZONES.find(z=>z.id==='market'));
  const b = Battle.b;
  b.phase = 'player';
  b.units = b.units.filter(x=>x.side==='ally');   // 清空敌人，排除站位干扰
  const u = b.units.find(x=>x.side==='ally');
  b.selected = u;
  // 把身边 1 格内清成空地，便于断言
  for (let dr=-1;dr<=1;dr++) for (let dc=-1;dc<=1;dc++) {
    const r=u.row+dr, cc=u.col+dc;
    if (Battle.inMap(r,cc)) b.terrain[r][cc]='plain';
  }
  u.hasAttacked = false;

  // T2 选点：仅上下左右 4 格（曼哈顿 1），不含斜角
  Battle.pickSkill(0);
  assert(b.mode==='skill' && b.targetMode==='build' && b.targetSet.length>0, 'T2a 进入铺设选点模式');
  const key = ([r,cc])=>r+','+cc;
  assert(b.targetSet.every(([r,cc])=>Math.abs(r-u.row)+Math.abs(cc-u.col)===1), 'T2b 可选格均为 1 格内（曼哈顿）');
  assert(!b.targetSet.some(([r,cc])=>r===u.row+1&&cc===u.col+1), 'T2c 斜角不可选');

  // T3 施放：写入石头、扣体力 25、进入 CD3、消耗本回合攻击
  const [tr, tc] = b.targetSet[0];
  const st0 = u.stamina;
  await Battle.execSkill(u, { sk:SK, cell:[tr,tc] });
  assert(b.terrain[tr][tc]==='rubble', 'T3a 目标空地生成石头');
  assert(DATA.TERRAIN.rubble.walk===false, 'T3b 石头阻挡通行');
  assert(u.stamina===st0-SK.cost, `T3c 扣除 ${SK.cost} 体力（${st0}→${u.stamina}）`);
  assert(Battle.skCd(u, SK)===SK.cd, 'T3d 进入 3 回合冷却');
  assert(u.hasAttacked===true, 'T3e 铺设消耗本回合攻击');

  // T4 非法落点：非空地/有单位时不生效且不扣体力
  u.hasAttacked=false;
  const adj = [[u.row-1,u.col],[u.row+1,u.col],[u.row,u.col-1],[u.row,u.col+1]].filter(([r,cc])=>Battle.inMap(r,cc));
  const [ar, ac] = adj.find(([r,cc])=>!(r===tr&&cc===tc));
  b.terrain[ar][ac] = 'crate';
  const st1 = u.stamina;
  await Battle.execSkill(u, { sk:SK, cell:[ar,ac] });
  assert(b.terrain[ar][ac]==='crate' && u.stamina===st1, 'T4a 非空地不可铺设、不扣体力');
  b.terrain[ar][ac] = 'plain';

  // T5 路障可被攻击清除，并留下石头物资箱
  u.hasAttacked=false;
  await Battle.clearRubble(u, tr, tc);
  assert(b.terrain[tr][tc]==='stonebox', 'T5 清除路障后留下石头物资箱');

  // T6 百科自动收录新职业与技能
  UI.wikiTab='cls'; UI.openWiki();
  const wh = elems['wiki-content'].innerHTML;
  assert(wh.includes('工程师') && wh.includes('铺设路障') && wh.includes('阻挡通行'), 'T6a 百科角色页收录工程师');
  assert(wh.includes('160'), 'T6b 百科显示招募价');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.stack||e.message); process.exit(1); });

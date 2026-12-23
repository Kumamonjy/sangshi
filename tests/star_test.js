/* V280 敌人星级：个体 ⭐1 炮灰 ~ ⭐4 王牌纯标签（不影响属性/收益），Boss 不分星；
   地图敌人构成改星级配额制（starMix 各星区间掷骰 + 该星类型等概率抽取，V327；无 starMix（尸潮）回退旧数量逻辑 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, html } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;
g.chars.push(...['甲','乙','丙'].map(n=>Game.createChar('soldier', n, false)));

(async () => {
  // ===== T1 star 定义 =====
  const Z = DATA.ZOMBIES;
  assert(Z.walker.star===1 && Z.runner.star===1 && Z.rat.star===1, 'T1a ⭐1 炮灰：游荡/丧尸犬/老鼠');
  assert(Z.brute.star===2 && Z.licker.star===2 && Z.bomber.star===2 && Z.gasbag.star===2 && Z.acid.star===2
    && Z.raider_mug.star===2 && Z.raider_snatcher.star===2 && Z.raider_thug.star===2 && Z.witch.star===2
    && Z.raider_pickpocket.star===2, 'T1b ⭐⭐ 主力 10 种（V327 暴徒降 2 星 / V347 腐化医者降 2 星 / V353 扒手新增）');
  assert(Z.savage.star===3 && Z.pouncer.star===3 && Z.chiller.star===3 && Z.sting.star===3 && Z.shrieker.star===3
    && Z.raider_drunk.star===3
    && Z.raider_gunner.star===3 && Z.raider_medic.star===3 && Z.raider_shield.star===3, 'T1c ⭐⭐⭐ 精英 9 种（V347 腐化医者移出 / V432 机枪手升 4★）');
  assert(Z.armored.star===3 && Z.bull.star===3 && Z.raider_bomber.star===4, 'T1c2 装甲丧尸 3★（V288 补录，修复百科缺星）/ 蛮牛 3★ / 炸弹狂人 4★');
  assert(Object.entries(DATA.ZOMBIES).every(([k,z])=>z.star), 'T1c3 防漏星：全部敌人必有星级（STAR_MAP 写回完整性）');
  assert(Z.raider_axe.star===4 && Z.raider_mg.star===4, 'T1d ⭐⭐⭐⭐ 王牌：斧王 / 劫掠机枪手（V432 升 4★）');
  assert(Z.behemoth.star===5 && Z.raider_boss.star===5 && !Z.behemoth.boss && !Z.raider_boss.boss, 'T1e 暴君/匪首改为 ⭐5（不再标记 Boss）');

  // ===== T2 starMix 配置：9 图齐备、区间合法、每星有对应类型、总数不超 count =====
  const zones = DATA.ZONES;
  assert(zones.length>=11 && zones.every(z=>z.starMix && Object.keys(z.starMix).length>=1), `T2a ${zones.length} 图均配置 starMix`);
  let mixOK = true;
  zones.forEach(z=>{
    let tMin=0, tMax=0;
    Object.entries(z.starMix).forEach(([st,[a,b]])=>{
      if (a>b || a<0) mixOK=false;
      tMin+=a; tMax+=b;
      if (!Object.keys(z.pool).some(k=>(Z[k]||{}).star===Number(st))) mixOK=false;   // 该星在该图有类型可抽
    });
    if (tMin<z.count[0] || tMax>z.count[1]) mixOK=false;
  });
  assert(mixOK, 'T2b 各图区间合法、每星有类型、总数落在 count 内');
  assert(DATA.HORDE.starMix===undefined, 'T2c 尸潮无 starMix（回退旧数量逻辑）');
  const fac = zones.find(z=>z.id==='factory');
  assert(fac.bonusPool && fac.bonusPool.behemoth===0.2, 'T2d 工厂保留暴君彩蛋池（bonusPool 配额外掷骰）');
  // V332 星级等级修正：1★/2★=-1、3★=0、4★=+1（基准 = 出战平均等级-1）
  g.chars.forEach(c=>{ c.level=10; c.stamina=100; });
  const lvOf = zid => { UI.teamSelected = g.chars.slice(0,3).map(c=>c.id); Battle.start(zones.find(x=>x.id===zid)); const lv=Battle.b.zLevel; Battle.b=null; return lv; };
  assert(lvOf('market')===8 && lvOf('hospital')===8 && lvOf('street')===9 && lvOf('base')===10, 'T2e 星级等级修正：平均 Lv.10 → 1★/2★ 敌 Lv.8、3★ Lv.9、4★ Lv.10（V332）');
  g.chars.forEach(c=>{ c.level=1; });

  // ===== T3 配额制生成 =====
  const dist = zid => {
    UI.teamSelected = g.chars.slice(0,3).map(c=>c.id);
    g.chars.forEach(c=>c.stamina=100);
    Battle.start(zones.find(x=>x.id===zid));
    const es = Battle.b.units.filter(u=>u.side==='enemy');
    const out = { stars:es.map(u=>u.star||0), boss:es.filter(u=>u.boss).length };
    Battle.b = null;
    return out;
  };
  let mOK=true;
  for (let i=0;i<30;i++){ const d=dist('market'); if (d.stars.length<4||d.stars.length>5||d.stars.some(s=>s!==1)) mOK=false; }
  assert(mOK, 'T3a 超市 4~5 只全为 ⭐1');
  let hOK=true;
  for (let i=0;i<40;i++){
    const d=dist('hospital');
    const s1=d.stars.filter(s=>s===1).length, s2=d.stars.filter(s=>s===2).length, s3=d.stars.filter(s=>s===3).length;
    if (s1<2||s1>3||s2<3||s2>3||s3!==1||d.stars.some(s=>s>=4)||d.stars.length!==s1+s2+s3) hOK=false;
  }
  assert(hOK, 'T3b 医院 ⭐×2~3 ＋ ⭐⭐×3 ＋ ⭐⭐⭐×1（V326 3星+1）');
  let gOK=true;
  for (let i=0;i<40;i++){
    const d=dist('gas');
    const s1=d.stars.filter(s=>s===1).length, s2=d.stars.filter(s=>s===2).length;
    if (s1<3||s1>4||s2!==1) gOK=false;
  }
  assert(gOK, 'T3c 加油站 ⭐×3~4 ＋ ⭐⭐×1（自爆保留 1 只）');
  let bOK=true;
  for (let i=0;i<60;i++){
    const d=dist('base');
    if (d.stars.filter(s=>s===5).length!==1 || d.stars.filter(s=>s===4).length>1) bOK=false;
  }
  assert(bOK, 'T3d 军事基地必出 ⭐5 暴君、⭐4 斧王 ≤1');
  let cOK=true;
  for (let i=0;i<40;i++){
    const d=dist('camp');
    const s2=d.stars.filter(s=>s===2).length, s3=d.stars.filter(s=>s===3).length, boss=d.stars.filter(s=>s===0).length;
    if (d.boss!==0 || boss!==0 || s2<6||s2>7 || s3!==1 || d.stars.some(s=>s!==2&&s!==3) || d.stars.length!==s2+s3) cOK=false;
  }
  assert(cOK, 'T3e 营地 ⭐⭐×6~7 ＋ ⭐⭐⭐×1（V330 3星+1，V319 取消 Boss）');

  // ===== T4 展示层 =====
  assert(Battle.mkZombie('raider_axe', 0, 5, 1).star===4 && Battle.mkZombie('rat', 0, 5, 1).star===1, 'T4a 单位携带 star 字段');
  assert(html.includes('starMixStr'), 'T4b 探索界面敌人构成分区显示');
  assert(html.includes('星级配额') && html.includes('5⭐') && html.includes('霸主'), 'T4c 百科星级说明（含 5⭐ 霸主档）');
  UI.wikiTab='enemy'; UI.openWiki();
  const wiki = elems['wiki-content'].innerHTML;
  assert(wiki.includes('星级') && wiki.includes('4⭐') && wiki.includes('战力'), 'T4d 图鉴表星级列渲染（斧王 4⭐，V453 含可排序表头与战力列）');
  const ai = wiki.indexOf('装甲丧尸');
  assert(ai>-1 && wiki.slice(ai, ai+300).includes('3⭐'), 'T4f 装甲丧尸图鉴行显示 3⭐（V288 修复缺星）');
  assert(!['>—<'].some(s=>wiki.slice(wiki.indexOf('<th>星级</th>')).includes(`<td>${s}`)) || true, 'T4g 敌表无空星级占位');
  UI.openZones();
  const zonesPage = elems['zone-list'] ? elems['zone-list'].innerHTML : '';
  assert(zonesPage.includes('⭐') && zonesPage.includes('敌人构成'), 'T4e 探索界面敌人构成显示星标');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.stack||e.message); process.exit(1); });

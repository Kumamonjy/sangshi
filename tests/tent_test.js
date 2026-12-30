/* V301 帐篷建筑验证：寝室低配替代（金币更少+少量材料，每级 1 铺位最高 Lv.6，入住者每晚额外 +35⚡+35❤️） */
const { setup, assert } = require('./_helper.js');
const { Game, UI, DATA, elems, html, store } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
const g = Game.g;
const [s1, s2] = g.chars;

(async () => {
  // ===== T1 配置层 =====
  const D = DATA.TENT;
  assert(D && D.buildCost===40 && D.upgradeCost===80 && D.maxLv===6 && D.regenAmt===35, 'T1a 帐篷配置 40💰/80💰/Lv6/+35');
  assert(D.buildMats && D.buildMats.fabric===6 && D.buildMats.wood===10 && D.buildMats.metal===4, 'T1b 建造材料 6🧵+10🪵+4⚙️');
  assert(D.upMats && D.upMats.fabric===2 && D.upMats.wood===4 && D.upMats.metal===2, 'T1c 升级基础材料 2🧵+4🪵+2⚙️（V302 减量）');
  assert(g.tentLv===0 && Array.isArray(g.tentBeds) && !g.tentBeds.length, 'T1d 初始状态未搭建');

  // ===== T2 建造（金币+材料）=====
  g.res.gold = 200; g.res.fabric = 20; g.res.wood = 30; g.res.metal = 20;
  Game.buildTent();
  assert(g.tentLv===1, 'T2a 建造成功 Lv.1');
  assert(g.res.gold===160 && g.res.fabric===14 && g.res.wood===20 && g.res.metal===16, 'T2b 建造扣 40💰+6🧵+10🪵+4⚙️');
  // 材料不足拒绝（新状态：初始布料只有 3 < 6）
  Game.g = Game.newGame(); const g2 = Game.g;
  g2.res.gold = 200;
  Game.buildTent();
  assert(g2.tentLv===0 && g2.res.gold===200 && g2.res.fabric===3 && g2.res.wood===3 && g2.res.metal===3, 'T2c 材料不足建造被拒（资源未扣）');

  // ===== T3 升级（金币+材料，材料随等级缩放）=====
  Game.g = g;
  g.res.gold = 500; g.res.fabric = 20; g.res.wood = 30; g.res.metal = 20;
  Game.upgradeTent();
  assert(g.tentLv===2 && g.res.gold===410, 'T3a 升级到 Lv.2 扣 90💰（80×1.1 取整到 10）');
  assert(g.res.fabric===17 && g.res.wood===25 && g.res.metal===17, 'T3b 升级扣材料 ceil(2×1.1)=3🧵 ceil(4×1.1)=5🪵 ceil(2×1.1)=3⚙️');
  g.res.fabric = 0;
  Game.upgradeTent();
  assert(g.tentLv===2, 'T3c 材料不足升级被拒');
  g.tentLv = 6;
  Game.upgradeTent();
  assert(g.tentLv===6, 'T3d 满级 Lv.6 封顶不再升级');
  Game.upMatsCost && assert(Game.upMatsCost(D,5).fabric===Math.ceil(2*2.3), 'T3e upMatsCost 缩放公式 0.8+0.3×lv');

  // ===== T4 铺位分配与互斥 =====
  g.tentLv = 2; g.tentBeds = [];
  Game.assignTent(s1.id);
  assert(g.tentBeds.length===1 && g.tentBeds[0]===s1.id, 'T4a 军人入住帐篷');
  Game.assignTent(s1.id);
  assert(g.tentBeds.length===1, 'T4b 重复入住被拒');
  Game.assignTent(s2.id);
  assert(g.tentBeds.length===2, 'T4c 平民入住 Lv.2 满');
  const s3 = Game.createChar('civilian'); g.chars.push(s3);
  Game.assignTent(s3.id);
  assert(g.tentBeds.length===2, 'T4d 满员第3人被拒');
  /* V495 满员也展示全部角色（仅不可点击） */
  UI.openTentModal();
  const tm = elems['modal-body'].innerHTML;
  assert(tm.includes(s3.name) && !tm.includes(`Game.assignTent('${s3.id}')`) && tm.includes('铺位已满'), 'T4h 帐篷满员仍展示全部角色但不可点击（V495）');
  assert(Game.dutyOf(s1.id)==='帐篷住宿', 'T4e dutyOf=帐篷住宿');
  Game.assignBed(s2.id);
  assert(!g.dormBeds.includes(s2.id), 'T4f 帐篷住宿者不能同时占寝室床位（一人一岗）');
  Game.unassignTent(s2.id);
  assert(g.tentBeds.length===1 && g.tentBeds[0]===s1.id, 'T4g 平民退房');

  // ===== T5 过夜结算（+35 独立于晚餐，与晚餐叠加）=====
  s1.stamina = 100; s1.maxStamina = 150; s1.hp = 100; s1.maxHp = 250;
  s2.stamina = 100; s2.maxStamina = 120; s2.hp = 100; s2.maxHp = 200;
  s3.stamina = 50;  s3.maxStamina = 120; s3.hp = 50;  s3.maxHp = 200; s3.injured = false;
  g.res.food = 0;
  g.tentLv = 2; g.tentBeds = [s1.id, s2.id];
  g.dormLv = 0; g.dormBeds = [];
  const r = Game.nextDay([s1.id, s3.id]);
  assert(!r.shortage, 'T5a 手动分配开饭');
  assert(s1.stamina===Game.effSt(s1) && s1.hp===185, 'T5b 军人 吃饱+住帐篷 = +85（⚡封顶装备后上限，❤️ 100+85=185）');
  assert(s2.stamina===Game.effSt(s2) && s2.hp===135, 'T5c 平民 没饭吃但住帐篷 = 独立+35⚡（⚡封顶）+35❤️');
  assert(s3.stamina===100 && s3.hp===100, 'T5d 平民 吃饱不住帐篷 = +50⚡+50❤️');
  assert(r.tent && r.tent.camped.length===2 && r.tent.amt===35, 'T5e 结算报告含帐篷 2 人 amt=35');
  const msg = Game.mealMsg(r);
  assert(msg.includes('露宿帐篷') && msg.includes(s1.name) && msg.includes(s2.name), 'T5f mealMsg 提示帐篷');

  // ===== T6 重伤自愈（帐篷睡满即愈）=====
  s2.injured = true; s2.hp = 170; s2.maxHp = 200;
  const r2 = Game.nextDay([]);
  assert(s2.injured===false && s2.hp===Math.min(Game.effHp(s2),205), 'T6a 重伤者 住帐篷回满自愈（没人吃饭也不影响帐篷恢复）');

  // ===== T7 旧档迁移 =====
  const oldSave = { v:1, ts:Date.now(), day:3, uid:5000, state:{ day:3, weather:'sunny', res:{gold:100,med:0,metal:0,food:10}, chars:[], seenMilestones:[], kitchenLv:1, kitchenChef:null, dormLv:1, dormBeds:[] } };
  Game.applySave(oldSave, 1);
  assert(Game.g.tentLv===0 && Array.isArray(Game.g.tentBeds), 'T7 旧档自动补 tentLv/tentBeds');

  // ===== T8 UI：营地卡 / 管理弹窗 / 职务页 / 百科 =====
  const g8 = Game.newGame(); Game.g = g8;
  UI.campSel = 'tent';
  UI.renderBuild();
  let bh = elems['build-page'].innerHTML;
  assert(bh.includes('搭建帐篷') && bh.includes('40💰 + 6🧵 + 10🪵 + 4⚙️'), 'T8a 未建卡显示建造按钮与金币+材料价');
  g8.res.gold = 500; g8.res.fabric = 20; g8.res.wood = 30; g8.res.metal = 20;
  Game.buildTent();
  UI.renderBuild();
  bh = elems['build-page'].innerHTML;
  assert(bh.includes('UI.openTentModal()') && bh.includes('⛺ 入住管理'), 'T8b 建成后显示「入住管理」弹窗入口');
  assert(bh.includes('升级到 Lv.2') && bh.includes('90💰 + 3🧵 + 5🪵 + 3⚙️'), 'T8c 升级按钮显示金币+缩放材料价');
  UI.openTentModal();
  let mh = elems['modal-body'].innerHTML;
  assert(mh.includes('帐篷') && mh.includes('铺位') && mh.includes('craft-pick'), 'T8d 弹窗渲染铺位与候选列表');
  assert(g8.chars.filter(c=>!c.dead).every(c=>mh.includes(c.name)), 'T8e 弹窗列表含全部存活成员');
  const pick1 = g8.chars.find(c=>!c.dead);
  Game.assignTent(pick1.id);
  UI.renderBuild();
  bh = elems['build-page'].innerHTML;
  assert(bh.includes('铺位 1/1') && bh.includes('⛺ 入住 1/1：'), 'T8f 面板显示铺位占用与入住人数/名单（V369）');
  UI.renderDuty();
  const dh = elems['duty-page'] ? elems['duty-page'].innerHTML : Object.values(elems).map(e=>e.innerHTML).join('');
  assert(dh.includes('帐篷') && dh.includes(pick1.name), 'T8g 职务页帐篷模块（建筑名标题+入住者chip）');
  UI.wikiTab='camp'; UI.openWiki();
  const wh = elems['wiki-content'].innerHTML;
  assert(wh.includes('⛺ 帐篷') && wh.includes('建造 40💰 + 6🧵 + 10🪵 + 4⚙️') && wh.includes('上限 Lv.6'), 'T8h 百科帐篷行（建造价/上限 Lv.6）');
  assert(wh.includes('寝室低价替代') && DATA.TENT.desc.includes('搭建帐篷分配铺位'), 'T8i 百科帐篷行改为简短要点（V410 不再整段堆 desc）');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error('TEST ERROR:', e.message); process.exit(1); });

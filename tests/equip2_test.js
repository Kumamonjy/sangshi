/* V56 装备实例化：升级（+20%/级、成本×级数、上限+5、身上可升）+ 分解（50% 向上取整、身上不可分解）+ 旧档迁移 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, Recruit, DATA, elems, html, store, REC, CC, FM, SB } = setup();
Game.g = Game.newGame(); Game.currentSlot = 1;
  { // V110 工坊当值：指派专属工匠（独立角色，避免污染既有体力断言）
    const sm = Game.createChar('civilian','工匠甲'); sm.stamina = 9999; sm.injured = false;
    Game.g.chars.push(sm); Game.g.workshopLv = Math.max(Game.g.workshopLv||0, 1);
    Game.assignWorkshop(sm.id);
  }
const g = Game.g;
const [s1, s2] = g.chars;

(() => {
  // T1 新档 bagInst 实例化（6 件 lv0）+ 计数投影一致
  assert(g.bagInst.length===6 && g.bagInst.every(e=>e.uid && e.lv===0), `T1 新档 6 件实例（实际 ${g.bagInst.length}）`);
  assert(g.bag.cloth===2 && g.bag.cshoes===2 && g.bag.stone===2, 'T1b 计数投影一致');

  // T2 制造产生新实例（独立 uid）
  g.workshopLv = 1;
  g.res.gold = CC('stick').gold + 100; g.res.wood = CC('stick').wood + 10;   // 预置随配方派生
  const n0 = g.bagInst.length;
  Game.craft('stick');
  assert(g.bagInst.length===n0+1 && Game.bagCount('stick')===1, 'T2 制造生成独立实例');
  const stick = g.bagInst[g.bagInst.length-1];

  // T3 升级：成本 = 基价 ×（当前级+1）× 0.35（V374），属性 +20%（期望值派生自 craftCost）
  g.res.gold = (CC('stick').gold + CC('stick',1).gold) * 3; g.res.wood = (CC('stick').wood + CC('stick',1).wood) * 3;
  const g30 = g.res.gold, w30 = g.res.wood;
  const stickE = DATA.EQUIPS.stick;
  const u2 = CC('stick', 1), u3 = CC('stick', 2);
  Game.upgradeEquip(stick.uid);          // +1（基价 × 1 × 0.35）
  assert(stick.lv===1 && g.bagInst.length===n0+1, `T3a 升级到 +1（${stick.lv}）`);
  assert(g.res.gold===g30-u2.gold && g.res.wood===w30-u2.wood, `T3b +1 成本 = craftCost 派生值（${g.res.gold}/${g.res.wood}）`);
  Game.upgradeEquip(stick.uid);          // +2（基价 × 2 × 0.35）
  assert(stick.lv===2 && g.res.gold===g30-u2.gold-u3.gold && g.res.wood===w30-u2.wood-u3.wood, `T3c +2 成本 = craftCost 派生值累计`);
  const baseStick = REC('stick').cost;
  assert(u2.gold===Math.ceil(baseStick.gold*0.35) && u2.wood===Math.ceil(baseStick.wood*0.35), 'T3f 升级价 = 基价 ×（当前级+1）× 0.35（向上取整）');
  // 属性系数：攻 +5 → +1 级 = round(5*1.2)=6
  const probe = { equip:{ weapon:{ uid:'x', id:'stick', lv:1 } }, maxHp:0, maxStamina:0, atk:0, def:0 };
  const st1 = Game.equipStats(probe);
  assert(st1.atk===6, `T3d +1 级属性 = 初始×1.2（atk ${st1.atk}=round(5×1.2)）`);
  probe.equip.weapon.lv = 5;
  const st5 = Game.equipStats(probe);
  assert(st5.atk===10, `T3e +5 级属性 = 初始×2（atk ${st5.atk}=round(5×2)）`);

  // T4 满级拦截
  stick.lv = 5;
  const goldBefore = g.res.gold;
  Game.upgradeEquip(stick.uid);
  assert(stick.lv===5 && g.res.gold===goldBefore, 'T4 +5 满级无法再升');
  stick.lv = 0;

  // T5 材料不足拦截
  g.res.wood = 0;
  const lvBefore = stick.lv;
  Game.upgradeEquip(stick.uid);
  assert(stick.lv===lvBefore, 'T5 材料不足无法升级');

  // T6 分解：返还 50% 向上取整，实例移除（期望值派生自 salvageBack）
  g.res.gold = 100; g.res.wood = 0;
  const cntBefore = g.bagInst.length;
  const sb = SB('stick');
  Game.salvageEquip(stick.uid);
  assert(g.bagInst.length===cntBefore-1 && Game.bagCount('stick')===0, 'T6a 分解移除实例+投影');
  assert(g.res.gold===100 && g.res.wood===sb.wood, `T6b 仅返材料、金币不变（金币 ${g.res.gold} / 木材 ${g.res.wood}）`);
  // T6c/d V362 石块特殊：固定只返还 1 金属，不返金币
  const stoneBack = SB('stone');
  assert(stoneBack && stoneBack.metal===1 && stoneBack.gold===undefined && Object.keys(stoneBack).length===1, 'T6c 石块分解返还仅 1⚙️');
  g.res.gold = 50; g.res.metal = 0;
  const stoneInst = { uid:'testsalvstone', id:'stone', lv:0 };
  g.bagInst.push(stoneInst);
  Game.salvageEquip(stoneInst.uid);
  assert(g.res.gold===50 && g.res.metal===1, 'T6d 石块分解：金币不变、金属 +1');
  // T6e-g V362 医院/实验室生产道具：按生产材料 50% 返还，不返金币
  const antidoteBack = SB('antidote');
  assert(antidoteBack && antidoteBack.med===3 && antidoteBack.metal===1 && antidoteBack.gold===undefined, 'T6e 解毒针返还 3💊+1⚙️，不返金币（V365 6💊/2⚙️ 的一半）');
  const bandageBack = SB('bandage');
  assert(bandageBack && bandageBack.med===2 && bandageBack.fabric===1 && bandageBack.gold===undefined, 'T6f 绷带返还 2💊+1🧵（V365 3💊/2🧵 的一半，向上取整）');
  const firstaidBack = SB('firstaid');
  assert(firstaidBack && firstaidBack.med===6 && firstaidBack.gold===undefined, 'T6g 急救丸返还 6💊（V498 12💊 的一半）');
  // T6h/i V363 返还全部由函数按 DATA.SALVAGE 动态计算，不再写死单件清单
  const S = DATA.SALVAGE;
  assert(S && S.rate===0.5 && S.exclude.includes('gold') && S.base.stone.metal===2, 'T6h 分解配置：50% / 排除金币 / 石块基准 2⚙️');
  const expectBack = id => {
    const c = Game.salvageCostOf(id);
    if (!c) return null;
    return Object.fromEntries(Object.entries(c).filter(([k,v])=>!S.exclude.includes(k)&&v>0).map(([k,v])=>[k, Math.max(1, Math.ceil(v*S.rate))]));
  };
  ['stone','stick','dagger','compoundbow','antidote','bandage','painkiller','firstaid','bread'].forEach(id=>{
    assert(JSON.stringify(SB(id))===JSON.stringify(expectBack(id)), `T6i ${id} 返还 = 函数派生值`);
  });

  // T7 穿戴实例：穿上后离开背包、卸下放回、lv 跟随
  const clothInst = g.bagInst.find(e=>e.id==='cloth');
  clothInst.lv = 3;
  Game.equipChar(s1.id, 'armor', clothInst.uid);
  assert(Game.bagCount('cloth')===1 && typeof s1.equip.armor==='object' && s1.equip.armor.lv===3, 'T7a 穿上后实例离开背包、lv 保留');
  const hpLv3 = Game.effHp(s1);          // 布衣 hp+25 → +3 级 round(25*1.6)=40
  assert(hpLv3===s1.maxHp+70, `T7b +3 布衣生命加成 = round(40×1.75)=70（+${hpLv3-s1.maxHp}）`);
  Game.equipChar(s1.id, 'armor', null);
  assert(Game.bagCount('cloth')===2, 'T7c 卸下放回背包');
  const backInst = g.bagInst.find(e=>e.id==='cloth' && e.lv===3);
  assert(backInst && backInst.uid===clothInst.uid, 'T7d 卸下实例 uid/lv 保持');

  // T8 身上穿戴的装备可直接升级（升级弹窗含身上件）
  Game.equipChar(s1.id, 'armor', backInst.uid);
  g.res.gold = 500; g.res.fabric = 100;
  const g0 = g.res.gold;
  const wearRef = s1.equip.armor;                       // 穿戴槽对象引用（bagInst 中为另一实例对象）
  const uC = CC('cloth', 4);                            // 布衣 +3→+4（基价×4×0.35）
  Game.upgradeEquip(wearRef.uid);
  assert(wearRef.lv===4, `T8a 身上件升级（${wearRef.lv}）`);
  assert(g.res.gold===g0-uC.gold && g.res.fabric===100-uC.fabric, 'T8b 布衣 +4 成本 = craftCost 派生值');
  assert(s1.equip.armor.lv===4, 'T8c 穿戴槽同步');
  Game.equipChar(s1.id, 'armor', null);

  // T9 穿戴中不能分解
  const armInst = g.bagInst.find(e=>e.id==='cloth');
  Game.equipChar(s2.id, 'armor', armInst.uid);
  const cnt9 = g.bagInst.length;
  const gold9 = g.res.gold;
  Game.salvageEquip(armInst.uid);
  assert(g.bagInst.length===cnt9 && g.res.gold===gold9, 'T9 穿戴中不可分解');

  // T10 旧档迁移：计数 bag → 实例、equip 字符串 → 对象、投影重建
  const oldSave = { bag:{ stick:3, cloth:1 }, bagInst:[], chars:[ Object.assign({}, Game.createChar('soldier','旧人'), { equip:{ weapon:'stick', armor:null } }) ] };
  const gg = oldSave;
  // 直接走迁移逻辑（模拟 applySave 的装备段）
  gg.bagInst = gg.bagInst || [];
  if (gg.bagInst.length===0) Object.entries(gg.bag).forEach(([id,n])=>{ if (DATA.EQUIPS[id]) for(let i=0;i<n;i++) gg.bagInst.push({ uid:Game.newUid(), id, lv:0 }); });
  gg.bag = {}; gg.bagInst.forEach(e=>{ gg.bag[e.id]=(gg.bag[e.id]||0)+1; });
  gg.chars.forEach(c=>{ Object.entries(c.equip||{}).forEach(([slot,v])=>{ if (typeof v==='string') c.equip[slot] = { uid:Game.newUid(), id:v, lv:0 }; }); });
  assert(gg.bagInst.length===4 && gg.bag.stick===3, 'T10a 旧计数迁移为 4 件实例');
  assert(typeof gg.chars[0].equip.weapon==='object' && gg.chars[0].equip.weapon.id==='stick' && gg.chars[0].equip.weapon.lv===0, 'T10b 穿戴槽对象化');
  const probe2 = { equip:{ weapon: gg.chars[0].equip.weapon }, maxHp:0, maxStamina:0, atk:0, def:0 };
  assert(Game.equipStats(probe2).atk===5, 'T10c 迁移后 +0 级属性正常');
  // T10d 旧档把消耗品（石块）穿在武器槽：不再崩溃，按 0 属性处理
  assert(Game.equipStats({ equip:{ weapon:{ uid:'x', id:'stone', lv:0 } } }).atk===0, 'T10d 消耗品误入武器槽时安全降级');

  // T11 UI 弹窗渲染
  UI.openUpgradeModal();
  const upHtml = elems['modal-body'] ? elems['modal-body'].innerHTML : '';
  assert(upHtml.includes('升级装备') && upHtml.includes('背包'), 'T11a 升级弹窗渲染（背包/身上标注）');
  UI.openSalvageModal();
  const svHtml = elems['modal-body'] ? elems['modal-body'].innerHTML : '';
  assert(svHtml.includes('分解装备') && svHtml.includes('返还'), 'T11b 分解弹窗渲染');
  // T11c V372 相同装备/道具合并为一行并显示数量
  const bagBak = g.bagInst.slice();
  g.bagInst = [
    { uid:'svb1', id:'bandage', lv:0 }, { uid:'svb2', id:'bandage', lv:1 }, { uid:'svb3', id:'bandage', lv:0 },
    { uid:'sva1', id:'antidote', lv:0 },
  ];
  UI.openSalvageModal();
  const mergeHtml = elems['modal-body'].innerHTML;
  assert(mergeHtml.includes("Game.salvageEquip('svb1')") && !mergeHtml.includes('svb2') && mergeHtml.includes('×3'), 'T11e 同种道具合并为一行并显示数量 ×3');
  assert(mergeHtml.includes('解毒针') && mergeHtml.includes('×1'), 'T11f 单件同样显示 ×1');
  g.bagInst = bagBak;
  UI.openCraftModal();
  assert((elems['modal-body'] ? elems['modal-body'].innerHTML : '').includes('打造装备'), 'T11c 打造弹窗渲染');

  // T12 工坊卡三按钮 + 内容不再铺开
  UI.campSel='workshop';
  UI.renderBuild();
  const bh = elems['build-page'].innerHTML;
  assert(bh.includes('openCraftModal') && bh.includes('openUpgradeModal') && bh.includes('openSalvageModal'), 'T12a 工坊卡三功能按钮');
  assert(!bh.includes('成本：'), 'T12b 工坊卡不再铺开装备列表');

  console.log('--- done ---');
  process.exit(0);
})();

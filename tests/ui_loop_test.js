/* V395 主循环与战斗界面优化：首页状态条 / 过夜预览 / 探险筛选与通关记录 / 结束行动提示 / 伤害预览 / 地形速查 */
const { setup, assert } = require('./_helper.js');
const { Game, Battle, UI, DATA, elems, html } = setup();

function mkB(units, opt) {
  Battle.b = Object.assign({ units, selected:null, pendingSkill:null,
    terrain:Array.from({length:Battle.ROWS},()=>Array.from({length:Battle.COLS},()=>'plain')),
    moveSet:null, targetSet:null, mode:null, turn:1, phase:'player', weather:'sunny',
    stats:{}, log:[], logEl:null, loot:{gold:0,med:0,metal:0,food:0,fabric:0,wood:0},
    ruins:{}, over:false, subtitleT:null, zLevel:1, speed:1, zone:DATA.ZONES[0], doubledReward:false }, opt||{});
  return Battle.b;
}

(async () => {
  Game.g = Game.newGame(); Game.currentSlot = 1;
  const g = Game.g;
  const c1 = Game.createChar('soldier','战士甲',false); g.chars.push(c1);
  const c2 = Game.createChar('hunter','猎手乙',false); g.chars.push(c2);
  c2.stamina = 5;

  // ===== T1 首页今日状态条 =====
  g.visitors = { day:1, merchant:{}, wanderer:null };
  UI.renderHome();
  const hs = elems['home-status'].innerHTML;
  assert(!hs.includes('🌊 尸潮 D-') && !hs.includes('今晚尸潮'), 'T1a 状态条不再显示尸潮倒计时（V398 移除）');
  assert(/🍞 晚餐 \d+\/\d+/.test(hs), 'T1b 状态条含晚餐供需');
  assert(hs.includes('🧍 可出战'), 'T1c 状态条含可出战人数');
  assert(hs.includes('💬 访客 1'), 'T1d 有访客时显示访客 chip');
  assert(hs.includes('⚡ 体力不足 1'), `T1e 体力<15 时提示（实际：${hs}）`);
  assert(hs.includes('onclick="UI.openVisitors()"'), 'T1f 访客 chip 可点击进入访客面板');

  // ===== T2 过夜预览 =====
  UI.confirmRest();
  const mb = elems['modal-body'].innerHTML;
  assert(mb.includes('过夜确认') && mb.includes('确认过夜'), 'T2a 过夜前弹出预览确认');
  assert(/晚餐\s*需\s*\d+\s*份\s*·\s*可用\s*\d+\s*份/.test(mb.replace(/<[^>]+>/g,'')), 'T2b 预览显示晚餐需求与可用份数');
  /* V400 标签列不被长说明挤压（否则「恢复」会逐字竖排）；V401 限定在弹窗内，避免影响背包列表换行 */
  const lootCss = html.slice(html.indexOf('.loot-line {'), html.indexOf('.loot-line b'));
  assert(/\.modal \.loot-line > span \{[^}]*flex:0 0 auto[^}]*white-space:nowrap/.test(lootCss), 'T2b2 预览行标签固定宽度单行，不竖排');
  assert(mb.includes('今日已探索') && mb.includes('第 2 天'), 'T2c 预览说明推进到第 2 天');
  assert(elems['modal-mask'].classList.contains('show'), 'T2d 弹窗已打开');
  const day0 = g.day;
  UI.doRest();
  assert(g.day === day0+1, `T2e 确认后过夜推进一天（${day0}→${g.day}）`);

  // ===== T3 探险星级筛选 =====
  g.zoneClears = { market: 3 };
  UI.zoneFilter = 0; UI.openZones();
  let zl = elems['zone-list'].innerHTML;
  assert(zl.includes('zf-chip') && zl.includes('全部'), 'T3a 探险页有星级筛选 chip');
  assert(zl.split('zone-card').length-1 === DATA.ZONES.length, `T3b 默认显示全部 ${DATA.ZONES.length} 张地图`);
  assert(zl.includes('✅ 已通关 ×3'), 'T3c 已通关区域显示 ✅ 次数');
  assert(zl.includes('🆕 未通关'), 'T3d 未通关区域有 🆕 标记');
  UI.setZoneFilter(4); UI.openZones();
  zl = elems['zone-list'].innerHTML;
  assert(zl.split('zone-card').length-1 === 1 && zl.includes('军事基地'), 'T3e 4★ 筛选只剩军事基地');
  UI.setZoneFilter(0);

  // ===== T4 结束行动按钮：未行动人数 =====
  const a1 = Battle.mkAlly(c1, 10, 5); const a2 = Battle.mkAlly(c2, 10, 6);
  a1.hasAttacked = true; a2.hasAttacked = false;
  const foe = Battle.mkZombie('walker', 1, 5, 1);
  mkB([a1,a2,foe], { selected:a1 });
  Battle.renderPanels();
  assert(elems['btn-end'].innerHTML.includes('结束行动') && elems['btn-end'].innerHTML.includes('end-cnt">1<'), `T4a 按钮以角标标出未行动人数（${elems['btn-end'].innerHTML}）`);
  assert(elems['btn-end'].classList.contains('has-idle'), 'T4b 有未行动时高亮');
  a2.hasAttacked = true;
  Battle.renderPanels();
  assert(elems['btn-end'].innerHTML === '结束行动' && !elems['btn-end'].classList.contains('has-idle'), 'T4c 全部行动后恢复普通样式');
  /* V399 底栏高度锁死：按钮文本再长也不折行（否则底栏变高会把地图挤得上移/下移） */
  const footCss = html.slice(html.indexOf('.b-foot {'), html.indexOf('.b-foot .end-cnt'));
  assert(/\.b-foot \{[^}]*height:48px/.test(footCss) && /\.b-foot button \{[^}]*white-space:nowrap/.test(footCss), 'T4d 底栏固定高度 + 按钮单行（地图位置不随回合跳动）');

  // ===== T5 结束行动确认 =====
  a2.hasAttacked = false;
  Battle.askEndTurn();
  const em = elems['modal-body'].innerHTML;
  assert(em.includes('结束我方回合') && em.includes('猎手乙') && em.includes('确认结束'), 'T5a 未行动时先确认并列出角色');
  UI.closeModal();

  // ===== T6 伤害预览 =====
  const b = Battle.b;
  b.selected = a1; a1.hasAttacked = false;
  Battle.manhattan(a1, foe);   // 距离 9 → 超程
  Battle.selectUnit(foe);
  let info = elems['b-unitinfo'].innerHTML;
  assert(info.includes('超出射程'), 'T6a 超出射程时给出提示');
  foe.row = 10; foe.col = 5;   // 与 a1 相邻
  Battle.selectUnit(a1); Battle.selectUnit(foe);   // 模拟「先选我方，再点敌人」
  info = elems['b-unitinfo'].innerHTML;
  assert(info.includes('u-preview') && info.includes('预计') && info.includes('暴击率'), 'T6b 射程内显示预计伤害与暴击率');
  assert(info.includes('⚔️<b>'), 'T6c 属性行有紧凑伤害值');
  assert(b._peekAlly === a1, 'T6d 点敌人时保留我方单位用于预览');

  // ===== T7 地形速查 =====
  b.terrain[2][2] = 'water';
  b.mode = null; b.selected = null; b.phase = 'player'; b.over = false;
  await Battle.cellClick(2,2);
  assert(elems['toast'].textContent.includes('不可通行'), `T7a 点积水给出地形说明（${elems['toast'].textContent}）`);
  b.terrain[3][3] = 'barrel';
  await Battle.cellClick(3,3);
  assert(elems['toast'].textContent.includes('爆炸'), 'T7b 点油桶提示爆炸效果');

  // ===== T8 撤离文案 =====
  b.loot = { gold: 20, metal: 3 };
  Battle.confirmFlee();
  const fm = elems['modal-body'].innerHTML;
  assert(fm.includes('不消耗天数'), 'T8a 撤离说明明确不消耗天数');
  assert(!fm.includes('仍会消耗一天'), 'T8b 修正旧的「消耗一天」错误文案');
  assert(fm.includes('💰 10'), `T8c 显示减半后的实际所得（${fm.match(/当前可得：[^<]*/)}）`);
  UI.closeModal();

  // ===== T9 旧档补默认（applySave 内部会补齐缺失字段） =====
  assert(html.includes("if (!Game.g.zoneClears || typeof Game.g.zoneClears!=='object') Game.g.zoneClears = {}"), 'T9 旧存档加载时补出 zoneClears 默认值');

  console.log('--- done ---');
  process.exit(0);
})().catch(e=>{ console.error("TEST ERROR:", e.stack); process.exit(1); });

'use strict';
// ================= GIAO DIỆN =================
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let modalOpen = null;
function openModal(title, html, cls) {
  $('#mtitle').textContent = title; $('#mbody').innerHTML = html;
  $('#modal').className = 'show ' + (cls || ''); modalOpen = title; paused = true; hideTip(); sfx('ui');
}
function closeModal() { $('#modal').className = ''; modalOpen = null; paused = false; hideTip(); if (P) P.portalCd = Math.max(P.portalCd, 1.5); }
function isModal() { return !!modalOpen; }

// ---------- thông báo ----------
function toast(msg) {
  const d = document.createElement('div'); d.className = 'toast'; d.innerHTML = msg; $('#toasts').appendChild(d);
  setTimeout(() => d.classList.add('out'), 2600); setTimeout(() => d.remove(), 3200);
}
let bannerTimer = 0;
function banner(t, sub) {
  const b = $('#banner'); b.innerHTML = `<div class="bt">${esc(t)}</div><div class="bs">${esc(sub || '')}</div>`;
  b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  clearTimeout(bannerTimer); bannerTimer = setTimeout(() => b.classList.remove('show'), 3000);
}
function logMsg(msg, col) {
  const l = $('#log'), d = document.createElement('div'); d.innerHTML = msg; if (col) d.style.color = col;
  l.appendChild(d); while (l.children.length > 6) l.firstChild.remove();
  setTimeout(() => d.classList.add('old'), 6000);
}

// ---------- HUD ----------
function buildHUD() {
  const sb = $('#skillbar'); sb.innerHTML = '';
  const k = wt();
  const slots = [
    { id: 'atk', g: WEP[k].glyph, key: 'SPC', tip: `<b>Đánh thường</b> · ${WEP[k].n} (${WEP[k].el})<br>${WEP[k].desc}`, col: WEP[k].col },
    ...SKILLS[k].map((s, i) => ({ id: 's' + i, g: s.g, key: '' + (i + 1), tip: `<b>${s.n}</b> · ${s.mp} linh lực · hồi ${s.cd}s<br>${s.d}`, col: WEP[k].col })),
    { id: 'p0', img: iconURL('pill', '#e04848'), key: '4', tip: '<b>Hồi Huyết Đan</b><br>Hồi 35% sinh lực.' },
    { id: 'p1', img: iconURL('pill', '#4c82f0'), key: '5', tip: '<b>Hồi Linh Đan</b><br>Hồi 45% linh lực.' },
  ];
  for (const s of slots) {
    const d = document.createElement('div'); d.className = 'slot' + (s.id === 'atk' ? ' big' : ''); d.id = 'sl_' + s.id;
    d.innerHTML = (s.img ? `<img src="${s.img}">` : `<span class="gl" style="color:${s.col}">${s.g}</span>`) + `<i class="cdo"></i><span class="kb">${s.key}</span><span class="cnt"></span>`;
    d.dataset.tip = s.tip;
    const act = () => { if (s.id === 'atk') basicAttack(); else if (s.id[0] === 's') useSkill(+s.id[1]); else usePot(+s.id[1]); };
    if (s.id === 'atk') {
      d.addEventListener('pointerdown', e => { e.preventDefault(); JOY.atk = true; audio(); });
      const up = () => JOY.atk = false; d.addEventListener('pointerup', up); d.addEventListener('pointerleave', up); d.addEventListener('pointercancel', up);
    } else d.addEventListener('pointerdown', e => { e.preventDefault(); audio(); act(); });
    sb.appendChild(d);
  }
  bindTips(sb);
  drawPortrait();
}
// ===== CHÂN DUNG GHÉP (assets/portrait.webp, tools/build_portrait.py) =====
// lớp: đạo bào → tóc → mũ → binh khí. Bào/mũ theo hệ binh khí; phẩm (phàm/linh/tiên) theo cảnh giới của món đồ.
const PIMG = new Image(); PIMG.src = 'assets/portrait.webp';
PIMG.onload = () => { if (S && $('#pf')) drawPortrait(); if ($('#lookpv')) drawLookPreview(); };
const HAIRS = 11, LOOK0 = { g: 'm', h: 13 };
const EL_KEY = { 'Kim': 'kim', 'Hỏa': 'hoa', 'Thủy': 'thuy', 'Mộc': 'moc', 'Thổ': 'tho' };
const tierKey = r => r >= 4 ? 'tien' : r >= 2 ? 'linh' : 'pham';
function lookParts(look, L, eq, wk) {
  const g = look.g, el = EL_KEY[WEP[wk].el], r = realmOf(L), a = eq.armor, w = eq.weapon;
  const ps = [a ? `${g}_outfit_robe_${tierKey(realmOf(a.L))}_${el}` : `${g}_outfit_rag_robe`, `${g}_hair_${look.h}`];
  if (r >= 2) ps.push(`${g}_hat_quan_${tierKey(r)}_${el}`);
  if (w) ps.push(`${g}_weapon_${w.wt}_${tierKey(realmOf(w.L))}`);
  return ps;
}
const myParts = () => lookParts(S.look || LOOK0, S.L, S.eq, wt());
// màu nhân vật trên bản đồ lấy từ chân dung: áo = màu chủ đạo đạo bào, tóc = màu chủ đạo kiểu tóc
let LOOKCOL = null;
function lookColors() {
  const ps = myParts(), C = PORTRAIT.c || {}, look = S.look || LOOK0, tier = ps[0].includes('_tien_') ? 2 : ps[0].includes('_linh_') ? 1 : 0;
  return { robe: C[ps[0]] || ROBES[0], hair: C[ps[1]] || '#2a1d1a', trim: ['#8a5a30', '#e8c040', '#ffe28a'][tier], fem: look.g === 'f', hat: realmOf(S.L) >= 2 ? 'crown' : '' };
}
const _pcache = {};
function lookCanvas(ps) {
  const k = ps.join('|'); if (_pcache[k]) return _pcache[k];
  if (!PIMG.naturalWidth) return null;
  const c = document.createElement('canvas'); c.width = PORTRAIT.W; c.height = PORTRAIT.H; const g = c.getContext('2d');
  for (const n of ps) { const p = PORTRAIT.p[n]; if (p) g.drawImage(PIMG, p[0], p[1], p[2], p[3], p[4], p[5], p[2], p[3]); }
  return _pcache[k] = c;
}
function drawFull(c, ps) { const g = c.getContext('2d'), im = lookCanvas(ps); g.clearRect(0, 0, c.width, c.height); if (im) g.drawImage(im, 0, 0); return !!im; }
function drawPortrait() {
  const c = $('#pf'), g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.clearRect(0, 0, c.width, c.height);
  const im = lookCanvas(myParts());
  if (im) { g.drawImage(im, 48, 16, 64, 70, 0, 0, c.width, c.height); return; }
  const r = Math.min(5, realmOf(S.L));
  g.drawImage(humanSprite('down', 0, ROBES[r], '#e8c040', '#2a1d1a', { hat: r >= 4 ? 'crown' : '' }), 2, 0, 12, 13, 0, 0, c.width, c.height);
}
// chọn ngoại hình (tạo nhân vật + bảng nhân vật)
function lookPickerHTML(look) {
  return `<div class="lookopt"><div class="seg">${[['m', 'Nam'], ['f', 'Nữ']].map(([k, n]) => `<button class="${look.g === k ? 'on' : ''}" onclick="setLook('g','${k}')">${n}</button>`).join('')}</div>
  <div class="hairsel"><button onclick="setLook('h',-1)">‹</button><span>Kiểu tóc ${look.h - 9}/${HAIRS}</span><button onclick="setLook('h',1)">›</button></div></div>`;
}
let chosenLook = { ...LOOK0 };
function setLook(k, v) {
  const inGame = mode === 'play' && S, look = inGame ? (S.look = S.look || { ...LOOK0 }) : chosenLook;
  if (k === 'g') look.g = v; else look.h = 10 + ((look.h - 10 + v + HAIRS) % HAIRS);
  sfx('ui');
  if (inGame) { save(); drawPortrait(); lastHud.pk = myParts().join('|'); LOOKCOL = lookColors(); openChar(); } else drawLookPreview();
}
function drawLookPreview() {
  const c = $('#lookpv'); if (!c) return;
  drawFull(c, lookParts(chosenLook, 0, { armor: { L: 0 }, weapon: { wt: chosenWep, L: 0 } }, chosenWep));
  $('#lookbox').innerHTML = lookPickerHTML(chosenLook);
}
let lastHud = {};
function updateHUDFast() {
  const hpR = S.hp / STAT.hp, mpR = S.mp / STAT.mp, need = needExp(S.L), xpR = Math.min(1, S.exp / need);
  $('#hpb').style.width = (hpR * 100) + '%'; $('#mpb').style.width = (mpR * 100) + '%'; $('#xpb').style.width = (xpR * 100) + '%';
  const k = wt();
  for (let i = 0; i < 3; i++) {
    const el = $('#sl_s' + i); if (!el) continue; const sk = SKILLS[k][i];
    const cdq = P.cds[i] / sk.cd; el.querySelector('.cdo').style.height = (cdq * 100) + '%';
    el.classList.toggle('lock', i === 2 && S.L < 4); el.classList.toggle('nomp', S.mp < sk.mp);
    el.querySelector('.cnt').textContent = P.cds[i] > 0 ? P.cds[i].toFixed(P.cds[i] < 1 ? 1 : 0) : '';
  }
  const a = $('#sl_atk'); if (a) a.querySelector('.cdo').style.height = (Math.max(0, P.atkCd) / WEP[k].cd * 100) + '%';
  for (let i = 0; i < 2; i++) { const el = $('#sl_p' + i); if (!el) continue; el.querySelector('.cdo').style.height = (Math.max(0, P.potCd[i]) / 1.2 * 100) + '%'; el.querySelector('.cnt').textContent = S.items[i ? 'mp' : 'hp'] || 0; }
}
function updateHUD() {
  const need = needExp(S.L);
  setTxt('#pname', S.name); setTxt('#prealm', realmName(S.L));
  setTxt('#hpt', `${fmt(S.hp)} / ${fmt(STAT.hp)}`); setTxt('#mpt', `${fmt(S.mp)} / ${fmt(STAT.mp)}`);
  setTxt('#xpt', S.L >= 20 ? `Tiên lực ${fmt(S.exp)} / ${fmt(need)}` : `Tu vi ${fmt(S.exp)} / ${fmt(need)} (${(Math.min(1, S.exp / need) * 100).toFixed(1)}%)`);
  setTxt('#zname', Z.D.n); setTxt('#stone', fmt(S.stone));
  setTxt('#cp', 'Chiến lực ' + fmt(power()));
  const r = realmOf(S.L);
  if (lastHud.r !== r || lastHud.w !== wt()) { lastHud.r = r; lastHud.w = wt(); buildHUD(); }
  const pk = myParts().join('|'); if (lastHud.pk !== pk) { lastHud.pk = pk; LOOKCOL = lookColors(); drawPortrait(); }
  $('#breakbtn').classList.toggle('show', canBreak() && !TRIB);
  $('#btn_auto').classList.toggle('on', !!S.auto);
  $('#btn_med').classList.toggle('on', !!P.med);
  $('#btn_music').classList.toggle('off', !S.set.music);
  // nhiệm vụ
  const q = QUESTS[S.quest.i];
  if (q) { const pr = questProgress(q); setHTML('#quest', `<div class="qt">【Chủ tuyến】${esc(q.t)}</div><div class="qd">${esc(q.d)}</div><div class="qp">${pr}</div>`); }
  else setHTML('#quest', `<div class="qt">【Chủ tuyến】Đại đạo vô tận</div><div class="qd">Đã hoàn thành mọi nhiệm vụ. Tiếp tục tu luyện để tăng tiên lực!</div>`);
  // tương tác
  const npc = nearNPC();
  const ib = $('#interact'); ib.classList.toggle('show', !!npc); if (npc) setTxt('#interact', `Nói chuyện với ${npc.n} (F)`);
  // thanh máu boss
  const boss = EN.find(e => e.boss && !e.dead && (e.state === 'chase' || e.tamma) && dist(e, P) < 320);
  const bb = $('#bossbar');
  if (boss) { bb.classList.add('show'); setTxt('#bossn', `${boss.def.n} · ${realmName(boss.L)}`); $('#bossf').style.width = (boss.hp / boss.maxhp * 100) + '%'; setTxt('#bosst', `${fmt(boss.hp)} / ${fmt(boss.maxhp)}`); }
  else bb.classList.remove('show');
  drawMini();
}
const _txt = {};
function setTxt(sel, t) { if (_txt[sel] === t) return; _txt[sel] = t; $(sel).textContent = t; }
function setHTML(sel, t) { if (_txt[sel] === t) return; _txt[sel] = t; $(sel).innerHTML = t; }
function power() { return Math.round(STAT.atk * 2.2 + STAT.hp * 0.25 + STAT.def * 3 + STAT.crit * 400 * (1 + S.L * 0.2)); }
function drawMini() {
  const c = $('#mini'), g = c.getContext('2d'), W = c.width, H = c.height;
  g.imageSmoothingEnabled = false; g.fillStyle = '#0a0a14'; g.fillRect(0, 0, W, H);
  const s = Math.min(W / Z.W, H / Z.H), ox = (W - Z.W * s) / 2, oy = (H - Z.H * s) / 2;
  g.globalAlpha = 0.9; g.drawImage(Z.mini, ox, oy, Z.W * s, Z.H * s); g.globalAlpha = 1;
  const pt = (x, y, col, r) => { g.fillStyle = col; g.fillRect(ox + x / TS * s - r / 2, oy + y / TS * s - r / 2, r, r); };
  for (const p of Z.portals) pt(p.x, p.y, '#7ff4ff', 4);
  for (const n of Z.npcs) pt(n.x, n.y, '#ffd040', 4);
  for (const e of EN) if (!e.dead) pt(e.x, e.y, e.boss ? '#ff40ff' : '#ff4040', e.boss ? 5 : 2);
  pt(P.x, P.y, '#ffffff', 4);
  if (Z.bossPos && !EN.some(e => e.boss && !e.dead)) { g.strokeStyle = '#aa60aa'; g.strokeRect(ox + Z.bossPos.x / TS * s - 3, oy + Z.bossPos.y / TS * s - 3, 6, 6); }
}
function nearNPC() { if (!Z) return null; for (const n of Z.npcs) if (Math.hypot(P.x - n.x, P.y - n.y) < 30) return n; return null; }

// ---------- tooltip ----------
function bindTips(root) {
  root.querySelectorAll('[data-tip]').forEach(el => {
    el.addEventListener('mouseenter', e => showTip(el.dataset.tip, el));
    el.addEventListener('mouseleave', hideTip);
  });
}
function showTip(html, el) {
  const t = $('#tip'); t.innerHTML = html; t.className = 'show';
  const r = el.getBoundingClientRect(); const tw = t.offsetWidth, th = t.offsetHeight;
  let x = r.left + r.width / 2 - tw / 2, y = r.top - th - 8; if (y < 4) y = r.bottom + 8;
  t.style.left = clamp(x, 4, innerWidth - tw - 4) + 'px'; t.style.top = y + 'px';
}
function hideTip() { $('#tip').className = ''; }

// ================= NHIỆM VỤ =================
function questProgress(q) {
  if (q.k === 'kill') return `Tiến độ: ${Math.min(S.quest.p, q.n)}/${q.n}`;
  if (q.k === 'item') return `Có: ${Math.min(S.items[q.v] || 0, q.n)}/${q.n}`;
  if (q.k === 'level') return `Hiện tại: ${realmName(S.L)}`;
  if (q.k === 'med') return `Đả tọa: ${Math.min(S.quest.p, q.n)}/${q.n} giây`;
  if (q.k === 'zone') return 'Đi tới: ' + ZONES[q.v].n;
  return '';
}
function questEvent(kind, v) {
  const q = QUESTS[S.quest.i]; if (!q) return;
  if (q.k === 'kill' && kind === 'kill' && q.v === v) S.quest.p++;
  if (q.k === 'med' && kind === 'med') S.quest.p++;
  if (q.k === 'zone' && kind === 'zone' && q.v === v) S.quest.p = q.n;
  questCheck();
}
function questCheck() {
  if (!S) return;
  for (let guard = 0; guard < 5; guard++) {
    const q = QUESTS[S.quest.i]; if (!q) return;
    let done = false;
    if (q.k === 'kill' || q.k === 'med' || q.k === 'zone') done = S.quest.p >= q.n;
    else if (q.k === 'item') done = (S.items[q.v] || 0) >= q.n;
    else if (q.k === 'level') done = S.L >= q.n;
    if (!done) return;
    const rw = q.rw, parts = [];
    if (rw.stone) { S.stone += rw.stone; parts.push(fmt(rw.stone) + ' linh thạch'); }
    if (rw.items) for (const id in rw.items) { S.items[id] = (S.items[id] || 0) + rw.items[id]; parts.push(`${ITEM[id].n} ×${rw.items[id]}`); }
    if (rw.gear) { const it = genItem(pick(SLOTS), S.L, rw.gear, wt()); if (S.gear.length < 40) S.gear.push(it); else S.stone += itemSell(it); parts.push(`<span style="color:${RAR[it.rar].c}">${it.name}</span>`); }
    toast(`✔ Hoàn thành <b>${esc(q.t)}</b><br><small>Thưởng: ${parts.join(', ')}</small>`); sfx('level');
    S.quest.i++; S.quest.p = 0;
    const nq = QUESTS[S.quest.i];
    if (nq && nq.k === 'zone' && S.zone === nq.v) S.quest.p = nq.n;
  }
}

// ================= TÚI ĐỒ =================
let bagTab = 'gear', bagSel = null;
function statLines(it) {
  const k = 1 + 0.1 * it.plus, L = [];
  if (it.atk) L.push(['Công kích', Math.round(it.atk * k)]); if (it.hp) L.push(['Sinh lực', Math.round(it.hp * k)]); if (it.def) L.push(['Phòng ngự', Math.round(it.def * k)]);
  if (it.mp) L.push(['Linh lực', Math.round(it.mp * k)]); if (it.crit) L.push(['Bạo kích', (it.crit * 100).toFixed(1) + '%']); if (it.cdm) L.push(['Bạo thương', '+' + Math.round(it.cdm * 100) + '%']); if (it.vamp) L.push(['Hút máu', (it.vamp * 100).toFixed(1) + '%']);
  return L;
}
function itemCard(it, cmp) {
  const lines = statLines(it).map(([n, v]) => {
    let diff = '';
    if (cmp) { const o = statLines(cmp).find(x => x[0] === n); const a = parseFloat(v), b = o ? parseFloat(o[1]) : 0; if (a !== b) diff = ` <span class="${a > b ? 'up' : 'dn'}">${a > b ? '▲' : '▼'}${Math.abs(+(a - b).toFixed(1))}</span>`; }
    return `<div class="sl"><span>${n}</span><b>${v}${diff}</b></div>`;
  }).join('');
  return `<div class="icard" style="border-color:${RAR[it.rar].c}"><div class="in" style="color:${RAR[it.rar].c}">${esc(it.name)}${it.plus ? ' +' + it.plus : ''}</div>
  <div class="ir">${RAR[it.rar].n} · ${SLOT_N[it.slot]}${it.wt ? ' · ' + WEP[it.wt].n + ' hệ ' + WEP[it.wt].el : ''} · Phẩm cấp ${realmName(it.L)}</div>${lines}</div>`;
}
function openBag(tab) {
  if (tab) bagTab = tab;
  const g = S.gear.slice().sort((a, b) => b.rar - a.rar || b.L - a.L);
  let html = `<div class="tabs"><button class="${bagTab === 'gear' ? 'on' : ''}" onclick="openBag('gear')">Trang bị (${S.gear.length}/40)</button><button class="${bagTab === 'items' ? 'on' : ''}" onclick="openBag('items')">Vật phẩm</button><span class="money"><img src="${iconURL('stone', '#7ff0ff')}"> ${fmt(S.stone)}</span></div>`;
  if (bagTab === 'gear') {
    html += `<div class="bagwrap"><div class="grid">`;
    for (let i = 0; i < 40; i++) {
      const it = g[i];
      if (it) html += `<div class="cell ${bagSel === it.uid ? 'sel' : ''}" style="border-color:${RAR[it.rar].c}" onclick="selGear('${it.uid}')"><img src="${itemIcon(it)}">${it.plus ? `<span class="pl">+${it.plus}</span>` : ''}</div>`;
      else html += `<div class="cell empty"></div>`;
    }
    html += `</div><div class="detail">`;
    const it = S.gear.find(x => x.uid === bagSel);
    if (it) {
      const cur = S.eq[it.slot];
      html += itemCard(it, cur) + (cur ? `<div class="cmp">Đang dùng:</div>` + itemCard(cur) : '');
      html += `<div class="btns"><button class="pri" onclick="equipGear('${it.uid}')">Trang bị</button><button onclick="sellGear('${it.uid}')">Bán (${fmt(itemSell(it))})</button></div>`;
    } else html += `<div class="hint">Chọn một món để xem chi tiết.</div>`;
    html += `</div></div><div class="btns">Bán nhanh: <button onclick="sellBulk(0)">Phàm phẩm</button><button onclick="sellBulk(1)">≤ Linh phẩm</button><button onclick="sellBulk(2)">≤ Huyền phẩm</button><button onclick="autoEquip()">Trang bị tốt nhất</button></div>`;
  } else {
    const ids = Object.keys(ITEM).filter(id => S.items[id] > 0);
    html += `<div class="ilist">`;
    if (!ids.length) html += `<div class="hint">Túi trống.</div>`;
    for (const id of ids) {
      const d = ITEM[id];
      html += `<div class="irow"><img src="${iconURL(d.ic, d.c)}"><div class="iinfo"><b>${d.n}</b> ×${S.items[id]}<br><small>${d.d}</small></div><div class="ibtn">${d.use ? `<button class="pri" onclick="useItem('${id}')">Dùng</button>` : ''}${d.sell ? `<button onclick="sellItem('${id}',1)">Bán 1</button><button onclick="sellItem('${id}',${S.items[id]})">Bán hết</button>` : ''}</div></div>`;
    }
    html += `</div>`;
  }
  openModal('Hành Trang', html, 'wide');
}
function selGear(uid) { bagSel = uid; openBag(); }
function equipGear(uid) {
  const i = S.gear.findIndex(x => x.uid === uid); if (i < 0) return;
  const it = S.gear[i], old = S.eq[it.slot];
  S.gear.splice(i, 1); if (old) S.gear.push(old); S.eq[it.slot] = it;
  calcStats(); bagSel = null; toast(`Đã trang bị <b style="color:${RAR[it.rar].c}">${esc(it.name)}</b>`); openBag(); buildHUD(); save();
}
function gearScore(it) { const k = 1 + 0.1 * it.plus; return (it.atk || 0) * k * 2.2 + (it.hp || 0) * k * 0.25 + (it.def || 0) * k * 3 + (it.crit || 0) * 600 + (it.cdm || 0) * 200 + (it.mp || 0) * k * 0.2 + (it.vamp || 0) * 3000 * (it.atk || 0) / 100; }
function autoEquip() {
  let n = 0;
  for (const slot of SLOTS) {
    const cands = S.gear.filter(x => x.slot === slot && (slot !== 'weapon' || !S.eq.weapon || x.wt === S.eq.weapon.wt));
    for (const c of cands) { const cur = S.eq[slot]; if (!cur || gearScore(c) > gearScore(cur)) { S.gear.splice(S.gear.indexOf(c), 1); if (cur) S.gear.push(cur); S.eq[slot] = c; n++; } }
  }
  calcStats(); toast(n ? `Đã thay ${n} món tốt hơn (giữ nguyên dòng binh khí)` : 'Trang bị hiện tại đã tốt nhất'); openBag(); save();
}
function sellGear(uid) { const i = S.gear.findIndex(x => x.uid === uid); if (i < 0) return; const v = itemSell(S.gear[i]); S.stone += v; S.gear.splice(i, 1); bagSel = null; sfx('coin'); openBag(); }
function sellBulk(maxR) { let v = 0, n = 0; S.gear = S.gear.filter(it => { if (it.rar <= maxR && !it.plus) { v += itemSell(it); n++; return false; } return true; }); S.stone += v; if (n) { sfx('coin'); toast(`Đã bán ${n} món, nhận ${fmt(v)} linh thạch`); } openBag(); }
function sellItem(id, n) { n = Math.min(n, S.items[id] || 0); if (!n) return; const g = Math.max(1, Math.round(ITEM[id].sell * Math.pow(1.25, S.L))); S.items[id] -= n; S.stone += g * n; sfx('coin'); openBag('items'); }
function useItem(id) {
  if (!(S.items[id] > 0)) return;
  if (id === 'hp') { usePot(0); }
  else if (id === 'mp') { usePot(1); }
  else if (id === 'xp') { if (canBreak()) { toast('Tu vi đã viên mãn, cần đột phá trước.'); return; } S.items.xp--; addExp(needExp(S.L) * 0.3); fxLevelUp(false); }
  else if (id === 'egg') {
    if (S.pet && !confirm('Ấp trứng mới sẽ thay thế linh thú hiện tại. Tiếp tục?')) return;
    S.items.egg--; closeModal(); hatchPet(); return;
  }
  openBag('items');
}

// ================= NHÂN VẬT =================
function openChar() {
  const r = Math.min(5, realmOf(S.L));
  let eq = '';
  for (const s of SLOTS) {
    const it = S.eq[s];
    eq += it ? `<div class="eqs" style="border-color:${RAR[it.rar].c}" data-tip="${esc(itemCard(it))}" onclick="unequip('${s}')"><img src="${itemIcon(it)}"><div><b style="color:${RAR[it.rar].c}">${esc(it.name)}${it.plus ? ' +' + it.plus : ''}</b><br><small>${SLOT_N[s]} · bấm để tháo</small></div></div>`
      : `<div class="eqs empty"><div class="ph"></div><div><b>${SLOT_N[s]}</b><br><small>Trống</small></div></div>`;
  }
  const pet = S.pet ? PETS.find(p => p.k === S.pet.k) : null;
  const grades = S.grades.map(g => `${realmName(g.L).split(' ').slice(0, 2).join(' ')}: ${GN[g.g]} phẩm`).join(' · ');
  const st = [['Cảnh giới', realmName(S.L)], ['Chiến lực', fmt(power())], ['Sinh lực', fmt(STAT.hp)], ['Linh lực', fmt(STAT.mp)], ['Công kích', fmt(STAT.atk)], ['Phòng ngự', fmt(STAT.def)], ['Bạo kích', (STAT.crit * 100).toFixed(1) + '%'], ['Bạo thương', Math.round(STAT.cdm * 100) + '%'], ['Hút máu', (STAT.vamp * 100).toFixed(1) + '%'], ['Đạo cơ', '+' + Math.round(S.bonus * 100) + '% toàn thuộc tính'], ['Binh khí', `${WEP[wt()].n} · hệ ${WEP[wt()].el}`], ['Thời gian tu luyện', Math.floor(S.time / 3600) + 'h ' + Math.floor(S.time % 3600 / 60) + 'm']];
  const html = `<div class="char"><div class="cleft"><canvas id="cport" width="160" height="205"></canvas>${lookPickerHTML(S.look || LOOK0)}<div class="cn">${esc(S.name)}</div><div class="cr" style="color:${['#ddd', '#6fe0c8', '#ffd860', '#c090ff', '#ff8070', '#fff'][r]}">${realmName(S.L)}</div>
  <div class="eqlist">${eq}</div></div>
  <div class="cright"><div class="stats">${st.map(([a, b]) => `<div class="sl"><span>${a}</span><b>${b}</b></div>`).join('')}</div>
  ${grades ? `<div class="grades">Phẩm đột phá: ${grades}</div>` : ''}
  <div class="petbox">${pet ? `<b style="color:${RAR[S.pet.q].c}">${pet.n}</b> · ${RAR[S.pet.q].n}<br><small>${pet.d}</small>` : '<small>Chưa có linh thú. Hạ boss hoặc mua Linh Thú Đản ở Dược Sư để ấp.</small>'}</div>
  <div class="giftbox"><input id="giftin" placeholder="Mã quà tặng" maxlength="24" autocomplete="off"><button class="pri" onclick="redeem($('#giftin').value)">Nhận</button></div></div></div>`;
  openModal('Nhân Vật', html, 'wide');
  const c = $('#cport'), g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  if (!drawFull(c, myParts())) g.drawImage(humanSprite('down', 0, ROBES[r], '#e8c040', '#2a1d1a', { hat: r >= 4 ? 'crown' : '' }), 0, 0, 16, 22, 20, 18, 120, 165);
  bindTips($('#mbody'));
}
// ===== MÃ QUÀ =====
// TIENMAX: lên thẳng Chân Tiên (mở đủ 3 chiêu), đủ 4 món Thiên phẩm +15 và binh khí Thiên phẩm của cả 5 hệ để đổi chiêu
const GIFTS = {
  TIENMAX() {
    S.L = 20; S.exp = 0;
    S.grades = [4, 8, 12, 16, 20].map(L => ({ L, g: 9 }));
    const k = wt(), up = it => (it.plus = 15, it);
    for (const s of SLOTS) S.eq[s] = up(genItem(s, 20, 4, s === 'weapon' ? k : undefined));
    let n = 0;
    for (const w of WEP_KEYS) if (w !== k && !S.gear.some(it => it.slot === 'weapon' && it.wt === w && it.L >= 20 && it.rar >= 4)) {
      if (S.gear.length >= 40) break; S.gear.push(up(genItem('weapon', 20, 4, w))); n++;
    }
    return 'Phi thăng Chân Tiên · trang bị Thiên phẩm +15' + (n ? ` · ${n} binh khí khác trong túi` : '');
  },
};
function redeem(code) {
  const f = GIFTS[String(code || '').trim().toUpperCase()];
  if (!f) { toast('Mã quà không đúng.'); return; }
  const msg = f(); calcStats(); S.hp = STAT.hp; S.mp = STAT.mp;
  if (typeof LOOKCOL !== 'undefined') LOOKCOL = lookColors();
  fxLevelUp(true); fxBreakRealm(realmOf(S.L)); sfx('level');
  save(); buildHUD(); updateHUD(); openChar(); toast(msg);
}
function unequip(slot) {
  if (S.gear.length >= 40) { toast('Túi đầy!'); return; }
  const it = S.eq[slot]; if (!it) return; S.eq[slot] = null; S.gear.push(it); calcStats(); hideTip(); openChar(); buildHUD();
}
function openQuest() {
  const q = QUESTS[S.quest.i];
  const done = QUESTS.slice(0, S.quest.i).map(x => `<div class="qdone">✔ ${esc(x.t)}</div>`).reverse().slice(0, 6).join('');
  const rw = q ? [q.rw.stone ? fmt(q.rw.stone) + ' linh thạch' : '', ...(q.rw.items ? Object.keys(q.rw.items).map(id => ITEM[id].n + ' ×' + q.rw.items[id]) : []), q.rw.gear ? 'Trang bị ' + RAR[q.rw.gear].n : ''].filter(Boolean).join(', ') : '';
  openModal('Nhiệm Vụ', q ? `<div class="qbig"><div class="qt">${esc(q.t)}</div><p>${esc(q.d)}</p><p class="qp">${questProgress(q)}</p><p>Thưởng: ${rw}</p></div>${done}` : '<p>Đạo hữu đã đi hết con đường chủ tuyến. Đại đạo vô tận, hãy tiếp tục tu luyện!</p>' + done);
}

// ================= NPC =================
function canCraft(r) { if (S.L < r.minL || S.stone < r.stone) return false; for (const id in r.need) if ((S.items[id] || 0) < r.need[id]) return false; return true; }
let npcTab = {};
function openNPC(id) {
  stopMed();
  if (id === 'duoc') return openDuoc();
  if (id === 'ren') return openRen();
  if (id === 'lao') return openLao();
}
const potPrice = () => 8 + 6 * S.L;
function openDuoc(tab) {
  tab = tab || npcTab.duoc || 'buy'; npcTab.duoc = tab;
  let html = `<div class="npchead"><img class="npcpic" src="assets/npc/duoc.png"><span>“Đan đạo chú trọng hỏa hầu. Thiếu một vị dược, đan thành phế đan.”</span></div><div class="tabs"><button class="${tab === 'buy' ? 'on' : ''}" onclick="openDuoc('buy')">Mua đan dược</button><button class="${tab === 'craft' ? 'on' : ''}" onclick="openDuoc('craft')">Luyện đan</button><span class="money"><img src="${iconURL('stone', '#7ff0ff')}"> ${fmt(S.stone)}</span></div>`;
  if (tab === 'buy') {
    const goods = [['hp', potPrice()], ['mp', potPrice()], ['egg', 300 * Math.pow(2.2, realmOf(S.L))]];
    html += `<div class="ilist">` + goods.map(([id, pr]) => { const d = ITEM[id]; pr = Math.round(pr); return `<div class="irow"><img src="${iconURL(d.ic, d.c)}"><div class="iinfo"><b>${d.n}</b> · đang có ${S.items[id] || 0}<br><small>${d.d}</small></div><div class="ibtn"><button onclick="buy('${id}',1,${pr})">×1 · ${fmt(pr)}</button>${id !== 'egg' ? `<button onclick="buy('${id}',10,${pr})">×10 · ${fmt(pr * 10)}</button>` : ''}</div></div>`; }).join('') + `</div>`;
  } else {
    html += `<div class="ilist">`;
    for (const r of RECIPES) {
      const d = ITEM[r.out], locked = S.L < r.minL;
      const mats = Object.keys(r.need).map(id => { const have = S.items[id] || 0, ok = have >= r.need[id]; return `<span class="mat ${ok ? 'ok' : 'no'}"><img src="${iconURL(ITEM[id].ic, ITEM[id].c)}">${ITEM[id].n} ${have}/${r.need[id]}</span>`; }).join('');
      html += `<div class="irow ${locked ? 'locked' : ''}"><img src="${iconURL(d.ic, d.c)}"><div class="iinfo"><b>${d.n}</b> · thành đan ${Math.round(r.rate * 100)}%<br><small>${d.d}</small><div class="mats">${mats}<span class="mat ${S.stone >= r.stone ? 'ok' : 'no'}"><img src="${iconURL('stone', '#7ff0ff')}">${fmt(r.stone)}</span></div></div><div class="ibtn">${locked ? `<small>Cần ${realmName(r.minL)}</small>` : `<button class="pri" ${canCraft(r) ? '' : 'disabled'} onclick="craft('${r.out}')">Luyện</button>`}</div></div>`;
    }
    html += `</div><div class="hint">Luyện hỏng sẽ mất dược liệu và linh thạch nhưng giữ lại nguyên liệu boss.</div>`;
  }
  openModal('Dược Sư Mộc Lan', html, 'wide');
}
function buy(id, n, pr) {
  const cost = Math.round(pr) * n; if (S.stone < cost) { toast('Không đủ linh thạch!'); return; }
  S.stone -= cost; addItem(id, n); sfx('coin'); openDuoc();
}
function craft(out) {
  const r = RECIPES.find(x => x.out === out); if (!r || !canCraft(r)) return;
  S.stone -= r.stone; const ok = Math.random() < r.rate;
  for (const id in r.need) if (ok || !id.startsWith('mat')) S.items[id] -= r.need[id];
  if (ok) { addItem(out, r.n); toast(`🔥 Đan thành! Nhận <b>${ITEM[out].n}</b>`); sfx('level'); }
  else { toast('💨 Phế đan... hỏa hầu chưa tới. Nguyên liệu boss được giữ lại.'); sfx('fail'); }
  save(); openDuoc('craft');
}
function shopOffers() {
  if (!S.shop || S.shop.L !== S.L) {
    const items = WEP_KEYS.map(k => genItem('weapon', S.L, 1, k)).concat(['armor', 'ring', 'amulet'].map(s => genItem(s, S.L, 1)));
    S.shop = { L: S.L, items };
  }
  return S.shop.items;
}
const buyPrice = it => Math.round(30 * gL(it.L) * (1 + it.rar));
function openRen(tab) {
  tab = tab || npcTab.ren || 'buy'; npcTab.ren = tab;
  let html = `<div class="npchead"><img class="npcpic" src="assets/npc/ren.png"><span>“Binh khí là tay chân của tu sĩ. Đổi binh khí là đổi cả lối đánh.”</span></div><div class="tabs"><button class="${tab === 'buy' ? 'on' : ''}" onclick="openRen('buy')">Mua trang bị</button><button class="${tab === 'up' ? 'on' : ''}" onclick="openRen('up')">Cường hóa</button><span class="money"><img src="${iconURL('stone', '#7ff0ff')}"> ${fmt(S.stone)}</span></div>`;
  if (tab === 'buy') {
    html += `<div class="ilist">` + shopOffers().map((it, i) => { const pr = buyPrice(it); return `<div class="irow" data-tip="${esc(itemCard(it, S.eq[it.slot]))}"><img src="${itemIcon(it)}"><div class="iinfo"><b style="color:${RAR[it.rar].c}">${esc(it.name)}</b><br><small>${SLOT_N[it.slot]}${it.wt ? ' · ' + WEP[it.wt].desc : ''} · ${statLines(it).map(x => x[0] + ' ' + x[1]).join(', ')}</small></div><div class="ibtn"><button onclick="buyGear(${i})">${fmt(pr)}</button></div></div>`; }).join('') + `</div>`;
  } else {
    html += `<div class="ilist">`;
    for (const s of SLOTS) {
      const it = S.eq[s]; if (!it) continue;
      const cost = upCost(it), ch = upChance(it), max = it.plus >= 15;
      html += `<div class="irow"><img src="${itemIcon(it)}"><div class="iinfo"><b style="color:${RAR[it.rar].c}">${esc(it.name)} +${it.plus}</b><br><small>${statLines(it).map(x => x[0] + ' ' + x[1]).join(', ')}</small><br><small>Mỗi cấp +10% chỉ số · tỉ lệ ${Math.round(ch * 100)}%</small></div><div class="ibtn">${max ? '<small>Đã tối đa</small>' : `<button class="pri" onclick="upgrade('${s}')">Cường hóa · ${fmt(cost)}</button>`}</div></div>`;
    }
    html += `</div><div class="hint">Cường hóa thất bại chỉ mất linh thạch, không giảm cấp.</div>`;
  }
  openModal('Thiết Thủ Lão Hàn', html, 'wide');
  bindTips($('#mbody'));
}
function buyGear(i) {
  const it = shopOffers()[i]; const pr = buyPrice(it);
  if (S.stone < pr) { toast('Không đủ linh thạch!'); return; } if (S.gear.length >= 40) { toast('Túi đầy!'); return; }
  S.stone -= pr; const copy = Object.assign({}, it, { uid: it.uid + '_' + Date.now() + '_' + Math.floor(Math.random() * 1e5) }); S.gear.push(copy);
  toast(`Đã mua <b style="color:${RAR[it.rar].c}">${esc(it.name)}</b> · vào Hành Trang để trang bị`); sfx('coin'); openRen('buy');
}
function upgrade(slot) {
  const it = S.eq[slot]; if (!it || it.plus >= 15) return;
  const cost = upCost(it); if (S.stone < cost) { toast('Không đủ linh thạch!'); return; }
  S.stone -= cost;
  if (Math.random() < upChance(it)) { it.plus++; toast(`⚒ Cường hóa thành công! ${esc(it.name)} +${it.plus}`); sfx('level'); calcStats(); }
  else { toast('Cường hóa thất bại...'); sfx('fail'); }
  save(); openRen('up');
}
function openLao() {
  const q = QUESTS[S.quest.i];
  const tips = [
    'Tu sĩ mới nhập đạo, hãy tới Mê Vụ Lâm qua Truyền Tống Trận giữa thôn. Linh thảo phát sáng hái được, yêu thú hạ được sẽ rơi linh thạch và Yêu Đan.',
    'Trúc Cơ rồi thì Xích Viêm Sơn đã mở. Đừng quên chiêu thứ ba của binh khí đã có thể thi triển.',
    'Kim Đan có chín phẩm. Độ kiếp càng ít bị sét đánh trúng, đan càng thượng phẩm, đạo cơ càng vững.',
    'Kết Anh phải vượt Tứ Cửu Thiên Kiếp rồi đối mặt Tâm Ma. Tâm ma mang chính binh khí của ngươi.',
    'Hóa Thần đã gần tiên đạo. Tinh Hà Huyễn Cảnh là nơi cuối cùng trước Phi Thăng.',
    'Chân Tiên rồi... tiên lộ vẫn còn dài vô tận.',
  ];
  const html = `<div class="npchead"><img class="npcpic" src="assets/npc/lao.png"><span>“${tips[Math.min(5, realmOf(S.L))]}”</span></div>
  ${q ? `<div class="qbig"><div class="qt">Chủ tuyến: ${esc(q.t)}</div><p>${esc(q.d)}</p><p class="qp">${questProgress(q)}</p></div>` : '<p>Ngươi đã hoàn thành mọi thử thách lão giao.</p>'}
  <div class="help"><b>Phím tắt</b>: WASD/mũi tên di chuyển · Space/J đánh · 1 2 3 chiêu thức · 4 5 đan dược · T đả tọa · H tự động săn · F nói chuyện · B hành trang · C nhân vật · N nhiệm vụ · V về thôn · M nhạc<br>
  <b>Tu luyện</b>: hạ yêu thú và đả tọa để tăng tu vi. Mỗi cảnh giới có 4 kỳ. Tới Viên mãn cần đan đột phá (luyện từ nguyên liệu boss) và phải vượt Thiên Kiếp.<br>
  <b>Ngũ hành</b>: Kiếm (Kim, gây Tê) · Đao (Hỏa, Thiêu đốt) · Trượng (Thủy, làm chậm) · Cung (Mộc, độc) · Quyền (Thổ, vỡ giáp). Đổi binh khí là đổi bộ chiêu.</div>`;
  openModal('Vân Hạc Chân Nhân', html, 'wide');
}
// bản đồ thế giới: Hạ Giới (đất liền) và Thượng Giới (đảo lơ lửng); tọa độ wm theo ảnh gốc
const WORLD = { ha: { n: 'Hạ Giới', src: 'assets/ui/world_ha.webp', W: 1536, H: 2016 }, thuong: { n: 'Thượng Giới', src: 'assets/ui/world_thuong.webp', W: 1552, H: 1168 } };
let worldTab = null;
function worldMapHTML(tab) {
  const M = WORLD[tab];
  let h = `<div class="wmleft"><div class="wmtabs">${Object.keys(WORLD).map(k => `<button class="${k === tab ? 'on' : ''}" onclick="worldTab='${k}';openTeleport()">${WORLD[k].n}</button>`).join('')}</div><div class="wmap"><img src="${M.src}" draggable="false">`;
  ZONES.forEach((z, i) => {
    if (!z.wm || z.wm[0] !== tab) return;
    const need = z.safe ? 0 : z.r * 4, ok = S.L >= need, here = Z.id === i;
    const act = ok && !here ? `onclick="closeModal();enterZone(${i})"` : '';
    h += `<div class="wmk ${ok ? '' : 'lock'} ${here ? 'here' : ''} ${z.wm[3] || ''}" style="left:${(z.wm[1] / M.W * 100).toFixed(2)}%;top:${(z.wm[2] / M.H * 100).toFixed(2)}%" ${act} title="${z.n}${ok ? '' : ' · cần ' + realmName(need)}"><i></i><span>${here ? '★ ' : ''}${z.n}${ok ? '' : ' 🔒'}</span></div>`;
  });
  return h + '</div></div>';
}
function openTeleport() {
  const cur = ZONES[Z.id].wm;
  if (!worldTab || !WORLD[worldTab]) worldTab = cur ? cur[0] : 'ha';
  let html = `<div class="npchead">Truyền Tống Trận nối tới các bí cảnh. Bấm địa danh trên bản đồ hoặc chọn trong danh sách. Cảnh giới chưa đủ thì trận pháp không khởi động.</div><div class="wmwrap">${worldMapHTML(worldTab)}<div class="ilist">`;
  ZONES.forEach((z, i) => {
    const need = z.safe ? 0 : z.r * 4, ok = S.L >= need, here = Z.id === i;
    html += `<div class="irow ${ok ? '' : 'locked'}"><img class="zimg" src="assets/ui/zone/${i}.png" alt=""><div class="iinfo"><b>${z.n}</b>${here ? ' · <i>đang ở đây</i>' : ''}<br><small>${z.safe ? (z.island ? 'Đảo tiên lơ lửng · linh khí dồi dào, đả tọa x2' : 'Thôn trang an toàn') : `Yêu thú ${REALMS[z.r]} · Boss: ${BOSS[z.boss].n} · Linh thảo: ${ITEM[z.herb].n}`}</small></div><div class="ibtn">${ok ? (here ? '' : `<button class="pri" onclick="closeModal();enterZone(${i})">Truyền tống</button>`) : `<small>Cần ${realmName(need)}</small>`}</div></div>`;
  });
  openModal('Truyền Tống Trận', html + '</div></div>', 'wide');
}

// ================= HỘP THOẠI ĐẶC BIỆT =================
function showBreak() {
  if (!canBreak()) return;
  const pid = breakPill(), r = realmOf(S.L), have = S.items[pid] || 0;
  const rec = RECIPES.find(x => x.out === pid);
  const target = S.L === 19 ? 'Chân Tiên (Phi Thăng)' : realmName(S.L + 1);
  let html = `<div class="brk"><div class="bt">${realmName(S.L)} → ${target}</div>
  <p>Cần: <b>${ITEM[pid].n}</b> (đang có ${have})</p>
  <p>Thiên kiếp: <b>${TRIB_NAME[r]}</b> · ${TRIB_BOLTS[r]} đạo thiên lôi${r >= 2 ? ' + Tâm Ma Kiếp' : ''}.</p>
  <p class="hint">Né các vòng sáng trên mặt đất. Bị sét đánh càng ít, phẩm chất đột phá càng cao (tăng đạo cơ vĩnh viễn). Thất bại sẽ mất đan và 40% tu vi.</p>`;
  if (have > 0) html += `<div class="btns"><button class="pri big" onclick="startTrib()">⚡ Bắt đầu độ kiếp</button><button onclick="closeModal()">Để sau</button></div>`;
  else html += `<p>Công thức tại Dược Sư Mộc Lan: ${Object.keys(rec.need).map(id => `${ITEM[id].n} ×${rec.need[id]} (có ${S.items[id] || 0})`).join(', ')}, ${fmt(rec.stone)} linh thạch.</p><p class="hint">${ITEM[rec.out === 'bp1' ? 'mat1' : 'mat' + rec.out[2]].n} rơi từ boss tại ${ZONES[r + 1].n}.</p><div class="btns"><button onclick="closeModal()">Đã hiểu</button></div>`;
  openModal('Đột Phá Cảnh Giới', html + '</div>');
}
function showDeath() {
  if (!P.dead || mode !== 'play') return;
  openModal('Trọng Thương', `<div class="brk"><div class="bt" style="color:#ff7070">Thân tử đạo tiêu?</div><p>Đạo hữu đã ngã xuống. Hồn phách được Truyền Tống Trận kéo về thôn, tu vi tổn hao 10%.</p><div class="btns"><button class="pri big" onclick="closeModal();revive()">Hồi sinh tại Vân Thủy Thôn</button></div></div>`, 'nox');
}
function showAscend() {
  openModal('Phi Thăng', `<div class="brk"><div class="bt" style="color:#fff4c0">☯ Bạch Nhật Phi Thăng ☯</div><p>Thiên môn rộng mở, tiên quang chiếu rọi. <b>${esc(S.name)}</b> từ phàm nhân đã trở thành <b>Chân Tiên</b>.</p>
  <p>Thời gian tu luyện: ${Math.floor(S.time / 3600)} giờ ${Math.floor(S.time % 3600 / 60)} phút · Yêu thú đã trảm: ${Object.values(S.kills).reduce((a, b) => a + b, 0)}</p><p class="hint">Từ nay mỗi lần đầy tiên lực sẽ tăng 2% toàn thuộc tính. Tiên lộ vô tận!</p><div class="btns"><button class="pri big" onclick="closeModal()">Tiếp tục con đường tiên</button></div></div>`);
}
function toggleMed() {
  if (P.med) { stopMed(); return; }
  if (P.combatT < 3) { logMsg('Đang chiến đấu, không thể đả tọa!', '#f88'); return; }
  if (P.dead || TRIB) return;
  P.med = true; S.auto = false; logMsg('Bắt đầu đả tọa · hấp thu linh khí', '#a0ffe0');
}
function toggleAuto() { if (Z.D.safe) { logMsg('Trong thôn không có yêu thú để săn.', '#fc8'); S.auto = false; return; } S.auto = !S.auto; stopMed(); logMsg(S.auto ? 'Bật tự động săn yêu (H)' : 'Tắt tự động săn yêu', '#cfe'); }
function recall() { if (Z.D.safe || P.dead || TRIB) return; if (P.combatT < 3) { logMsg('Đang chiến đấu, không thể về thôn!', '#f88'); return; } P.recall = 2.5; stopMed(); }

// ================= ĐIỀU KHIỂN =================
function onKey(k, e) {
  if (mode !== 'play') return;
  if (k === 'escape') { if (isModal() && modalOpen !== 'Trọng Thương') closeModal(); return; }
  const panels = { b: () => openBag(), c: openChar, n: openQuest };
  if (panels[k]) { if (isModal()) { const same = (k === 'b' && modalOpen === 'Hành Trang') || (k === 'c' && modalOpen === 'Nhân Vật') || (k === 'n' && modalOpen === 'Nhiệm Vụ'); if (modalOpen === 'Trọng Thương') return; closeModal(); if (same) return; } panels[k](); return; }
  if (isModal()) return;
  if (k === '1' || k === 'u') useSkill(0);
  else if (k === '2' || k === 'i') useSkill(1);
  else if (k === '3' || k === 'o') useSkill(2);
  else if (k === '4' || k === 'z') usePot(0);
  else if (k === '5' || k === 'x') usePot(1);
  else if (k === 't') toggleMed();
  else if (k === 'h') toggleAuto();
  else if (k === 'v') recall();
  else if (k === 'm') { S.set.music = S.set.music ? 0 : 1; logMsg(S.set.music ? 'Bật nhạc nền' : 'Tắt nhạc nền'); }
  else if (k === 'f' || k === 'e') { const n = nearNPC(); if (n) openNPC(n.id); }
}
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  const k = e.key.toLowerCase();
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
  if (!KEYS[k]) onKey(k, e);
  KEYS[k] = true; audio();
});
addEventListener('keyup', e => { KEYS[e.key.toLowerCase()] = false; });
addEventListener('blur', () => { for (const k in KEYS) KEYS[k] = false; JOY.on = false; JOY.atk = false; });
cv.addEventListener('mousedown', e => { if (e.button === 0 && mode === 'play' && !isTouch) KEYS['mouse'] = true; audio(); });
addEventListener('mouseup', () => KEYS['mouse'] = false);
// cần điều khiển cảm ứng
const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
let joyId = null, joyO = { x: 0, y: 0 };
cv.addEventListener('touchstart', e => {
  audio();
  for (const t of e.changedTouches) {
    if (joyId === null && t.clientX < innerWidth * 0.5) { joyId = t.identifier; joyO = { x: t.clientX, y: t.clientY }; JOY.on = true; JOY.x = JOY.y = 0; const j = $('#joy'); j.style.left = t.clientX + 'px'; j.style.top = t.clientY + 'px'; j.classList.add('show'); $('#knob').style.transform = 'translate(-50%,-50%)'; }
  }
  e.preventDefault();
}, { passive: false });
cv.addEventListener('touchmove', e => {
  for (const t of e.changedTouches) if (t.identifier === joyId) {
    let dx = t.clientX - joyO.x, dy = t.clientY - joyO.y; const l = Math.hypot(dx, dy), m = 50;
    if (l > m) { dx = dx / l * m; dy = dy / l * m; }
    JOY.x = dx / m; JOY.y = dy / m; $('#knob').style.transform = `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px))`;
  }
  e.preventDefault();
}, { passive: false });
const joyEnd = e => { for (const t of e.changedTouches) if (t.identifier === joyId) { joyId = null; JOY.on = false; JOY.x = JOY.y = 0; $('#joy').classList.remove('show'); } };
cv.addEventListener('touchend', joyEnd); cv.addEventListener('touchcancel', joyEnd);

// ================= MÀN HÌNH TIÊU ĐỀ =================
let chosenWep = 'kiem';
function showTitle() {
  mode = 'title'; $('#title').classList.add('show'); $('#ui').classList.remove('show');
  const sv = loadSave();
  $('#bcont').style.display = sv ? '' : 'none';
  if (sv) $('#bcont').innerHTML = `Tiếp tục tu luyện<small>${esc(sv.name)} · ${realmName(sv.L)}</small>`;
  $('#tmenu').style.display = ''; $('#tnew').style.display = 'none';
  const wl = $('#wlist'); wl.innerHTML = '';
  for (const k of WEP_KEYS) {
    const w = WEP[k], d = document.createElement('div'); d.className = 'wcard' + (k === chosenWep ? ' on' : '');
    d.innerHTML = `<span class="gl" style="color:${w.col}">${w.glyph}</span><b>${w.n}</b><small>Hệ ${w.el}</small>`;
    d.dataset.tip = `<b>${w.n} · hệ ${w.el}</b><br>${w.desc}<br><br>${SKILLS[k].map(s => '· ' + s.n).join('<br>')}`;
    d.onclick = () => { chosenWep = k; wl.querySelectorAll('.wcard').forEach(x => x.classList.remove('on')); d.classList.add('on'); $('#wdesc').innerHTML = d.dataset.tip; drawLookPreview(); sfx('ui'); };
    wl.appendChild(d);
  }
  $('#wdesc').innerHTML = wl.querySelector('.on').dataset.tip;
  drawLookPreview();
}
function startGame(s, isNew) {
  S = s;
  S.set = S.set || { music: 1, sfx: 1 }; S.items = S.items || {}; S.gear = S.gear || []; S.kills = S.kills || {}; S.bossKilled = S.bossKilled || {}; S.grades = S.grades || [];
  newPlayerRuntime(); calcStats();
  if (S.hp > STAT.hp || isNew) S.hp = STAT.hp; if (S.mp > STAT.mp || isNew) S.mp = STAT.mp; if (S.hp <= 0) S.hp = STAT.hp;
  $('#title').classList.remove('show'); $('#ui').classList.add('show'); $('#ui').classList.toggle('touch', isTouch);
  mode = 'play'; lastHud = {};
  const zid = ZONES[S.zone] ? S.zone : 0;
  enterZone(zid, isNew ? null : { x: S.x, y: S.y });
  buildHUD(); updateHUD();
  if (isNew) {
    setTimeout(() => openModal('Nhập Đạo', `<div class="brk"><div class="bt">Chào mừng, ${esc(S.name)}</div><p>Ngươi là phàm nhân ở Vân Thủy Thôn, vừa cảm ứng được linh khí trời đất. Cầm <b>${WEP[wt()].n}</b> trong tay, con đường tiên lộ bắt đầu từ đây.</p>
    <div class="help">WASD / mũi tên: di chuyển · Space hoặc J (giữ): đánh · 1 2 3: chiêu thức · 4 5: đan dược · T: đả tọa · H: tự động săn · F: nói chuyện · B: hành trang · C: nhân vật<br>Trên điện thoại: kéo nửa trái màn hình để di chuyển, bấm nút bên phải để đánh.</div>
    <p>Hãy nói chuyện với <b>Vân Hạc Chân Nhân</b> (phía bắc) rồi bước lên <b>Truyền Tống Trận</b> giữa thôn.</p><div class="btns"><button class="pri big" onclick="closeModal()">Bước vào tiên lộ</button></div></div>`), 600);
  } else {
    const away = (Date.now() - (S.savedAt || Date.now())) / 1000;
    if (away > 120 && S.L < 20) {
      const sec = Math.min(away, 8 * 3600), gain = Math.round(sec * needExp(S.L) / 150 * 0.25);
      const before = S.exp; S.exp += gain; checkLevel(); const realGain = (S.exp - before);
      setTimeout(() => openModal('Bế Quan', `<div class="brk"><div class="bt">Bế quan ${Math.floor(sec / 3600)} giờ ${Math.floor(sec % 3600 / 60)} phút</div><p>Trong lúc đạo hữu vắng mặt, thân thể vẫn tự vận chuyển công pháp, hấp thu linh khí.</p><p>Nhận <b style="color:#ffd860">${fmt(gain)}</b> tu vi${canBreak() ? ' · tu vi đã viên mãn, sẵn sàng đột phá!' : ''}.</p><div class="btns"><button class="pri big" onclick="closeModal()">Xuất quan</button></div></div>`), 500);
    }
  }
}
function initTitle() {
  $('#bnew').onclick = () => {
    if (loadSave() && !confirm('Bắt đầu mới sẽ xóa nhân vật hiện tại. Tiếp tục?')) return;
    $('#tmenu').style.display = 'none'; $('#tnew').style.display = ''; $('#nameIn').focus(); bindTips($('#wlist'));
  };
  $('#bcont').onclick = () => { const s = loadSave(); if (s) startGame(s, false); };
  $('#bback').onclick = () => { $('#tmenu').style.display = ''; $('#tnew').style.display = 'none'; };
  $('#bgo').onclick = () => {
    let n = $('#nameIn').value.trim().slice(0, 16); if (!n) n = pick(['Lý Thanh Vân', 'Hàn Lập Phong', 'Tô Mộc Tuyết', 'Lâm Động Thiên', 'Diệp Phàm Trần', 'Vân Khinh Vũ']);
    audio(); const s = newSave(n, chosenWep); s.look = { ...chosenLook }; startGame(s, true);
  };
  $('#nameIn').addEventListener('keydown', e => { if (e.key === 'Enter') $('#bgo').click(); });
  // nút HUD
  $('#btn_bag').onclick = () => { isModal() ? closeModal() : openBag(); };
  $('#btn_char').onclick = () => { isModal() ? closeModal() : openChar(); };
  $('#btn_quest').onclick = () => { isModal() ? closeModal() : openQuest(); };
  $('#btn_auto').onclick = toggleAuto; $('#btn_med').onclick = toggleMed; $('#btn_home').onclick = recall;
  $('#btn_music').onclick = () => { S.set.music = S.set.music ? 0 : 1; audio(); };
  $('#btn_menu').onclick = () => { save(); if (confirm('Lưu và trở về màn hình chính?')) { closeModal(); showTitle(); } };
  $('#breakbtn').onclick = showBreak;
  $('#interact').onclick = () => { const n = nearNPC(); if (n) openNPC(n.id); };
  $('#quest').onclick = openQuest;
  $('#mclose').onclick = () => { if (modalOpen !== 'Trọng Thương') closeModal(); };
  $('#modal').addEventListener('pointerdown', e => { if (e.target.id === 'modal' && modalOpen !== 'Trọng Thương') closeModal(); });
  bindTips($('#ui'));
}
addEventListener('beforeunload', save);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

// ================= KHỞI ĐỘNG =================
resize(); initTitle(); showTitle(); requestAnimationFrame(frame);

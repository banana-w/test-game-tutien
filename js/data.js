'use strict';
// ================= TIỆN ÍCH =================
const $ = s => document.querySelector(s);
const rand = (a, b) => a + Math.random() * (b - a);
const ri = (a, b) => Math.floor(rand(a, b + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return Math.abs(d); };
function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function fmt(n) { n = Math.floor(n); if (n >= 1e9) return (n / 1e9).toFixed(1) + 'B'; if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M'; if (n >= 1e4) return (n / 1e3).toFixed(1) + 'K'; return '' + n; }
function shade(hex, a) {
  const n = parseInt(hex.slice(1), 16); const r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = v => clamp(Math.round(a < 0 ? v * (1 + a) : v + (255 - v) * a), 0, 255);
  return '#' + ((1 << 24) | (f(r) << 16) | (f(g) << 8) | f(b)).toString(16).slice(1);
}

// ================= CẢNH GIỚI =================
const REALMS = ['Luyện Khí', 'Trúc Cơ', 'Kim Đan', 'Nguyên Anh', 'Hóa Thần', 'Chân Tiên'];
const STAGES = ['Sơ kỳ', 'Trung kỳ', 'Hậu kỳ', 'Viên mãn'];
const ROBES = ['#cfc8b6', '#3aa89a', '#d9a441', '#8e5bd6', '#c8423c', '#f4f4ff'];
const MAXL = 19; // Hóa Thần Viên mãn; 20 = Chân Tiên (đã phi thăng)
const TRIB_NAME = ['Tiểu Lôi Kiếp', 'Nhị Cửu Thiên Kiếp', 'Tam Cửu Thiên Kiếp', 'Tứ Cửu Thiên Kiếp', 'Ngũ Cửu Phi Thăng Kiếp'];
const TRIB_BOLTS = [9, 18, 27, 36, 45];
const realmOf = L => Math.min(5, Math.floor(L / 4));
const realmName = L => (L > MAXL ? 'Chân Tiên' : REALMS[realmOf(L)] + ' ' + STAGES[L % 4]);
const needExp = L => Math.round(60 * Math.pow(1.6, Math.min(L, 20)));
const gL = L => Math.pow(1.3, L) * (1 + 0.3 * Math.min(4, realmOf(L)));
const dmgCalc = (atk, def) => (atk * atk) / (atk + Math.max(0, def));

// ================= BINH KHÍ & CHIÊU =================
const WEP = {
  kiem: { n: 'Kiếm', el: 'Kim', col: '#ffe066', melee: 1, range: 30, cd: 0.42, mult: 1.0, glyph: '剑', desc: 'Hệ Kim · cân bằng, phi kiếm và sét gây Tê' },
  dao: { n: 'Đao', el: 'Hỏa', col: '#ff6a2a', melee: 1, range: 32, cd: 0.6, mult: 1.35, glyph: '刀', desc: 'Hệ Hỏa · thiêu đốt rồi kích nổ, sát thương bùng nổ' },
  truong: { n: 'Trượng', el: 'Thủy', col: '#58b8ff', melee: 0, range: 150, cd: 0.55, mult: 1.0, glyph: '杖', desc: 'Hệ Thủy · đánh xa, làm chậm và đóng băng' },
  cung: { n: 'Cung', el: 'Mộc', col: '#7be05a', melee: 0, range: 175, cd: 0.42, mult: 0.9, glyph: '弓', desc: 'Hệ Mộc · tầm xa nhất, độc lan, trói chân' },
  quyen: { n: 'Quyền', el: 'Thổ', col: '#e0a860', melee: 1, range: 24, cd: 0.3, mult: 0.72, glyph: '拳', desc: 'Hệ Thổ · ra đòn liên hoàn, vỡ giáp, kim cang thân' },
};
const WEP_KEYS = Object.keys(WEP);
const SKILLS = {
  kiem: [
    { n: 'Phi Kiếm', g: '飞', mp: 10, cd: 3, d: 'Phóng 3 thanh phi kiếm tự truy đuổi kẻ địch (130% công).' },
    { n: 'Lôi Kiếm Liên Hoàn', g: '雷', mp: 18, cd: 6, d: 'Sét lan qua 6 kẻ địch (200% công), gây Tê.' },
    { n: 'Vạn Kiếm Quy Tông', g: '万', mp: 38, cd: 14, d: 'Mưa kiếm trút xuống một vùng trong 2 giây. Mở ở Trúc Cơ.' },
  ],
  dao: [
    { n: 'Liệt Hỏa Trảm', g: '斩', mp: 12, cd: 4, d: 'Lướt tới chém xuyên, gây 200% công và Thiêu đốt.' },
    { n: 'Hỏa Trụ', g: '炎', mp: 20, cd: 7, d: 'Gọi 6 cột lửa phun lên dưới chân kẻ địch (200% công).' },
    { n: 'Phần Thiên Bạo', g: '焚', mp: 40, cd: 15, d: 'Nổ tung quanh thân, kích nổ mọi tầng Thiêu đốt. Mở ở Trúc Cơ.' },
  ],
  truong: [
    { n: 'Băng Tiễn', g: '冰', mp: 10, cd: 3, d: 'Bắn quạt 5 mũi băng (110% công), làm chậm.' },
    { n: 'Thủy Long Quyển', g: '龙', mp: 20, cd: 8, d: 'Xoáy nước hút kẻ địch vào giữa trong 3 giây.' },
    { n: 'Hàn Băng Vực', g: '寒', mp: 40, cd: 15, d: 'Đóng băng mọi kẻ địch xung quanh 2.5 giây (240% công). Mở ở Trúc Cơ.' },
  ],
  cung: [
    { n: 'Tam Liên Tiễn', g: '箭', mp: 10, cd: 2.5, d: 'Bắn 3 loạt, mỗi loạt 3 mũi tên.' },
    { n: 'Độc Vụ', g: '毒', mp: 18, cd: 7, d: 'Tạo màn sương độc gây sát thương liên tục.' },
    { n: 'Vạn Mộc Triền', g: '木', mp: 38, cd: 15, d: 'Dây leo trói mọi kẻ địch quanh mình 3 giây, hồi 20% sinh lực. Mở ở Trúc Cơ.' },
  ],
  quyen: [
    { n: 'Băng Sơn Kháo', g: '山', mp: 12, cd: 4, d: 'Húc vai lao tới, đánh bật kẻ địch (170% công).' },
    { n: 'Địa Chấn', g: '震', mp: 20, cd: 6, d: 'Dậm đất tạo sóng chấn (210% công), vỡ giáp, choáng.' },
    { n: 'Kim Cang Bất Hoại', g: '金', mp: 35, cd: 20, d: '6 giây giảm 60% sát thương nhận, tăng 50% công. Mở ở Trúc Cơ.' },
  ],
};

// ================= TRANG BỊ =================
const RAR = [
  { n: 'Phàm phẩm', c: '#d8d8d8', m: 1 },
  { n: 'Linh phẩm', c: '#6fe06f', m: 1.25 },
  { n: 'Huyền phẩm', c: '#58a8ff', m: 1.55 },
  { n: 'Địa phẩm', c: '#c070ff', m: 1.9 },
  { n: 'Thiên phẩm', c: '#ffa030', m: 2.4 },
];
const SLOTS = ['weapon', 'armor', 'ring', 'amulet'];
const SLOT_N = { weapon: 'Binh khí', armor: 'Đạo bào', ring: 'Giới chỉ', amulet: 'Ngọc bội' };
const TIER = ['Thiết', 'Thanh Linh', 'Xích Kim', 'Huyền Âm', 'Tinh Thần', 'Tiên Thiên'];
const WNOUN = { kiem: 'Kiếm', dao: 'Đao', truong: 'Pháp Trượng', cung: 'Linh Cung', quyen: 'Quyền Thủ' };
let UID = 1;
function genItem(slot, L, rar, wt) {
  const g = gL(L), m = RAR[rar].m, r = realmOf(L);
  const it = { uid: Date.now().toString(36) + '_' + (UID++) + '_' + Math.floor(Math.random() * 1e6), slot, L, rar, plus: 0 };
  const v = () => rand(0.92, 1.08);
  if (slot === 'weapon') {
    it.wt = wt || pick(WEP_KEYS);
    it.atk = Math.round(7 * g * m * v());
    if (rar >= 3) it.vamp = +(0.02 + 0.01 * (rar - 3) + Math.random() * 0.01).toFixed(3);
    it.name = TIER[r] + ' ' + WNOUN[it.wt];
  } else if (slot === 'armor') {
    it.hp = Math.round(50 * g * m * v()); it.def = Math.round(2.4 * g * m * v());
    it.name = TIER[r] + ' Đạo Bào';
  } else if (slot === 'ring') {
    it.atk = Math.round(3.5 * g * m * v()); it.crit = +(0.02 + 0.015 * rar).toFixed(3);
    it.name = TIER[r] + ' Giới Chỉ';
  } else {
    it.hp = Math.round(25 * g * m * v()); it.mp = Math.round(12 * Math.pow(1.15, L) * m); it.cdm = +(0.1 * rar).toFixed(2);
    it.name = TIER[r] + ' Ngọc Bội';
  }
  return it;
}
function rollRar(boss) {
  const x = Math.random();
  if (boss) return x < 0.05 ? 4 : x < 0.3 ? 3 : 2;
  return x < 0.004 ? 4 : x < 0.03 ? 3 : x < 0.13 ? 2 : x < 0.42 ? 1 : 0;
}
const itemSell = it => Math.round(6 * gL(it.L) * (1 + it.rar * 1.5) * (1 + it.plus * 0.3));
const upCost = it => Math.round(12 * gL(it.L) * Math.pow(it.plus + 1, 1.4));
const upChance = it => Math.max(0.25, 1 - it.plus * 0.08);

// ================= VẬT PHẨM =================
const ITEM = {
  hp: { n: 'Hồi Huyết Đan', ic: 'pill', c: '#e04848', d: 'Hồi 35% sinh lực. Phím 4.', use: 1 },
  mp: { n: 'Hồi Linh Đan', ic: 'pill', c: '#4c82f0', d: 'Hồi 45% linh lực. Phím 5.', use: 1 },
  xp: { n: 'Tụ Khí Đan', ic: 'pill', c: '#f0c840', d: 'Tăng 30% tu vi cần cho tiểu cảnh giới hiện tại.', use: 1 },
  egg: { n: 'Linh Thú Đản', ic: 'egg', c: '#e8d8b0', d: 'Ấp ra một linh thú đi theo hỗ trợ chiến đấu.', use: 1 },
  core: { n: 'Yêu Đan', ic: 'orb', c: '#c060e0', d: 'Nội đan của yêu thú. Nguyên liệu luyện đan.', sell: 3 },
  herb1: { n: 'Thanh Linh Thảo', ic: 'herb', c: '#7ef07a', d: 'Linh thảo mọc ở Mê Vụ Lâm.', sell: 2 },
  herb2: { n: 'Xích Hỏa Chi', ic: 'herb', c: '#ff7a3a', d: 'Linh chi mọc trên đất nóng Xích Viêm Sơn.', sell: 6 },
  herb3: { n: 'Băng Tâm Liên', ic: 'herb', c: '#9ae0ff', d: 'Hoa sen băng ở Hàn Sương Cốc.', sell: 18 },
  herb4: { n: 'U Minh Hoa', ic: 'herb', c: '#c070ff', d: 'Hoa nở trong đầm U Minh.', sell: 50 },
  herb5: { n: 'Tinh Thần Quả', ic: 'herb', c: '#fff4a0', d: 'Quả kết từ ánh sao Tinh Hà.', sell: 140 },
  mat1: { n: 'Lang Vương Nha', ic: 'fang', c: '#e8e8f0', d: 'Răng nanh Thanh Lang Vương. Dùng luyện Trúc Cơ Đan.' },
  mat2: { n: 'Viêm Lân Giác', ic: 'fang', c: '#ff7040', d: 'Sừng Viêm Ngục Lân. Dùng luyện Kết Kim Đan.' },
  mat3: { n: 'Băng Phách Tinh', ic: 'crystal', c: '#a8e8ff', d: 'Tinh phách Băng Phách Yêu Cơ. Dùng luyện Thành Anh Đan.' },
  mat4: { n: 'Huyết Ma Tâm', ic: 'orb', c: '#e02848', d: 'Trái tim Huyết Ma Lão Tổ. Dùng luyện Hóa Thần Đan.' },
  mat5: { n: 'Tinh Quân Hạch', ic: 'crystal', c: '#fff0a0', d: 'Lõi sao của Thiên Ngoại Tinh Quân. Dùng luyện Phi Thăng Đan.' },
  bp1: { n: 'Trúc Cơ Đan', ic: 'pill', c: '#40d0b0', d: 'Cần để đột phá từ Luyện Khí lên Trúc Cơ.' },
  bp2: { n: 'Kết Kim Đan', ic: 'pill', c: '#ffd040', d: 'Cần để đột phá lên Kim Đan.' },
  bp3: { n: 'Thành Anh Đan', ic: 'pill', c: '#b070ff', d: 'Cần để đột phá lên Nguyên Anh.' },
  bp4: { n: 'Hóa Thần Đan', ic: 'pill', c: '#ff4848', d: 'Cần để đột phá lên Hóa Thần.' },
  bp5: { n: 'Phi Thăng Đan', ic: 'pill', c: '#ffffff', d: 'Cần để độ Phi Thăng Lôi Kiếp, thành tiên.' },
};
const RECIPES = [
  { out: 'xp', n: 1, need: { core: 4 }, stone: 30, rate: 0.9, minL: 0 },
  { out: 'bp1', n: 1, need: { mat1: 1, herb1: 8, core: 5 }, stone: 100, rate: 0.85, minL: 0 },
  { out: 'bp2', n: 1, need: { mat2: 1, herb2: 8, core: 8 }, stone: 500, rate: 0.8, minL: 4 },
  { out: 'bp3', n: 1, need: { mat3: 1, herb3: 8, core: 10 }, stone: 1500, rate: 0.75, minL: 8 },
  { out: 'bp4', n: 1, need: { mat4: 1, herb4: 8, core: 12 }, stone: 4000, rate: 0.7, minL: 12 },
  { out: 'bp5', n: 1, need: { mat5: 1, herb5: 10, core: 15 }, stone: 10000, rate: 0.65, minL: 16 },
];

// ================= YÊU THÚ =================
const MOB = {
  slime: { n: 'Linh Dịch Thú', sh: 'blob', c: '#6bd46b', hp: 0.9, atk: 0.8, sp: 36, ai: 'melee' },
  mush: { n: 'Độc Khuẩn Tinh', sh: 'mush', c: '#d8463c', hp: 0.8, atk: 0.9, sp: 30, ai: 'ranged', pc: '#9be04a' },
  wolf: { n: 'Phong Lang', sh: 'quad', c: '#9aa3ad', hp: 1.1, atk: 1.1, sp: 60, ai: 'melee' },
  boar: { n: 'Hỏa Trư', sh: 'quad', c: '#8b4a2b', hp: 1.4, atk: 1.2, sp: 48, ai: 'charge', x: 'tusk' },
  fire: { n: 'Hỏa Linh', sh: 'wisp', c: '#ff8a2a', hp: 0.8, atk: 1.1, sp: 44, ai: 'ranged', pc: '#ff7a1a' },
  lavag: { n: 'Nham Thạch Khôi', sh: 'golem', c: '#6b4a3a', g: '#ff8a1a', hp: 2, atk: 1.3, sp: 26, ai: 'melee' },
  swolf: { n: 'Tuyết Lang', sh: 'quad', c: '#e4ecf4', hp: 1.1, atk: 1.2, sp: 64, ai: 'melee' },
  ghost: { n: 'Băng Hồn', sh: 'ghost', c: '#bfe6ff', hp: 0.9, atk: 1.1, sp: 44, ai: 'ranged', pc: '#9fdcff' },
  igolem: { n: 'Hàn Băng Khôi', sh: 'golem', c: '#8fb8d8', g: '#d8ffff', hp: 2.2, atk: 1.3, sp: 26, ai: 'melee' },
  snake: { n: 'U Minh Xà', sh: 'snake', c: '#6a8a3a', hp: 1, atk: 1.3, sp: 54, ai: 'melee' },
  wraith: { n: 'Oán Linh', sh: 'ghost', c: '#9a7ac8', hp: 1, atk: 1.3, sp: 48, ai: 'ranged', pc: '#c070ff' },
  demon: { n: 'Huyết Ma', sh: 'golem', c: '#7a2030', g: '#ff3050', hp: 1.8, atk: 1.4, sp: 34, ai: 'charge' },
  star: { n: 'Tinh Linh', sh: 'wisp', c: '#9ad8ff', hp: 1, atk: 1.3, sp: 54, ai: 'ranged', pc: '#dff0ff' },
  cgolem: { n: 'Tinh Thạch Khôi', sh: 'golem', c: '#5a5a9a', g: '#a0c0ff', hp: 2.3, atk: 1.4, sp: 30, ai: 'melee' },
  voidw: { n: 'Hư Không Lang', sh: 'quad', c: '#4a3a6a', hp: 1.2, atk: 1.5, sp: 68, ai: 'charge', x: 'horn' },
};
const BOSS = {
  b1: { n: 'Thanh Lang Vương', sh: 'quad', c: '#5a7a9a', sc: 3, hp: 22, atk: 1.7, sp: 55, moves: ['slam', 'charge', 'summon'], minion: 'wolf', mat: 'mat1' },
  b2: { n: 'Viêm Ngục Lân', sh: 'quad', c: '#c0401a', x: 'horn', sc: 3, hp: 26, atk: 1.9, sp: 50, moves: ['rain', 'ring', 'charge'], minion: 'fire', mat: 'mat2' },
  b3: { n: 'Băng Phách Yêu Cơ', sh: 'ghost', c: '#cdeeff', sc: 3, hp: 28, atk: 1.9, sp: 46, moves: ['ring', 'rain', 'slam', 'summon'], minion: 'ghost', mat: 'mat3' },
  b4: { n: 'Huyết Ma Lão Tổ', sh: 'golem', c: '#7a2030', g: '#ff3050', sc: 3, hp: 32, atk: 2, sp: 40, moves: ['slam', 'ring', 'summon', 'rain', 'charge'], minion: 'demon', mat: 'mat4' },
  b5: { n: 'Thiên Ngoại Tinh Quân', sh: 'wisp', c: '#cfe0ff', sc: 3, hp: 36, atk: 2.1, sp: 50, moves: ['ring', 'rain', 'charge', 'summon', 'slam'], minion: 'star', mat: 'mat5' },
};
const PETS = [
  { k: 'fox', n: 'Hỏa Linh Hồ', c: '#ff8a3a', d: 'Phun hỏa cầu, gây Thiêu đốt.' },
  { k: 'bird', n: 'Thanh Loan Điểu', c: '#4ad0c0', d: 'Ra đòn rất nhanh.' },
  { k: 'rabbit', n: 'Ngọc Thố', c: '#eef0ff', d: 'Đánh yếu nhưng hồi sinh lực cho chủ nhân.' },
];

// ================= BẢN ĐỒ =================
const ZONES = [
  { n: 'Vân Thủy Thôn', wm: ['ha', 1170, 1195, 'r'], safe: 1, img: 'map25', portal: [78, 31], spawn: [78, 34], npc: { lao: [89, 32], duoc: [61, 39], ren: [74, 37] }, W: 46, H: 38, seed: 1, pal: { g: ['#5c9e3f', '#539336', '#67ab48'], path: ['#b59a6a', '#a48a5c', '#c4aa7a'], plaza: ['#a19d92', '#928e84', '#b0aca2'], water: '#3d7fc0' }, tree: ['oak', 'sakura', 'pine', 'sakura'], weather: 'leaf', decor: ['flower', 'tuft', 'rock'] },
  { n: 'Mê Vụ Lâm', wm: ['ha', 920, 960], r: 0, img: 'map16', entry: [36, 76], entryDir: [0, -2], bossAt: [57, 42], W: 86, H: 64, seed: 11, pal: { g: ['#4f9a3a', '#468e33', '#5aa844'], path: ['#a5895a', '#957a4f', '#b39766'], water: '#3a7ab8' }, tree: ['oak', 'oak', 'pine'], mobs: ['slime', 'mush', 'wolf'], boss: 'b1', herb: 'herb1', weather: 'firefly', decor: ['flower', 'mushroom', 'rock', 'tuft', 'tuft'] },
  { n: 'Xích Viêm Sơn', wm: ['ha', 1205, 1695, 'r'], r: 1, img: 'map5', entry: [3, 31], bossAt: [114, 22], W: 86, H: 64, seed: 22, pal: { g: ['#8a6a3a', '#7d5f33', '#9a7744'], path: ['#6a4a36', '#5e4030', '#76563e'], water: '#e05a1c', lava: 1 }, tree: ['autumn', 'autumn', 'dead'], mobs: ['boar', 'fire', 'lavag'], boss: 'b2', herb: 'herb2', weather: 'ember', decor: ['rock', 'crack', 'tuft', 'bone'] },
  { n: 'Hàn Sương Cốc', wm: ['ha', 140, 1330, 'lt'], r: 2, W: 86, H: 64, seed: 33, pal: { g: ['#dfe9f2', '#d0dde9', '#eef4fa'], path: ['#a8b8c8', '#98a8b8', '#b6c4d2'], water: '#6aa8d8', ice: 1 }, tree: ['snowpine'], mobs: ['swolf', 'ghost', 'igolem'], boss: 'b3', herb: 'herb3', weather: 'snow', decor: ['icec', 'rock', 'snowm'] },
  { n: 'U Minh Trạch', wm: ['ha', 310, 1340], r: 3, W: 86, H: 64, seed: 44, pal: { g: ['#3e4a3a', '#364232', '#475440'], path: ['#5a4a5a', '#4e404e', '#665666'], water: '#4a2a5a' }, tree: ['dead', 'dead', 'swamp'], mobs: ['snake', 'wraith', 'demon'], boss: 'b4', herb: 'herb4', weather: 'mist', tint: 'rgba(60,0,80,0.16)', decor: ['bone', 'pmush', 'tuft', 'rock'] },
  { n: 'Tinh Hà Huyễn Cảnh', wm: ['thuong', 1240, 930, 'r'], r: 4, W: 86, H: 64, seed: 55, pal: { g: ['#2a2a4a', '#25254a', '#30305a'], path: ['#4a4a7a', '#40406e', '#56568a'], water: '#07071a', void: 1 }, tree: ['crystal'], mobs: ['star', 'cgolem', 'voidw'], boss: 'b5', herb: 'herb5', weather: 'stars', tint: 'rgba(20,10,60,0.12)', decor: ['star', 'star', 'rock', 'icec'] },
  { n: 'Vân Khê Động Phủ', wm: ['thuong', 1140, 230, 'r'], safe: 1, island: 1, img: 'map2220', W: 64, H: 64, seed: 66, portal: [31, 43], spawn: [31, 39], pal: { g: ['#e9e2cf', '#ded6c0', '#f3eee0'], path: ['#c8c2b4', '#b8b2a4', '#d6d0c2'], plaza: ['#cfcac0', '#bfbab0', '#dedad2'], water: '#58a6e2' }, tree: ['sakura'], decor: [] },
];

// ================= NHIỆM VỤ =================
const QUESTS = [
  { t: 'Nhập Môn', d: 'Bước lên Truyền Tống Trận giữa thôn, tới Mê Vụ Lâm.', k: 'zone', v: 1, n: 1, rw: { stone: 20 } },
  { t: 'Trảm Yêu Đầu Tiên', d: 'Hạ 8 Linh Dịch Thú.', k: 'kill', v: 'slime', n: 8, rw: { stone: 40, items: { hp: 5 } } },
  { t: 'Hái Linh Thảo', d: 'Hái 5 Thanh Linh Thảo (cây phát sáng trên bản đồ).', k: 'item', v: 'herb1', n: 5, rw: { stone: 40, items: { mp: 5 } } },
  { t: 'Tĩnh Tọa Ngưng Khí', d: 'Đả tọa (phím T) đủ 10 giây ngoài chiến đấu.', k: 'med', n: 10, rw: { items: { xp: 1 } } },
  { t: 'Luyện Khí Trung Kỳ', d: 'Tu luyện đến Luyện Khí Trung kỳ.', k: 'level', n: 1, rw: { stone: 60 } },
  { t: 'Phong Lang Hoành Hành', d: 'Hạ 10 Phong Lang.', k: 'kill', v: 'wolf', n: 10, rw: { stone: 80, gear: 2 } },
  { t: 'Thanh Lang Vương', d: 'Hạ Thanh Lang Vương sâu trong Mê Vụ Lâm (phía đông).', k: 'kill', v: 'b1', n: 1, rw: { stone: 150 } },
  { t: 'Trúc Cơ Đan', d: 'Đem Lang Vương Nha, 8 Thanh Linh Thảo, 5 Yêu Đan cho Dược Sư luyện Trúc Cơ Đan.', k: 'item', v: 'bp1', n: 1, rw: { items: { hp: 10 } } },
  { t: 'Trúc Cơ', d: 'Đạt Luyện Khí Viên mãn, bấm Đột phá và vượt Thiên Kiếp.', k: 'level', n: 4, rw: { stone: 300, items: { egg: 1 } } },
  { t: 'Xích Viêm Sơn', d: 'Tới Xích Viêm Sơn, hạ 15 Hỏa Trư.', k: 'kill', v: 'boar', n: 15, rw: { stone: 400, gear: 2 } },
  { t: 'Viêm Ngục Lân', d: 'Hạ Viêm Ngục Lân.', k: 'kill', v: 'b2', n: 1, rw: { stone: 600 } },
  { t: 'Kết Đan', d: 'Luyện Kết Kim Đan, độ kiếp thành Kim Đan.', k: 'level', n: 8, rw: { stone: 1000, gear: 3 } },
  { t: 'Hàn Sương Cốc', d: 'Hạ 15 Hàn Băng Khôi.', k: 'kill', v: 'igolem', n: 15, rw: { stone: 1500 } },
  { t: 'Băng Phách Yêu Cơ', d: 'Hạ Băng Phách Yêu Cơ.', k: 'kill', v: 'b3', n: 1, rw: { stone: 2000 } },
  { t: 'Nguyên Anh', d: 'Kết Anh: vượt Thiên Kiếp và Tâm Ma.', k: 'level', n: 12, rw: { stone: 3000, gear: 3 } },
  { t: 'U Minh Trạch', d: 'Hạ 15 Huyết Ma.', k: 'kill', v: 'demon', n: 15, rw: { stone: 4000 } },
  { t: 'Huyết Ma Lão Tổ', d: 'Hạ Huyết Ma Lão Tổ.', k: 'kill', v: 'b4', n: 1, rw: { stone: 6000 } },
  { t: 'Hóa Thần', d: 'Đột phá lên Hóa Thần.', k: 'level', n: 16, rw: { stone: 8000, gear: 4 } },
  { t: 'Tinh Hà Huyễn Cảnh', d: 'Hạ 20 Tinh Linh.', k: 'kill', v: 'star', n: 20, rw: { stone: 10000 } },
  { t: 'Thiên Ngoại Tinh Quân', d: 'Hạ Thiên Ngoại Tinh Quân.', k: 'kill', v: 'b5', n: 1, rw: { stone: 15000 } },
  { t: 'Phi Thăng', d: 'Luyện Phi Thăng Đan, vượt Phi Thăng Lôi Kiếp, thành tiên.', k: 'level', n: 20, rw: { stone: 50000 } },
];

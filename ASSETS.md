# Danh sách asset cần tạo cho Tiên Lộ Vấn Đạo

Dùng với SpriteCook (hoặc PixelLab / Retro Diffusion). Câu lệnh viết bằng tiếng Anh vì các AI vẽ ảnh hiểu tiếng Anh tốt hơn.
Tạo xong, lưu ảnh PNG nền trong suốt vào thư mục `tu-tien/assets/` đúng tên file bên dưới.

## Quy ước chung (giữ giống nhau cho mọi asset để cả game đồng bộ)

- **Góc nhìn:** top-down 3/4 (giống game RPG pixel cổ điển), ánh sáng chiếu từ trên-trái.
- **Kích thước:** ô nền 32×32 px. Nhân vật và quái thường: khung 32×32 px. Boss: 64×64 hoặc 96×96 px.
- **Nét vẽ:** viền ngoài tối 1 px, đổ bóng 2–3 sắc độ, không khử răng cưa (no anti-aliasing), nền trong suốt.
- **Phong cách chung (thêm vào cuối mọi câu lệnh):**
  `top-down 3/4 view pixel art, 32px grid, 1px dark outline, limited palette, soft shading, light from top-left, ancient Chinese xianxia fantasy, cozy JRPG style, transparent background, no anti-aliasing`

## 1. Nhân vật người chơi (ưu tiên cao nhất)

| File | Nội dung | Bố cục |
|---|---|---|
| `player_lk.png` | Tu sĩ Luyện Khí, áo vải trắng xám, tóc búi | 4 hàng (xuống, trái, phải, lên) × 4 khung đi bộ, mỗi khung 32×32 |
| `player_tc.png` … `player_ht.png` | Cùng nhân vật, đổi màu đạo bào theo cảnh giới: Trúc Cơ xanh ngọc, Kim Đan vàng, Nguyên Anh tím, Hóa Thần đỏ thẫm | như trên |

Câu lệnh mẫu:
`young cultivator in plain grey-white hanfu robe, black hair in a top bun with a hairpin, gold belt, walking animation 4 directions 4 frames each, character sprite sheet, ` + phong cách chung

Binh khí vẽ riêng (để đổi vũ khí không phải vẽ lại nhân vật): `weapon_kiem.png`, `weapon_dao.png`, `weapon_truong.png`, `weapon_cung.png`, `weapon_quyen.png`, mỗi file 32×32, vũ khí nằm ngang mũi hướng sang phải.

## 2. Ô nền và tileset (dạng dual-grid / tự nối mép)

| File | Nội dung |
|---|---|
| `tiles_grass.png` | Cỏ xanh, chuyển sang đường đất, có cỏ dại và hoa nhỏ (thôn + Mê Vụ Lâm) |
| `tiles_water.png` | Bờ nước xanh với viền đất, có hoa súng |
| `tiles_stone.png` | Sân lát đá xám (quảng trường thôn) |
| `tiles_volcano.png` | Đất đỏ cháy + dung nham phát sáng (Xích Viêm Sơn) |
| `tiles_snow.png` | Tuyết + băng xanh (Hàn Sương Cốc) |
| `tiles_swamp.png` | Bùn tối + nước tím độc (U Minh Trạch) |
| `tiles_starfield.png` | Nền tinh thể tím + hư không đầy sao (Tinh Hà Huyễn Cảnh) |

## 3. Nhà cửa và đồ vật trong thôn

`house_thatch.png` (nhà mái tranh 96×96), `house_tile.png` (nhà ngói cong kiểu cổ trang 96×96), `forge.png` (lò rèn có đe và lửa), `well.png` (giếng đá), `bridge.png` (cầu đá vòm), `noticeboard.png` (bảng tin gỗ), `weapon_rack.png` (giá binh khí), `scarecrow.png` (bù nhìn rơm), `lantern.png` (đèn lồng đỏ), `fence.png` (hàng rào gỗ), `cauldron.png` (lò luyện đan bằng đồng), `teleport_circle.png` (trận pháp truyền tống phát sáng, 64×64).

Cây: `tree_willow.png` (liễu rủ), `tree_oak.png`, `tree_pine.png`, `tree_autumn.png` (lá đỏ), `tree_snowpine.png`, `tree_dead.png`, `crystal.png` (cột pha lê), mỗi file khoảng 48×64.

## 4. NPC

`npc_elder.png` (trưởng lão râu bạc, áo trắng), `npc_alchemist.png` (dược sư nữ áo xanh lá), `npc_smith.png` (thợ rèn cởi trần, tạp dề da). Mỗi file 32×32, chỉ cần 2 khung đứng thở.

## 5. Yêu thú (mỗi con 4 khung chuyển động, 32×32)

| File | Tên trong game |
|---|---|
| `mob_slime.png` | Linh Dịch Thú – slime xanh lá |
| `mob_mushroom.png` | Độc Khuẩn Tinh – nấm đỏ chấm trắng có mắt |
| `mob_wolf.png` | Phong Lang – sói xám |
| `mob_boar.png` | Hỏa Trư – lợn rừng nanh trắng, lông đỏ nâu |
| `mob_fire_spirit.png` | Hỏa Linh – đốm lửa có mắt |
| `mob_lava_golem.png` | Nham Thạch Khôi – người đá có vết nứt dung nham |
| `mob_snow_wolf.png` | Tuyết Lang – sói trắng |
| `mob_ice_ghost.png` | Băng Hồn – hồn ma băng xanh nhạt |
| `mob_ice_golem.png` | Hàn Băng Khôi – người băng |
| `mob_snake.png` | U Minh Xà – rắn xanh rêu mắt vàng |
| `mob_wraith.png` | Oán Linh – hồn ma tím |
| `mob_blood_demon.png` | Huyết Ma – quỷ đỏ thẫm |
| `mob_star_spirit.png` | Tinh Linh – tinh linh ánh sao |
| `mob_crystal_golem.png` | Tinh Thạch Khôi – người pha lê |
| `mob_void_wolf.png` | Hư Không Lang – sói hư không có sừng |

## 6. Boss (96×96, 4 khung)

`boss_wolf_king.png` (Thanh Lang Vương – sói chúa xanh thép), `boss_fire_qilin.png` (Viêm Ngục Lân – kỳ lân lửa), `boss_ice_maiden.png` (Băng Phách Yêu Cơ – yêu nữ băng), `boss_blood_ancestor.png` (Huyết Ma Lão Tổ – lão ma máu khổng lồ), `boss_star_lord.png` (Thiên Ngoại Tinh Quân – thực thể ánh sao).

## 7. Giao diện (tùy chọn)

Khung bảng kiểu cổ trang viền vàng, nút bấm, icon vật phẩm 16×16 (đan dược, linh thảo, yêu đan, linh thạch, trang bị). Chân dung nhân vật kiểu anime 128×128 cho góc HUD.

## Thứ tự nên làm

1. Nhân vật người chơi + `tiles_grass.png` + `tiles_water.png` + 2 nhà + vài cây → đủ để thôn đẹp như ảnh mẫu.
2. Quái và boss của Mê Vụ Lâm.
3. Các vùng còn lại.

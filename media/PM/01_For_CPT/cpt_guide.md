# WineClub_V1 概念设计（CPT）建筑人体工学与工程图纸制作规范

> **适用对象**：CPT（概念设计师 / 工程图纸制作 Agent）  
> **核心视觉基准**：`G:\WineClub_V1\CPT\NB\BATCH-0014-S06.webp`（孟菲斯 / 后现代奢华室内水景红酒威士忌俱乐部）  
> **目标**：为下游 `MOD`、`LDV/TEX`、`ENV`、`LGT` 提供精准、建筑学合规的施工平面/立面图、40° 轴测剖切图及 15 套核心资产单道具三视图+工程合图。

---

## 一、原参考图视觉解构（BATCH-0014-S06）

| 空间区域 | 关键设计语言 | 核心色彩（Hex 近似基准） | 核心材质 |
| :--- | :--- | :--- | :--- |
| **前景水磨石会客岛** | 圆形彩色水磨石地面、低矮不锈钢管护栏、深蓝丝绒瓜棱沙发、棕色拉扣皮椅、粉红南瓜矮凳 | 钴蓝 `#1A3A78`、脏粉 `#D97882`、姜黄 `#E2A829`、油蜡棕 `#6B361E` | 大颗粒彩色水磨石、抛光镀铬管、丝绒、油蜡皮 |
| **左前景孟菲斯书架** | 非对称积木色块 + 竖向粉色 S 型波浪饰板 + 黑白条纹底座 | 藏蓝 `#112858`、樱花粉 `#EC8E99`、明黄 `#F1C232`、朱红 `#C92A2A` | 哑光烤漆板、亮面陶瓷摆件 |
| **中轴室内水渠与拱桥** | 蜿蜒室内水渠 + 水磨石拱桥（拱圈嵌蓝色方砖）+ 弧形不锈钢护栏 | 孔雀蓝绿水体 `#123C4A`、钴蓝瓷砖 `#1E56A0` | 室内静水/微涟漪、水磨石、抛光不锈钢 |
| **左侧楼梯与拱门夹层** | 水磨石转角楼梯通向粉色拱门卡座，阶梯状深蓝墙面与粉色波浪霓虹灯 | 珊瑚粉 `#D66B75`、深海蓝 `#172B5E`、霓虹粉 `#FF66B2` | 水磨石踏步、哑光乳胶漆、霓虹玻璃管 |
| **中景玻璃砖与热带花坛** | 通高背光玻璃砖幕墙 + 弧形水磨石花池 + 龟背竹/棕榈/天堂鸟 | 暖白透光 `#FFF3D6`、热带深绿 `#2C4A22` | 190×190mm 空心玻璃砖、热带植物 |
| **右侧大理石吧台与酒墙** | 黑白条纹地台 + 白色卡拉拉大理石吧台 + 拱形通高背光黄铜酒架 + 5把黄色高脚吧椅 | 象牙白 `#F4F0E8`、琥珀金 `#E59838`、亮黄 `#EBB726` | 卡拉拉白大理石、拉丝黄铜、琥珀玻璃瓶 |
| **顶面穹顶与主吊灯** | 多层圆形同心藻井（粉/黄/灰蓝）+ 巨型多层帝国水晶黄铜吊灯 + 黑白条纹巨柱 | 雾霾蓝 `#7C8FB5`、暖金 `#F2C96B`、黑白条纹 `#141414 / #F0ECE3` | 哑光乳胶漆、K9切面水晶、拉丝黄铜 |

---

## 二、建筑与室内人体工学标准尺寸基准（1:1 真实世界厘米/米制）

> **强制单位规范**：所有施工图尺寸标注统一使用 **毫米（mm）** 或 **厘米（cm）**；Blender 建模使用 **米（m）**，Unreal Engine 5.8 内部为 **厘米（cm，1 UU = 1 cm）**。

### 2.1 宏观建筑空间尺度（推荐总体盒体）
| 空间要素 | 推荐标准尺寸 | 建筑规范依据与镜头比例校验 |
| :--- | :--- | :--- |
| **主大厅净宽（X 轴，左书架至右酒墙）** | `14.0 m – 15.5 m`（推荐 **14.8 m**） | 左会客/楼梯区 ~5.0m + 中央水渠 ~3.6m + 右吧台/走道 ~6.2m |
| **主大厅进深（Y 轴，前景至远景拱门）** | `18.0 m – 22.0 m`（推荐 **20.0 m**） | 保证主镜头 28–35mm 焦段可呈现前景岛、拱桥、远景二层桥的纵深透视 |
| **大厅总层高（Z 轴，地面至穹顶最高点）** | `8.5 m – 9.6 m`（推荐 **9.0 m**） | 一层净高 3.8m + 二层夹层板厚 0.35m + 二层净高 3.65m + 圆形藻井叠级 1.2m |
| **二层夹层楼板标高（FFL）** | `+3.80 m`（左侧卡座小夹层 `+2.40 m`） | 左侧楼梯约 15 级 × 16cm = 2.40m 到达粉色霓虹卡座平台 |
| **大型拱门净宽 × 净高** | 主拱门 `3.20 m × 4.60 m`；吧台酒墙拱门 `2.60 m × 5.20 m` | 拱圈半径 = 净宽 / 2，半圆拱起拱高度在 3.0m–3.9m 处 |
| **黑白条纹主承重柱** | 直径 `Φ 0.85 m – 0.95 m`（推荐 **0.90 m**），单道条纹高 `22–25 cm`，顶部黄铜柱头环高 `35 cm` | 二层细条纹柱直径 `Φ 0.48 m`，保持与主柱一致的黑白条纹韵律 |
| **背光玻璃砖幕墙** | 宽 `3.20 m` × 高 `7.60 m`，单块玻璃砖规格 **`190 × 190 × 80 mm`**，勾缝 `8–10 mm` | 国际标准建筑空心玻璃砖模数（190mm 模数） |

### 2.2 室内水渠与拱桥尺寸
| 构筑物 | 推荐标准尺寸 | 细节规范 |
| :--- | :--- | :--- |
| **水渠水面宽度** | 入口/前景段 `3.40 m`，拱桥收窄段 `3.00 m`，远景弯曲段 `3.20 m` | 贴合参考图优雅的 S 形缓慢弯曲走向 |
| **水渠水深与岸沿高差** | 池底标高 `-0.85 m`，水面标高 `-0.18 m`（**实际水深 `65–70 cm`**），岸沿石比水面高 `18 cm` | 足够呈现 SingleLayerWater 的浅绿-深蓝吸收梯度，同时保留安全观景感 |
| **水磨石拱桥（WC_ARCH_TerrazzoBridge）** | 跨度 `3.60 m`（净跨 `3.10 m`），桥面净宽 `1.50 m`，桥顶最高点标高 `+0.95 m`，拱底通航净高 `+0.65 m` | 桥侧拱圈厚度 `28–35 cm`，嵌入式钴蓝装饰方砖 `18 × 18 cm`（间距约 35cm） |
| **桥面与二层护栏高度** | 二层夹层玻璃金属栏杆高 **`110 cm`**；拱桥弧形双横杆不锈钢扶手高 **`105 cm`**；前景水渠低矮警示护栏高 **`65–75 cm`** | 管径：主扶手 `Φ 48–50 mm`，立柱 `Φ 38 mm`，中间横杆 `Φ 22 mm` |

### 2.3 楼梯与吧台区人体工学基准
| 构筑物 / 家具 | 推荐标准尺寸 | 人体工学规范说明 |
| :--- | :--- | :--- |
| **左侧水磨石楼梯** | 梯段净宽 `1.65 m`，踏步高（Riser）**`16 cm`**，踏步深（Tread）**`30 cm`**，共 15 级（总爬升 `2.40 m`） | 满足 `2R + T = 62 cm` 黄金舒适公式；扶手高度沿踏步前缘垂直起算 `95 cm` |
| **大理石吧台（Bar Counter）** | 总高 **`108 cm`**（行业标准 105–110 cm），台面深 `65 cm`（外挑探出 `20 cm` 留膝部空间），总长 `5.80 m` | 底部内凹踢脚高 `12 cm`、退进 `10 cm`，内藏 2700K 暖光灯带 |
| **吧台黑白条纹地台** | 高出主地面 `+15 cm`（单级台阶），宽度 `1.80 m`，条纹宽度 `28–30 cm` | 清晰界定吧台服务动线与水渠边界 |
| **高脚吧椅（Bar Stool）** | 座面高 **`75 cm`**（与 108 cm 吧台保持 `33 cm` 腿部净空），圆坐垫直径 `Φ 40 cm`、厚 `10 cm`，脚踏环离地 `30 cm` | 吧椅中心间距 `65–70 cm`（5 把椅总占约 3.4m） |
| **通高背光酒柜墙** | 净深 `40 cm`，底层操作台高 `90 cm`，每层酒架净高 `38–42 cm`（适配 32cm 标准威士忌/红酒瓶+顶光余量），总高 `5.20 m` | 层板为 `25 mm` 拉丝黄铜框嵌磨砂发光灯板 |

### 2.4 会客区家具与灯具尺寸基准
| 资产名称 | 外包围盒尺寸（宽 W × 深 D × 高 H） | 关键细分尺寸 |
| :--- | :--- | :--- |
| **深蓝丝绒瓜棱沙发** | `230 × 98 × 82 cm` | 座高 `44 cm`，座深 `58 cm`，镀铬扶手管径 `Φ 42 mm`，瓜棱单瓣宽 `16 cm` |
| **棕色拉扣皮椅（Chesterfield）** | `108 × 92 × 78 cm` | 座高 `44 cm`，卷边扶手高 `72 cm`，菱格拉扣间距 `14 × 16 cm`，铜钉间距 `2.2 cm` |
| **水磨石圆茶几** | `Φ 115 × H 42 cm` | 桌面厚 `8 cm`，圆柱底座直径 `Φ 58 cm` |
| **粉色丝绒南瓜矮凳** | `Φ 68 × H 40 cm` | 12 瓣均匀瓜棱分割，底部微收口 |
| **孟菲斯几何书架隔断** | `185 × 42 × 235 cm` | 粉色 S 形波浪竖板厚 `8 cm`、宽 `32 cm`、波幅 `12 cm`；底座高 `32 cm` |
| **巨型帝国水晶吊灯** | `Φ 180 × H 215 cm` | 底部离地净空 **`≥ 4.80 m`**（高出二层栏杆视觉线，避免遮挡二层通道） |
| **黄铜蘑菇台灯** | `Φ 28 × H 36 cm` | 灯罩半球高 `13 cm`，底座 `Φ 12 cm`，立柱 `Φ 2.2 cm` |
| **粉色波浪霓虹灯** | `165 × 6 × 45 cm` | 霓虹灯管直径 `Φ 16 mm`，安装中心标高距夹层地面 `2.15 m` |
| **威士忌酒具与雪茄套装** | 醒酒器 `10 × 10 × 24 cm`；古典杯 `Φ 8.5 × H 9.5 cm`；烟灰缸 `Φ 16 × H 4.5 cm`；雪茄盒 `32 × 22 × 12 cm` | 严格 1:1 真实物理尺寸，作为桌面微缩比例锚点 |

---

## 三、图纸排版规范（施工图 / 轴测图 / 单道具工程合图）

### 3.1 总体空间工程图（交付分辨率 ≥ 3840×2160 / 4K）
1. **平面布局施工图（Floor Plan）**：正交顶视图，白底深灰/黑色建筑CAD线稿+浅色材质填色分区，必须包含：比例尺（0–5m）、指北针、轴线编号（A–E / 1–6）、水渠水流箭头、标高符号（`±0.000`、`+0.150`、`-0.180`、`+2.400`、`+3.800`）及核心尺寸链。
2. **纵/横剖立面图（Sections & Elevations）**：标明穹顶标高 `+9.000`、吊灯底标高 `+4.800`、吧台 `+1.080`、拱桥 `+0.950`、水底 `-0.850`。
3. **40° 轴测剖切图（40° Isometric Cutaway）**：切除前墙与部分顶板，以 **40° 俯角正交轴测** 完整呈现：左侧书架+楼梯+霓虹卡座、中央水渠+拱桥+玻璃砖植物区、右侧大理石吧台+酒墙+二层连廊，便于 `ENV` 与 `MOD` 校验穿插关系与空间动线。

### 3.2 单道具三视图 + 工程合图排版模板（Sheet Spec）
每个核心道具（15 套）输出 1 张 **4K 横版工程合图（3840×2160, 16:9）**，采用统一四象限网格：
- **左半区（55%）**：严格无透视正交三视图（**Front 正视图**、**Side 侧视图**、**Top 顶视图**），三视图严格对齐辅助线，带毫米（mm）外部总长/总宽/总高与关键部位尺寸线。
- **右上区（25%）**：3/4 视角写实渲染参考图（中性浅灰 `#D8D8D8` 棚拍背景，柔和影棚布光，禁止环境杂色污染材质判断）。
- **右下区（20%）**：材质球色卡（3–5 个关键 Swatch 圆球+材质名称+粗糙度/金属度提示）+ 局部结构放大剖面（如拉扣缝线、镀铬管连接件、水磨石骨料比例）+ 右下角标准图签栏（项目名 `WineClub_V1`、资产编码 `WC_<Cat>_<Name>_v01`、版本号、尺寸总览）。

---

## 四、nanobanana 高质量 Prompt 工程与一致性控制方案

### 4.1 全局一致性控制策略（Visual Lock Strategy）
1. **参考图强绑定（Image-to-Image / Reference Weight）**：所有衍生图纸与单道具图均须挂载 `BATCH-0014-S06.webp` 作为主风格参考图（Style/Content Reference），避免颜色漂移与时代错位（如误生成极简北欧或赛博朋克元素）。
2. **色板词锚定（Color Token Anchoring）**：在所有 Prompt 中固定使用统一材质色彩描述词：
   - `"postmodern Memphis Milano luxury interior"`
   - `"large-chip colorful terrazzo (pink, cobalt blue, ochre, charcoal chips on cream base)"`
   - `"cobalt blue channel-tufted velvet"`, `"cognac oil-waxed Chesterfield leather"`, `"dusty millennial pink matte paint"`, `"black-and-white horizontal striped lacquer"`, `"brushed champagne brass"`, `"polished chrome tubular steel"`
3. **正交投影锁定（Orthographic Anti-Perspective Lock）**：生成工程图与三视图时，必须同时强调正向词（`strictly orthographic projection, zero perspective distortion, flat architectural blueprint alignment`）与反向避坑词（`no dramatic camera angle, no fisheye, no depth of field blur, no dark moody shadows`）。
4. **分步质检闭环**：生成后立即核对：① 比例是否符合第二章人体工学数值；② 三视图的前/侧/顶轮廓是否严格一一对应；③ 材质色相是否与原参考图一致。

### 4.2 建筑施工平面图 Prompt 模板（4K）
```text
[Reference: BATCH-0014-S06.webp]
Architectural technical floor plan and dimension drawing of the luxury postmodern Memphis-style indoor canal wine club shown in the reference image.
STRICTLY orthographic top-down architectural CAD blueprint style on clean crisp white drafting paper with refined dark charcoal linework and subtle pastel architectural color-coding.
Layout details: total width 14.8m, depth 20.0m. Center winding indoor blue-green water canal (width 3.2m) spanned by an arched terrazzo footbridge (1.5m wide). Foreground center terrazzo lounge island with a curved cobalt-blue sofa, round terrazzo coffee table, pink round pouf, and brown leather armchair. Left side features the geometric Memphis bookshelf, curved terrazzo staircase (15 steps) leading to an elevated pink arched lounge alcove, and a tall glass-block wall with tropical palm planter. Right side features a black-and-white striped platform, 5.8m white Carrara marble bar counter with 5 yellow bar stools, and an arched back-bar liquor wall. Massive black-and-white striped columns symmetrically placed.
Include clean metric dimension lines in millimeters (mm), architectural grid bubbles (A-E, 1-6), elevation callouts (±0.000, -0.180, +1.080, +2.400, +3.800), scale bar, and a professional architectural title block in the bottom right corner labeled "WineClub_V1 - Floor Plan".
Ultra-sharp vector-like line quality, 4K resolution, zero perspective distortion, zero dramatic lighting, clean technical presentation.
```

### 4.3 40° 轴测剖切图 Prompt 模板（4K）
```text
[Reference: BATCH-0014-S06.webp]
40-degree isometric architectural cutaway diorama illustration of the entire luxury postmodern Memphis-style indoor water-canal wine club from the reference image, rendered in crisp architectural presentation style on a clean light warm-gray studio background (#E8E6E1).
Cutaway removes the front facade wall and partial ceiling slab to clearly expose all interior zones and vertical circulation:
- Center: winding dark teal indoor water canal, terrazzo arched bridge with cobalt-blue square accent tiles and chrome handrails.
- Left: sculptural blue/pink/yellow Memphis bookshelf with vertical pink wavy ribbon, curved terrazzo staircase climbing to the pink arched mezzanine with neon wave sign and Chesterfield chairs, tall translucent glass-block wall behind lush tropical palms and Monstera planter.
- Right: elevated black-and-white striped bar deck, white Carrara marble bar counter, 5 yellow velvet chrome bar stools, arched golden backlit liquor bottle wall.
- Upper level & Ceiling: periwinkle-blue mezzanine walkway with glass railings, massive black-and-white horizontally striped columns with brass capitals, layered circular pink-and-ochre coffered dome suspending a grand multi-tiered crystal brass chandelier.
- Foreground lounge: cobalt-blue channel-tufted velvet sofa, round terrazzo drum coffee table, dusty-pink fluted ottoman, cognac tufted leather armchair.
Clean orthographic isometric projection (no perspective vanishing points), balanced bright studio daylight with soft warm interior practical accents so every geometry detail, stair step, and column proportion is crystal clear for 3D modeling reference, 4K ultra-detailed.
```

### 4.4 单道具三视图 + 工程合图 Prompt 模板（4K 通用骨架）
```text
[Reference: BATCH-0014-S06.webp]
Professional 3D production prop turnaround and engineering specification sheet for [ASSET_NAME] (Asset ID: [WC_CAT_NAME_v01]), accurately extracted from the reference image.
Clean 16:9 horizontal studio technical layout on neutral light gray background (#EAEAEA):
- LEFT HALF (55%): Strictly orthographic Front View, Side View, and Top View aligned horizontally and vertically with crisp architectural dimension lines in millimeters ([W]mm W x [D]mm D x [H]mm H), showing exact proportions, silhouettes, seam lines, and hardware details. Zero perspective distortion in the orthographic views.
- TOP RIGHT (25%): High-detail 3/4 perspective beauty render of the isolated prop under neutral soft studio lighting, accurately displaying true PBR material response without colored room bounce.
- BOTTOM RIGHT (20%): Material swatch breakdown circles ([MATERIAL_1], [MATERIAL_2], [MATERIAL_3]) plus a close-up construction callout showing [KEY_DETAIL_E.G._TUFTING_OR_JOINERY], and a neat technical title block "WineClub_V1 | [WC_CAT_NAME_v01]".
Exact design fidelity to the reference: [SPECIFIC_ASSET_DESCRIPTION].
Ultra-crisp 4K technical asset sheet, zero clutter, no cropped edges, studio lookdev clarity.
```

> **CPT 执行提示**：生成 15 个道具工程图时，将 `[ASSET_NAME]`、`[WC_CAT_NAME_v01]`、尺寸及材质参数直接从 `G:\WineClub_V1\PM\Pipeline_Tracker\asset_manifest.json` 中读取代入，确保全管线命名与尺寸完全一致。

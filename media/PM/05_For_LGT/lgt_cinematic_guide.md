# WineClub_V1 电影级室内布光（LGT）与 UE 5.8 多灯光方案技术指南

> **适用对象**：LGT（灯光师 / 调色与氛围设计 Agent）  
> **目标**：基于原参考图建立高水准主布光基准，并在此之上设计 **5 套高辨识度电影级灯光氛围方案**，通过 UE 5.8 **Data Layers** 实现零破坏一键切换与 MRQ 批量渲染。

---

## 一、电影级室内布光核心方法论（针对孟菲斯水景酒吧）

### 1.1 实用光驱动（Practical Motivator-First）
本空间色彩饱和度极高（钴蓝/珊瑚粉/明黄/黑白条纹），最忌“全屋无方向平光泛白”导致廉价塑料感。所有主光线必须拥有**可信的物理光源动机（Motivator）**：
1. **顶部主视觉锚点**：巨型水晶吊灯（核心向下暖金聚光 + 穹顶柔和泛光）。
2. **右侧戏剧墙面锚点**：通高背光酒柜墙（连续暖琥珀色面光，在黑白条纹地台与水渠水面投下修长金色倒影）。
3. **中景冷暖平衡锚点**：通高背光玻璃砖幕墙（纯净软光穿过龟背竹与棕榈叶，制造强烈树影剪影层次）。
4. **局部私密叙事点**：6–8 盏黄铜蘑菇台灯（极暖 2200–2500K 小光池，精准雕刻桌面威士忌杯、水磨石骨料与皮革拉扣高光）+ 左侧夹层粉色波浪霓虹灯 + 热带植物地埋上照射灯。

### 1.2 光比控制与冷暖色彩对比（Contrast Ratio & Color Separation）
- **经典电影光比（Key : Fill）**：推荐 **`4:1` 至 `6:1`**，允许拱门深处、沙发底部、水渠池底保留有细节的深邃暗部（勿用过强 SkyLight 填平阴影）。
- **空间纵深冷暖分层**：
  - **前景会客岛**：暗钴蓝沙发（冷暗基底） × 暖金蘑菇台灯（暖亮焦点）
  - **中景水渠与植物**：冷青蓝深水 + 翠绿上照植被 + 中性微暖玻璃砖背光
  - **右侧吧台与远景**：高亮暖琥珀酒墙与冷雾蓝二层连廊形成清晰视觉纵深。

### 1.3 体积雾（Volumetric Fog）与 ACES 调色基准
- **Exponential Height Fog（开启 Volumetric Fog）**：
  - 室内密度切勿过大（`Fog Density = 0.002 – 0.005`，`Extinction Scale = 0.35 – 0.65`），避免把黑白条纹柱与前景沙发洗灰。
  - 重点利用 `Volumetric Scattering Intensity` 在**吊灯下方、玻璃砖透光区、霓虹灯周边**营造细腻轻盈的空气呼吸感（局部可使用 `Local Volumetric Fog Volume` 精准控制）。
- **ACES Filmic Tonemapper 调色纪律**：
  - UE 5.8 默认采用 ACES 色调映射，高饱和度颜色（如珊瑚粉、钴蓝、霓虹粉）在高曝光下会自动柔和去饱和向白点过渡。
  - Post Process Color Grading 仅做克制微调（`Slope / Toe / Contrast` 调整幅度建议控制在 `±0.08` 内），保持 Macbeth 灰阶与肤色/木纹自然真实。

---

## 二、5 套高辨识度电影级灯光氛围方案矩阵

> LGT 须在 UE 5.8 中建立 5 个独立灯光 Data Layer，每套方案均需具备鲜明叙事气质与独立 Post Process Volume 调色设定，供审片打分对比。

| 方案编号与名称 | 艺术基调与电影参考 | 主色温与关键光源配比 | 主辅光比 | 体积雾 & ACES 调色策略 | 适用叙事场景 |
| :--- | :--- | :--- | :---: | :--- | :--- |
| **LGT_01：黄金时刻奢华主调（Golden Signature — 原图忠实增强版）** | 忠实还原并电影化升华 `BATCH-0014-S06.webp`：温暖琥珀奢华与冷青水波的巅峰平衡 | 吊灯 `2800K`、酒墙 `2600K`、蘑菇台灯 `2400K`、玻璃砖 `4200K` 柔暖白、霓虹 `#FF5CA8`、环境补光微冷 `6200K` | `5:1` | 轻薄金色微尘体积雾（Scatter `0.45`）；ACES 阴影微偏冷青 `(0.97, 0.99, 1.02)`、高光暖金 `(1.03, 1.00, 0.96)` | **默认主推交付版本** / 全景宣传片 |
| **LGT_02：午夜霓虹爵士（Midnight Neon Noir）** | 王家卫《花样年华》×《霓虹恶魔》深邃爵士夜色：压低顶光，突出粉紫霓虹与琥珀吧台戏剧反差 | 吊灯调暗至 `35%`（`2400K`）、**强化粉色波浪霓虹与青蓝水下池灯**、玻璃砖改为 **`7800K` 月光冷蓝背光**、吧台酒墙维持 `2500K` 强聚焦 | `8:1` | 强化霓虹与玻璃砖区域的局部丁达尔体积雾（Scatter `0.85`）；Shadow 压低至 `0.92` 深靛蓝，Bloom `0.65` 增强霓虹辉光 | 深夜 VIP 派对 / 情绪特写镜头 |
| **LGT_03：迈阿密午后阳光（Miami Sunlit Postmodern）** | 韦斯·安德森 × 迈阿密装饰艺术明媚午后：强烈日光斜射穿透玻璃砖与穹顶，水波焦散跃动全屋 | 外部 `Directional Light`（`5400K` 暖日光，42° 仰角）穿过玻璃砖与高侧窗投下**强烈斑驳龟背竹树影**；室内实用灯降至 `25%` 辅助点缀 | `4:1` | 透明清新体积雾（低密度 `0.002`，高方向性 Mie Scattering 呈现太阳光柱）；ACES 明快胶片感（饱和度 `+0.06`，微暖奶油白高光） | 空间建筑展示 / 空间材质验收 |
| **LGT_04：烛光私密雪茄廊（Velvet Chiaroscuro）** | 古典油画明暗对照法（Chiaroscuro）：极度私密奢华的威士忌雪茄沙龙，聚焦桌面光池 | 几乎关闭宏观顶光与玻璃砖背光（仅留 `10%` 幽蓝轮廓）；**蘑菇台灯（`2100K` 烛光色）与酒墙底层聚光成为绝对主角**，植物地埋灯勾勒剪影 | `10:1` | 细腻烟雾感低空体积雾（呼应桌面雪茄）；ACES 暗部浓郁巧克力暖黑，高光保留丰富威士忌琥珀质感，轻度胶片暗角（Vignette `0.35`） | 桌面酒具/皮椅近景微距特写 |
| **LGT_05：银幕青橙赛博画廊（Emerald & Amber Cinema）** | 丹尼斯·维伦纽瓦式当代艺术美术馆气质：冷翡翠绿水波与雕塑感暖金建筑切割 | 玻璃砖与水底主光推向**冷翡翠青（`6800K` 偏青）**，在黑白条纹柱侧投射雕塑感硬朗冷轮廓光；吊灯与吧台保持锐利 `3000K` 暖金，形成精准 Teal & Orange 补色张力 | `6:1` | 中等空间层次雾（远处二层连廊形成清晰空气透视衰减）；ACES 中性冷阴影 + 干净微暖高光，高对比度（Contrast `1.06`） | 建筑空间视觉大片 / 导演剪辑版 |

---

## 三、UE 5.8 Data Layers 多套灯光方案管理与无缝切换规范

> **UE 5.8 最佳实践**：摒弃传统烘焙型 Lighting Scenarios Sublevel，全面采用 **World Partition Data Layers** + **全动态 Movable Lumen 光源**，支持编辑器内一键切换、蓝图运行时切换及 MRQ 自动化批量渲染全部 5 套方案！

### 3.1 Data Layer 命名与层级架构
打开 `Window > World Partition > Data Layers`，创建以下 6 个 Data Layer Asset（存放于 `/Game/WineClub/Maps/DataLayers/`）：
- `DL_Env_Base`（常驻开启）：建筑壳体、家具、水景、植被、实用灯具几何本体（**不含变动光源与 PPV**）。
- `DL_LGT_01_GoldenSignature`（默认 Activated）
- `DL_LGT_02_MidnightNeon`（Unloaded）
- `DL_LGT_03_MiamiSunlit`（Unloaded）
- `DL_LGT_04_VelvetChiaroscuro`（Unloaded）
- `DL_LGT_05_EmeraldAmber`（Unloaded）

### 3.2 每个灯光 Data Layer 内部必须包含的独立对象
为防止多套灯光互相污染，每个 `DL_LGT_0X_*` 均独立封装一套完整灯光组：
1. 专属 `DirectionalLight`（室外直射光，夜间方案可禁用）与 `SkyLight`（`Real Time Capture = True` 或绑定专属 HDRI Cubemap）。
2. 专属室内 `RectLight` / `SpotLight` / `PointLight` 阵列（**全部 Mobility = `Movable`**，确保 Lumen 切换瞬间实时刷新无残留光照缓存）。
3. 专属 `ExponentialHeightFog`（各自独立的雾密度、雾色与体积雾参数）。
4. 专属 `PostProcessVolume`（`Infinite Extent = True`，`Priority = 10`，**锁定固定手动曝光 EV100**，各自独立的 ACES Color Grading 与 Bloom 参数）。
5. 实用灯具自发光控制器（可选 `Material Parameter Collection: MPC_WC_LightingMood`，控制酒墙背光、霓虹管、吊灯灯芯与玻璃砖的统一自发光倍率）。

### 3.3 蓝图 / Python 一键切换与 MRQ 批量渲染要点
- **切层规范**：切换前将另外 4 个 `DL_LGT_*` 状态设为 `Unloaded`，仅将目标 `DL_LGT_0X_*` 设为 `Activated`（确保同屏同时只有 1 个激活的 PostProcessVolume 与 ExponentialHeightFog）。
- **MRQ 批量输出 5 套对比图/视频**：在 Movie Render Queue 中配置 5 个 Job（或使用 Level Sequence 的 **Data Layer Track**），每个 Job 指定对应的 `DL_LGT_0X_*` 激活状态，并在 `Warm Up Count = 64` 下自动连续渲染全部 5 套灯光方案的主镜头静帧与漫游短片，输出至 `G:\WineClub_V1\UE\Renders\LGT_Compare\` 供评审系统左右卷帘对比！

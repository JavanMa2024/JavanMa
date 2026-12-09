# WineClub_V1 全项目进度总看板与跨部门资产追踪表

> **维护责任人**：PM（制片经理兼技术资料研究员）  
> **配套机器可读数据源**：`G:\WineClub_V1\PM\Pipeline_Tracker\asset_manifest.json`  
> **参考图基准**：`G:\WineClub_V1\CPT\NB\BATCH-0014-S06.webp`  
> **全管线门禁规则**：每环节须满足 **自动 QA=PASS**、返修轮次 **增幅 ≥ 20%**、终审得分 **≥ 90 分** 方可流转下一部门。

---

## 一、管线总体阶段里程碑（Pipeline Milestones）

| 阶段 | 负责 Agent | 核心交付物 | 质量门禁要求 | 当前状态 |
| :--- | :---: | :--- | :--- | :---: |
| **M0：制片规范与技术基建** | `PM` | 6 部门技术指南 + Blender 5.3 QA 脚本 + 资产总表 | 全部文档与脚本验证可用 | 🟢 **COMPLETED** |
| **M1：概念工程图与三视图** | `CPT` | 4K 施工平面/立面图 + 40° 轴测剖切图 + 15 套道具工程合图 | 尺寸合规、三视图无透视、评审 ≥ 90 分 | 🟡 **READY TO START** |
| **M2：审片打分系统搭建** | `TD` | 左右卷帘对比器 + 轮次曲线 + ≥20% 增幅校验 + 90 分状态机 | 读取 `asset_manifest.json` 正常运行 | 🟡 **READY TO START** |
| **M3：高精度四边面建模与UV** | `MOD` | 15 套 `.blend/.fbx` + 全套 `qa_mesh_validator.py` 报告 | 0 N-gons、10k–500k 面、UV 完整、≥ 90 分 | ⚪ **PENDING M1** |
| **M4：PBR 材质与 LookDev 棚拍** | `LDV/TEX` | 5 套 Master Material + 全部 MI/2K–4K 贴图 + Macbeth/金属球棚拍图 | 物理参数合规、无溢出、棚拍 ≥ 90 分 | ⚪ **PENDING M3** |
| **M5：UE 5.8 场景组装与特效** | `ENV` | `L_WineClub_Main` 完整组装 + 水景/焦散/热带植被/Niagara + 1080p 漫游 | 零穿插、Lumen 无斑块、≥ 90 分 | ⚪ **PENDING M4** |
| **M6：5 套电影级灯光与终版渲染** | `LGT` | 5 套 Data Layer 灯光氛围 + MRQ 1080p 对比静帧与终版漫游影片 | 5 套风格鲜明、ACES 高级感、≥ 90 分 | ⚪ **PENDING M5** |

---

## 二、15 套核心道具与建筑模块流转追踪总表

| # | 资产编号（Asset ID） | 中文名称与归属区域 | 优先级 | 目标尺寸 W×D×H (m) | 目标面数区间 | 当前环节 | 轮次 | QA 状态 | CPT 评分 | 用户评分 | 当前状态 |
| :---: | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **01** | `WC_ARCH_MainShell_v01` | 主体建筑壳体（水渠/拱门/同心圆藻井/二层连廊/条纹地台） | P0 | `14.80 × 20.00 × 9.00` | 80k–350k | CPT | R0 | PENDING | — | — | `NOT_STARTED` |
| **02** | `WC_ARCH_TerrazzoBridge_v01` | 彩色水磨石拱桥（嵌钴蓝方砖 + 弧形不锈钢扶手） | P0 | `3.60 × 1.50 × 2.00` | 25k–120k | CPT | R0 | PENDING | — | — | `NOT_STARTED` |
| **03** | `WC_ARCH_TerrazzoStaircase_v01` | 左侧水磨石转角楼梯 + 弧形不锈钢扶手与水渠低护栏 | P0 | `4.80 × 2.20 × 3.35` | 30k–150k | CPT | R0 | PENDING | — | — | `NOT_STARTED` |
| **04** | `WC_ARCH_StripedColumn_v01` | 黑白横向条纹烤漆圆柱（含黄铜柱头环，大/小规格） | P0 | `0.90 × 0.90 × 7.80` | 15k–60k | CPT | R0 | PENDING | — | — | `NOT_STARTED` |
| **05** | `WC_ARCH_GlassBlockWall_v01` | 通高背光玻璃砖幕墙 + 底部弧形水磨石热带植物花坛 | P0 | `3.40 × 1.60 × 7.60` | 30k–140k | CPT | R0 | PENDING | — | — | `NOT_STARTED` |
| **06** | `WC_FURN_MemphisBookshelf_v01` | 左前景孟菲斯撞色几何书架（粉色S波浪板 + 书/球/红锥） | P0 | `1.85 × 0.42 × 2.35` | 35k–150k | CPT | R0 | PENDING | — | — | `NOT_STARTED` |
| **07** | `WC_FURN_BlueVelvetSofa_v01` | 深钴蓝瓜棱丝绒弧形沙发（镀铬U形管扶手 + 双抱枕） | P0 | `2.30 × 0.98 × 0.82` | 60k–260k | CPT | R0 | PENDING | — | — | `NOT_STARTED` |
| **08** | `WC_FURN_ChesterfieldChair_v01` | 复古油蜡棕皮革菱格拉扣切斯特菲尔德扶手椅（含铜钉） | P0 | `1.08 × 0.92 × 0.78` | 80k–320k | CPT | R0 | PENDING | — | — | `NOT_STARTED` |
| **09** | `WC_FURN_TerrazzoCoffeeTable_v01` | 彩色大颗粒水磨石圆形鼓状茶几 | P1 | `1.15 × 1.15 × 0.42` | 12k–45k | CPT | R0 | PENDING | — | — | `NOT_STARTED` |
| **10** | `WC_FURN_PinkVelvetOttoman_v01` | 脏粉色瓜棱南瓜造型丝绒圆矮凳（Pouf） | P1 | `0.68 × 0.68 × 0.40` | 20k–85k | CPT | R0 | PENDING | — | — | `NOT_STARTED` |
| **11** | `WC_FURN_MarbleBarSet_v01` | 卡拉拉白大理石吧台 + 拱形背光黄铜酒墙 + 5把黄色高脚吧椅 | P0 | `5.80 × 1.60 × 5.20` | 80k–380k | CPT | R0 | PENDING | — | — | `NOT_STARTED` |
| **12** | `WC_LGT_CrystalChandelier_v01` | 巨型多层阶梯式帝国水晶黄铜主吊灯 | P0 | `1.80 × 1.80 × 2.15` | 90k–420k | CPT | R0 | PENDING | — | — | `NOT_STARTED` |
| **13** | `WC_LGT_BrassMushroomLamp_v01` | 复古拉丝黄铜半球蘑菇台灯 / 吧台灯（多处复用） | P1 | `0.28 × 0.28 × 0.36` | 12k–40k | CPT | R0 | PENDING | — | — | `NOT_STARTED` |
| **14** | `WC_LGT_PinkWaveNeon_v01` | 夹层粉色波浪霓虹壁灯 + 复古乳白球形壁灯/落地灯组 | P1 | `1.65 × 0.12 × 0.45` | 12k–50k | CPT | R0 | PENDING | — | — | `NOT_STARTED` |
| **15** | `WC_PROP_WhiskyCigarSet_v01` | 切面水晶醒酒器、威士忌杯、黄铜烟灰缸雪茄、雪茄盒与酒瓶组 | P1 | `0.65 × 0.45 × 0.34` | 25k–120k | CPT | R0 | PENDING | — | — | `NOT_STARTED` |

---

## 三、跨部门返修单标准模板（Cross-Department Revision Ticket）

当任一资产在审片中 `< 90` 分或未通过 `≥ 20%` 增幅检验或 QA 失败时，由评审方/TD/PM 填写并派发至责任 Agent：

```markdown
### 返修工单 [REV-WC-<序号>]
- **资产编号**：`WC_<Category>_<PropName>_v01`
- **触发环节**：`CPT / MOD / LDV / ENV / LGT`
- **当前轮次 → 目标轮次**：`R1 → R2`
- **当前得分 / 门禁缺口**：CPT 得分 `XX` / 用户得分 `XX`（目标 `≥ 90`，本轮最低合格增幅 `≥ 20%`）
- **QA 报告路径**：`G:\WineClub_V1\MOD\reports\..._qa.json`
- **核心问题清单（逐项可验收）**：
  1. [几何/造型] 具体部位偏差描述 + 原图对照位置（如：沙发瓜棱间距偏宽、缺乏内陷折痕）。
  2. [尺寸/拓扑] 量化偏差（如：吧台高度实测 0.92m，须修正至 1.08m；存在 14 个 N-gons 须清零）。
  3. [材质/灯光] 具体物理问题（如：皮革 Roughness 过低像塑料，须提升至 0.28–0.46 并加褶皱 AO）。
- **明确验收标准（Definition of Done）**：
  - [ ] `qa_mesh_validator.py` 返回 `STATUS=PASS`
  - [ ] 提交前后轮次对比图至 TD 审片系统，复评达 `≥ 90` 分
```

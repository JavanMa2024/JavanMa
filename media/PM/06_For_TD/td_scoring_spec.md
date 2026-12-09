# WineClub_V1 审片打分系统（TD）数据结构、交互与命名规范

> **适用对象**：TD（Pipeline Technical Director / 审片与打分系统开发 Agent）  
> **核心职责**：为全管线（`CPT` → `MOD` → `LDV/TEX` → `ENV` → `LGT`）提供统一的资产命名标准、可视化审片打分界面、质量门禁状态机与跨部门数据接口。

---

## 一、全管线统一资产命名规范（Strict Naming Convention）

### 1.1 标准资产编码格式
```text
WC_<Category>_<PropName>_v<NN>
```
- **项目前缀**：固定为 `WC`（WineClub_V1）。
- **资产分类码 `<Category>`（严格大写枚举）**：
  - `ARCH`：建筑主体、水渠、拱桥、楼梯、条纹柱、玻璃砖幕墙
  - `FURN`：核心家具、沙发、扶手椅、茶几、矮凳、书架、吧台酒柜套装
  - `LGT`：主吊灯、蘑菇台灯、霓虹壁灯、球形灯具
  - `PROP`：威士忌醒酒器、酒杯、雪茄盒、烟灰缸、陈列酒瓶与小装饰品
  - `ENV`：整场整合关卡与漫游渲染产物（如 `WC_ENV_MainHall_v01`）
- **资产名称 `<PropName>`**：大驼峰英文（PascalCase），禁止空格、中文与特殊符号（如 `BlueVelvetSofa`、`TerrazzoBridge`）。
- **版本号 `v<NN>`**：两位数字递增（`v01`、`v02`… 对应迭代轮次 Round 1、Round 2…）。

### 1.2 跨环节文件后缀映射规范
| 部门 / 环节 | 文件路径规范 | 命名示例 |
| :--- | :--- | :--- |
| **CPT（概念工程合图）** | `G:\WineClub_V1\CPT\Sheets\` | `WC_FURN_BlueVelvetSofa_v01_sheet.png` |
| **MOD（高模 FBX / Blend / QA）** | `G:\WineClub_V1\MOD\assets\` & `reports\` | `WC_FURN_BlueVelvetSofa_v01.fbx` / `..._qa.json` |
| **LDV/TEX（贴图与棚拍图）** | `G:\WineClub_V1\TEX\lookdev\` | `T_WC_BlueVelvet_BC.png` / `WC_FURN_BlueVelvetSofa_v01_ldv.png` |
| **ENV（UE 资产与漫游视频）** | `/Game/WineClub/Assets/<Cat>/` | `SM_WC_FURN_BlueVelvetSofa_v01` / `MI_WC_BlueVelvet` |
| **LGT（5 套灯光渲染对比）** | `G:\WineClub_V1\UE\Renders\LGT_Compare\` | `WC_ENV_MainHall_LGT01_GoldenSignature_v01.png` |

---

## 二、审片打分系统核心交互设计规范（UI/UX Spec）

TD 构建的影视级审片打分 Web/桌面系统（建议单页应用或本地轻量服务，读取 `G:\WineClub_V1\PM\Pipeline_Tracker\asset_manifest.json` 与审片记录 JSON）必须具备以下 4 大核心功能模块：

### 2.1 左右卷帘对比器（Split-Screen Wipe Comparator）
- **核心交互**：支持在任意两个视觉版本之间拖拽垂直分割线（0%–100% 丝滑滑动，支持键盘方向键微调与一键居中 50%），并支持 **滚轮缩放（Zoom 100%–400%）+ 同步拖拽平移（Synced Pan）**。
- **对比模式切换**：
  1. **原图 vs 当前产出**（`BATCH-0014-S06.webp` 或 CPT 工程图 vs 当前 MOD/LDV/LGT 渲染图）
  2. **上一轮（Round N-1）vs 本轮（Round N）**（直观验证迭代提升幅度）
  3. **多灯光横评模式**（LGT_01 ~ LGT_05 任意两套方案左右卷帘对比）
- **画质辅助检视工具**：可选开启网格比例线（Rule of Thirds / 中心线）、亮度直方图（检验曝光/灰球基准）与差异热力图模式。

### 2.2 轮次成长曲线与维度雷达图（Iteration Trend & Rubric Breakdown）
- **折线成长曲线**：横轴为迭代轮次（`R1, R2, R3...`），纵轴为得分（`0–100`），同时绘制 **CPT/AI 专业评分曲线** 与 **用户（总监）终审评分曲线**，并在 `Y = 90` 处绘制醒目绿色门禁达标虚线（Gate Threshold）。
- **分项增幅标注**：相邻两轮之间自动标注百分比增幅徽章（如 `+24.5% ✅` 绿色达标 / `+11.2% ⚠️ 未达 ≥20% 增幅要求` 红色预警）。

### 2.3 五维量化打分体系（总分 100 分）
不同环节共享统一的 0–100 百分制框架，权重按部门精准配置：

| 评分维度 | CPT（工程图纸） | MOD（建模拓扑） | LDV（材质棚拍） | ENV（场景组装） | LGT（电影灯光） |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **1. 原图忠实度 / 造型轮廓** | 30% | 30% | 25% | 25% | 20% |
| **2. 建筑比例 / 人体工学精度** | 25% | 20% | 10% | 25% | 10% |
| **3. 工艺细节 / 拓扑或PBR真实度** | 20% | 30%（含QA自动校验） | 35% | 20% | 25% |
| **4. 构图规范 / UV或空间穿插洁净度** | 15% | 20% | 15% | 15% | 15% |
| **5. 电影质感 / 艺术审美与氛围感染力** | 10% | — | 15% | 15% | 30% |

---

## 三、质量门禁状态机与 ≥20% 增幅自动校验规则

### 3.1 资产审批状态机（State Machine）
```text
[NOT_STARTED] ──► [IN_PROGRESS] ──► [PENDING_REVIEW]
                                           │
                      ┌────────────────────┴────────────────────┐
                      ▼                                         ▼
           (Score >= 90 且 QA=PASS)                  (Score < 90 或 QA=FAIL)
                      │                                         │
                      ▼                                         ▼
               [APPROVED_GATE]                        [REVISION_REQUIRED]
         (自动解锁下一环节流转)                      (强制触发返修单 + R+1)
```
- **严格门禁条件（`APPROVED_GATE`）**：
  1. **自动化质检通过**：MOD 环节必须先通过 `qa_mesh_validator.py`（`status == "PASS"`，`ngon_count == 0`），否则系统拒绝进入人工高分通道（最高分强制封顶 `59` 分）。
  2. **双轨得分门禁**：`cpt_score >= 90` **且**（当用户已打分时）`user_score >= 90`；若用户尚未打分则进入 `AWAITING_USER_SIGNOFF` 等待最终拍板。

### 3.2 返修轮次 `≥ 20%` 增幅自动校验算法
当资产因未达 90 分进入返修（Round $k \ge 2$）时，系统自动计算本轮相较上一轮的提升幅度，防止“挤牙膏式无效微调”：

1. **相对增幅公式（Standard Improvement Rate）**：
   $$\Delta_{\text{rel}} = \frac{S_k - S_{k-1}}{S_{k-1}} \times 100\%$$
2. **剩余空间收敛增幅（Gap-Closure Rate，防止 80→92 分仅 15% 相对增幅被误判）**：
   $$\Delta_{\text{gap}} = \frac{S_k - S_{k-1}}{100 - S_{k-1}} \times 100\%$$
3. **自动校验判定逻辑（TD 代码实现准则）**：
   - 若 $S_k \ge 90$：直接判定 **`GATE_PASSED`**（已越过 90 分高质量红线，无需强求超 100 分）。
   - 若 $S_k < 90$ 且 $S_{k-1} < 75$：强制要求 $\Delta_{\text{rel}} \ge 20\%$（例如 60 分返修后必须 $\ge 72$ 分），否则标红 **`INSUFFICIENT_IMPROVEMENT`** 并强制触发根因复盘与升级返修单。
   - 若 $S_k < 90$ 且 $S_{k-1} \ge 75$：要求 $\Delta_{\text{rel}} \ge 20\%$ **或** $\Delta_{\text{gap}} \ge 50\%$（例如 80 分必须至少修到 90 分），确保每一轮返修都带来肉眼可见的质变飞跃！

---

## 四、统一 JSON 数据结构规范（TD 读写接口 Schema）

### 4.1 单次审片打分记录 Schema（`review_record.json`）
```json
{
  "schema_version": "1.0.0",
  "project": "WineClub_V1",
  "asset_id": "WC_FURN_BlueVelvetSofa_v01",
  "stage": "MOD",
  "round": 2,
  "timestamp_utc": "2026-12-09T08:30:00Z",
  "artifacts": {
    "reference_image": "G:\\WineClub_V1\\CPT\\NB\\BATCH-0014-S06.webp",
    "previous_render": "G:\\WineClub_V1\\MOD\\renders\\WC_FURN_BlueVelvetSofa_v01_r1.png",
    "current_render": "G:\\WineClub_V1\\MOD\\renders\\WC_FURN_BlueVelvetSofa_v01_r2.png",
    "qa_report_json": "G:\\WineClub_V1\\MOD\\reports\\WC_FURN_BlueVelvetSofa_v01_qa.json"
  },
  "qa_gate": {
    "auto_qa_required": true,
    "auto_qa_status": "PASS",
    "ngon_count": 0,
    "polygon_count": 68420
  },
  "scores": {
    "cpt_rubric": {
      "silhouette_fidelity": 92,
      "ergonomic_proportion": 95,
      "craft_detail_topology": 91,
      "uv_cleanliness": 90,
      "artistic_polish": 92
    },
    "cpt_total": 92.1,
    "user_total": 91.0,
    "effective_score": 91.0
  },
  "delta_check": {
    "previous_score": 71.0,
    "relative_gain_pct": 28.17,
    "gap_closure_pct": 68.97,
    "meets_20pct_rule": true,
    "meets_90_gate": true
  },
  "gate_decision": "APPROVED_GATE",
  "feedback_notes": "瓜棱丝绒褶皱自然饱满，镀铬管径与U形扶手曲率完全匹配参考图，0 N-gons 质检通过，准予流转至 LDV。"
}
```

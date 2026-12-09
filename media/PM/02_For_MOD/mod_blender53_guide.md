# WineClub_V1 Blender 5.3 自动化建模（MOD）与拓扑/UV 技术指南

> **适用对象**：MOD（3D 建模师 / Python 程序化建模 Agent）  
> **目标软件版本**：**Blender 5.3.0**（本地路径：`C:\Program Files\Blender Foundation\Blender 5.3\blender.exe`）  
> **配套自动化质检脚本**：`G:\WineClub_V1\PM\02_For_MOD\qa_mesh_validator.py`

---

## 一、Blender 5.3.0 Headless `bpy` 脚本开发核心注意事项

经实测本地已安装 **Blender 5.3.0 Release**，结合 Blender 5.0–5.3 API 演进，编写后台无人值守建模脚本须严格遵守以下规范：

### 1.1 Headless 启动标准命令（Windows PowerShell）
```powershell
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" `
    --background `
    --factory-startup `
    --python "G:\WineClub_V1\MOD\scripts\build_prop.py" `
    -- --output "G:\WineClub_V1\MOD\assets\WC_FURN_BlueVelvetSofa_v01.fbx"
```
- `--factory-startup`：避免本地插件干扰，确保每次构建可复现。
- `--` 之后的参数由脚本通过 `sys.argv[sys.argv.index("--") + 1:]` 解析。

### 1.2 Blender 5.x API 破坏性变更避坑清单
1. **禁用 RNA 字典式访问**：Blender 5.x 移除了对运行时 RNA 属性的字典查找（如 `scene['cycles']`），必须使用标准属性点号访问（如 `scene.cycles` 或 `obj.modifiers.get("Bevel")`）。
2. **严格枚举大小写（Strict Enum Enforcement）**：所有 `bpy.ops` 和 `bmesh.ops` 的枚举参数必须使用**全大写标准标识符**，例如 `affect='EDGES'`、`offset_type='OFFSET'`、`method='ANGLE_BASED'`、`axis_forward='-Y'`。
3. **变换矩阵操作**：优先使用 `obj.matrix_world` 或 Blender 5.x 原生 `Matrix` 组合，建模完成后**必须执行 `bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)`**，确保导出资产 Scale 恒为 `(1.0, 1.0, 1.0)`、Rotation 为 `(0, 0, 0)`，原点（Pivot）位于资产底部中心 `(0, 0, 0)`（吊灯为顶部挂点中心）。
4. **UV 层安全访问（Unified Attributes 架构）**：在 `bmesh` 中务必使用 `uv_layer = bm.loops.layers.uv.verify()`，在 `Mesh` 数据块中使用 `mesh.uv_layers.active` 检查是否存在，禁止依赖旧版硬编码自定义数据层索引。
5. **纯后台上下文安全（Context Override）**：在 `--background` 模式下没有 3D Viewport 窗口，尽量使用 **`bmesh` + 修改器 API（非 `bpy.ops`）** 完成几何构建；仅在 UV 展开等必须使用 `bpy.ops` 的场合先显式设置 `bpy.context.view_layer.objects.active = obj` 并选中目标物体。

---

## 二、纯四边面（All-Quads / Zero N-gons）高级硬表面与软包建模方案

> **硬性红线**：所有英雄资产与建筑模块导出前必须满足：**N-gons 数量 = 0**，**总面数（Triangles/Faces 取决于评估口径，质检脚本同时输出 Polygons 与 Triangles）控制在 `10,000 – 500,000` 区间**，无非流形边、无翻转法线。

### 2.1 硬表面倒角与防 N-gon 黄金工作流（适用于孟菲斯书架、大理石吧台、水磨石茶几、吊灯黄铜件）
1. **禁止直接在未切分的大平面上做局部 Inset/Bevel 后不管**：
   - 使用 **Bevel Modifier** 时设置：
     - `mod.limit_method = 'WEIGHT'` 或 `'ANGLE'`（角度阈值 `math.radians(30)`）
     - `mod.segments = 2` 或 `4`（偶数段可确保中间留出清晰硬边循环，配合 SubD 绝不产生三角/五边极点）
     - `mod.miter_outer = 'MITER_ARC'`（避免外角尖刺重叠）
     - `mod.use_clamp_overlap = True`
2. **圆柱/圆盘封盖去 N-gon（杜绝 32 边大圆盖）**：
   - 使用 `bmesh.ops.create_cone(..., cap_ends=False)` 创建无封盖圆柱，然后选择端面边界环执行 **`bpy.ops.mesh.fill_grid()`（Grid Fill）**，自动生成 100% 纯四边面网格封口！
   - 若为偶数段环形（如 32/48/64 段），Grid Fill 永不失败且法线平滑极佳，最适合水磨石圆茶几、黑白条纹柱、黄铜蘑菇灯罩。
3. **布尔运算后的四边面清理**：
   - 拱门开洞（如主体墙体拱门、拱桥拱圈）**严禁直接裸 Boolean 后导出**。优先采用 **桥接循环（Bridge Edge Loops）** 或 **带预设支撑环的拓扑挤出** 直接构建半圆拱；若必须用 Boolean（`EXACT` 求解器），完成后立即运行 `bmesh.ops.triangulate` -> `bmesh.ops.join_triangles`（限角 `40°`）或手工布线消除全部 N-gons。

### 2.2 软包拉扣与瓜棱褶皱自动化建模方案
本场景三大英雄软包资产（深蓝瓜棱丝绒沙发、粉色南瓜矮凳、油蜡皮拉扣切斯特菲尔德椅）推荐采用以下高精度四边面算法：

#### A. 瓜棱造型（深蓝丝绒沙发 `WC_FURN_BlueVelvetSofa` & 粉色矮凳 `WC_FURN_PinkVelvetOttoman`）
- **数学鼓包公式（Parametric Channel Tufting）**：
  1. 构建高密度均匀四边面基础体（每条瓜棱沿宽度方向至少 8–10 段，纵向 16–24 段）。
  2. 对每个顶点计算其在单瓣宽度内的归一化相位 $u \in [0, 1]$，沿法线方向位移：
     $$\Delta n = A \cdot (\sin(\pi u))^{0.75} - D_{\text{crease}} \cdot \exp\left(-\frac{\min(u, 1-u)^2}{2\sigma^2}\right)$$
     - 缝隙处（$u \to 0$ 或 $1$）自动形成自然内陷折痕（Crease），中部形成饱满圆润的丝绒弧面。
  3. 叠加 1 级 `Subdivision Surface`（Catmull-Clark, `levels=2`）并叠加细微低频布料微皱（3D Simplex/Perlin Noise 幅度 `1.5–2.5 mm`），彻底告别 CG 塑料感。

#### B. 菱格深度拉扣（切斯特菲尔德皮椅 `WC_FURN_ChesterfieldChair`）
- **4 步纯四边面 Diamond Tufting 算法**：
  1. 建立规则菱格对角拓扑网格（利用 `Poke Faces` + `Tris to Quads` 或旋转 45° 棋盘网格），将每个拉扣中心点定义为拉扣顶点集 `tuft_verts`。
  2. 对 `tuft_verts` 执行 `bmesh.ops.bevel(affect='VERTICES', offset=0.012, segments=2)` 形成圆形凹坑四边面环，将中心内缩 `28–35 mm`（沿负法线方向）。
  3. 沿连接相邻拉扣的 X 形折痕边（Fold Edges）应用 **尖锐折痕挤压（Pinch & Crease）**：将折痕边微向内拉 `4–6 mm`，并使相邻面鼓起形成蓬松菱形皮垫（Pillow Inflation）。
  4. 在每个凹坑中心独立生成一枚高模皮包扣（Quad Sphere 压扁，直径 `18 mm`），以及在扶手前缘沿曲线阵列生成黄铜铆钉（直径 `11 mm`，间距 `22 mm`）。

### 2.3 曲线管道与波浪造型（镀铬扶手、粉色波浪霓虹灯、S 形书架波浪板）
- 全部使用 `bpy.data.curves`（`BEZIER` 或 `POLY` + NURBS 平滑）配合 `bevel_depth` 与 `resolution_u=24` 生成，转网格前确认 `bevel_resolution=8`（生成 32 段圆管），转网格后对两端面做 `Grid Fill` 四边面封盖，确保 0 N-gons 且圆管高光无棱角折痕。

---

## 三、UV 展开、Texel Density 规范与 FBX 导出标准

### 3.1 统一纹素密度（Texel Density）标准
| 资产类别 | 贴图分辨率目标 | 目标 Texel Density（像素 / 米） | UV 布局要求 |
| :--- | :--- | :--- | :--- |
| **近景英雄道具**（沙发、皮椅、茶几、酒具、蘑菇灯） | `4096 × 4096`（4K） | **`10.24 px/cm`**（1024 px/m） | 0–1 象限无重叠（除非对称复用且偏移至 U+1），Island Margin ≥ `0.004` |
| **中型建筑与功能件**（书架、吧台、拱桥、吊灯） | `4096 × 4096`（4K） | **`5.12 – 10.24 px/cm`** | 关键可见面优先分配高 TD，背墙不可见面可缩至 50% |
| **大型平铺建筑表面**（墙面乳胶漆、水磨石地板、黑白柱） | `2048–4096`（Tileable） | **`5.12 px/cm`**（允许超 0–1 平铺） | 必须保持 **UV 世界比例一致且方向对齐**（例如黑白条纹柱 UV 必须完全水平对齐，水磨石无拉伸） |

### 3.2 Headless 自动 UV 展开 + Lightmap UV2 方案
- **UVMap（Channel 0 - 材质主 UV）**：硬表面优先按锐边角度（`> 42°`）标记 Seams 后执行 `bpy.ops.uv.unwrap(method='ANGLE_BASED', margin=0.004)`；复杂曲线件可用 `smart_project(angle_limit=math.radians(66), island_margin=0.005)` 后执行 `average_islands_scale()` + `pack_islands(margin=0.005)`。
- **LightmapUV（Channel 1 - UE 辅助通道）**：虽然 UE 5.8 采用 Lumen 动态全局光照，但仍建议统一创建无重叠的 `UVMap_LM` 通道（严格在 `[0, 1]` 区间内），以兼容 UE 烘焙 AO 遮罩与顶点/贴图混合。

### 3.3 导出至 Unreal Engine 5.8 的 FBX 黄金参数
```python
bpy.ops.export_scene.fbx(
    filepath=output_fbx_path,
    use_selection=True,
    global_scale=1.0,
    apply_unit_scale=True,
    apply_scale_options='FBX_SCALE_ALL',
    axis_forward='-Y',
    axis_up='Z',
    mesh_smooth_type='FACE',      # 防止 UE 报 "No smoothing group information found"
    use_tspace=True,              # 导出完整切线空间，确保法线贴图零接缝
    use_mesh_modifiers=True,
    add_leaf_bones=False,
    bake_anim=False,
)
```

---

## 四、自动化质检脚本使用说明（`qa_mesh_validator.py`）

每次 `MOD` 完成建模并输出 `.blend` 或 `.fbx` 后，**必须**调用 PM 提供的标准化质检脚本执行强制体检，未达 `PASS` 不得交付下游 `LDV/TEX`：

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" `
    --background --factory-startup `
    --python "G:\WineClub_V1\PM\02_For_MOD\qa_mesh_validator.py" `
    -- `
    --input "G:\WineClub_V1\MOD\assets\WC_FURN_BlueVelvetSofa_v01.fbx" `
    --report "G:\WineClub_V1\MOD\reports\WC_FURN_BlueVelvetSofa_v01_qa.json" `
    --min-faces 10000 --max-faces 500000 `
    --expected-dims "2.30,0.98,0.82" --dim-tolerance 0.12
```

### 质检项与通过门槛
1. **面数范围**：总面数（Polygons）须在 `10,000 – 500,000` 之间（可通过 `--min-faces` / `--max-faces` 按资产规格微调）。
2. **N-gons 零容忍**：`ngon_count == 0`（任何 >4 顶点的多边形均直接判 `FAIL`）。
3. **Quads/Tris 比例**：四边面占比建议 `≥ 90%`（严格硬红线 `≥ 85%` 发出告警，纯硬表面/软包应尽量接近 98–100%）。
4. **网格健康度**：`non_manifold_edges == 0`（除非明确允许开口底面 `--allow-boundary-edges`）、无零面积退化面、自动基于质心/包围盒及连通片体积符号检测**翻转法线（Inverted Normals）**。
5. **UV 完整性**：每个 Mesh 必须至少有 1 个 UV 层，输出 UV 坐标边界 `[min_u, max_u, min_v, max_v]`、越界比例（Tileable 建筑资产可传 `--allow-uv-tiling`）及平均 UV 覆盖率。
6. **现实世界包围盒尺寸**：自动计算合并后的世界空间包围盒 `(width_X, depth_Y, height_Z)`（米 & 厘米双单位），并与 `--expected-dims` 进行容差比对，防止 100 倍单位缩放事故。

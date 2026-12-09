# WineClub_V1 场景组装与渲染（ENV）UE 5.8 完整技术方案

> **适用对象**：ENV（UE 5.8 场景组装 / 植被水景特效 / Movie Render Queue 渲染 Agent）  
> **核心目标**：将 15 套已通过 LookDev 的资产精准组装为符合 `BATCH-0014-S06.webp` 建筑坐标系的 UE 5.8 奢华水景俱乐部关卡，实现电影级室内水景、热带植被、大气粒子与 1080p 无噪点 Lumen 遨游视频输出。

---

## 一、UE 5.8 项目与关卡基础架构规范

### 1.1 目录结构规范（Content Browser）
```text
/Game/WineClub/
├── Maps/
│   ├── L_WineClub_Main          # 持久化主关卡（世界坐标系与建筑体）
│   └── L_LookDev_Studio         # LDV 棚拍关卡
├── Assets/
│   ├── ARCH/                    # WC_ARCH_* 建筑模块
│   ├── FURN/                    # WC_FURN_* 英雄家具
│   ├── LGT/                     # WC_LGT_* 灯具蓝图与模型
│   └── PROP/                    # WC_PROP_* 桌面与吧台陈设
├── Foliage/                     # Fab/Megascans 热带棕榈与龟背竹
├── Materials/                   # Master + MI_WC_* + Water + Decals
├── VFX/                         # NS_WC_* Niagara 水波与微尘
├── Blueprints/                  # BP_WC_* 吊灯/霓虹灯/酒架PCG生成蓝图
└── Cinematics/                  # LS_WC_Tour_01 + MRQ_Preset_1080p_HQ
```

### 1.2 核心项目渲染设置（`Edit > Project Settings > Rendering`）
- **Global Illumination**：`Lumen`；**Reflections**：`Lumen`
- **Software / Hardware Ray Tracing**：若本地显卡支持 RTX（建议优先开启）：
  - `Support Hardware Ray Tracing` = **True**
  - `Use Hardware Ray Tracing when available` = **True**
  - `Lumen Reflections Ray Lighting Mode` = **`Hit Lighting for Reflections`**（显著提升室内水渠、镀铬管、大理石、水晶吊灯的高光反射清晰度，彻底消除黑斑）
- **Generate Mesh Distance Fields**：**True**（Lumen 漫反射反弹与水体交互必备）
- **Nanite**：建筑壳体、水磨石拱桥/楼梯、高模软包家具（100k–500k 面）全部启用 **Nanite**；透明水晶、单层水体、玻璃砖关闭 Nanite。

---

## 二、UE 5.8 室内水景完整实现方案（SingleLayerWater + 焦散）

### 2.1 水渠几何与材质（`M_WC_Master_IndoorWater`）
1. **水面网格**：创建与水渠平面完全贴合的细分平面（每 `10 cm` 至少 1 段，标高 `Z = -18 cm`），池底标高 `Z = -85 cm`（深色蓝灰马赛克/水磨石池底，避免浅白池底把水冲淡）。
2. **Material Details 设置**：
   - `Material Domain` = **`Surface`**
   - `Blend Mode` = **`Opaque`**（SLW 强制使用不透明通道配合内部体积散射计算，兼容完整 Lumen 反射）
   - `Shading Model` = **`Single Layer Water`**
3. **Single Layer Water 核心节点参数（贴合参考图孔雀蓝绿深邃水感）**：
   - `Base Color`：深青蓝 `(0.015, 0.045, 0.065)`
   - `Roughness`：**`0.025`**（光滑微动室内静水，避免完全 `0.0` 造成数字锐边）
   - `Specular`：`0.5`（水体物理折射率 IOR 1.333 对应 Specular ≈ 0.25–0.5，室内为强化暖色吊灯与酒柜倒影推荐 `0.45–0.55`）
   - `Opacity`：`0.92`
   - **SingleLayerWaterMaterialOutput 节点**：
     - `Scattering Coefficients`：`(0.008, 0.028, 0.036)`（微弱蓝绿体积散射）
     - `Absorption Coefficients`：`(0.22, 0.075, 0.055)`（优先吸收红光，保留深邃蓝绿层次）
     - `Phase G`：`0.45`
     - `Color Scale Behind Water`：`(0.85, 0.95, 1.0)`
4. **双层动态微波法线（Dual-Panner Micro Ripples）**：
   - 使用两张不同 Tiling 比例（`UV × 1.8` 与 `UV × 3.2`）的无缝水波 Normal Map，配合两个反向低速 `Panner` 节点（Speed `(+0.012, +0.008)` 与 `(-0.009, +0.014)`），经 `BlendAngleCorrectedNormals` 合并后用 `FlattenNormal (Flatness = 0.88–0.92)` 压低起伏幅度——**关键技巧**：参考图水面呈细腻横向光带倒影，切勿把水波做得像海浪！

### 2.2 室内双层焦散系统（水下焦散 + 拱底/墙面反射焦散）
1. **池底与水下岸壁焦散（Deferred Decal）**：
   - 创建材质 `M_WC_WaterCaustics_Decal`（`Material Domain = Deferred Decal`, `Decal Blend Mode = Translucent` 或 `Emissive` 叠加）。
   - 双层反向 Panner 动画焦散贴图相乘（产生闪烁汇聚光网），乘以柔和青白暖金混合色 `(0.65, 0.92, 1.0)`，配合 `DepthFade` 沿岸壁上方淡出，投射在池底及水下岸墙。
2. **拱桥底部与近水墙面微弱上翻水波光影（Light Function）**：
   - 创建 `M_WC_Caustics_LightFunc`（`Material Domain = Light Function`），输出动态双层焦散灰度。
   - 在水渠上方靠近拱桥底面与热带花坛基座处放置 2–3 盏极低强度向上照的 `Rect Light`（Intensity `1.5–3.0 cd`，色温 `4800K`），挂载该 Light Function，立刻赋予整个空间“水光潋滟”的顶级电影级生命力！

---

## 三、Fab / Megascans 免费热带植被整合方案

参考图中景左玻璃砖前拥有极其茂盛的室内热带绿植岛（龟背竹、散尾葵/棕榈、鹤望兰/芭蕉叶）。
1. **免费获取**：打开 UE 5.8 工具栏内置 **Fab 插件**，登录 Epic 账号（全部 23,000+ Quixel Megascans 资产永久免费），检索并导入以下 2K/4K 植被资产：
   - `Monstera Deliciosa`（大型龟背竹——主视觉中上层叶片，需透出玻璃砖背光）
   - `Areca Palm` / `Kentia Palm` / `Tropical Palm`（高挑羽状棕榈——延伸至 5.5m 高度与玻璃砖呼应）
   - `Bird of Paradise` / `Philodendron` / `Boston Fern`（中下层填充花坛边缘，遮挡土面与水磨石内沿）
2. **材质与打光精修**：
   - 确认所有叶片使用 **`Two Sided Foliage`** 着色模型，设置合理的 **`Subsurface Color`**（黄绿色 `(0.35, 0.58, 0.14)`），当底部暖色地埋射灯（3000K）与背后玻璃砖背光穿过叶片时，会产生通透玉石般的半透明发光效果。
   - 开启轻量微风动画（Wind Intensity 调低至 `0.08–0.15`，模拟室内空调柔和气流）。

---

## 四、Niagara 特效、Blueprint 装配与 PCG/程序化置景

### 4.1 Niagara 氛围微尘与水面微交互
1. **`NS_WC_WarmDustMotes`（空气浮尘丁达尔微粒）**：
   - 在主吊灯下方、玻璃砖光束区、吧台酒墙前放置轻量 Niagara 系统：Spawn Rate `15–25/s`，粒子尺寸 `0.15–0.35 cm`，Curl Noise 极缓慢漂浮（速度 `2–5 cm/s`），材质开启柔和近距离淡出（`CameraDepthFade`），增强高级电影质感。
2. **`NS_WC_WaterMicroShimmer`（可选水面微涟漪/光点）**：在拱桥下方与花坛滴水点放置低频扩散涟漪贴花粒子。

### 4.2 Blueprint 功能装配规范
- **`BP_WC_CrystalChandelier`**：聚合水晶吊灯静态网格 + 内部隐藏 1 盏核心 `Point Light`（柔和暖金 2700K，开启 Soft Source Radius `65cm`）+ 1 盏向下主 `Spot Light`（打亮茶几与前景岛）+ 可调 Emissive 参数接口（方便 LGT 切换 5 套灯光方案时一键同步灯芯亮度）。
- **`BP_WC_BrassMushroomLamp`**：封装蘑菇灯模型 + 灯罩内隐藏向下 `Spot Light`（Outer Cone `68°`，2400K 极暖光）+ 内部微弱 `Point Light` 照亮黄铜柱身。所有 6–8 处台灯直接复用该蓝图。
- **`BP_WC_PinkWaveNeon`**：粉色波浪灯管网格 + 自发光材质动态实例 + 贴墙 `Rect Light`（粉色 `#FF5CA8`，Barn Door 控制范围，真实照亮后方珊瑚粉拱门墙面）。
- **`BP_WC_LiquorWallRack`（PCG / Construction Script 自动陈列）**：使用 Blueprint Construction Script 或 UE 5.8 **PCG Graph** 沿 7 层酒架自动随机化摆放 5 种威士忌/红酒瓶（随机微偏转 `±12°`、轻微间距扰动、3 种琥珀/深红/翡翠玻璃材质实例变体），10 秒内生成 180+ 瓶饱满不呆板的奢华酒墙！

---

## 五、Movie Render Queue (MRQ) 1080p 高质量遨游视频渲染方案

### 5.1 镜头与 Sequencer 规范（`LS_WC_Tour_01`）
- **分辨率与帧率**：`1920 × 1080`（Full HD 1080p），**`24 fps`**（电影感帧率）或 `30 fps`，总时长建议 `15–25 秒`（约 360–600 帧）。
- **相机设置（CineCameraActor）**：
  - Sensor：`Full Frame DSLR (36 × 24 mm)`
  - 焦段：主景全景 `28–32 mm`（贴合原图透视），局部特写（沙发/吧台/拱桥）`50 mm`
  - 光圈：`f/4.0 – f/5.6`（保持建筑空间整体锐利，特写镜头可开至 `f/2.8` 制造优雅景深）
  - 运镜曲线：所有关键帧采用平滑缓入缓出或匀速电影轨道推拉（Linear / Cubic Smooth），杜绝急停抖动。

### 5.2 MRQ 渲染队列核心参数配置（`MRQ_Preset_1080p_HQ`）
在 Movie Render Queue 中添加以下 Settings 模块：
1. **Deferred Rendering**：启用基础延迟渲染通道。
2. **Output**：
   - 分辨率：`1920 × 1080`
   - 输出格式：优先输出 **16-bit PNG 序列**（或 16-bit EXR），再通过 `ffmpeg` 无损压制为 `H.264 / MP4 (CRF 16, yuv420p)` 交付；也可直接挂接 MRQ CLI Encoder（FFmpeg）直出 MP4。
3. **Anti-Aliasing（消除 Lumen 室内斑块的核心）**：
   - `Override Anti Aliasing` = **True**
   - `Anti-Aliasing Method` = **`None`**（配合多帧累积时关闭 TSR 避免重影涂抹）
   - **`Spatial Sample Count` = `4`**（抗几何边缘与水晶细丝锯齿）
   - **`Temporal Sample Count` = `16`**（总采样 64 spp，完美收敛室内 Lumen GI 暗部噪点；若显卡性能充裕可提升至 `Spatial 4 × Temporal 32`）
   - **`Render Warm Up Count` = `64`**（或 `96` 帧，确保第 1 帧开拍前 Lumen Surface Cache 与水体反射历史完全收敛！）
   - `Engine Warm Up Count` = `32`
   - `Use Camera Cut for Warm Up` = **True**
4. **Game Overrides**：开启 `Flush Streaming Managers`、`Use High Quality Shadows`、`Disable HLODs`。
5. **Color Output**：保持默认 ACES Filmic Tonemapper（若输出 PNG/MP4 给网页审片，勿勾选 `Disable Tone Curve`）。

### 5.3 MRQ 必配高精度 Console Variables (CVars) 清单
在 MRQ 的 **Console Variables** 设置面板中完整填入以下经 UE 5.5–5.8 验证的室内电影级 CVar：

```ini
# --- Lumen 全局光照与反射极限精修 ---
r.Lumen.Reflections.MaxRoughnessToTrace=1.0
r.Lumen.Reflections.ScreenTraces=1
r.Lumen.Reflections.Temporal=0
r.Lumen.ScreenProbeGather.RadianceCache.NumFrames=1
r.Lumen.ScreenProbeGather.ScreenTraces.HZBTraversal.FullResDepth=1
r.Lumen.DiffuseIndirect.Allow=1
r.LumenScene.SurfaceCache.CardMaxResolution=512

# --- 阴影、玻璃与水体精度 ---
r.Shadow.Virtual.MaxPhysicalPages=4096
r.Shadow.Virtual.ResolutionLodBiasLocal=-1.0
r.Water.SingleLayer.Reflection=1
r.RayTracing.Shadows.SamplesPerPixel=4

# --- 后处理与超采样清晰度 ---
r.ScreenPercentage=125
r.BloomQuality=5
r.Tonemapper.Quality=5
r.MotionBlurQuality=4
r.MotionBlurSeparable=1
r.DepthOfFieldQuality=4
r.TextureStreaming=0
```

> **ENV 交付前自检红线**：检查 Post Process Volume 是否已**锁定固定曝光**（禁用 Auto Exposure 防止镜头从暗蓝沙发摇向亮金酒墙时画面剧烈闪烁）；检查水晶吊灯与不锈钢栏杆是否存在远景摩尔纹闪烁；确认视频首帧无黑屏/Lumen 冷启动斑块。

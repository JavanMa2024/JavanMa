# WineClub_V1 材质开发（LDV/TEX）免费 PBR 资源库与 UE 5.8 LookDev 棚拍规范

> **适用对象**：LDV / TEX（材质与质感开发 Agent）  
> **目标引擎**：**Unreal Engine 5.8**（Interchange 导入管线 + PBR / Substrate 材质系统）  
> **视觉校准原则**：所有 PBR 贴图严格遵循物理守恒（Albedo 禁止过暗 `< 0.03` 或过亮 `> 0.85` 线性值；非金属 `Metallic = 0`，纯金属 `Metallic = 1`）。

---

## 一、免费合规 2K–4K PBR 贴图库总览与检索策略

| 平台名称 | 授权协议 | 分辨率 | 优势与本场景主攻材质 | 快捷入口 / API |
| :--- | :--- | :--- | :--- | :--- |
| **ambientCG** | **CC0**（完全免费可商用，免署名） | 2K / 4K / 8K（含 `.sbsar`） | **大颗粒水磨石、大理石、拉丝金属、皮革、布料**（2,000+ 扫描库） | `https://ambientcg.com/a/<AssetID>` |
| **Poly Haven** | **CC0**（完全免费可商用，免署名） | 2K / 4K / 8K（含 HDRI） | **LookDev 标准影棚 HDRI**、石材、织物、丝绒、木纹、金属 Imperfection | `https://polyhaven.com/textures` & `/hdris` |
| **TextureCan** | **CC0**（免费可商用） | 2K / 4K（含 `.sbsar`） | **彩色水磨石、菱格/做旧 Chesterfield 皮革、做旧黄铜、玻璃水渍瑕疵贴图** | `https://www.texturecan.com/` |
| **Fab (Quixel Megascans)** | **Fab Standard License（Megascans 永久免费）** | 2K / 4K / 8K | **超写实扫描大理石、灰泥墙面、木纹雪茄盒、玻璃瑕疵、室内植物材质** | UE 5.8 工具栏内置 **Fab 插件** 直接一键入库 |

---

## 二、WineClub_V1 核心 12 类材质贴图检索清单与 PBR 物理参数表

> **UE 5.8 通道贴图打包规范（ORM Packing）**：
> - `T_<Mat>_BaseColor`（sRGB = **True**，压缩格式 `BC7` / `Default`）
> - `T_<Mat>_Normal`（sRGB = **False**，压缩格式 `Normalmap`，注意 **DirectX 绿通道 `-Y`**；ambientCG/Poly Haven 的 `NormalGL` 导入 UE 时须勾选 `Flip Green Channel` 或直接下载 `NormalDX`）
> - `T_<Mat>_ORM`（sRGB = **False**，压缩格式 `Masks`：**R = AO**，**G = Roughness**，**B = Metallic**）

| # | 场景核心材质 | 推荐免费贴图来源与检索 ID | Base Color（线性 / Hex 参考） | Metallic | Roughness 范围 | Specular / IOR / 特殊节点 |
| :--- | :--- | :--- | :--- | :---: | :---: | :--- |
| **1** | **彩色大颗粒水磨石**（地面、楼梯、拱桥、茶几、花坛） | ambientCG: `Terrazzo011`、`Terrazzo001`、`Terrazzo004`；TextureCan 搜索 `Colorful Terrazzo` | 奶油米白底 `#E6D9C7` + 珊瑚粉/钴蓝/姜黄/炭黑骨料（建议用 Substance/UE Hue-Tint 混合匹配参考图配色） | `0.0` | `0.14 – 0.28`（打蜡抛光，骨料略亮于水泥基） | `Clear Coat = 0.25`, `Clear Coat Roughness = 0.12`，叠加微弱脚印/水渍 Roughness Variation |
| **2** | **卡拉拉白色大理石**（主吧台立面与台面） | ambientCG: `Marble012`、`Marble010`、`MarbleSubstance001`；Fab 搜索 `Carrara Marble` | 象牙暖白 `#EFECE6`，暖灰/炭灰云雾脉络 | `0.0` | `0.08 – 0.18`（高抛光台面） | `Specular = 0.55`（IOR ≈ 1.49），边缘倒角轻微提高 Roughness 至 `0.25` 增强高光滚落 |
| **3** | **拉丝 / 抛光黄铜**（吊灯架、蘑菇台灯、酒柜框、柱头环、烟灰缸） | ambientCG: `Metal008`、`MetalSubstance002`；TextureCan 搜索 `Brushed Brass` / `Worn Brass` | 香槟暖金线性值 `(0.86, 0.67, 0.34)`（Hex `#DFB56A`） | `1.0` | 抛光件 `0.10 – 0.18`；拉丝件 `0.24 – 0.35` | 接入各向异性拉丝 Normal/Roughness 贴图；边缘 Edge Wear 提亮至 `0.92`、降低 Roughness |
| **4** | **抛光镀铬 / 不锈钢管**（沙发扶手、吧椅腿、楼梯/拱桥/水渠护栏） | ambientCG: `Metal009` + Poly Haven `Surface Imperfections`（微指纹） | 银白中性高反射线性值 `(0.88, 0.89, 0.91)` | `1.0` | `0.04 – 0.12` | 必须叠乘极弱指纹/擦拭瑕疵贴图（强度 `0.03–0.06`）防止纯镜面塑料感 |
| **5** | **深钴蓝丝绒**（瓜棱弧形主沙发） | Poly Haven: `Pile & Velvet` 分类；ambientCG: `Fabric084`（Microfiber） | 中心深钴蓝 `#132B66`，掠射角（Fresnel 绒毛边缘）提亮偏向 `#3A66B8` | `0.0` | `0.78 – 0.92` | **Shading Model = `Cloth`**（或使用 `Fresnel` Exponent `3.5` 混合 Fuzz Color，**Fuzz Color** 设为亮钴蓝，`Cloth = 0.85`），配合细密绒毛 Micro-Normal |
| **6** | **脏粉色 / 亮黄色丝绒**（南瓜矮凳、高脚吧椅坐垫） | 同上丝绒基质 + 独立 Material Instance | 脏粉 `#C96D78`（Fuzz `#F0A6AE`）；吧椅姜黄 `#D9A11E`（Fuzz `#F7D46B`） | `0.0` | `0.76 – 0.90` | 瓜棱缝隙通过 AO / Vertex Color 压暗 30% 并升高 Roughness 至 `0.95`，强化立体体积感 |
| **7** | **复古油蜡棕色皮革**（切斯特菲尔德拉扣扶手椅） | ambientCG: `Leather014`、`Leather001`；TextureCan 搜索 `Chesterfield Leather` / `Waxy Leather` | 干邑深棕 `#5C2A14`，拉扣高点/扶手磨损处提亮偏琥珀棕 `#8C4924` | `0.0` | `0.26 – 0.48`（座面与扶手光滑 `0.26`，褶皱深处 `0.52`） | `Clear Coat = 0.18` 模拟油蜡润泽感；Curvature/AO 遮罩驱动拉扣凹陷处压暗去油光 |
| **8** | **空心玻璃砖**（中景植物后通高背光窗墙） | TextureCan: `Vintage Glass` 波纹法线 + 自制 `190×190mm` 网格 Tile 遮罩 | 近白微青 `#E6F2EE`（砖缝水泥 `#B8B4AC` 哑光） | `0.0` | 玻璃面 `0.06 – 0.14`；水泥缝 `0.85` | **双方案**：① 推荐 `Thin Translucent` + `Refraction (IOR 1.52)` + 强波纹 Normal + 背面暖白 Area Light 透射；② 高效替代：`Subsurface / Emissive` 暖白渐变背光 + 砖体透明高光 |
| **9** | **切面水晶 / 威士忌玻璃**（主吊灯水晶条、醒酒器、酒杯） | 纯程序化着色器 + TextureCan 极微水渍瑕疵 | 极浅微青/无色 `#F8FCFA`（酒液琥珀色 `#B84C08`） | `0.0` | `0.01 – 0.05` | `Blend Mode = Translucent`，Lighting Mode = **`Surface ForwardShading`**，`Refraction = Index Of Refraction (1.55–1.70)`，开启 `Dual Specular`；吊灯细小水晶可混入 `0.15` 暖白微自发光增强星芒层次 |
| **10** | **深蓝 / 珊瑚粉 / 明黄哑光乳胶漆**（拱门墙体、穹顶、孟菲斯书架） | Fab: `Plaster / Painted Wall`；Poly Haven: `Plaster` 微颗粒法线 | 藏蓝 `#142959`、珊瑚粉 `#D66B75`、明黄 `#EBB82F`、雾霾蓝 `#7688AD` | `0.0` | `0.55 – 0.72`（书架烤漆板 `0.25 – 0.35`） | 墙面微米级滚筒漆面 Normal（强度 `0.12`）+ 大尺度低频污渍/色偏（`±4%`），消除大面积纯色 CG 感 |
| **11** | **黑白漆面条纹柱 / 吧台条纹地台** | 程序化 Stripe Mask + Fab/ambientCG 微划痕 Roughness 贴图 | 漆黑 `#121214`（线性 ~`0.012`，切勿纯0）；象牙白 `#EAE5DB` | `0.0` | 柱体半哑烤漆 `0.22 – 0.32`；地台石材 `0.12 – 0.22` | 用 UV-V 坐标 `frac(UV.y * StripCount)` 生成锐利无锯齿条纹，条纹接缝加极细 `1mm` 倒角法线 |
| **12** | **室内水渠池水** | 法线双层流动波纹贴图（UE Starter Content / Fab `Water Normal`） | 由 **SingleLayerWater** 散射/吸收系数主导（详见 ENV 指南） | `0.0` | `0.015 – 0.04` | `Shading Model = SingleLayerWater`，深青蓝吸收 + 微幅双层 Panner 波纹法线 |

---

## 三、UE 5.8 LookDev 影视标准棚拍规范（Calibration Stage）

在单资产进入正式大场景之前，LDV 必须在独立关卡 `/Game/WineClub/LookDev/L_LookDev_Studio` 中完成材质校准，严禁“在彩色氛围灯光下盲调 Albedo”。

### 3.1 影视标准校准三件套摆放与精确线性材质参数
在每个英雄资产身旁（画面右下角或下方校准条位置）放置标准 **LookDev Calibration Rig**：

1. **18% 中性灰球（18% Middle Grey Ball，直径 `20 cm`）**：
   - `Base Color`：Constant3Vector = **`(0.18, 0.18, 0.18)`**（严格 Scene-Linear 线性值，**绝非 0.50**）
   - `Metallic` = `0.0`，`Roughness` = `1.0`，`Specular` = `0.5`
   - **用途**：校验中性白光曝光基准与阴影漫反射过渡。
2. **Chrome 金属镜面球（Chrome Ball，直径 `20 cm`）**：
   - `Base Color`：Constant3Vector = **`(0.97, 0.97, 0.97)`**
   - `Metallic` = `1.0`，`Roughness` = `0.04`（防止纯 0.0 锯齿闪烁）
   - **用途**：检查 HDRI 方向、反射清晰度、高光峰值与环境色调污染。
3. **24 色 Macbeth ColorChecker 色板（尺寸 `28 × 20 cm`）**：
   - 采用经过分光光度计转换的 **Scene-Linear sRGB** 标准值（或在开启 `sRGB=True` 时导入标准 X-Rite 24-Patch 无损 PNG 贴图），材质设为 `Roughness = 0.85, Metallic = 0.0, Specular = 0.35`。
   - 关键灰阶校验基准（Linear RGB）：
     - Patch 19 White：`0.887` | Patch 20 Neutral 8：`0.570` | Patch 21 Neutral 6.5：`0.353`
     - Patch 22 Neutral 5（近似 18% 灰）：`0.198` | Patch 23 Neutral 3.5：`0.089` | Patch 24 Black：`0.032`

### 3.2 LookDev 棚拍环境与 Post Process 锁定配置
- **HDRI 环境球（SkyLight + HDRIBackdrop）**：准备 **3 套 Poly Haven CC0 HDRI** 轮流验收：
  1. `studio_small_09`（中性影棚柔光——校准真实 Albedo 与粗糙度）
  2. `royal_esplanade` 或 `warm_restaurant`（暖色室内高对比——验证黄铜/丝绒/皮革在暖光下的表现）
  3. `moonless_golf` / 暗调冷光（验证自发光霓虹、酒瓶背光与玻璃折射）
- **Post Process Volume（Infinite Extent = True）**：
  - `Metering Mode` = **`Manual`**（或 `Auto Exposure Min = Max = 1.0`，彻底关闭自动曝光漂移！）
  - `Exposure Compensation` = `0.0`（校准至 18% 灰球直方图居中）
  - `Vignette Intensity` = `0.0`，`Chromatic Aberration` = `0.0`，`Bloom` = 轻微 `0.2`
- **360° 转台输出**：每个英雄资产输出 4 张校准静帧（前/侧/后/3-4特写 + 校准球同框），提交审片打分系统。

---

## 四、UE 5.8 Python 自动化资产导入与 Master Material 节点方案

### 4.1 主材质（Master Material）架构规范
全项目仅维护 **5 个高复用 Master Material**（位于 `/Game/WineClub/Materials/Master/`），所有 15 套资产通过 **Material Instance (`MI_WC_*`)** 驱动，避免着色器编译爆炸：
1. `M_WC_Master_PBR` — 通用硬表面/石材/金属/漆面（支持 BaseColor Tint/Saturation/Brightness、UV Tiling/Rotation、ORM 拆包与 Roughness Min/Max Remap、Normal Intensity、Detail Micro-Normal、ClearCoat 开关、AO/Curvature 边缘磨损）。
2. `M_WC_Master_VelvetCloth` — 丝绒/布艺专用（Shading Model = `Cloth` + Fresnel 绒毛边缘提亮 + Micro-Fuzz Normal + 压痕变暗）。
3. `M_WC_Master_GlassCrystal` — 水晶/酒瓶/玻璃砖专用（`Surface ForwardShading` + 可调 IOR/Opacity/Tint/Roughness + 菲涅尔边缘高光）。
4. `M_WC_Master_EmissiveNeon` — 霓虹灯管/酒柜背光灯板/灯罩发光（色温 Kelvin 节点 + Emissive Intensity + 中心亮边缘微柔衰减）。
5. `M_WC_Master_IndoorWater` — 室内水渠 `SingleLayerWater` 专用材质。

### 4.2 UE 5.8 Python（Interchange + MaterialEditingLibrary）自动化导入参考脚本
> **注意**：UE 5.5–5.8 已全面转向 **Interchange Framework** 处理 FBX/glTF/贴图导入。以下脚本可在 UE 5.8 Editor Python Console 或 `-ExecutePythonScript` 批处理中直接调用：

```python
import unreal
from pathlib import Path

def import_asset_interchange(source_file: str, dest_game_path: str):
    """UE 5.8 Interchange Framework 自动化无弹窗导入 FBX / 贴图"""
    eas = unreal.get_editor_subsystem(unreal.EditorAssetSubsystem)
    if not eas.does_directory_exist(dest_game_path):
        eas.make_directory(dest_game_path)

    source_data = unreal.InterchangeManager.create_source_data(source_file)
    params = unreal.ImportAssetParameters()
    params.is_automated = True

    mgr = unreal.InterchangeManager.get_interchange_manager_scripted()
    imported = mgr.import_asset(dest_game_path, source_data, params)
    unreal.log(f"[LDV] Imported {source_file} -> {dest_game_path}: {imported}")
    return imported


def configure_texture_channels(tex_path: str, map_type: str):
    """自动校准 sRGB 与压缩设置：map_type in ('BC', 'N', 'ORM')"""
    tex = unreal.EditorAssetLibrary.load_asset(tex_path)
    if not isinstance(tex, unreal.Texture2D):
        return
    if map_type == "BC":
        tex.set_editor_property("srgb", True)
        tex.set_editor_property("compression_settings", unreal.TextureCompressionSettings.TC_DEFAULT)
    elif map_type == "N":
        tex.set_editor_property("srgb", False)
        tex.set_editor_property("compression_settings", unreal.TextureCompressionSettings.TC_NORMALMAP)
        # 若来源为 OpenGL 法线贴图（ambientCG/PolyHaven GL），取消注释下一行：
        # tex.set_editor_property("flip_green_channel", True)
    elif map_type == "ORM":
        tex.set_editor_property("srgb", False)
        tex.set_editor_property("compression_settings", unreal.TextureCompressionSettings.TC_MASKS)
    unreal.EditorAssetLibrary.save_asset(tex_path)


def create_pbr_material_instance(master_mat_path: str, dest_dir: str, mi_name: str,
                                 tex_params: dict, scalar_params: dict = None, vector_params: dict = None):
    """从 Master Material 自动生成 Material Instance 并绑定 2K-4K 贴图与物理参数"""
    asset_tools = unreal.AssetToolsHelpers.get_asset_tools()
    factory = unreal.MaterialInstanceConstantFactoryNew()
    mi = asset_tools.create_asset(mi_name, dest_dir, unreal.MaterialInstanceConstant, factory)
    parent = unreal.EditorAssetLibrary.load_asset(master_mat_path)

    mel = unreal.MaterialEditingLibrary
    mel.set_material_instance_parent(mi, parent)

    for param_name, tex_asset_path in (tex_params or {}).items():
        tex_obj = unreal.EditorAssetLibrary.load_asset(tex_asset_path)
        if tex_obj:
            mel.set_material_instance_texture_parameter_value(mi, param_name, tex_obj)
    for param_name, val in (scalar_params or {}).items():
        mel.set_material_instance_scalar_parameter_value(mi, param_name, float(val))
    for param_name, rgba in (vector_params or {}).items():
        mel.set_material_instance_vector_parameter_value(mi, param_name, unreal.LinearColor(*rgba))

    mel.update_material_instance(mi)
    unreal.EditorAssetLibrary.save_asset(mi.get_path_name())
    return mi
```

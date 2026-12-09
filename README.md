# WineClub_V1 — 客户在线审片与 3D 成果展示系统 (GitHub Pages)

本项目为 **WineClub_V1** 3D 场景制作全管线阶段成果的纯静态在线审片包，已针对 GitHub Pages 子路径与极速加载深度优化：

- **CPT 概念设计**：主参考图、施工图、比例尺、40° 轴测、多视角与 15 件道具三视图。
- **MOD 高精建模 + 15 件实时 3D 交互模型**：内置零外网依赖 Three.js 引擎，支持 **灰模 / 带网格的灰模 / 带材质的效果** 三种实时交互检视模式。
- **LDV / TEX UE 5.8 LookDev**：15 件核心资产多轮次材质与光影迭代对比（支持卷帘滑块对比 Before/After 与并排对比）。
- **PM 项目文档库**：全套项目统筹与验收文档在线查阅。
- **客户试评与回传**：右侧可进行 0–100 打分与留言（自动保存在本机浏览器），点击顶部 **「导出客户评审意见 JSON」** 即可一键导出发回制作团队。

## 一键推送上线步骤
1. 在 GitHub 新建一个仓库（例如 `WineClub_V1_Review`）。
2. 在本仓库目录执行：
   ```bash
   git remote add origin https://github.com/<你的用户名>/<仓库名>.git
   git push -u origin main
   ```
3. 在 GitHub 仓库 `Settings -> Pages -> Source` 选择 **GitHub Actions**，推送后约 1 分钟即可通过 `https://<你的用户名>.github.io/<仓库名>/` 访问！

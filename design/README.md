# MetroHot 视觉标准交付包 (Visual Design Standards)

**当前版本**：V1.0  
**定稿发布日期**：2026-11-04  
**项目归属**：MetroHot 城轨行业动态 (<https://metrohot.oohforce.com>)  
**设计工具协同**：OpenDesign (Project ID: `metrohot-v10-design`)

---

## 目录结构与资产清单

```text
design/
├── README.md                     # 本说明文件：版本号、资产索引与接入指南
├── DESIGN.md                     # 官方设计标准与规范完整手册 (9 大章节)
├── tokens.css                    # 全局唯一设计令牌变量源 (Light / Dark 双主题)
├── assets/                       # 官方标准矢量 SVG 资产库
│   ├── logo-mark.svg             # 核心图符：城轨网络与热点枢纽切片
│   ├── logo-symbol.svg           # 标准圆角方块图标 (App / Favicon / PWA)
│   ├── logo-dark.svg             # 深色模式专用反白与荧光青高亮标志
│   └── logo-horizontal.svg       # 横版全字标 (品牌字标 + 行业副标题)
└── design-system/                # 交互式组件规范站 (可离线独立运行)
    ├── index.html                # 9 章节完整组件展示、代码示例与动态换肤交互站
    └── index.html.artifact.json  # OpenDesign 原生工件元数据描述
```

---

## 核心设计口径

- **设计主张**：把行业信息流画成一张可阅读的城轨线路图；
- **双核心隐喻**：站台导视 (Platform Signage) + 线路图语法 (Transit Diagram)；
- **色彩配比**：80% 中性基底 (瓷白/墨色) + 15% 发丝结构线与文字 + 5% 语义信号色 (信号青 `--accent: #007A80`、警示橙红 `--hot: #C4482E`、琥珀精选 `--amber: #A97A24`)；
- **排版栅格**：4pt 工业基准网格，等宽数字 `tabular-nums`，严谨圆角梯度 (4px ~ 16px ~ 9999px 胶囊)。

---

## 开发者接入

### 1. 样式令牌接入

在应用全局 CSS 中引入 `tokens.css`：

```css
@import "../../../site/brand/tokens.css";
```

### 2. 交互式规范站预览

直接双击打开 `design/design-system/index.html`，或在本地启动静态服务器：

```bash
# 任意浏览器打开规范站
open design/design-system/index.html
```

在规范站中可以：
- 实时切换 **浅色 (Light) / 深色 (Dark)** 模式并全屏查看响应式效果；
- 点击左侧目录快速跳转至色彩、字体、按钮、卡片、热点榜、时间线等组件；
- 复制代码片段直接粘贴至前端项目中使用。

---

## 版本变更日志 (Changelog)

### [V1.0] - 2026-11-04
- **架构建立**：正式建立 MetroHot 专属的视觉标准体系与设计令牌库 `tokens.css`；
- **品牌资产**：发布 4 款官方标准矢量 SVG 图标（图符、方块标、夜间标、横向全字标）；
- **组件规范**：交付 9 章节包含完整交互展示的自包含规范站 `design-system/index.html`；
- **系统集成**：与 OpenDesign 工具生态无缝打通，同步注册至本地 Open Design 项目库。

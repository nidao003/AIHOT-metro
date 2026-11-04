# MetroHot 视觉标准交付包 (Visual Design Standards)

**当前版本**：V1.0  
**定稿发布日期**：2026-11-04  
**项目归属**：MetroHot 城轨行业动态 (<https://metrohot.oohforce.com>)  
**设计工具协同**：OpenDesign (Project ID: `metrohot-visual-system`)

---

## 品牌识别原则：纯字标，不需要 Logo

> **不需要图形 Logo，品牌识别就是名字自己 —— `MetroHot`。其余的都不需要。**

- **纯字标唯一性**：无任何图形徽标、无图符、无前置或后置小圆点；
- **排版节奏**：大驼峰 `MetroHot`，超粗字重 (800–900 / font-black)，紧凑字距 (`tracking-[-0.03em]`)，纯墨色统一呈现（浅色 `--ink: #17292F`，深色 `--ink: #E6EEEC`）；
- **行业隐喻**：通过站台导视冷色基底与线路图式的信息组织体现行业属性，不搞具象小火车或多余图标。

---

## 目录结构与资产清单

```text
design/
├── README.md                     # 本说明文件：版本号、纯字标原则与接入指南
├── DESIGN.md                     # 官方设计标准与规范完整手册 (纯字标与站台导视体系)
├── tokens.css                    # 全局唯一设计令牌变量源 (Light / Dark 完整语义化双主题)
├── assets/                       # 官方标准矢量字标资产库 (纯字标，无图形 Logo)
│   ├── wordmark.svg              # 浅色背景标准纯字标 (MetroHot)
│   └── wordmark-dark.svg         # 深色背景标准纯字标 (MetroHot 反白)
└── design-system/                # 交互式组件规范站 (可离线独立运行)
    ├── index.html                # 9 章节完整实物展示、纯字标排版演示与实时双主题切换
    └── index.html.artifact.json  # OpenDesign 原生工件元数据描述
```

---

## 核心设计口径

- **色彩配比**：80% 中性基底 (瓷白/墨色) + 15% 发丝结构线与文字 + 5% 语义信号色 (信号青 `--accent: #007A80`、警示橙红 `--hot: #C4482E`、琥珀精选 `--amber: #A97A24`)；
- **排版栅格**：4pt 工业基准网格，等宽数字 `tabular-nums`，严谨圆角梯度 (4px ~ 16px ~ 9999px 胶囊)。

---

## 开发者接入

### 1. 样式令牌接入

在应用全局 CSS 中引入 `tokens.css`：

```css
@import "../../../site/brand/tokens.css";
```

### 2. 纯字标组件渲染 (React)

```tsx
import { Wordmark } from "@aihot/site/brand/Logo.tsx";

// 渲染纯字标（无图形 Logo、无圆点）
<Wordmark size={24} />
```

### 3. 交互式规范站预览

直接双击打开 `design/design-system/index.html`，或在本地启动静态服务器：

```bash
open design/design-system/index.html
```

---

## 版本变更日志 (Changelog)

### [V1.0] - 2026-11-04
- **架构建立**：正式建立 MetroHot 视觉标准体系与设计令牌库 `tokens.css`；
- **纯字标定稿**：明确“不需要 Logo，就名字自己 MetroHot”，移除一切多余图形徽标与圆点，发布标准矢量字标 `wordmark.svg` 与 `wordmark-dark.svg`；
- **组件规范**：交付 9 章节包含完整交互展示的自包含规范站 `design-system/index.html`；
- **系统集成**：与 OpenDesign 工具生态无缝打通，同步注册至本地 Open Design 项目库。

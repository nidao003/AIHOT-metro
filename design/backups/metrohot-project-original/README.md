# MetroHot 项目原始配色备份

这里保存的是**项目原有全局样式中的真实配色**，不是 OpenDesign 初稿，也不是后续的信号青设计版本。

## 文件

- `app.original.css`：本轮视觉升级前 Git HEAD 的 `apps/web/app/app.css` 完整原文件，未改内容。
- `manifest.original.webmanifest`：同一版本的 Web App 清单原文件。
- `tokens.css`：从原始 `app.css` 提取的完整浅色、深色颜色令牌，便于比较与复用。
- `index.html`：独立预览页，可直接用浏览器打开，支持浅色、深色切换。

## 核心色

| 角色 | 浅色 | 深色 |
|---|---|---|
| 页面底色 | `#FAF9F6` 暖纸白 | `#13191C` |
| 主要表面 | `#FFFFFF` | `#1A2226` |
| 主文字 | `#202A30` | `#E7ECEB` |
| 主交互色 | `#176B75` 深青 | `#12CCD8` 亮青 |
| 交互悬停 | `#145F68` | `#2CE2E8` |
| 热点橙红 | `#B3402A` | `#D86A52` |
| 精选琥珀 | `#B8873A` | `#D3B26A` |
| 正常绿 | `#2F7D5C` | `#5FC79A` |

浏览器原始主题色同样为浅色 `#FAF9F6`、深色 `#13191C`。

当前钢轨蓝版本不读取此目录。若以后需要恢复，应先对比当前组件变更，不要直接用 `app.original.css` 覆盖现有文件。

`design/backups/opendesign-signal-teal/` 另存的是 OpenDesign 信号青设计稿历史，与本项目原始配色分开保管。

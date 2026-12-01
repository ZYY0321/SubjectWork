# 多模态认知智能 · 小组文献报告（第 6 组）

主题：GUI 智能体中的视觉定位（GUI Grounding）研究进展
要求：≥ 3 篇近期论文（推荐 CCF-A），汇报 18–22 分钟，PPT 首页列全组成员姓名与学号。

| 论文 | 会议 | arXiv |
|---|---|---|
| SeeClick: Harnessing GUI Grounding for Advanced Visual GUI Agents | ACL 2024 | 2401.10935 |
| ShowUI: One Vision-Language-Action Model for GUI Visual Agent | CVPR 2025 | 2411.17465 |
| Aguvis: Unified Pure Vision Agents for Autonomous GUI Interaction | ICML 2025 | 2412.04454 |
| ScreenSpot-Pro: GUI Grounding for Professional High-Resolution Computer Use | ACM MM 2025 | 2504.07981 |
| GUI-Actor: Coordinate-Free Visual Grounding for GUI Agents | NeurIPS 2025 | 2506.03143 |

会议名称已在 ACL Anthology、CVPR / NeurIPS 官网和 ACM 论文集核实（2026-11-29）。

## 文件

| 文件 | 内容 |
|---|---|
| `GUI视觉定位_第6组_v3.pptx` | 27 页，讲稿在每页备注中 |
| `讲稿.md` | 与 PPT 备注一致，两位主讲（张荧滢、同学B） |
| `问答预案.md` | 按论文分的问答要点 |
| `论文精读笔记.md` | 五篇的动机、方法、实验、结论、局限，以及文献间关系 |
| `分工安排.md` | 汇报与精读分工 |
| `build/` | PPT 生成脚本、论文原图、从原文抽取的结果表 |

## 报告结构

1. 引言（第 1–6 页）：GUI 智能体的工作循环与定位所处环节；任务定义；从认知角度把定位拆成指代理解、细粒度感知、功能语义知识、推理与视觉搜索、动作表示五个环节；五篇文章的承接关系。
2. 代表性工作（第 7–22 页）：每篇按动机、方法、实验、分析、贡献与局限展开。前三篇在 ScreenSpot 上建立能力，后两篇面向高分辨率专业场景。
3. 综合讨论（第 23–25 页）：横向比较；四点共性发现；开放问题。

## 重新生成 PPT

```
cd build
npm install
node build.js out.pptx
```

- 图片读取 `build/figs/`（也可用环境变量 `FIG_DIR` 指定）。
- 主题配色由 pptx skill 的 `scripts/apply_theme.js` 写入，用环境变量 `APPLY_THEME` 指向该文件；不设置时颜色会退回 Office 默认配色。
- 脚本在写出后会清理 pptxgenjs 在混合格式段落中产生的多余 `<a:pPr>`。
- 检查工具：`tools/fitcheck.py`（文本溢出估计）、`tools/preview.py`（近似渲染，不支持原生图表和上下标）、`tools/notes.py`（导出备注并统计讲稿字数）。
- `data/tables*.txt` 是用 `tools/tables2.py` 从 arXiv HTML 版抽取的原表数字，PPT 中的数字均来自这里。

## 待办

- [ ] 将讲稿和 PPT 备注中的“同学B”替换为实际主讲人姓名（第 2、6、16 页）
- [ ] 在 PowerPoint 中逐页检查排版，重点看第 3、5、16、21、22、24 页
- [ ] 两人合练计时，目标 19–20 分钟

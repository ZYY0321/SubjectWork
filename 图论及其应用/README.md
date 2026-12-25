类型：核心 ｜ 归属：2026-12-25 图论及其应用汇报准备 ｜ 状态：维护中

# 图论及其应用

复旦 2026-20271，章忠志，`course_id=40729`，开课序号 CSEC50007.01。

汇报论文是 Mitchell Black, Zhengchao Wan, Amir Nayyeri, Yusu Wang，*Understanding Oversquashing in GNNs through the Lens of Effective Resistance*，ICML 2023。PDF 不放进这个公开仓库。

## 阅读顺序

1. `汇报要求_原文摘录.md`：时长、读稿、提问、讲法。引文保留语音识别错字，并带时间戳。
2. `课堂语音识别/目录.md`：各讲识别覆盖情况。
3. `课堂语音识别/`：中文逐句稿。

## 识别覆盖

有识别：09-11、09-18、10-09（只到 00:06:38）、10-16、10-23、10-30、11-06、11-13、11-20、12-04、12-11。

没有识别：09-25、10-02、11-27、12-25。12-25 在 2026-12-25 早上抓取时仍是直播未开放。

## 汇报材料

| 文件 | 内容 |
|---|---|
| `有效电阻与过度挤压_张荧滢.pptx` | 10 页，讲稿在每页备注里 |
| `讲稿.md` | 和 PPT 备注一致，约 1210 字，4 分半左右；后面附问答准备 |
| `论文讲解.md` | 给零基础读者的论文讲解：预备知识、定理、GTR、实验、局限、术语表 |
| `build/` | 生成脚本（pptxgenjs）、讲稿 JSON、问答、用到的论文原图 |

重新生成：在 `build/` 下 `npm install pptxgenjs`，设置 `FIG_DIR=figs`、`APPLY_THEME=<pptx skill>/scripts/apply_theme.js`、`NODE_PATH=node_modules`，然后运行 `node build.js out.pptx`。`node make_md.js 讲稿.md` 会从 `notes.json` 和 `qa.md` 重新生成讲稿。

PPT 里的数字都取自论文 arXiv 2302.06835 的 LaTeX 源码（正文表 1、图 4，附录 B、C、D）。

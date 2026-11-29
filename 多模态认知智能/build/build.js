const path = require("path");
const pptxgen = require("pptxgenjs");
let sizeOf = require("image-size"); sizeOf = sizeOf.imageSize || sizeOf.default || sizeOf;
const fsx = require("fs");
// theme colors are written by the pptx skill's apply_theme.js; set APPLY_THEME to its path (optional)
let applyTheme = async () => console.log("APPLY_THEME not set: scheme colors fall back to Office defaults");
const THEME_JS = process.env.APPLY_THEME || "C:/Users/phine/.claude/skills/synced/65107c64-3fcc-4bfe-ba34-e2811f97a948_ef9a7f66-8e1d-4527-92de-e439643c5dc1/pptx/scripts/apply_theme.js";
if (fsx.existsSync(THEME_JS)) applyTheme = require(THEME_JS).applyTheme;

const OUT = process.argv[2] || "deck3.pptx";
const IMG = process.env.FIG_DIR || [path.join(__dirname, "figs"), path.join(__dirname, "..", "figs", "img")].find((p) => fsx.existsSync(p));
const F = "Microsoft YaHei";
const H = { navy: "1F3864", red: "A61C2E", gray: "5B6270", light: "EEF2F8", rule: "BFC6D1", text: "1A1A1A", white: "FFFFFF", pale: "F4F6F9", hi: "E3EAF5", blue: "4A6FA5" };
const THEME = { name: "Academic Navy", headFontFace: F, bodyFontFace: F,
  colors: { dk1: H.text, lt1: H.white, dk2: H.navy, lt2: H.pale, accent1: H.navy, accent2: H.red, accent3: H.blue, accent4: H.rule, accent5: H.gray, accent6: H.light, hlink: H.blue, folHlink: H.gray } };

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE";
pres.theme = { headFontFace: F, bodyFontFace: F };
pres.author = "张荧滢"; pres.company = ""; pres.title = "GUI 智能体中的视觉定位研究进展";
const C = pres.SchemeColor;
const K = { text: C.text1, navy: C.text2, white: C.background1, pale: C.background2, red: C.accent2, blue: C.accent3, rule: C.accent4, gray: C.accent5, light: C.accent6 };
const FOOT = "多模态认知智能 · 文献阅读报告  |  第 6 组";
const SECTIONS = ["引言", "SeeClick", "ShowUI", "Aguvis", "ScreenSpot-Pro", "GUI-Actor", "讨论"];
const A = "张荧滢", B = "同学B";

pres.defineSlideMaster({
  title: "COVER", background: { color: K.white },
  objects: [{ rect: { x: 0, y: 0, w: 13.333, h: 4.5, fill: { color: K.navy } } }],
});
pres.defineSlideMaster({
  title: "ACAD", background: { color: K.white },
  margin: [0.5, 0.5, 0.6, 0.5],
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: 0.5, y: 0.42, w: 12.33, h: 0.62, fontFace: F, fontSize: 26, bold: true, color: K.navy, valign: "middle", margin: 0 }, text: "" } },
    { line: { x: 0.5, y: 1.12, w: 12.33, h: 0, line: { color: K.navy, width: 1 } } },
    { line: { x: 0.5, y: 7.02, w: 12.33, h: 0, line: { color: K.rule, width: 0.75 } } },
    { text: { text: FOOT, options: { x: 0.5, y: 7.08, w: 7, h: 0.3, fontFace: F, fontSize: 11, color: K.gray, margin: 0, valign: "middle" } } },
  ],
  slideNumber: { x: 12.23, y: 7.08, w: 0.6, h: 0.3, fontFace: F, fontSize: 11, color: K.gray, align: "right", valign: "middle" },
});

let N = 0; const nm = (s) => `${s}-${++N}`;
function T(slide, text, o) { slide.addText(text, Object.assign({ isTextBox: true, fontFace: F, fontSize: 16, color: K.text, margin: 0, valign: "top", objectName: nm("text") }, o)); }
function rect(slide, x, y, w, h, fill, o = {}) { slide.addShape(pres.shapes.RECTANGLE, Object.assign({ x, y, w, h, fill: { color: fill }, line: { color: fill, width: 0 }, objectName: nm("rect") }, o)); }
function img(slide, file, x, y, w, h, align = "center", valign = "top") {
  const p = path.join(IMG, file); const d = sizeOf(p); const r = d.width / d.height;
  let iw = w, ih = w / r; if (ih > h) { ih = h; iw = h * r; }
  const ix = align === "left" ? x : align === "right" ? x + w - iw : x + (w - iw) / 2;
  const iy = valign === "top" ? y : valign === "bottom" ? y + h - ih : y + (h - ih) / 2;
  slide.addImage({ path: p, x: ix, y: iy, w: iw, h: ih, altText: file, objectName: nm("figure") });
  return { x: ix, y: iy, w: iw, h: ih };
}
function cap(slide, text, x, y, w, align = "center") { T(slide, text, { x, y, w, h: 0.32, fontSize: 12, color: K.gray, align }); }
function src(slide, text) { T(slide, text, { x: 0.5, y: 6.68, w: 12.33, h: 0.3, fontSize: 11, color: K.gray, italic: true, valign: "middle" }); }
function info(slide, text) { T(slide, text, { x: 0.5, y: 1.2, w: 12.33, h: 0.32, fontSize: 13, color: K.gray, italic: true, valign: "middle" }); }
function ttl(slide, text, x, y, w) { T(slide, text, { x, y, w, h: 0.34, fontSize: 14, bold: true, color: K.navy, valign: "middle" }); }
// blocks: [{h, items:[str | [bold-lead, rest]]}]
function blocks(slide, bl, o) {
  const fs = o.fs || 16, hs = o.hs || fs + 1; const runs = [];
  bl.forEach((b, bi) => {
    if (b.h) runs.push({ text: b.h, options: { bold: true, color: K.navy, fontSize: hs, breakLine: true, paraSpaceBefore: bi ? 10 : 0, paraSpaceAfter: 4 } });
    b.items.forEach((it) => {
      if (Array.isArray(it)) {
        runs.push({ text: it[0] + "  ", options: { bullet: { indent: 16 }, bold: true, color: K.navy, fontSize: fs, paraSpaceAfter: 5 } });
        runs.push({ text: it[1], options: { fontSize: fs, color: K.text, bold: false, breakLine: true } });
      } else runs.push({ text: it, options: { bullet: { indent: 16 }, fontSize: fs, color: K.text, breakLine: true, paraSpaceAfter: 5 } });
    });
  });
  delete runs[runs.length - 1].options.breakLine;
  const oo = Object.assign({ lineSpacingMultiple: 1.08 }, o); delete oo.fs; delete oo.hs;
  T(slide, runs, oo);
}
function btable(slide, head, rows, o) {
  const fs = o.fs || 14; const n = rows.length;
  const thick = { type: "solid", pt: 1.5, color: H.navy }, thin = { type: "solid", pt: 0.6, color: H.navy }, none = { type: "none" };
  const al = (j) => (j < (o.textCols || 1) ? "left" : "center");
  const tbl = [head.map((t, j) => ({ text: t, options: { bold: true, color: H.navy, fontFace: F, fontSize: fs, align: al(j), border: [thick, none, thin, none] } }))];
  rows.forEach((r, i) => {
    const last = i === n - 1; const hi = (o.hi || []).includes(i); const sep = (o.sep || []).includes(i);
    if (r.group) { tbl.push([{ text: r.group, options: { colspan: head.length, italic: true, color: H.gray, fontFace: F, fontSize: fs - 1, align: "left", border: [sep ? thin : none, none, last ? thick : none, none] } }]); return; }
    tbl.push(r.map((t, j) => ({ text: String(t), options: { fontFace: F, fontSize: fs, color: hi ? H.navy : H.text, bold: hi, align: al(j), fill: hi ? { color: H.hi } : undefined, border: [sep ? thin : none, none, last ? thick : none, none] } })));
  });
  slide.addTable(tbl, { x: o.x, y: o.y, w: o.w, colW: o.colW, rowH: o.rowH || 0.38, valign: "middle", margin: [0.03, 0.07, 0.03, 0.07], objectName: nm("table") });
}
function nav(slide, cur) {
  const runs = [];
  SECTIONS.forEach((s, i) => {
    runs.push({ text: s, options: { bold: s === cur, color: s === cur ? K.navy : K.gray } });
    if (i < SECTIONS.length - 1) runs.push({ text: "  ·  ", options: { color: K.rule } });
  });
  T(slide, runs, { x: 4.3, y: 0.1, w: 8.53, h: 0.28, fontSize: 11, align: "right", valign: "middle" });
}
function slide(sec, title) {
  const s = pres.addSlide({ masterName: "ACAD", sectionTitle: sec });
  s.addText(title, { placeholder: "title" });
  nav(s, sec);
  return s;
}
const note = (s, who, min, txt) => s.addNotes(`【${who} · 约 ${min} 分钟】\n${txt.trim()}`);

// ============================================================ 1 cover
pres.addSection({ title: "引言" });
let s = pres.addSlide({ masterName: "COVER", sectionTitle: "引言" });
T(s, "多模态认知智能 · 前沿文献阅读报告", { x: 0.8, y: 0.8, w: 11.7, h: 0.45, fontSize: 18, color: K.light });
T(s, "GUI 智能体中的视觉定位（GUI Grounding）研究进展", { x: 0.8, y: 1.5, w: 11.7, h: 1.0, fontSize: 32, bold: true, color: K.white, valign: "middle" });
T(s, "Visual Grounding for GUI Agents: from SeeClick to GUI-Actor", { x: 0.8, y: 2.55, w: 11.7, h: 0.5, fontSize: 20, color: K.light, valign: "middle" });
T(s, "SeeClick (ACL 2024)  ·  ShowUI (CVPR 2025)  ·  Aguvis (ICML 2025)  ·  ScreenSpot-Pro (ACM MM 2025)  ·  GUI-Actor (NeurIPS 2025)", { x: 0.8, y: 3.5, w: 11.7, h: 0.45, fontSize: 13, color: K.light });
T(s, "第 6 组", { x: 0.8, y: 4.95, w: 3, h: 0.5, fontSize: 22, bold: true, color: K.navy });
[["张荧滢", "26213050489"], ["王文蓉", "26213050367"], ["张佳晋", "26213050472"], ["郑喆瑜", "26213050510"], ["邓羽凡", "26213050139"]].forEach(([n, id], i) => {
  const x = 0.8 + i * 2.35;
  T(s, n, { x, y: 5.6, w: 2.2, h: 0.45, fontSize: 20, color: K.text });
  T(s, id, { x, y: 6.08, w: 2.2, h: 0.35, fontSize: 15, color: K.gray });
});
note(s, A, 0.3, `
各位老师、同学好，我们是第 6 组，今天汇报的题目是 GUI 智能体中的视觉定位。我们选了 2024 到 2025 年的五篇论文，分别发表在 ACL、CVPR、ICML、ACM MM 和 NeurIPS 上。`);

// ============================================================ 2 outline
s = slide("引言", "报告提纲");
[["1", "引言", "研究背景与任务定义 · 认知视角下的 GUI 定位 · 研究脉络"],
 ["2", "代表性工作", "2.1 SeeClick　2.2 ShowUI　2.3 Aguvis　2.4 ScreenSpot-Pro　2.5 GUI-Actor"],
 ["3", "综合讨论", "横向比较 · 共性发现 · 开放问题"]].forEach(([n, h, d], i) => {
  const y = 1.75 + i * 1.6;
  rect(s, 1.0, y, 0.85, 0.85, K.navy);
  T(s, n, { x: 1.0, y, w: 0.85, h: 0.85, fontSize: 28, bold: true, color: K.white, align: "center", valign: "middle" });
  T(s, h, { x: 2.2, y: y - 0.02, w: 10, h: 0.5, fontSize: 24, bold: true, color: K.navy, valign: "middle" });
  T(s, d, { x: 2.2, y: y + 0.52, w: 10.5, h: 0.45, fontSize: 18, color: K.gray });
});
note(s, A, 0.3, `
报告分三部分。先介绍问题背景，并从认知的角度看定位需要哪些能力；然后介绍五篇论文，前三篇由${B}讲，后两篇由我讲；最后做比较和讨论。`);

// ============================================================ 3 background + definition
s = slide("引言", "1.1 研究背景与任务定义");
btable(s, ["观测方式", "优点", "局限"], [
  ["HTML / DOM", "结构化，含元素语义", "仅限网页；序列长达 4K–6K token"],
  ["无障碍树", "跨应用，直接给出坐标", "依赖应用实现，常缺节点"],
  ["屏幕截图", "跨平台，与人类感知一致", "需要模型自己完成定位"],
], { x: 0.5, y: 1.4, w: 7.0, colW: [1.6, 2.5, 2.9], fs: 15, rowH: 0.52, textCols: 3, hi: [2] });
blocks(s, [
  { h: "GUI 定位任务", items: [
    ["输入", "屏幕截图 I，自然语言指令 q"],
    ["输出", "点击位置 p = (x, y)，归一化到 [0, 1]"],
    ["评测", "预测点落入目标元素框即为正确，报告准确率 Acc"],
  ] },
  { h: "与自然图像指代理解（REC）的差异", items: ["文本密集、目标小、元素语义取决于功能而非外观；通用 LVLM 的定位能力难以迁移（GPT-4V 在 ScreenSpot 上仅 16.2% [1]）"] },
], { x: 0.5, y: 3.75, w: 7.0, h: 2.85, fs: 16 });
img(s, "2401_10935_mainfig.png", 7.85, 1.4, 4.98, 4.85, "center", "top");
cap(s, "基于文本与基于视觉的 GUI 智能体（[1] Fig. 1）", 7.85, 6.3, 4.98);
note(s, A, 1.0, `
GUI 智能体就是能像人一样操作电脑和手机界面的模型。它获取界面信息有三种方式，读网页源码，读系统的无障碍信息，或者直接看屏幕截图。前两种在很多软件里拿不到，看截图最通用，但模型必须自己找到该点哪里，这就是视觉定位。
具体来说，输入一张截图和一句指令，模型输出一个点击位置，点在目标框里就算对。这和在自然图像里根据描述找物体很像，但界面上文字密集、目标很小，按钮的意思又取决于它的功能，所以通用模型做得很差，GPT-4V 在 ScreenSpot 上只有 16.2%。`);

// ============================================================ 4 cognitive view
s = slide("引言", "1.2 认知视角下的 GUI 定位");
btable(s, ["认知环节", "在 GUI 场景中的具体难点", "主要涉及的工作"], [
  ["指代理解（语言 → 目标）", "指令可能描述外观、位置或意图，且常有歧义", "ShowUI 三类查询；Aguvis 错误分析"],
  ["细粒度视觉感知", "高分辨率截图、目标极小、视觉 token 冗余", "ShowUI；ScreenSpot-Pro"],
  ["功能语义知识", "无文字图标需理解其功能；专业软件图标罕见", "SeeClick；ScreenSpot-Pro"],
  ["推理与视觉搜索", "先判断大致区域再精确定位；多步任务的意图分解", "Aguvis 内心独白；ScreenSeekeR"],
  ["动作表示（如何“指向”）", "视觉位置如何转换为可执行的点击动作", "SeeClick 坐标文本 → GUI-Actor 注意力"],
], { x: 0.5, y: 1.45, w: 12.33, colW: [3.0, 5.4, 3.93], fs: 16, rowH: 0.78, textCols: 3 });
T(s, "本报告以这五个环节为线索组织五篇工作，并在第 3 部分据此归纳共性发现。", { x: 0.5, y: 6.05, w: 12.33, h: 0.45, fontSize: 16, color: K.navy, bold: true });
note(s, A, 0.9, `
结合课程认知智能的主题，我们把定位拆成五个环节。先要听懂指令说的是哪个元素，再要看清高分辨率屏幕上的小目标，还要知道没有文字的图标是什么功能；复杂界面上往往要先判断大概在哪一块再仔细找；最后要决定用什么方式把位置输出出来。右边一列是五篇论文各自侧重的环节。`);

// ============================================================ 5 lineage
s = slide("引言", "1.3 研究脉络与文献间的关系");
btable(s, ["时间", "工作", "与前作的关系", "推进"], [
  ["2024.01", "SeeClick [1]", "—", "确立任务与 ScreenSpot 基准；证明定位能力决定下游表现"],
  ["2024.11", "ShowUI [2]", "在 ScreenSpot 上评测；与 SeeClick 的网页数据对比", "高效视觉感知与数据配方"],
  ["2024.12", "Aguvis [3]", "将 SeeClick 等数据统一为 pyautogui 格式", "定位与规划推理统一到单一模型"],
  ["2025.01", "ScreenSpot-Pro [4]", "指出 ScreenSpot 为裁剪截图、目标偏大", "高分辨率专业基准，最佳模型仅 18.9%"],
  ["2025.06", "GUI-Actor [5]", "以 Aguvis 为基线，以 ScreenSpot-Pro 为主要测试集", "放弃坐标文本，改为注意力定位"],
], { x: 0.5, y: 1.45, w: 12.33, colW: [1.15, 2.35, 4.6, 4.23], fs: 15, rowH: 0.72, textCols: 4 });
blocks(s, [{ items: [
  ["阶段一（2.1–2.3）", "在 ScreenSpot 上从无到有地建立定位能力，围绕数据、感知效率与推理展开"],
  ["阶段二（2.4–2.5）", "高分辨率专业场景暴露瓶颈，推动视觉搜索与输出表示的改进"],
] }], { x: 0.5, y: 5.45, w: 12.33, h: 1.15, fs: 16 });
src(s, "时间为 arXiv 首次公开时间；ScreenSpot-Pro 原文注明首次上传于 2025 年 1 月 3 日");
note(s, A, 0.8, `
这五篇论文是一条线。SeeClick 提出任务和 ScreenSpot 评测集，ShowUI 和 Aguvis 都在它上面评测，也用到了 SeeClick 的数据。等 ScreenSpot 上的分数接近九成，ScreenSpot-Pro 指出它太简单，换成了专业软件的完整屏幕。GUI-Actor 则以 Aguvis 为对照，在 ScreenSpot-Pro 上验证了新的输出方式。
所以前三篇是第一阶段，后两篇是第二阶段。下面请${B}介绍第一阶段。`);

// ============================================================ 6 SeeClick motivation & modeling
pres.addSection({ title: "SeeClick" });
s = slide("SeeClick", "2.1 SeeClick：研究动机与建模方式");
info(s, "Cheng et al. SeeClick: Harnessing GUI Grounding for Advanced Visual GUI Agents. ACL 2024.");
img(s, "2401_10935_framework_a.png", 0.5, 1.65, 12.33, 2.65, "center", "top");
cap(s, "SeeClick 框架与 GUI 定位预训练（[1] Fig. 2a）", 0.5, 4.32, 12.33);
blocks(s, [{ h: "研究动机", items: [
  "结构化文本并非总能获取，且冗长、缺失布局与图标信息",
  "预实验发现，纯视觉智能体的核心障碍是 GUI 定位，而现有 LVLM 缺乏这一能力",
] }], { x: 0.5, y: 4.75, w: 5.95, h: 1.85, fs: 16 });
blocks(s, [{ h: "建模方式", items: [
  "定位视为语言生成 p(y | s, x)，坐标直接写成数字文本，如 click(0.49, 0.40)",
  "不引入额外的坐标词表，不修改模型结构，以交叉熵训练",
] }], { x: 6.85, y: 4.75, w: 5.98, h: 1.85, fs: 16 });
note(s, B, 0.8, `
SeeClick 的出发点是，靠网页源码工作的智能体在电脑和苹果手机上常常拿不到源码，于是作者想做只看截图的智能体，结果发现最大的障碍就是定位，当时的多模态模型基本不会。
上图是它的框架。做法很直接，把坐标当成普通数字让模型写出来，模型结构不用改。这个做法后来被很多工作沿用，最后一篇 GUI-Actor 正是对它提出了质疑。`);

// ============================================================ 7 SeeClick data & benchmark
s = slide("SeeClick", "2.1 SeeClick：预训练数据与 ScreenSpot 基准");
img(s, "2401_10935_webdata.png", 0.5, 1.4, 4.3, 4.85, "center", "top");
cap(s, "从网页自动抽取的两类元素（[1] Fig. 3）", 0.5, 6.3, 4.3);
blocks(s, [
  { h: "预训练数据（约 100 万条）", items: [
    ["Web", "约 30 万个 Common Crawl 网页，抽取可见文本元素与带 title 属性的元素，同时构造定位 p(y|s,x) 与 OCR p(x|s,y) 两类任务"],
    ["Mobile", "将组件描述数据反转为定位数据，并加入 RICO 与界面摘要数据"],
    ["通用", "LLaVA 指令数据，用于保持通用视觉语言能力"],
    ["训练", "Qwen-VL（448×448）上 LoRA 持续预训练约 1 个 epoch"],
  ] },
  { h: "ScreenSpot 基准", items: [
    "600+ 截图、1,200+ 指令，覆盖 iOS、Android、macOS、Windows 与 Web",
    "区分文本与图标/控件目标；样本不在已有训练集中",
  ] },
], { x: 5.2, y: 1.4, w: 7.63, h: 5.2, fs: 16 });
note(s, B, 0.8, `
数据的关键是自动构造。网页源码里本来就有每个元素的文字和位置，作者从大约 30 万个网页里抽取出来，就得到了大量“描述对应位置”的样本，不需要人工标注，左图是例子。再加上手机界面数据和通用数据，一共约 100 万条。
作者还提出了 ScreenSpot 评测集，覆盖手机、电脑和网页，并把目标分成文字和图标两类分别统计。`);

// ============================================================ 8 SeeClick grounding results
s = slide("SeeClick", "2.1 SeeClick：ScreenSpot 定位结果与误差分析");
ttl(s, "表 1　ScreenSpot 准确率（%），T = 文本，I = 图标/控件", 0.5, 1.3, 7.8);
btable(s, ["模型", "规模", "Mob-T", "Mob-I", "Desk-T", "Desk-I", "Web-T", "Web-I", "Avg"], [
  ["Qwen-VL", "9.6B", "9.5", "4.8", "5.7", "5.0", "3.5", "2.4", "5.2"],
  ["GPT-4V", "–", "22.6", "24.5", "20.2", "11.8", "9.2", "8.8", "16.2"],
  ["Fuyu", "8B", "41.0", "1.3", "33.0", "3.6", "33.9", "4.4", "19.5"],
  ["CogAgent", "18B", "67.0", "24.0", "74.2", "20.0", "70.4", "28.6", "47.4"],
  ["SeeClick", "9.6B", "78.0", "52.0", "72.2", "30.0", "55.7", "32.5", "53.4"],
], { x: 0.5, y: 1.68, w: 7.8, colW: [1.45, 0.75, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.8], fs: 14, rowH: 0.4, hi: [4] });
blocks(s, [{ h: "结果分析", items: [
  "定位预训练使 Qwen-VL 由 5.2 提升至 53.4，以更小规模超过 CogAgent-18B",
  "桌面与网页文本类略逊于 CogAgent，作者归因于 448 输入分辨率与较少数据",
  "图标类普遍更难，Desktop-Icon 仅 30.0",
] }], { x: 0.5, y: 4.3, w: 7.8, h: 2.3, fs: 16 });
img(s, "2401_10935_figures_screenspot_analyse.png", 8.65, 1.35, 4.18, 2.65, "center", "top");
cap(s, "预测点到目标框的距离分布（[1] Fig. 9）", 8.65, 4.05, 4.18);
T(s, "多数错误预测也落在目标附近，作者认为模型已识别出目标，不足在于细粒度定位。这一现象与 2.4、2.5 节讨论的分辨率与输出粒度问题直接相关。", { x: 8.65, y: 4.5, w: 4.18, h: 2.1, fontSize: 15 });
src(s, "数据来源：SeeClick [1] Table 1、Fig. 9");
note(s, B, 0.9, `
表 1 中，通用模型几乎不会定位，Qwen-VL 只有 5.2%。SeeClick 训练后达到 53.4%，比更大的 CogAgent 还好。图标比文字难得多，电脑上的图标只有 30%。
右图很有意思。作者统计了预测点离目标有多远，发现大部分错误其实就在目标旁边。也就是说模型已经认出了目标，只是指得不够准。后面两篇论文讨论的分辨率和输出精度问题，都和这一点有关。`);

// ============================================================ 9 SeeClick downstream
s = slide("SeeClick", "2.1 SeeClick：下游任务与“定位—智能体”相关性");
ttl(s, "表 2　Mind2Web 结果（%）", 0.5, 1.3, 7.8);
btable(s, ["方法", "输入", "Task Ele.Acc", "Task SR", "Website SR", "Domain SR"], [
  ["MindAct", "HTML", "55.1", "52.0", "38.9", "39.6"],
  ["GPT-4", "HTML", "41.6", "36.2", "30.1", "26.4"],
  ["Qwen-VL", "截图", "15.9", "13.3", "9.2", "12.0"],
  ["SeeClick", "截图", "28.3", "25.5", "16.4", "20.8"],
], { x: 0.5, y: 1.68, w: 7.8, colW: [1.6, 1.0, 1.4, 1.2, 1.3, 1.3], fs: 14, rowH: 0.4, hi: [3], sep: [2] });
ttl(s, "表 3　AITW 结果（指令级划分）", 0.5, 3.85, 7.8);
btable(s, ["方法", "Overall", "ClickAcc"], [
  ["Qwen-VL", "54.3", "57.4"],
  ["SeeClick", "59.3", "66.4"],
], { x: 0.5, y: 4.22, w: 4.6, colW: [1.8, 1.4, 1.4], fs: 14, rowH: 0.4, hi: [1] });
blocks(s, [{ items: [
  ["贡献", "确立任务与首个真实基准，并为“定位决定下游表现”提供实证"],
  ["局限", "448 输入分辨率；仅支持点击与输入；坐标以文本输出"],
] }], { x: 0.5, y: 5.55, w: 7.8, h: 1.05, fs: 16 });
img(s, "2401_10935_figures_grounding2agent.png", 8.65, 1.35, 4.18, 2.5, "center", "top");
cap(s, "定位提升与下游提升的关系（[1] Fig. 6）", 8.65, 3.9, 4.18);
blocks(s, [{ items: [
  "相同数据下，定位预训练使单步成功率近乎翻倍",
  "纯视觉方法仍落后于 HTML 候选选择（25.5 vs 52.0），直接预测坐标远难于多项选择",
] }], { x: 8.65, y: 4.35, w: 4.18, h: 2.25, fs: 15 });
src(s, "数据来源：SeeClick [1] Table 3、Table 4、Fig. 6");
note(s, B, 0.9, `
作者又把 SeeClick 用在网页和手机的实际任务上。在网页任务上，同样的训练数据下，单步成功率从 13.3 提高到 25.5，差不多翻倍，不过仍比读网页源码的方法差很多。在手机任务上，点击准确率也提高了 9 个点。右图显示，定位能力提高多少，下游任务就跟着提高多少。
所以这篇的主要贡献，是用实验证明了定位能力决定智能体表现。局限是输入分辨率只有 448，也只支持点击和输入。`);

// ============================================================ 10 ShowUI token selection
pres.addSection({ title: "ShowUI" });
s = slide("ShowUI", "2.2 ShowUI：研究动机与 UI 引导的视觉 token 选择");
info(s, "Lin et al. ShowUI: One Vision-Language-Action Model for GUI Visual Agent. CVPR 2025.");
img(s, "2411_17465_left.png", 0.5, 1.65, 6.4, 3.66, "center", "top");
cap(s, "UI 连通图：同色相邻 patch 归为同一分量（[2] Fig. 4a）", 0.5, 5.35, 6.4);
T(s, [{ text: "与 token 合并的区别  ", options: { bold: true, color: K.navy } }, { text: "合并把一个分量池化为一个 token，丢失位置；选择只跳过部分 token，保留原有位置关系" }], { x: 0.5, y: 5.75, w: 6.4, h: 0.85, fontSize: 15 });
blocks(s, [
  { h: "研究动机", items: ["1344×756 截图经 2×2 合并后仍有 1,296 个视觉 token", "界面中大片同色背景冗余，而小图标与文字必须保留"] },
  { h: "UI 连通图", items: ["patch 为节点，RGB 差异小于阈值的相邻 patch 连边，以并查集求连通分量", "分量数随信息量自适应（Google 首页 1296 → 291，Overleaf 1296 → 986）"] },
  { h: "token 选择", items: ["训练时在每个分量内随机跳过部分 token，保留者沿用原位置编码；不引入新参数，推理时可选用"] },
], { x: 7.25, y: 1.65, w: 5.58, h: 4.95, fs: 16 });
note(s, B, 1.0, `
ShowUI 首先关心效率。一张电脑截图会变成一千多个视觉 token，计算很贵，可界面里有大片纯色背景，其实是重复的。
作者的办法是，把颜色相同、又挨在一起的小块归成一组，左图里同一种颜色就是一组。像谷歌首页这样空白多的页面，一千多块只剩不到三百组。训练时每组里随机丢掉一部分，留下的块位置不变。作者特意没有把一组合并成一个，因为那样就不知道它原来在哪了。`);

// ============================================================ 11 ShowUI streaming & data
s = slide("ShowUI", "2.2 ShowUI：交错式动作流与训练数据配方");
img(s, "2411_17465_vla.png", 0.5, 1.4, 6.3, 2.89, "center", "top");
cap(s, "ShowUI 整体结构（[2] Fig. 3）", 0.5, 4.32, 6.3);
blocks(s, [{ h: "交错式视觉-语言-动作流", items: [
  "动作统一为 JSON {action, value, position}，动作空间以说明文档写入提示",
  "导航时截图与动作交错排列；定位时一张截图配多条查询，多轮输出",
] }], { x: 0.5, y: 4.75, w: 6.3, h: 1.85, fs: 16 });
ttl(s, "表 4　训练数据消融（ScreenSpot Avg，%）", 7.1, 1.3, 5.73);
btable(s, ["训练数据", "截图", "元素", "Avg"], [
  ["Web（SeeClick）", "270K", "3.0M", "65.5"],
  ["Web（文本 + 视觉元素）", "22K", "926K", "66.6"],
  ["Web（仅视觉元素）", "22K", "576K", "69.0"],
  ["OmniAct 桌面", "100", "2K", "68.7"],
  ["OmniAct（GPT-4o 扩增）", "100", "8K", "70.9"],
  ["联合训练", "119K", "1.6M", "71.2"],
  ["+ 均衡采样", "119K", "1.6M", "74.9"],
], { x: 7.1, y: 1.68, w: 5.73, colW: [2.75, 0.95, 1.0, 1.03], fs: 13, rowH: 0.35, hi: [2, 6] });
blocks(s, [{ items: [
  "去掉占 40% 的静态文本元素后准确率反而提升（66.6 → 69.0），因 VLM 已具备较强 OCR",
  "100 张桌面截图扩增外观、空间、意图三类查询，与大规模网页数据相当",
] }], { x: 7.1, y: 4.7, w: 5.73, h: 1.9, fs: 15 });
src(s, "数据来源：ShowUI [2] Table 6");
note(s, B, 0.9, `
第二点是把动作统一写成固定格式，并在提示里附上动作说明，方便跨设备使用。
第三点是数据。看表 4，网页数据里有四成是纯文字，作者认为模型本来就认字，于是去掉这部分，准确率反而更高，而且只用 2.2 万张截图就超过了 SeeClick 的 27 万张。桌面数据只有 100 张截图，作者用 GPT-4o 改写出更多样的指令，也达到了相近效果。说明数据选得好比数量多更重要。`);

// ============================================================ 12 ShowUI results & ablation
s = slide("ShowUI", "2.2 ShowUI：实验结果与消融分析");
ttl(s, "表 5　ScreenSpot 零样本定位（%）", 0.5, 1.3, 5.5);
btable(s, ["方法", "规模", "训练样本", "Avg"], [
  ["SeeClick", "9.6B", "364K", "53.4"],
  ["OmniParser*", "–", "–", "73.0"],
  ["UGround", "7B", "1.3M", "73.3"],
  ["ShowUI-G", "2B", "119K", "74.9"],
  ["ShowUI", "2B", "256K", "75.1"],
], { x: 0.5, y: 1.68, w: 5.5, colW: [1.9, 1.0, 1.45, 1.15], fs: 14, rowH: 0.38, hi: [4] });
T(s, "* OmniParser 调用 GPT-4V；ShowUI-G 仅用定位数据", { x: 0.5, y: 4.0, w: 5.5, h: 0.3, fontSize: 12, color: K.gray });
ttl(s, "表 6　视觉 token 压缩方式对比（ScreenSpot，%）", 6.35, 1.3, 6.48);
btable(s, ["方法", "平均 token", "训练加速", "仅训练时", "推理也用"], [
  ["不压缩", "1344", "1.0×", "70.8", "–"],
  ["token 合并（UI 图）", "853", "1.6×", "42.3", "34.7"],
  ["随机选择", "942", "1.5×", "65.3", "56.2"],
  ["UI 图选择", "947", "1.5×", "70.4", "64.9"],
], { x: 6.35, y: 1.68, w: 6.48, colW: [2.2, 1.12, 1.04, 1.06, 1.06], fs: 14, rowH: 0.38, hi: [3] });
blocks(s, [{ h: "结果分析", items: [
  "合并使准确率由 70.8 降至 42.3，选择几乎无损（70.4）：定位依赖每个 token 的原始空间位置",
  "跳过比例相近时，按连通分量选择优于随机选择（推理时 64.9 vs 56.2）：RGB 冗余是有效的界面先验",
  "导航任务中加入视觉历史使 AITW 由 68.3 提升至 70.0；Mind2Web 跨领域设置最难，作者认为瓶颈在视觉感知",
  "局限：在高分辨率的 ScreenSpot-Pro 上仅 7.7%",
] }], { x: 0.5, y: 4.4, w: 12.33, h: 2.2, fs: 16 });
src(s, "数据来源：ShowUI [2] Table 2、Table 3、Table 4、Fig. 9(g)");
note(s, B, 1.0, `
表 5 中，ShowUI 只有 2B 参数，达到 75.1%，超过了用五倍数据的 7B 模型。
更关键的是表 6。同样减少三分之一的 token，合并的做法让准确率从 70.8 掉到 42.3，而 ShowUI 的选择方式几乎没有损失。这说明定位对位置信息极其敏感，压缩画面时绝不能把位置弄丢。按颜色分组也明显比随机丢弃好。
在导航任务上，加入历史截图也带来了提升；换到没见过的网站时最难，作者认为难点主要在于看懂陌生界面。它的局限是，在高分辨率的 ScreenSpot-Pro 上只有 7.7%。`);

// ============================================================ 13 Aguvis framework
pres.addSection({ title: "Aguvis" });
s = slide("Aguvis", "2.3 Aguvis：研究动机与统一框架");
info(s, "Xu et al. Aguvis: Unified Pure Vision Agents for Autonomous GUI Interaction. ICML 2025.");
img(s, "2412_04454_MainFigure.png", 0.5, 1.6, 12.33, 2.9, "center", "top");
cap(s, "Aguvis 统一 GUI 交互框架（[3] Fig. 1）", 0.5, 4.5, 12.33);
blocks(s, [{ h: "研究动机", items: [
  "文本表示冗长；各平台动作空间异构，数据难以共享",
  "依赖闭源模型规划；多数模型“反应式”地直接输出动作，缺少推理",
] }], { x: 0.5, y: 4.9, w: 5.95, h: 1.7, fs: 16 });
blocks(s, [{ h: "统一框架", items: [
  "建模为 POMDP；每步先生成内心独白（思考与低层指令），再输出动作",
  "动作统一为 pyautogui 代码，移动端操作以插件扩展；720p 截图恒为 1,196 token",
] }], { x: 6.85, y: 4.9, w: 5.98, h: 1.7, fs: 16 });
note(s, B, 0.8, `
前两篇解决的是单步点击，Aguvis 想把定位和多步规划放进同一个模型。以前的系统常常要靠 GPT-4o 做规划，而且不同平台的动作写法各不相同，数据没法合在一起用。
Aguvis 的做法有两点。一是每一步先让模型想一想，写出当前的判断和下一步要做什么，再输出动作，作者称之为内心独白。二是所有平台的动作都写成同一种代码格式，手机特有的操作单独补充，这样网页、手机、电脑的数据就能一起训练。`);

// ============================================================ 14 Aguvis data & training
s = slide("Aguvis", "2.3 Aguvis：数据构建与两阶段训练");
img(s, "2412_04454_data_pipeline.png", 0.5, 1.4, 5.6, 4.9, "center", "top");
cap(s, "两阶段训练数据的构建流程（[3] Fig. 2）", 0.5, 6.32, 5.6);
blocks(s, [
  { h: "定位数据（约 100 万条，9 个来源）", items: ["将已有数据统一转换为 pyautogui 格式", "对只有元素标注的界面数据，用模板合成指令-动作对"] },
  { h: "规划与推理轨迹（3.5 万条，8 个来源）", items: ["给定目标、截图与真实动作，由 GPT-4o 补写思考与低层指令", "要求独白具有预测性而非事后解释；人工评估 86.7% 合理"] },
  { h: "两阶段训练（Qwen2-VL，7B / 72B）", items: ["阶段一  定位训练，单图多指令打包 → Aguvis-G", "阶段二  规划与推理训练，混合不同详细程度的独白 → Aguvis"] },
], { x: 6.45, y: 1.4, w: 6.38, h: 5.2, fs: 16 });
note(s, B, 0.7, `
左图是数据流程。定位数据约 100 万条，由已有数据集统一格式得到。多步任务数据有 3.5 万条，原本只有截图和动作，作者让 GPT-4o 补写了每一步的思考过程，并要求写成事前的推理而不是事后的解释，人工检查约 87% 是合理的。
训练分两步，先只练定位，再练规划和推理。`);

// ============================================================ 15 Aguvis results
s = slide("Aguvis", "2.3 Aguvis：实验结果与分析");
ttl(s, "表 7　Aguvis-7B 消融实验（%）", 0.5, 1.3, 7.6);
btable(s, ["设置", "SS", "M2W-T", "M2W-W", "M2W-D", "AC-H", "AC-L"], [
  ["完整模型", "84.4", "60.4", "54.6", "56.6", "61.5", "80.5"],
  ["w/o 阶段一", "77.4", "59.7", "55.3", "56.8", "58.8", "79.8"],
  ["w/o 阶段二", "81.8", "50.9", "45.2", "45.3", "58.0", "75.6"],
  ["w/o 内心独白", "79.3", "55.4", "53.7", "54.9", "60.3", "69.1"],
  ["w/o 阶段一和二", "55.3", "50.9", "44.9", "47.7", "59.1", "59.2"],
], { x: 0.5, y: 1.68, w: 7.6, colW: [2.2, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9], fs: 14, rowH: 0.38, hi: [0] });
T(s, "SS：ScreenSpot；M2W：MM-Mind2Web 任务/网站/领域；AC：AndroidControl 高/低层", { x: 0.5, y: 4.2, w: 7.6, h: 0.3, fontSize: 12, color: K.gray });
blocks(s, [{ items: [
  ["主要结果", "ScreenSpot 84.4（7B）/ 89.2（72B）；OSWorld 上 GPT-4o + Aguvis-72B 为 17.04%，Aguvis-72B 独立为 10.26%"],
  ["错误分析", "50 例错误中 40% 源于指令歧义，60% 为定位错误；强制先规划可修正其中 20%，但模型无法表达不确定"],
] }], { x: 0.5, y: 4.6, w: 7.6, h: 2.0, fs: 15 });
blocks(s, [{ h: "结果分析", items: [
  ["两阶段可分离", "去掉阶段一主要损失定位（SS −7.0）；去掉阶段二主要损失规划（M2W-T −9.5）"],
  ["推理反哺定位", "去掉内心独白后 SS −5.1，AC 低层 −11.4"],
  ["跨平台互补", "Web + Mobile 训练优于仅 Web（58.5 vs 53.1）"],
] }], { x: 8.45, y: 1.3, w: 4.38, h: 5.3, fs: 16 });
src(s, "数据来源：Aguvis [3] Table 1、Table 6、Table 7、Table 8、Fig. 4");
note(s, B, 1.1, `
表 7 可以看出三点。第一，两步训练分工明确，去掉第一步主要伤定位，去掉第二步主要伤规划。第二，思考过程反过来帮助了定位，去掉内心独白，定位准确率下降 5 个点，手机上的单步操作下降 11 个点，可见先想清楚找什么，点得也更准。第三，网页和手机数据一起训练比只用网页好。换成别的基础模型，这套训练方法同样有效。
最终 7B 模型在 ScreenSpot 上达到 84.4，72B 达到 89.2，但在真实电脑任务上成功率还不到两成。作者还发现四成错误来自指令本身有歧义，而模型不会说“我不确定”。
第一阶段就到这里，下面请${A}继续。`);

// ============================================================ 16 ScreenSpot-Pro benchmark
pres.addSection({ title: "ScreenSpot-Pro" });
s = slide("ScreenSpot-Pro", "2.4 ScreenSpot-Pro：研究动机与基准构建");
info(s, "Li et al. ScreenSpot-Pro: GUI Grounding for Professional High-Resolution Computer Use. ACM MM 2025.");
img(s, "2504_07981_screenspot-example.png", 0.5, 1.65, 3.15, 2.3, "center", "top");
img(s, "2504_07981_screenspot-pro-example.png", 3.8, 1.65, 3.15, 2.3, "center", "top");
cap(s, "ScreenSpot（裁剪的局部截图）", 0.5, 4.0, 3.15);
cap(s, "ScreenSpot-Pro（完整高分辨率屏幕）", 3.8, 4.0, 3.15);
img(s, "2504_07981_fig1.png", 0.5, 4.4, 6.45, 2.2, "center", "top");
blocks(s, [
  { h: "研究动机", items: ["专业软件分辨率高、相对目标小、界面复杂", "ScreenSpot 使用裁剪后的局部截图，低估了真实难度"] },
  { h: "数据构建", items: ["5 年以上经验的专家在日常工作中用静默截图工具实时标注", "优先 1080p 以上分辨率，关闭缩放，双屏整体截取", "每例至少两人复核，保证目标唯一、框紧贴可交互区域"] },
  { h: "统计", items: ["1,581 条指令，23 款软件，6 类，3 种操作系统", "目标平均占屏 0.07%（ScreenSpot 为 2.01%）"] },
], { x: 7.3, y: 1.65, w: 5.53, h: 4.95, fs: 15 });
src(s, "图源：ScreenSpot-Pro [4] Fig. 1、Fig. 3");
note(s, A, 0.9, `
ScreenSpot-Pro 指出，ScreenSpot 的截图是裁剪过的局部画面，目标比较大，左上两张图可以对比。真实的专业软件屏幕更大、界面更复杂。
作者请有五年以上经验的专业用户在日常工作中实时截图并标注，每条至少两人检查。最终覆盖 23 款专业软件、1581 条指令。目标平均只占屏幕的万分之七，大约是 ScreenSpot 的三十分之一。`);

// ============================================================ 17 ScreenSpot-Pro results
s = slide("ScreenSpot-Pro", "2.4 ScreenSpot-Pro：现有模型评测与失败原因");
ttl(s, "表 8　ScreenSpot-Pro 准确率（%）", 0.5, 1.3, 8.0);
btable(s, ["模型", "Dev", "Creat.", "CAD", "Sci.", "Office", "OS", "Text", "Icon", "Avg"], [
  ["OS-Atlas-7B", "17.7", "17.9", "10.3", "24.4", "27.4", "16.8", "28.1", "4.0", "18.9"],
  ["UGround-7B", "14.7", "17.0", "11.1", "19.3", "27.0", "9.7", "25.0", "2.8", "16.5"],
  ["ShowUI-2B", "9.4", "5.3", "1.9", "10.6", "13.5", "6.6", "10.8", "2.6", "7.7"],
  ["Qwen2-VL-7B", "1.3", "0.9", "0.4", "3.5", "3.0", "0.5", "2.5", "0.2", "1.6"],
  ["SeeClick", "0.3", "0.6", "1.9", "2.0", "0.9", "1.5", "1.8", "0.0", "1.1"],
  ["GPT-4o", "0.7", "0.6", "1.5", "1.2", "0.9", "0.0", "1.3", "0.0", "0.8"],
], { x: 0.5, y: 1.68, w: 8.0, colW: [1.75, 0.64, 0.74, 0.64, 0.64, 0.74, 0.64, 0.72, 0.68, 0.81], fs: 13, rowH: 0.38, hi: [0] });
blocks(s, [{ h: "失败原因分析", items: [
  ["感知", "准确率随目标相对面积减小而下降（右图），高分辨率截图被缩放后细节丢失"],
  ["知识", "专业软件图标多、常无文字提示、在网页训练数据中罕见；各模型图标类不超过 4.0%"],
] }], { x: 0.5, y: 4.55, w: 8.0, h: 2.05, fs: 16 });
img(s, "2504_07981_fig2.png", 8.85, 1.35, 3.98, 2.4, "center", "top");
cap(s, "准确率随目标相对面积的变化（[4] Fig. 2）", 8.85, 3.8, 3.98);
T(s, "横轴为目标框占截图面积之比，从左到右递减；在 ScreenSpot-v2 上统计。", { x: 8.85, y: 4.25, w: 3.98, h: 1.0, fontSize: 14, color: K.gray });
src(s, "数据来源：ScreenSpot-Pro [4] Table 3、Fig. 2");
note(s, A, 0.9, `
结果见表 8，最好的模型只有 18.9%，GPT-4o 不到 1%，前面讲的 SeeClick 和 ShowUI 也只有 1.1% 和 7.7%。
失败原因有两类。一是看不清，右图显示目标越小准确率越低，大屏幕截图被缩小后，小图标的细节就没了。二是不认识，所有模型的图标准确率都不超过 4%，专业软件的图标多、没有文字说明，在网页训练数据里也很少见。`);

// ============================================================ 18 ScreenSeekeR
s = slide("ScreenSpot-Pro", "2.4 ScreenSpot-Pro：多轮定位基线与 ScreenSeekeR");
img(s, "2504_07981_visual_search.png", 0.5, 1.35, 6.2, 3.56, "center", "top");
cap(s, "直接预测、ReGround 与 ScreenSeekeR 的搜索过程（[4] Fig. 4）", 0.5, 4.95, 6.2);
blocks(s, [{ items: [
  ["ScreenSeekeR", "GPT-4o 推断目标及邻近元素所在区域 → 候选区域中心加权打分与 NMS → 递归裁剪放大，在小图上由 OS-Atlas-7B 定位"],
] }], { x: 0.5, y: 5.35, w: 6.2, h: 1.25, fs: 15 });
ttl(s, "表 9　基于 OS-Atlas-7B 的方法对比（%）", 7.0, 1.3, 5.83);
btable(s, ["方法", "Text", "Icon", "Avg"], [
  ["直接预测", "28.1", "4.0", "18.9"],
  ["Iterative Narrowing", "43.5", "13.1", "31.9"],
  ["ReGround（裁剪重定位）", "55.7", "15.1", "40.2"],
  ["ScreenSeekeR", "64.1", "22.4", "48.1"],
], { x: 7.0, y: 1.68, w: 5.83, colW: [3.13, 0.9, 0.9, 0.9], fs: 14, rowH: 0.38, hi: [3] });
blocks(s, [{ items: [
  "消融：去掉递归搜索 41.9，去掉邻近推理 46.4",
  "仅裁剪重定位即达 40.2，最佳裁剪尺寸因模型而异（OS-Atlas 1024，UGround 768）",
  "GPT-4o 直接定位仅 0.8%，作为规划器却能引导至 48.1：判断大致区域与精确指出是两种能力",
] }], { x: 7.0, y: 3.75, w: 5.83, h: 2.85, fs: 15 });
src(s, "数据来源：ScreenSpot-Pro [4] Table 4、Table 5；代价为每例需多次调用 GPT-4o");
note(s, A, 1.0, `
作者发现，只要缩小搜索范围，效果就会好很多。最简单的方法是先预测一次，再把附近区域裁出来放大重新找，准确率就从 18.9 提高到 40.2。这说明模型主要是看不清，而不是听不懂。裁剪的大小也有讲究，太小看不到周围的上下文，太大模型又处理不过来。
在此基础上，作者提出 ScreenSeekeR，模仿人找东西的方式。先让 GPT-4o 根据对软件布局的了解，猜目标大概在哪一块，再逐层放大，最后交给定位模型精确定位，达到 48.1%。
有意思的是，GPT-4o 自己定位不到 1%，却能把搜索引导到 48.1%。说明判断大概位置和精确指出来是两种不同的能力。缺点是要反复调用 GPT-4o，又慢又贵。`);

// ============================================================ 19 GUI-Actor motivation
pres.addSection({ title: "GUI-Actor" });
s = slide("GUI-Actor", "2.5 GUI-Actor：研究动机");
info(s, "Wu et al. GUI-Actor: Coordinate-Free Visual Grounding for GUI Agents. NeurIPS 2025.");
img(s, "2506_03143_fig1_version2.png", 0.5, 1.6, 12.33, 3.25, "center", "top");
cap(s, "左：ScreenSpot-Pro 准确率与训练数据量；右：<ACTOR> 的动作注意力（[5] Fig. 1）", 0.5, 4.88, 12.33);
[["① 空间-语义对齐弱", "坐标经语言模型头以数字词元输出，与视觉 patch 没有显式对应"],
 ["② 监督目标模糊", "框内任一点都可执行，单点标签惩罚了合理偏差"],
 ["③ 粒度不匹配", "连续的像素坐标 vs. 28×28 patch 级的视觉特征"]].forEach(([h, b], i) => {
  const x = 0.5 + i * 4.16;
  T(s, h, { x, y: 5.3, w: 3.95, h: 0.38, fontSize: 17, bold: true, color: K.navy });
  T(s, b, { x, y: 5.72, w: 3.95, h: 0.9, fontSize: 15 });
});
note(s, A, 0.9, `
GUI-Actor 关注的是最后一个环节，也就是位置怎么输出。从 SeeClick 开始，大家都让模型把坐标当数字写出来。作者认为这有三个问题。一是数字和画面之间没有直接联系，模型得自己学会把看到的位置翻译成数字。二是按钮上哪一点都能点，训练却只认一个点。三是模型看画面是一小块一小块看的，却要输出精确到像素的坐标。
作者的想法是，人点按钮时不会先算坐标，而是看到它就直接点上去。右图就是模型直接在画面上“看”目标的样子。`);

// ============================================================ 20 GUI-Actor method
s = slide("GUI-Actor", "2.5 GUI-Actor：注意力动作头与定位验证器");
img(s, "2506_03143_fig2_actionhead.png", 0.5, 1.35, 7.4, 2.75, "center", "top");
cap(s, "(a) 注意力动作头　(b) 多 patch 监督（[5] Fig. 2）", 0.5, 4.12, 7.4);
rect(s, 0.5, 4.5, 7.4, 2.1, K.pale);
// formula lines: {x} = subscript, ^{x} = superscript
const fm = (lines) => {
  const runs = [];
  lines.forEach((ln, li) => {
    const parts = ln.split(/(\^?\{[^}]*\})/).filter((p) => p);
    parts.forEach((p, pi) => {
      const o = { paraSpaceAfter: 4 };
      let t = p;
      if (p.startsWith("^{")) { t = p.slice(2, -1); o.superscript = true; }
      else if (p.startsWith("{")) { t = p.slice(1, -1); o.subscript = true; }
      if (pi === parts.length - 1 && li < lines.length - 1) o.breakLine = true;
      runs.push({ text: t, options: o });
    });
  });
  return runs;
};
T(s, fm([
  "输出 click(<ACTOR_START><ACTOR><ACTOR_END>)，取 <ACTOR> 末层隐状态 h",
  "v′{1..M} = SelfAttn(v{1..M})；z = MLP{T}(h)，z{i} = MLP{V}(v′{i})",
  "a{i} = softmax( z^{T}z{i} / √d )，i = 1, …, M",
  "L = L{NTP} + Σ{i} p{i} log(p{i} / a{i})，p{i} = y{i} / (Σ{j} y{j} + ε)",
  "y{i} = 1 当且仅当 patch i 与目标框重叠",
]), { x: 0.7, y: 4.62, w: 7.0, h: 1.9, fontSize: 15 });
img(s, "2506_03143_verifier_data.png", 8.25, 1.35, 4.58, 2.75, "center", "top");
cap(s, "验证器的正负训练样本（[5] Fig. 6）", 8.25, 4.12, 4.58);
blocks(s, [{ items: [
  ["验证器", "由 UI-TARS-2B 微调，判断标记点是否符合指令"],
  ["推理", "按注意力取前 20 个候选依次验证，超过阈值即停止"],
  ["训练", "先冻结主干只训动作头，再全参微调"],
] }], { x: 8.25, y: 4.55, w: 4.58, h: 2.05, fs: 15 });
note(s, A, 1.0, `
具体做法是，模型不再写坐标，而是输出一个特殊标记，再用这个标记去和画面上每一小块计算相关程度，得到一张热力图，最热的地方就是要点的位置。训练时，只要和目标框重叠的小块都算对，不再只认一个点。
因为一次就能得到整张热力图，模型可以给出好几个候选位置。作者又训练了一个小的检查模型，在候选位置画个红圈，判断点这里对不对，从而选出最合适的一个。`);

// ============================================================ 21 GUI-Actor results
s = slide("GUI-Actor", "2.5 GUI-Actor：实验结果与分析");
ttl(s, "表 10　ScreenSpot-Pro（%）", 0.5, 1.3, 3.9);
btable(s, ["模型", "Avg"], [
  { group: "Qwen2-VL 底座" },
  ["Aguvis-7B", "22.9"],
  ["UGround-V1-7B", "31.1"],
  ["UI-TARS-7B", "35.7"],
  ["UI-TARS-72B", "38.1"],
  ["GUI-Actor-7B", "40.7"],
  ["+ 验证器", "44.2"],
  { group: "Qwen2.5-VL 底座" },
  ["GUI-Actor-7B", "44.6"],
  ["+ 验证器", "47.7"],
], { x: 0.5, y: 1.68, w: 3.9, colW: [2.8, 1.1], fs: 14, rowH: 0.37, hi: [5, 9], sep: [7] });
ttl(s, "表 11　相同训练数据，仅改输出方式", 4.75, 1.3, 4.0);
btable(s, ["输出方式", "SS-Pro", "SS"], [
  ["坐标文本（框）", "13.8", "84.4"],
  ["坐标文本（点）", "15.6", "85.1"],
  ["注意力动作头", "40.7", "88.3"],
], { x: 4.75, y: 1.68, w: 4.0, colW: [2.0, 1.0, 1.0], fs: 14, rowH: 0.38, hi: [2] });
ttl(s, "表 12　冻结主干，仅训动作头", 4.75, 3.45, 4.0);
btable(s, ["设置（7B）", "参数", "SS-Pro"], [
  ["Qwen2-VL-7B", "–", "1.6"],
  ["LiteTrain", "103M", "22.9"],
  ["+ 验证器", "103M", "35.8"],
], { x: 4.75, y: 3.83, w: 4.0, colW: [2.0, 1.0, 1.0], fs: 14, rowH: 0.38 });
T(s, [{ text: "局限  ", options: { bold: true, color: K.navy } }, { text: "精度受 patch 尺寸限制；验证器增加推理开销" }], { x: 4.75, y: 5.6, w: 4.0, h: 1.0, fontSize: 15 });
blocks(s, [{ h: "结果分析", items: [
  "同数据下 15.6 → 40.7；框监督不优于点监督，坐标文本无法利用更多空间信息",
  "冻结主干即达 22.9（+验证器 35.8）：主干已能理解界面，坐标训练主要在学“映射”",
  "多候选使 Hit@3 明显高于 Hit@1，而基线多次采样几乎输出同一点",
  "OSWorld-W 端到端成功率 12.2%（Aguvis-7B 为 4.0%）",
] }], { x: 9.1, y: 1.3, w: 3.73, h: 5.3, fs: 15 });
src(s, "数据来源：GUI-Actor [5] Table 1、Table 4、Table 5、Table 6、Table 10、Fig. 4(a)");
note(s, A, 1.1, `
表 10 中，GUI-Actor 的 7B 模型达到 40.7，超过了 72B 的 UI-TARS，加上检查模型后最高到 47.7。
最有说服力的是表 11。用完全相同的数据，只把输出方式从写坐标换成热力图，准确率就从 15.6 提高到 40.7，提升完全来自输出方式。
表 12 更进一步。原模型完全不动，只训练新加的一小部分，就从 1.6 提高到 22.9，加上检查模型到 35.8。说明原模型其实已经看懂了界面，以前训练写坐标，很大程度上只是在教它怎么把位置翻译成数字。
另外，在 49 个真实的 Windows 任务上，它的成功率是 12.2%，Aguvis 只有 4%。局限是精度受画面小块大小的限制。`);

// ============================================================ 22 comparison
pres.addSection({ title: "讨论" });
s = slide("讨论", "3.1 横向比较");
btable(s, ["工作", "主要问题", "关键设计", "关键证据（%）"], [
  ["SeeClick", "LVLM 缺乏 GUI 定位能力", "网页自动构造定位数据；坐标作为文本", "SS 5.2 → 53.4；M2W 单步 13.3 → 25.5"],
  ["ShowUI", "高分辨率截图的计算开销", "UI 连通图 token 选择；数据筛选与均衡", "token −33%；合并 42.3 vs 选择 70.4"],
  ["Aguvis", "定位与规划割裂", "统一动作空间；内心独白；两阶段训练", "SS 84.4 / 89.2；去掉独白 SS −5.1"],
  ["ScreenSpot-Pro", "评测低估真实难度", "专家标注高分辨率基准；ScreenSeekeR", "最佳 18.9；视觉搜索后 48.1"],
  ["GUI-Actor", "坐标文本与视觉特征脱节", "<ACTOR> 注意力动作头；验证器", "同数据 15.6 → 40.7；7B 超 72B"],
], { x: 0.5, y: 1.45, w: 12.33, colW: [2.1, 3.0, 3.85, 3.38], fs: 15, rowH: 0.8, textCols: 4 });
T(s, "注：SS = ScreenSpot，SS-Pro = ScreenSpot-Pro；不同基准的数值不可直接比较。", { x: 0.5, y: 6.35, w: 12.33, h: 0.3, fontSize: 13, color: K.gray });
note(s, A, 0.6, `
这张表从问题、方法和关键证据三方面比较了五篇论文。需要注意前三篇主要在 ScreenSpot 上测，后两篇在 ScreenSpot-Pro 上测，数字不能直接比。每篇都抓住了一个具体环节，也都给出了对照实验作为证据。`);

// ============================================================ 23 findings + chart
s = slide("讨论", "3.2 共性发现");
s.addChart(pres.charts.BAR, [
  { name: "ScreenSpot", labels: ["SeeClick", "ShowUI-2B", "Aguvis-7B", "GUI-Actor-7B"], values: [53.4, 75.1, 84.4, 88.3] },
  { name: "ScreenSpot-Pro", labels: ["SeeClick", "ShowUI-2B", "Aguvis-7B", "GUI-Actor-7B"], values: [1.1, 7.7, 22.9, 40.7] },
], { x: 0.5, y: 1.4, w: 5.6, h: 4.8, barDir: "col", barGrouping: "clustered", chartColors: [H.navy, H.red],
  showTitle: true, title: "两个基准上的准确率（%）", titleFontSize: 14, titleColor: H.navy, titleFontFace: "+mn-lt",
  showValue: true, dataLabelPosition: "outEnd", dataLabelFontSize: 12, dataLabelFontFace: "+mn-lt", dataLabelColor: H.text,
  showLegend: true, legendPos: "b", legendFontSize: 13, legendFontFace: "+mn-lt",
  catAxisLabelFontSize: 12, catAxisLabelFontFace: "+mn-lt", catAxisLabelColor: H.text,
  valAxisLabelFontSize: 11, valAxisLabelFontFace: "+mn-lt", valAxisLabelColor: H.gray, valAxisMaxVal: 100,
  valGridLine: { color: "E5E7EB", size: 0.5 }, catGridLine: { style: "none" }, objectName: nm("chart") });
T(s, "数据来源：各论文及 GUI-Actor [5] Table 1–2", { x: 0.5, y: 6.25, w: 5.6, h: 0.3, fontSize: 12, color: K.gray });
blocks(s, [{ items: [
  ["定位是感知与行动之间的瓶颈", "SeeClick 定位提升与下游提升同步；Aguvis 去掉定位训练 SS −7.0"],
  ["空间位置必须被显式保留和对齐", "ShowUI 合并 token 70.8 → 42.3；GUI-Actor 同数据 15.6 → 40.7"],
  ["“理解”与“指向”是两种能力", "GPT-4o 定位 0.8% 却能引导搜索至 48.1；冻结主干仅训动作头即达 35.8"],
  ["推理与知识反哺定位", "Aguvis 内心独白 SS +5.1；ScreenSpot-Pro 图标失败源于专业知识缺失"],
] }], { x: 6.45, y: 1.4, w: 6.38, h: 5.2, fs: 16 });
note(s, A, 1.1, `
左图中，同样几个模型在 ScreenSpot 上已经接近饱和，换到 ScreenSpot-Pro 就差距很大。
回到开头的五个环节，我们总结四点。第一，定位是从看懂到动手之间的瓶颈。第二，位置信息必须保留好，ShowUI 合并丢了位置就掉分，GUI-Actor 直接在画面上定位就涨分，一个在输入端，一个在输出端，说的是同一件事。第三，看懂和指准是两种能力，GPT-4o 指不准却知道去哪找，原模型不动只加一个输出模块就能定位。第四，思考和知识能反过来帮助定位，比如 Aguvis 的内心独白，以及专业图标认不出来的问题。`);

// ============================================================ 24 open questions
s = slide("讨论", "3.3 开放问题");
btable(s, ["问题", "现有证据", "可能方向"], [
  ["高分辨率感知", "最佳裁剪尺寸因模型而异；ScreenSeekeR 需多次调用 GPT-4o", "原生高分辨率编码与自适应放大结合"],
  ["何时需要推理", "强制规划可修正 20% 的定位错误，但模型不会自主判断", "按任务难度自适应推理深度"],
  ["歧义与不确定性", "Aguvis 的错误中 40% 源于指令歧义", "表达置信度，主动澄清或拒绝执行"],
  ["训练范式", "“点是否在框内”可自动判定；GUI-Actor 一次给出多候选", "基于可验证奖励的强化学习"],
  ["从单步到任务", "OSWorld 上成功率普遍低于 20%", "错误恢复与状态跟踪"],
], { x: 0.5, y: 1.45, w: 12.33, colW: [2.4, 5.6, 4.33], fs: 16, rowH: 0.82, textCols: 3 });
note(s, A, 0.6, `
最后是几个开放问题。高分辨率下怎么兼顾准确和速度；模型什么时候该先想再做；遇到有歧义的指令能不能主动询问；“点没点进框里”可以自动判断，很适合用强化学习来训练；以及从单步点击到完成整个任务，差距还很大。`);

// ============================================================ 25 references
s = slide("讨论", "参考文献");
const refs = [
  "[1] K. Cheng, Q. Sun, Y. Chu, et al. SeeClick: Harnessing GUI Grounding for Advanced Visual GUI Agents. In ACL, 2024.",
  "[2] K. Q. Lin, L. Li, D. Gao, et al. ShowUI: One Vision-Language-Action Model for GUI Visual Agent. In CVPR, 2025.",
  "[3] Y. Xu, Z. Wang, J. Wang, et al. Aguvis: Unified Pure Vision Agents for Autonomous GUI Interaction. In ICML, 2025.",
  "[4] K. Li, Z. Meng, H. Lin, et al. ScreenSpot-Pro: GUI Grounding for Professional High-Resolution Computer Use. In ACM MM, 2025.",
  "[5] Q. Wu, K. Cheng, R. Yang, et al. GUI-Actor: Coordinate-Free Visual Grounding for GUI Agents. In NeurIPS, 2025.",
  "[6] Z. Wu, Z. Wu, F. Xu, et al. OS-Atlas: A Foundation Action Model for Generalist GUI Agents. In ICLR, 2025.",
  "[7] B. Gou, R. Wang, B. Zheng, et al. Navigating the Digital World as Humans Do: Universal Visual Grounding for GUI Agents. In ICLR, 2025.",
  "[8] Y. Qin, Y. Ye, J. Fang, et al. UI-TARS: Pioneering Automated GUI Interaction with Native Agents. arXiv:2501.12326, 2025.",
];
T(s, refs.map((r, i) => ({ text: r, options: { breakLine: i < refs.length - 1, paraSpaceAfter: 10 } })), { x: 0.5, y: 1.4, w: 12.33, h: 5.2, fontSize: 15, fontFace: "Times New Roman" });

// ============================================================ 26 thanks
s = pres.addSlide({ masterName: "COVER", sectionTitle: "讨论" });
T(s, "谢谢！欢迎各位老师和同学批评指正", { x: 0.8, y: 1.6, w: 11.7, h: 1.0, fontSize: 36, bold: true, color: K.white, valign: "middle" });
T(s, "Q & A", { x: 0.8, y: 2.75, w: 11.7, h: 0.6, fontSize: 24, color: K.light, valign: "middle" });
T(s, "第 6 组", { x: 0.8, y: 5.05, w: 3, h: 0.5, fontSize: 22, bold: true, color: K.navy });
T(s, "张荧滢　王文蓉　张佳晋　郑喆瑜　邓羽凡", { x: 0.8, y: 5.75, w: 11.7, h: 0.5, fontSize: 20, color: K.text });
s.addNotes(`【${A}】\n以上是我们组的报告，谢谢大家，欢迎提问。`);

// pptxgenjs 3.12 writes a stray <a:pPr> after a run when a paragraph mixes runs; only the first pPr of a paragraph is valid
async function fixRuns(file) {
  const fs = require("fs"); const JSZip = require("jszip");
  const zip = await JSZip.loadAsync(fs.readFileSync(file)); let n = 0;
  for (const name of Object.keys(zip.files).filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f))) {
    const x = await zip.file(name).async("string");
    const y = x.replace(/(<\/a:r>)<a:pPr\b[^>]*?(?:\/>|>.*?<\/a:pPr>)/g, (m, r) => { n++; return r; });
    if (y !== x) zip.file(name, y);
  }
  fs.writeFileSync(file, await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
  console.log("removed stray pPr:", n);
}
(async () => { await pres.writeFile({ fileName: OUT }); await fixRuns(OUT); await applyTheme(OUT, THEME); console.log("wrote", OUT); })();

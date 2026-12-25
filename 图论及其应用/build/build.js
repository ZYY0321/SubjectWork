// 生成《Understanding Oversquashing in GNNs through the Lens of Effective Resistance》汇报 PPT
// 用法：node build.js <输出.pptx> ；图片目录用环境变量 FIG_DIR 指定（默认 ./figs）
const path = require("path");
const fs = require("fs");
const pptxgen = require("pptxgenjs");

const OUT = process.argv[2] || "deck.pptx";
const FIG = process.env.FIG_DIR || path.join(__dirname, "figs");
const NOTES = JSON.parse(fs.readFileSync(path.join(__dirname, "notes.json"), "utf8"));
const fig = (n) => path.join(FIG, n);

const THEME = {
  name: "Resistance",
  headFontFace: "Microsoft YaHei",
  bodyFontFace: "Microsoft YaHei",
  colors: {
    dk1: "1B2333", lt1: "FFFFFF", dk2: "3D4A63", lt2: "F2F4F8",
    accent1: "E8590C", accent2: "6C5CE7", accent3: "9AA3B2",
    accent4: "0F766E", accent5: "C2410C", accent6: "D9DEE7",
    hlink: "6C5CE7", folHlink: "3D4A63",
  },
};
const HEX = THEME.colors;
const MATH = "Cambria Math";

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE"; // 13.333 x 7.5
pres.title = "从有效电阻理解图神经网络中的过度挤压";
pres.author = "张荧滢";
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
const C = pres.SchemeColor;

const W = 13.333, M = 0.6;

// ---------- 版式 ----------
pres.defineSlideMaster({
  title: "COVER",
  background: { color: C.text1 },
  objects: [],
});
pres.defineSlideMaster({
  title: "CONTENT",
  background: { color: C.background1 },
  objects: [
    { text: { text: "Black et al., ICML 2023 · 有效电阻与过度挤压", options: {
      x: M, y: 7.02, w: 7, h: 0.3, fontSize: 10, color: C.accent3, margin: 0, isTextBox: true } } },
    { text: { text: "张荧滢 26213050489", options: {
      x: 7.6, y: 7.02, w: 4.6, h: 0.3, fontSize: 10, color: C.accent3, align: "right", margin: 0, isTextBox: true } } },
    { placeholder: { options: { name: "kicker", type: "body", x: M, y: 0.32, w: 8, h: 0.32,
      fontSize: 12, bold: true, color: C.accent1, margin: 0, valign: "middle", align: "left" }, text: "" } },
    { placeholder: { options: { name: "title", type: "title", x: M, y: 0.66, w: W - 2 * M, h: 0.72,
      fontSize: 28, bold: true, color: C.text1, margin: 0, valign: "middle", align: "left" }, text: "" } },
  ],
  slideNumber: { x: 12.33, y: 7.0, w: 0.4, h: 0.32, fontSize: 10, color: C.accent3, align: "right" },
});

// ---------- 工具 ----------
// 简易公式标记：_{..} 下标，^{..} 上标，其余原样
function mathRuns(s, base = {}) {
  const runs = [];
  let i = 0, buf = "";
  const flush = () => { if (buf) { runs.push({ text: buf, options: { ...base } }); buf = ""; } };
  while (i < s.length) {
    if ((s[i] === "_" || s[i] === "^") && s[i + 1] === "{") {
      flush();
      let depth = 1, j = i + 2;
      while (j < s.length && depth) { if (s[j] === "{") depth++; if (s[j] === "}") depth--; j++; }
      const inner = s.slice(i + 2, j - 1);
      runs.push({ text: inner, options: { ...base, [s[i] === "_" ? "subscript" : "superscript"]: true } });
      i = j;
    } else { buf += s[i]; i++; }
  }
  flush();
  return runs;
}
// 混排：普通文字与 $公式$
function mixed(s, base = {}) {
  const parts = s.split("$");
  const out = [];
  parts.forEach((p, k) => {
    if (!p) return;
    if (k % 2 === 1) out.push(...mathRuns(p, { ...base, fontFace: MATH }));
    else out.push({ text: p, options: { ...base } });
  });
  return out;
}
// 多段落：每段一个数组元素，可带 bullet
function paras(list, base = {}, { bullet = false, gap = 6 } = {}) {
  const out = [];
  list.forEach((s, idx) => {
    const runs = mixed(s, base);
    runs.forEach((r, j) => {
      if (j === 0) { r.options.paraSpaceAfter = gap; if (bullet) r.options.bullet = { indent: 14 }; }
    });
    if (idx < list.length - 1) runs[runs.length - 1].options.breakLine = true;
    out.push(...runs);
  });
  return out;
}
function newSlide(kicker, title, notesKey) {
  const s = pres.addSlide({ masterName: "CONTENT" });
  s.addText(kicker, { placeholder: "kicker" });
  s.addText(title, { placeholder: "title" });
  if (NOTES[notesKey]) s.addNotes(NOTES[notesKey]);
  return s;
}
function card(s, x, y, w, h, name, fill = C.background2) {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, fill: { color: fill }, line: { color: fill }, rectRadius: 0.08, objectName: name });
}
function edge(s, x1, y1, x2, y2, color = C.text1, width = 1.75) {
  s.addShape(pres.shapes.LINE, {
    x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1) || 0.001, h: Math.abs(y2 - y1) || 0.001,
    flipV: (x2 - x1) * (y2 - y1) < 0, line: { color, width },
  });
}
function node(s, x, y, r = 0.13, fill = C.background1, line = C.text1) {
  s.addShape(pres.shapes.OVAL, { x: x - r, y: y - r, w: 2 * r, h: 2 * r, fill: { color: fill }, line: { color: line, width: 1.75 } });
}
function img(s, file, x, y, w, h, opts = {}) {
  s.addImage({ path: fig(file), x, y, w, h, ...opts });
}
function caption(s, text, x, y, w, h = 0.3, opts = {}) {
  s.addText(mixed(text, { fontSize: 12, color: C.text2 }), { x, y, w, h, margin: 0, isTextBox: true, valign: "top", ...opts });
}

// ========== 1 封面 ==========
{
  const s = pres.addSlide({ masterName: "COVER" });
  s.addNotes(NOTES.p1);
  s.addText("图论及其应用 · 论文汇报", { x: M + 0.1, y: 0.9, w: 6.5, h: 0.4, fontSize: 14, bold: true, color: C.accent1, margin: 0, isTextBox: true });
  s.addText("从有效电阻理解图神经网络中的过度挤压", { x: M + 0.1, y: 1.45, w: 6.6, h: 1.6, fontSize: 32, bold: true, color: C.background1, margin: 0, isTextBox: true, valign: "top", fontFace: THEME.headFontFace });
  s.addText("Understanding Oversquashing in GNNs through the Lens of Effective Resistance", { x: M + 0.1, y: 3.1, w: 6.4, h: 0.75, fontSize: 15, italic: true, color: C.accent6, margin: 0, isTextBox: true, valign: "top" });
  s.addText("Mitchell Black, Zhengchao Wan, Amir Nayyeri, Yusu Wang\nICML 2023", { x: M + 0.1, y: 4.0, w: 6.4, h: 0.7, fontSize: 13, color: C.accent3, margin: 0, isTextBox: true, valign: "top" });
  s.addText([
    { text: "院　系  ", options: { color: C.accent3 } },
    { text: "计算与智能创新学院", options: { color: C.background1, bold: true, breakLine: true } },
    { text: "汇报人  ", options: { color: C.accent3 } },
    { text: "张荧滢", options: { color: C.background1, bold: true, breakLine: true } },
    { text: "学　号  ", options: { color: C.accent3 } },
    { text: "26213050489", options: { color: C.background1, bold: true } },
  ], { x: M + 0.1, y: 5.0, w: 5.5, h: 1.25, fontSize: 15, margin: 0, isTextBox: true, valign: "top", paraSpaceAfter: 4 });
  // 右侧：论文图 3（路径图上各候选边使总电阻下降的量）
  card(s, 7.35, 1.0, 5.4, 5.5, "fig-card", C.background1);
  img(s, "circle_graph_diff_all_edges.png", 7.75, 1.3, 4.6, 4.6 * 1555 / 2008);
  s.addText("8 个点的环上，每条候选边加入后总电阻的下降量（原文图 3）", { x: 7.65, y: 5.9, w: 4.8, h: 0.45, fontSize: 10, color: C.text2, margin: 0, isTextBox: true, align: "center" });
}

// ========== 2 过度挤压 ==========
{
  const s = newSlide("01  问题", "过度挤压：远处节点的信息难以传到", "p2");
  // 左：两簇一桥示意
  card(s, M, 1.65, 5.3, 4.95, "dumbbell-card");
  const cl = (cx, cy) => [0, 1, 2, 3, 4].map((k) => {
    const a = -Math.PI / 2 + (2 * Math.PI * k) / 5;
    return [cx + 0.85 * Math.cos(a), cy + 0.85 * Math.sin(a)];
  });
  const L = cl(1.85, 3.75), R = cl(4.75, 3.75);
  // 让桥接点位于两簇相对的一侧
  const Lp = L.map(([x, y]) => [x, y]), Rp = R.map(([x, y]) => [x, y]);
  for (const P of [Lp, Rp]) for (let a = 0; a < 5; a++) for (let b = a + 1; b < 5; b++) edge(s, P[a][0], P[a][1], P[b][0], P[b][1], C.accent3, 1.25);
  const bl = Lp[1], br = Rp[4]; // 左簇右上点、右簇左上点
  edge(s, bl[0], bl[1], br[0], br[1], C.accent1, 3);
  Lp.forEach(([x, y]) => node(s, x, y));
  Rp.forEach(([x, y]) => node(s, x, y));
  const u = Lp[3], v = Rp[2];
  node(s, u[0], u[1], 0.15, C.accent1, C.accent1);
  node(s, v[0], v[1], 0.15, C.accent1, C.accent1);
  s.addText(mixed("$u$", { fontSize: 18, color: C.accent1, italic: true }), { x: u[0] - 0.55, y: u[1] - 0.05, w: 0.35, h: 0.35, margin: 0, isTextBox: true });
  s.addText(mixed("$v$", { fontSize: 18, color: C.accent1, italic: true }), { x: v[0] + 0.22, y: v[1] - 0.05, w: 0.35, h: 0.35, margin: 0, isTextBox: true });
  s.addText("瓶颈边", { x: 2.95, y: 2.25, w: 1.0, h: 0.3, fontSize: 12, bold: true, color: C.accent1, margin: 0, isTextBox: true, align: "center" });
  caption(s, "两个稠密簇之间只有一条边。$v$ 的特征要影响 $u$，必须经过这条边，与簇内大量消息一起被压进固定维度的向量。", M + 0.3, 5.45, 4.7, 0.9);

  // 右：要点
  const x0 = 6.3, w0 = W - M - x0;
  s.addText(paras([
    "消息传递 GNN 每层聚合一次邻居，$r$ 层覆盖 $r$ 跳邻域",
    "邻域节点数可随层数指数增长，信息却要压进固定维度的节点向量（Alon & Yahav, 2021）",
    "度量方式：Jacobian 范数 $‖∂h_{u}^{(r)}/∂x_{v}‖$ 越小，$v$ 对 $u$ 的影响越弱（Topping et al., 2022）",
  ], { fontSize: 16, color: C.text1 }, { bullet: true, gap: 16 }), { x: x0, y: 1.7, w: w0, h: 2.4, margin: 0, isTextBox: true, valign: "top" });

  s.addText("已有解释的空缺", { x: x0, y: 4.3, w: w0, h: 0.35, fontSize: 14, bold: true, color: C.text2, margin: 0, isTextBox: true });
  const gaps = [
    ["曲率", "平衡 Forman 曲率给出的上界只适用于相距 2 跳的节点"],
    ["谱间隙", "改写方法多以提高谱间隙为目标，但缺少它直接限制信息传递的证明"],
  ];
  gaps.forEach(([k, t], i) => {
    const y = 4.75 + i * 0.95;
    card(s, x0, y, w0, 0.8, "gap-" + i);
    s.addText(k, { x: x0 + 0.2, y, w: 1.1, h: 0.8, fontSize: 14, bold: true, color: C.accent2, margin: 0, isTextBox: true, valign: "middle" });
    s.addText(t, { x: x0 + 1.3, y, w: w0 - 1.45, h: 0.8, fontSize: 14, color: C.text1, margin: 0, isTextBox: true, valign: "middle" });
  });
}

// ========== 3 有效电阻 ==========
{
  const s = newSlide("02  工具", "有效电阻：两点之间连得有多紧", "p3");
  card(s, M, 1.65, W - 2 * M, 0.95, "def-card");
  s.addText(mixed("$R_{u,v} = (1_{u} − 1_{v})^{T} L^{+} (1_{u} − 1_{v})$", { fontSize: 24, color: C.text1 }), { x: M + 0.3, y: 1.65, w: 6.8, h: 0.95, margin: 0, isTextBox: true, valign: "middle" });
  s.addText(mixed("$L = D − A$ 为图拉普拉斯，$L^{+}$ 为其伪逆。电路含义：在 $u$ 注入单位电流、从 $v$ 流出时两点的电压差", { fontSize: 13, color: C.text2 }), { x: 7.3, y: 1.65, w: 5.1, h: 0.95, margin: 0, isTextBox: true, valign: "middle" });

  img(s, "resistance.png", M + 0.3, 2.95, 7.6, 7.6 * 737 / 3763);
  caption(s, "单条路径，长度 6：$R_{a,b} = 6$", M + 0.3, 4.55, 3.3, 0.3, { align: "center" });
  caption(s, "四条不相交路径（长 5、4、4、5）：$R_{u,v} = 10/9$", M + 3.9, 4.55, 4.2, 0.3, { align: "center" });
  caption(s, "原文图 1", M + 0.3, 4.9, 2, 0.3, { fontSize: 10, color: C.accent3 });

  const facts = [
    ["路径越多、越短，电阻越小", "$k$ 条长度不超过 $l$ 的边不相交路径 ⇒ $R_{u,v} ≤ l/k$"],
    ["与随机游走相连", "往返时间 $τ(u,v) = 2m · R_{u,v}$，$m$ 为边数"],
    ["加边只会让电阻变小", "Rayleigh 单调性：任意加一条边，所有点对的有效电阻不增"],
  ];
  const fx = 8.75, fw = W - M - fx;
  facts.forEach(([h, t], i) => {
    const y = 2.85 + i * 1.3;
    card(s, fx, y, fw, 1.12, "fact-" + i);
    s.addText(h, { x: fx + 0.2, y: y + 0.12, w: fw - 0.4, h: 0.35, fontSize: 14, bold: true, color: C.accent1, margin: 0, isTextBox: true });
    s.addText(mixed(t, { fontSize: 13, color: C.text1 }), { x: fx + 0.2, y: y + 0.48, w: fw - 0.4, h: 0.55, margin: 0, isTextBox: true, valign: "top" });
  });
  s.addText(mixed("结论：$R_{u,v}$ 同时反映两点间路径的条数与长度，是一个全局的连通性度量。", { fontSize: 15, bold: true, color: C.text1 }), { x: M + 0.3, y: 5.55, w: 7.7, h: 0.8, margin: 0, isTextBox: true, valign: "top" });
}

// ========== 4 主要定理 ==========
{
  const s = newSlide("03  理论", "核心定理：有效电阻越大，信息越难传到", "p4");
  card(s, M, 1.6, W - 2 * M, 1.5, "thm-card");
  s.addText("定理 3.2", { x: M + 0.3, y: 1.7, w: 2, h: 0.32, fontSize: 13, bold: true, color: C.accent1, margin: 0, isTextBox: true });
  s.addText(mixed("$‖∂h_{u}^{(r)} / ∂x_{v}‖  ≤  (2αβ)^{r} · (d_{max}/2) · [ (2/d_{min}) (r + 1 + μ^{r+1}/(1 − μ))  −  R_{u,v} ]$", { fontSize: 22, color: C.text1 }), { x: M + 0.3, y: 2.02, w: W - 2 * M - 0.6, h: 0.55, margin: 0, isTextBox: true, valign: "middle" });
  s.addText(mixed("条件：图非二部；$α$、$β$ 为各层更新函数 $φ_{l}$、消息函数 $ψ_{l}$ 的 Jacobian 范数上界；$μ$ 为 $Â = D^{−1/2}AD^{−1/2}$ 除 1 以外特征值绝对值的上界", { fontSize: 12, color: C.text2 }), { x: M + 0.3, y: 2.58, w: W - 2 * M - 0.6, h: 0.45, margin: 0, isTextBox: true, valign: "middle" });

  // 证明三步
  s.addText("证明思路", { x: M, y: 3.35, w: 3, h: 0.35, fontSize: 14, bold: true, color: C.text2, margin: 0, isTextBox: true });
  const steps = [
    ["对层数归纳", "$‖∂h_{u}^{(r)}/∂x_{v}‖$\n$≤ (2αβ)^{r} Σ_{l=0}^{r} (Â^{l})_{uv}$"],
    ["伪逆写成幂级数", "非二部图上 $L̂^{+} = Σ_{j≥0} Â_{r}^{j}$，$Â_{r}$ 去掉主特征向量方向"],
    ["展开有效电阻", "$R_{u,v}$ 写成 $Â$ 各次幂的对角元与 $(u,v)$ 元之和，代回第一步"],
  ];
  const sw = 2.35, sy = 3.8, sh = 2.3;
  steps.forEach(([h, t], i) => {
    const x = M + i * (sw + 0.32);
    card(s, x, sy, sw, sh, "step-" + i);
    s.addShape(pres.shapes.OVAL, { x: x + 0.2, y: sy + 0.2, w: 0.42, h: 0.42, fill: { color: C.accent1 }, line: { color: C.accent1 } });
    s.addText(String(i + 1), { x: x + 0.2, y: sy + 0.2, w: 0.42, h: 0.42, fontSize: 14, bold: true, color: C.background1, align: "center", valign: "middle", margin: 0, isTextBox: true });
    s.addText(h, { x: x + 0.72, y: sy + 0.2, w: sw - 0.85, h: 0.42, fontSize: 14, bold: true, color: C.text1, margin: 0, isTextBox: true, valign: "middle" });
    s.addText(mixed(t, { fontSize: 13, color: C.text1 }), { x: x + 0.2, y: sy + 0.8, w: sw - 0.4, h: sh - 0.95, margin: 0, isTextBox: true, valign: "top" });
  });
  // 右：与曲率对比
  const cx = 8.75, cw = W - M - cx;
  img(s, "curvature_alt.png", cx, 3.45, cw, cw * 827 / 1915);
  s.addText(mixed("两条红边的平衡 Forman 曲率都是 $−6/5$，有效电阻却分别为 $R_{a,b} = 1$、$R_{u,v} = 3/5$（原文图 2）", { fontSize: 12, color: C.text2 }), { x: cx, y: 5.25, w: cw, h: 0.6, margin: 0, isTextBox: true, valign: "top" });
  s.addText("曲率只看边的局部；有效电阻对任意两点、任意层数都成立", { x: cx, y: 5.95, w: cw, h: 0.6, fontSize: 13, bold: true, color: C.text1, margin: 0, isTextBox: true, valign: "top" });
}

// ========== 5 总电阻与谱间隙 ==========
{
  const s = newSlide("03  理论", "从两点到全图：总电阻比谱间隙给出更紧的界", "p5");
  s.addText(mixed("总电阻 $R_{tot} = Σ_{u<v} R_{u,v}$。对所有点对求和（推论 3.3）：", { fontSize: 16, color: C.text1 }), { x: M, y: 1.65, w: W - 2 * M, h: 0.4, margin: 0, isTextBox: true });
  card(s, M, 2.15, W - 2 * M, 0.85, "cor-card");
  s.addText(mixed("$Σ_{u≠v} ‖∂h_{u}^{(r)}/∂x_{v}‖  ≤  (2αβ)^{r} · (d_{max}/2) · [ (n(n−1)/d_{min}) (r + 1 + μ^{r+1}/(1 − μ))  −  R_{tot} ]$", { fontSize: 20, color: C.text1 }), { x: M + 0.3, y: 2.15, w: W - 2 * M - 0.6, h: 0.85, margin: 0, isTextBox: true, valign: "middle" });

  const colW = (W - 2 * M - 0.4) / 2, y0 = 3.3, h0 = 2.4;
  const cols = [
    { head: "谱间隙 σ₂", color: C.accent2, lines: [
      "$σ_{2}$：非归一化拉普拉斯 $L$ 的第二小特征值，经 Cheeger 不等式对应最稀疏割",
      "已知 $1/(nσ_{2}) ≤ R_{max} ≤ 2/σ_{2}$，代入可得到谱间隙版本的界（推论 3.5）",
      "这个界比总电阻的界松，并且只用到一个特征值",
    ] },
    { head: "总电阻 R_tot", color: C.accent1, lines: [
      "$R_{tot} = n · tr L^{+} = n Σ_{i=2}^{n} 1/σ_{i}$",
      "取决于整条拉普拉斯谱，谱间隙只是其中一项",
      "降低 $R_{tot}$ 意味着把整个谱抬高，而不只抬高 $σ_{2}$",
    ] },
  ];
  cols.forEach((c, i) => {
    const x = M + i * (colW + 0.4);
    card(s, x, y0, colW, h0, "col-" + i);
    s.addText(mixed(c.head.replace("σ₂", "$σ_{2}$").replace("R_tot", "$R_{tot}$"), { fontSize: 17, bold: true, color: c.color }), { x: x + 0.3, y: y0 + 0.18, w: colW - 0.6, h: 0.42, margin: 0, isTextBox: true });
    s.addText(paras(c.lines, { fontSize: 14, color: C.text1 }, { bullet: true, gap: 8 }), { x: x + 0.3, y: y0 + 0.7, w: colW - 0.6, h: h0 - 0.85, margin: 0, isTextBox: true, valign: "top" });
  });
  s.addText("文章据此把总电阻作为全图过度挤压的度量，并以降低总电阻为目标改写图。", { x: M, y: 6.0, w: W - 2 * M, h: 0.4, fontSize: 15, bold: true, color: C.text1, margin: 0, isTextBox: true });
}

// ========== 6 GTR ==========
{
  const s = newSlide("04  方法", "GTR：每次加入使总电阻下降最多的边", "p6");
  card(s, M, 1.6, 7.2, 1.35, "delta-card");
  s.addText("定理 4.1  加一条边 {u,v} 后", { x: M + 0.3, y: 1.68, w: 6, h: 0.32, fontSize: 13, bold: true, color: C.accent1, margin: 0, isTextBox: true });
  s.addText(mixed("$R_{tot}(G) − R_{tot}(G ∪ {u,v}) = n · B_{u,v}^{2} / (1 + R_{u,v})$", { fontSize: 22, color: C.text1 }), { x: M + 0.3, y: 2.0, w: 6.8, h: 0.5, margin: 0, isTextBox: true, valign: "middle" });
  s.addText(mixed("双调和距离 $B_{u,v} = ‖L^{+}(1_{u} − 1_{v})‖$", { fontSize: 13, color: C.text2 }), { x: M + 0.3, y: 2.5, w: 6.8, h: 0.35, margin: 0, isTextBox: true, valign: "middle" });

  s.addText(paras([
    "证明：加边使 $L$ 变为 $L + (1_{u} − 1_{v})(1_{u} − 1_{v})^{T}$，是秩一更新",
    "$L$ 奇异，改用可逆的 $L + 11^{T}/n$，由 Woodbury 公式求逆后取迹",
  ], { fontSize: 14, color: C.text1 }, { bullet: true, gap: 6 }), { x: M, y: 3.15, w: 7.2, h: 0.95, margin: 0, isTextBox: true, valign: "top" });

  // 算法步骤
  s.addText("算法（Greedy Total Resistance）", { x: M, y: 4.2, w: 7.2, h: 0.35, fontSize: 14, bold: true, color: C.text2, margin: 0, isTextBox: true });
  const alg = [
    "计算 $L^{+}$ 与 $(L^{+})^{2}$，得到全部点对的 $R_{u,v}$ 与 $B_{u,v}$",
    "在同一连通分量内，选 $B_{u,v}^{2}/(1 + R_{u,v})$ 最大的点对加边",
    "用 Woodbury 公式以 $O(n^{2})$ 更新伪逆，重复 $k$ 次",
  ];
  alg.forEach((t, i) => {
    const y = 4.62 + i * 0.6;
    s.addShape(pres.shapes.OVAL, { x: M, y: y + 0.06, w: 0.36, h: 0.36, fill: { color: C.accent1 }, line: { color: C.accent1 } });
    s.addText(String(i + 1), { x: M, y: y + 0.06, w: 0.36, h: 0.36, fontSize: 12, bold: true, color: C.background1, align: "center", valign: "middle", margin: 0, isTextBox: true });
    s.addText(mixed(t, { fontSize: 14, color: C.text1 }), { x: M + 0.5, y, w: 6.7, h: 0.48, margin: 0, isTextBox: true, valign: "middle" });
  });
  s.addText(mixed("朴素实现 $O(n^{3} + kn^{2})$", { fontSize: 13, color: C.text2 }), { x: M + 0.5, y: 6.45, w: 6.7, h: 0.35, margin: 0, isTextBox: true });

  // 右：两张示意图
  const rx = 8.2, rw = W - M - rx;
  img(s, "line_graph_diff_all_edges.png", rx, 1.6, rw, rw * 1011 / 1995);
  caption(s, "8 点路径：两端点之间加边收益最大", rx, 1.6 + rw * 1011 / 1995 + 0.05, rw, 0.3, { align: "center" });
  const ch = 2.55, cw2 = ch * 2008 / 1555;
  img(s, "circle_graph_diff_all_edges.png", rx + (rw - cw2) / 2, 4.15, cw2, ch);
  caption(s, "8 点环：正对的点对收益最大（原文图 3）", rx, 6.68, rw, 0.3, { align: "center" });
}

// ========== 7 实验一：谱 ==========
{
  const s = newSlide("05  实验", "GTR 与 FoSR 抬高的是谱的不同部分", "p7");
  s.addText("Cora 引文网络最大连通分量，两种方法各加 50 条边，比较拉普拉斯最小的 50 个特征值", { x: M, y: 1.6, w: W - 2 * M, h: 0.4, fontSize: 15, color: C.text2, margin: 0, isTextBox: true });
  const ih = 4.7, iw = ih * 2458 / 1843;
  img(s, "gtr_vs_fosr_cora_compare_eigenvalues.png", M, 2.1, iw, ih);
  const tx = M + iw + 0.4, tw = W - M - tx;
  const head = { bold: true, color: C.background1, fill: { color: C.text1 }, align: "center", fontSize: 14 };
  const cell = (t, o = {}) => ({ text: mixed(t, { fontSize: 14, color: C.text1 }), options: { align: "center", ...o } });
  s.addTable([
    [{ text: "", options: head }, { text: "FoSR", options: { ...head, fill: { color: C.accent2 } } }, { text: "GTR", options: { ...head, fill: { color: C.accent1 } } }],
    [cell("谱间隙 $σ_{2}$"), cell("0.085", { bold: true }), cell("0.075")],
    [cell("总电阻 $R_{tot}$"), cell("4 250 377"), cell("4 114 024", { bold: true })],
  ], { x: tx, y: 2.4, w: tw, colW: [tw * 0.4, tw * 0.3, tw * 0.3], rowH: 0.5, border: { type: "solid", color: HEX.accent6, pt: 1 }, valign: "middle" });
  s.addText(paras([
    "FoSR 以谱间隙为目标，前几个特征值抬得更高",
    "GTR 抬高了其后的大部分特征值，总电阻更低",
    "两种改写各自优化了自己的目标量",
  ], { fontSize: 15, color: C.text1 }, { bullet: true, gap: 10 }), { x: tx, y: 4.2, w: tw, h: 2.2, margin: 0, isTextBox: true, valign: "top" });
  caption(s, "原文图 4", M, 6.68, 2, 0.3, { fontSize: 10, color: C.accent3 });
}

// ========== 8 实验二：图分类 ==========
{
  const s = newSlide("05  实验", "图分类：在 R-GCN 上 GTR 六个数据集均高于 FoSR", "p8");
  const labels = ["MUTAG", "PROTEINS", "ENZYMES", "REDDIT-B", "IMDB-B", "COLLAB"];
  const data = [
    { name: "不改写", labels, values: [69.25, 69.52, 28.60, 49.85, 50.01, 33.60] },
    { name: "FoSR", labels, values: [84.45, 73.80, 35.66, 76.59, 64.05, 70.65] },
    { name: "GTR", labels, values: [85.50, 75.78, 41.33, 80.18, 65.09, 74.34] },
  ];
  s.addChart(pres.charts.BAR, data, {
    x: M, y: 1.55, w: 7.9, h: 5.3, barDir: "col", barGrouping: "clustered", barGapWidthPct: 60,
    chartColors: [HEX.accent3, HEX.accent2, HEX.accent1],
    showValue: true, dataLabelPosition: "outEnd", dataLabelFontSize: 9, dataLabelFormatCode: "0.0", dataLabelColor: HEX.dk2,
    dataLabelFontFace: "+mn-lt",
    showLegend: true, legendPos: "t", legendFontSize: 12, legendFontFace: "+mn-lt", legendColor: HEX.dk1,
    catAxisLabelColor: HEX.dk2, catAxisLabelFontSize: 11, catAxisLabelFontFace: "+mn-lt",
    valAxisLabelColor: HEX.dk2, valAxisLabelFontSize: 10, valAxisLabelFontFace: "+mn-lt",
    valAxisMinVal: 0, valAxisMaxVal: 100, valAxisMajorUnit: 20,
    valGridLine: { color: HEX.accent6, size: 0.75 }, catGridLine: { style: "none" },
    showTitle: true, title: "R-GCN 测试准确率（%）", titleFontSize: 13, titleColor: HEX.dk1, titleFontFace: "+mn-lt",
  });
  const rx = 8.85, rw = W - M - rx;
  card(s, rx, 1.6, rw, 1.75, "setup-card");
  s.addText("设置", { x: rx + 0.25, y: 1.7, w: rw - 0.5, h: 0.32, fontSize: 13, bold: true, color: C.text2, margin: 0, isTextBox: true });
  s.addText(paras([
    "TUDataset 六个图分类数据集，超参与 FoSR 原文一致",
    "100 次随机划分（80/10/10）的平均测试准确率",
    "新边与原边作为两种关系分开聚合",
  ], { fontSize: 12, color: C.text1 }, { bullet: true, gap: 4 }), { x: rx + 0.25, y: 2.05, w: rw - 0.45, h: 1.25, margin: 0, isTextBox: true, valign: "top" });
  s.addText(paras([
    "R-GCN：ENZYMES 35.66 → 41.33，COLLAB 70.65 → 74.34",
    "R-GIN：两者接近，除 ENZYMES 外差距都在 1 个百分点以内",
    "普通 GCN、GIN：两种方法互有高低，相对不改写的提升多数不明显",
  ], { fontSize: 14, color: C.text1 }, { bullet: true, gap: 10 }), { x: rx, y: 3.6, w: rw, h: 3.2, margin: 0, isTextBox: true, valign: "top" });
}

// ========== 9 结论与局限 ==========
{
  const s = newSlide("06  总结", "结论与局限", "p9");
  const lw = 5.6;
  s.addText("结论", { x: M, y: 1.6, w: lw, h: 0.4, fontSize: 18, bold: true, color: C.accent1, margin: 0, isTextBox: true });
  const concl = [
    ["理论", "有效电阻给出任意两点、任意层数的过度挤压上界"],
    ["度量", "总电阻度量全图的过度挤压，其界比谱间隙的界更紧"],
    ["方法", "加一条边后总电阻的下降量有闭式解 $n B^{2}/(1 + R)$，据此贪心加边"],
    ["实验", "在关系型 GNN 上与 FoSR 相当或更好，R-GCN 上优势明显"],
  ];
  concl.forEach(([k, t], i) => {
    const y = 2.1 + i * 1.12;
    s.addShape(pres.shapes.OVAL, { x: M, y: y + 0.05, w: 0.42, h: 0.42, fill: { color: C.accent1 }, line: { color: C.accent1 } });
    s.addText(String(i + 1), { x: M, y: y + 0.05, w: 0.42, h: 0.42, fontSize: 14, bold: true, color: C.background1, align: "center", valign: "middle", margin: 0, isTextBox: true });
    s.addText(k, { x: M + 0.6, y, w: lw - 0.6, h: 0.35, fontSize: 14, bold: true, color: C.accent1, margin: 0, isTextBox: true, valign: "middle" });
    s.addText(mixed(t, { fontSize: 15, color: C.text1 }), { x: M + 0.6, y: y + 0.38, w: lw - 0.6, h: 0.65, margin: 0, isTextBox: true, valign: "top" });
  });

  const rx = M + lw + 0.5, rw = W - M - rx;
  s.addText("局限", { x: rx, y: 1.6, w: rw, h: 0.4, fontSize: 18, bold: true, color: C.accent2, margin: 0, isTextBox: true });
  // 局限 1：带反例图
  card(s, rx, 2.1, rw, 2.05, "lim-0");
  s.addText(mixed("贪心不保证最优。选最优 $k$ 条边是 NP 难问题", { fontSize: 14, bold: true, color: C.text1 }), { x: rx + 0.25, y: 2.2, w: rw - 0.5, h: 0.4, margin: 0, isTextBox: true, valign: "middle" });
  const gw = 2.4, gh = gw * 313 / 1103;
  img(s, "gtr_counterexample_gtr.png", rx + 0.35, 2.75, gw, gh);
  img(s, "gtr_counterexample_optimal.png", rx + 0.35 + gw + 0.55, 2.75, gw, gw * 301 / 1103);
  caption(s, "GTR：$R_{tot} ≈ 8.18$", rx + 0.35, 3.55, gw, 0.3, { align: "center" });
  caption(s, "最优：$R_{tot} ≈ 7.67$", rx + 0.35 + gw + 0.55, 3.55, gw, 0.3, { align: "center" });

  const lims = [
    ["总电阻更低不等于准确率更高", "每层全连接时总电阻最低，准确率多数不如 GTR 和 FoSR；加边数需按数据集调"],
    ["计算更慢", "加 50 条边，COLLAB 上 GTR 用时 423.79 s，FoSR 为 15.94 s"],
  ];
  lims.forEach(([h, t], i) => {
    const y = 4.35 + i * 1.2;
    card(s, rx, y, rw, 1.05, "lim-" + (i + 1));
    s.addText(h, { x: rx + 0.25, y: y + 0.1, w: rw - 0.5, h: 0.35, fontSize: 14, bold: true, color: C.text1, margin: 0, isTextBox: true });
    s.addText(t, { x: rx + 0.25, y: y + 0.45, w: rw - 0.5, h: 0.55, fontSize: 13, color: C.text2, margin: 0, isTextBox: true, valign: "top" });
  });
}

// ========== 10 致谢 ==========
{
  const s = pres.addSlide({ masterName: "COVER" });
  s.addNotes(NOTES.p10);
  s.addText("谢谢", { x: M + 0.1, y: 2.5, w: 8, h: 1.1, fontSize: 44, bold: true, color: C.background1, margin: 0, isTextBox: true });
  s.addText("计算与智能创新学院  张荧滢  26213050489", { x: M + 0.1, y: 3.7, w: 8, h: 0.45, fontSize: 16, color: C.accent6, margin: 0, isTextBox: true });
  s.addText("论文代码：github.com/blackmit/gtr_rewiring", { x: M + 0.1, y: 4.3, w: 8, h: 0.4, fontSize: 13, color: C.accent3, margin: 0, isTextBox: true });
  // 右侧用节点与边组成的小图形呼应主题
  const pts = [[10.2, 2.4], [11.4, 2.0], [12.2, 3.0], [11.6, 4.2], [10.4, 4.6], [9.6, 3.5]];
  for (let a = 0; a < pts.length; a++) for (let b = a + 1; b < pts.length; b++) edge(s, pts[a][0], pts[a][1], pts[b][0], pts[b][1], C.text2, 1.25);
  pts.forEach(([x, y], i) => node(s, x, y, 0.14, i === 0 || i === 3 ? C.accent1 : C.text1, i === 0 || i === 3 ? C.accent1 : C.accent6));
}

(async () => {
  await pres.writeFile({ fileName: OUT });
  const { applyTheme } = require(process.env.APPLY_THEME);
  await applyTheme(OUT, THEME);
  const n = await require("./post.js")(OUT, THEME.bodyFontFace);
  console.log("removed extra pPr:", n);
  console.log("written", OUT);
})();

// 由 notes.json 与 qa.md 生成 讲稿.md
const fs = require("fs");
const path = require("path");
const n = JSON.parse(fs.readFileSync(path.join(__dirname, "notes.json"), "utf8"));
const qa = fs.readFileSync(path.join(__dirname, "qa.md"), "utf8");
const pages = [
  ["p1", "封面"], ["p2", "过度挤压：远处节点的信息难以传到"], ["p3", "有效电阻：两点之间连得有多紧"],
  ["p4", "核心定理：有效电阻越大，信息越难传到"], ["p5", "从两点到全图：总电阻比谱间隙给出更紧的界"],
  ["p6", "GTR：每次加入使总电阻下降最多的边"], ["p7", "GTR 与 FoSR 抬高的是谱的不同部分"],
  ["p8", "图分类：在 R-GCN 上 GTR 六个数据集均高于 FoSR"], ["p9", "结论与局限"], ["p10", "谢谢"],
];
const len = (s) => [...s.replace(/\s/g, "")].length;
const RATE = 270;
let total = 0;
const rows = [], body = [];
pages.forEach(([k, t], i) => {
  const c = len(n[k]); total += c;
  const sec = Math.round((c / RATE) * 60);
  rows.push(`| ${i + 1} | ${t} | ${c} | 约 ${sec} 秒 |`);
  body.push(`### 第 ${i + 1} 页　${t}\n\n${n[k]}\n`);
});
const md = `# 讲稿：从有效电阻理解图神经网络中的过度挤压

汇报人：张荧滢，学号 26213050489
论文：Mitchell Black, Zhengchao Wan, Amir Nayyeri, Yusu Wang. *Understanding Oversquashing in GNNs through the Lens of Effective Resistance*. ICML 2023.

讲稿内容和 PPT 每页的备注一致。全文约 ${total} 字，按每分钟 ${RATE} 字左右的语速大约 ${(total / RATE).toFixed(1)} 分钟，符合最近两周 5 到 6 分钟的限时。句子都尽量短，没有要念出来的公式。如果当天时间更紧，第 4 页“证明的思路”那句可以跳过。

| 页 | 内容 | 字数 | 时长 |
|---:|---|---:|---:|
${rows.join("\n")}

## 讲稿

${body.join("\n")}
${qa}`;
fs.writeFileSync(process.argv[2], md, "utf8");
console.log("total chars", total);

// pptxgenjs 写出后的清理：每个段落只保留第一个 <a:pPr>；主题字体的东亚字体设为微软雅黑
const fs = require("fs");
const JSZip = require(require.resolve("jszip", { paths: [require.resolve("pptxgenjs")] }));
module.exports = async function post(file, eaFont) {
  const zip = await JSZip.loadAsync(fs.readFileSync(file));
  let fixedP = 0;
  for (const name of Object.keys(zip.files)) {
    if (/^ppt\/(slides|slideLayouts|slideMasters)\/[^/]+\.xml$/.test(name)) {
      let xml = await zip.file(name).async("string");
      xml = xml.replace(/<a:p>([\s\S]*?)<\/a:p>/g, (m, inner) => {
        let seen = false;
        const out = inner.replace(/<a:pPr\b[^>]*\/>|<a:pPr\b[^>]*>[\s\S]*?<\/a:pPr>/g, (pp) => {
          if (!seen) { seen = true; return pp; }
          fixedP++; return "";
        });
        return "<a:p>" + out + "</a:p>";
      });
      zip.file(name, xml);
    }
    if (/^ppt\/theme\/theme\d+\.xml$/.test(name)) {
      let xml = await zip.file(name).async("string");
      xml = xml.replace(/<a:ea typeface="[^"]*"\/>/g, `<a:ea typeface="${eaFont}"/>`)
               .replace(/<a:font script="Hans" typeface="[^"]*"\/>/g, `<a:font script="Hans" typeface="${eaFont}"/>`)
               .replace(/<a:font script="Jpan" typeface="[^"]*"\/>/g, `<a:font script="Jpan" typeface="${eaFont}"/>`);
      zip.file(name, xml);
    }
  }
  for (const [name, f] of Object.entries(zip.files)) if (f.dir) delete zip.files[name];
  fs.writeFileSync(file, await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
  return fixedP;
};

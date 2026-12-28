// Compose at the same logical width for all three formats. The plot uses
// the remaining space between the header, legend and attribution.
function frameExport(g, width, height, plotted, theme, txt, dot) {
  const muted = theme.getPropertyValue("--muted").trim();
  const accent = theme.getPropertyValue("--accent").trim();
  const rule = theme.getPropertyValue("--edge").trim();
  const ink = theme.color;
  const edge = 50;
  const align = fa ? "right" : "left";
  const start = fa ? width - edge : edge;
  const brandX = fa ? edge : width - edge - 173;
  const defaultTitle = $("chartTitle").textContent;
  const caption = $("caption").value.trim() || defaultTitle;
  const subtitle = caption !== defaultTitle ? defaultTitle : $("unit").textContent;
  g.save();
  g.direction = fa ? "rtl" : "ltr";
  txt(caption,start,57,33,ink,align,true,width-320);
  txt(subtitle,start,89,18,muted,align,false,width-320);
  g.direction = "ltr";
  g.save();
  g.translate(brandX,33);
  g.strokeStyle = accent;
  g.lineWidth = 4;
  g.lineCap = "round";
  g.stroke(new Path2D("M3 22 12 7M4 32 21 4M14 32 31 4M24 29 33 14"));
  g.restore();
  txt("Codemark",brandX+45,60,26,ink,"left",true,132);

  const items = [...sel].filter(i=>plotted.some(r=>idx(r)===i));
  const lines = [[]];
  const widths = [0];
  g.font = "bold 17px Manrope, Vazir";
  for (const i of items) {
    const size = Math.min(390,g.measureText(names[i]).width+22);
    if (widths.at(-1)+size+28 > width-2*edge) {
      lines.push([]);
      widths.push(0);
    }
    const last = lines.length-1;
    widths[last] += size + (lines[last].length ? 28 : 0);
    lines[last].push({i,size});
  }
  // With very large selections keep the graphic readable and the output
  // dimensions stable. Individual labels are still plotted when enabled.
  const dense = lines.length > (height < 900 ? 2 : 4);
  if (dense) {
    txt(t(`${digits(items.length)} مدل با ${digits(plotted.length)} پیکربندی`,
      `${items.length} models across ${plotted.length} configurations`),width/2,135,17,muted);
  } else {
    lines.forEach((line,j)=>{
      let left = (width-widths[j])/2;
      for (const {i,size} of line) {
        const baseline = 135+j*29;
        dot(left+6,baseline-6,6,cl(i));
        txt(names[i],left+20,baseline,17,ink,"left",true,size-20);
        left += size+28;
      }
    });
  }
  g.fillStyle = rule;
  g.fillRect(edge,108,width-2*edge,1);
  g.fillRect(edge,height-57,width-2*edge,1);
  txt("Artificial Analysis  /  "+(isModel?"Language Models":"Coding Agents")+"  ·  "+dataDate,
    edge,height-23,16,muted,"left",false,510);
  const notes = [];
  if (showPareto && x!==2) notes.push(t("خط‌چین مرز پارتو","Dashed Pareto frontier"));
  if (log && hasCostAxis() && !plotted.some(r=>r[money(x)?x:y]===0))
    notes.push(t("هزینهٔ لگاریتمی","Log cost scale"));
  if (zoom>1) notes.push("×"+digits(+zoom.toFixed(1)));
  if (!notes.length) notes.push(t("مقایسه در Codemark","Compared with Codemark"));
  g.direction = fa ? "rtl" : "ltr";
  txt(notes.join("   ·   "),width-edge,height-23,16,muted,"right",false,510);
  g.restore();
  return 150 + (dense ? 0 : (lines.length-1)*29);
}

function refreshPng() {
  const link = $("download");
  const height = +$("format").value;
  const canvas = draw(true);
  link.href = $("picture").src = canvas.toDataURL("image/png");
  const key = isModel ? benchmark : mode === 3 ? "all-tests" :
    ({3:"coding-agents",4:"frontiercode",5:"terminal-bench",6:"swe-atlas"})[y] || "resources";
  link.download = `codemark-${key}-${dataDate}.png`;
  $("picture").alt = $("caption").value.trim() || $("chartTitle").textContent;
  $("hint").textContent = "1600 × " + height + " px";
}

async function previewPng() {
  await Promise.all([
    document.fonts.load("700 33px Vazir","فارسی"),
    document.fonts.load("700 26px Manrope","Codemark"),
    document.fonts.ready,
  ]);
  $("previewTitle").textContent = t("خروجی تصویر","Export image");
  $("download").textContent = t("ذخیرهٔ PNG","Download PNG");
  $("copyPng").textContent = t("کپی تصویر","Copy image");
  $("copyPng").hidden = !window.ClipboardItem || !navigator.clipboard?.write;
  $("caption").setAttribute("aria-label",t("عنوان تصویر","Image title"));
  $("caption").value = $("caption").placeholder = $("chartTitle").textContent;
  $("format").setAttribute("aria-label",t("اندازهٔ تصویر","Image dimensions"));
  $("format").options[0].disabled = mode === 3;
  $("format").value = mode === 3 ? "2000" : "900";
  refreshPng();
  $("preview").showModal();
}

async function copyImage() {
  try {
    const data = new Promise((resolve,reject) => draw(true).toBlob(blob=>
      blob ? resolve(blob) : reject(new Error("No image")), "image/png"));
    await navigator.clipboard.write([new ClipboardItem({"image/png":data})]);
    $("hint").textContent = t("تصویر کپی شد","Image copied");
  } catch {
    $("hint").textContent = t("کپی ممکن نشد. تصویر را ذخیره کن.","Copy unavailable. Download the image instead.");
  }
}

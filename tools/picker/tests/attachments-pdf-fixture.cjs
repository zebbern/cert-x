// Generate PDFs in memory with Chrome's own print engine. The scanned page is
// a canvas with pixels only, the chart has shapes only and the cover uses text.
module.exports = async function pdfFixtures(context) {
  const source = await context.newPage();
  try {
    async function pdf(name, pages) {
      await source.setContent('<style>@page{size:A4;margin:0}body{margin:0}section{break-after:page;padding:64px;font:24px Arial}canvas{width:100%}</style>' +
        pages.map(body => "<section>" + body + "</section>").join(""));
      await source.evaluate(() => {
        const canvas = document.querySelector("canvas");
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "black";
        ctx.font = "36px Arial";
        ctx.fillText("Library meeting Saturday 123", 36, 110);
      });
      return { name, mimeType: "application/pdf", buffer: await source.pdf({ preferCSSPageSize: true, printBackground: true }) };
    }
    const scan = '<canvas width="740" height="320"></canvas>';
    const chart = '<svg width="480" height="260"><rect fill="teal" x="10" y="95" width="140" height="150"/><rect fill="navy" x="190" y="15" width="140" height="230"/></svg>';
    return {
      mixed: await pdf("Minutes.pdf", ["April book club", scan, chart]),
      scan: await pdf("Scan.pdf", [scan]),
      blank: await pdf("Blank.pdf", ["<br>"]),
    };
  } finally { await source.close(); }
};

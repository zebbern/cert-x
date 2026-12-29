import { renderMermaid } from "beautiful-mermaid";
import { parseXYChart } from "xychart/src/xychart/parser.ts";
import { layoutXYChart } from "xychart/src/xychart/layout.ts";
import { renderXYChartSvg } from "xychart/src/xychart/renderer.ts";

export async function render(source, dark) {
  const colors = dark ? { bg:"#22262e", fg:"#e9edf4", accent:"#89bafd" }
    : { bg:"#fafbfc", fg:"#222934", accent:"#2369bb" };
  const font = "Arial";
  const lines = source.split("\n").map(line => line.trim()).filter(line => line && !line.startsWith("%%"));
  let svg;
  if (/^xychart(-beta)?\b/i.test(lines[0])) {
    const chart = parseXYChart(lines);
    if (!chart.series.length || chart.series.some(s => s.data.some(n => !Number.isFinite(n))))
      throw Error("Missing or invalid chart values");
    // Auto-ranging tightly around two positive values exaggerates their
    // relative heights. Keep an explicitly supplied range intact.
    if (chart.series.some(s => s.type === "bar") && !lines.some(line => /^y-axis\b.*-->/.test(line))) {
      const range = chart.yAxis.range;
      range.min = Math.min(0, range.min);
      range.max = Math.max(0, range.max);
    }
    svg = renderXYChartSvg(layoutXYChart(chart), colors, font);
  } else {
    let text = lines.join("\n");
    if (/^(graph|flowchart)\s/i.test(text)) {
      // Preserve quoted labels while splitting traditional one-line diagrams.
      text = text.replace(/"[^"]*"|;/g, token => token === ";" ? "\n" : token);
      if (/-->\s*$/.test(text.trim())) throw Error("Missing final node");
    }
    svg = await renderMermaid(text, { ...colors, font });
  }
  if (!svg.includes("<text") || /\b(NaN|Infinity)\b/.test(svg)) throw Error("No diagram to display");
  return svg;
}

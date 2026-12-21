import { documentSchema, type Graph } from "../schemas";
import type { Snapshot } from "../engine";

function xml(value: string) {
  return [...value]
    .filter(
      (c) => c.charCodeAt(0) >= 32 && !/[\uD800-\uDFFF\uFFFE\uFFFF]/u.test(c),
    )
    .join("")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}
const num = (value: number) => Math.round(value).toLocaleString("en-US");
export function diagram(
  graph: Graph,
  light = false,
  stats?: Snapshot,
  compact = false,
) {
  const g: Graph = documentSchema.parse(graph);
  const [bg, card, text, muted, border, line, fault] = light
    ? [
        "#f4f5f7",
        "#ffffff",
        "#191d25",
        "#566070",
        "#bcc2cc",
        "#2d57bf",
        "#be3531",
      ]
    : [
        "#141517",
        "#202124",
        "#f3f4f5",
        "#b1b6bf",
        "#54575e",
        "#a0bcff",
        "#ff9087",
      ];
  const w = 188,
    h = 102;
  // Preserve normal spacing, compress remote empty gaps so distant nodes remain readable.
  const axis = (coords: number[]) => {
    let offset = 0;
    const unique = [...new Set(coords)].sort((a, b) => a - b);
    return new Map(
      unique.map((v, i) => [
        v,
        (offset += i ? Math.min(420, v - unique[i - 1]) : 0),
      ]),
    );
  };
  const x = axis(g.nodes.map((n) => n.x)),
    y = axis(g.nodes.map((n) => n.y));
  const positions = new Map(
    g.nodes.map((n) => [n.id, { x: x.get(n.x)! + 42, y: y.get(n.y)! + 94 }]),
  );
  const width = Math.max(640, ...[...x.values()].map((v) => v + w + 84)),
    height = Math.max(0, ...y.values()) + h + 140 + (stats ? 60 : 0);
  const label = (
    value: string,
    x: number,
    y: number,
    size = 14,
    color = text,
    max = 0,
    weight = 400,
  ) => {
    const fit =
      max && value.length * size * 0.63 > max
        ? ' textLength="' + max + '" lengthAdjust="spacingAndGlyphs"'
        : "";
    return (
      '<text x="' +
      x +
      '" y="' +
      y +
      '" font-size="' +
      size +
      '" font-weight="' +
      weight +
      '" fill="' +
      color +
      '"' +
      fit +
      ">" +
      xml(value) +
      "</text>"
    );
  };
  // Scale a single SVG pattern for thumbnails. Dense grids otherwise disappear
  // when a browser fits the diagram into the small gallery preview.
  const pitch = compact ? 28 : 18;
  const radius = compact ? 1.9 : 1;
  const dot = light ? "#bcc4d0" : "#454950";
  const body = [
    `<defs><pattern id="grid" patternUnits="userSpaceOnUse" width="${pitch}" height="${pitch}"><circle cx="${pitch / 2}" cy="${pitch / 2}" r="${radius}" fill="${dot}"/></pattern></defs>`,
    '<rect width="100%" height="100%" fill="' + bg + '"/>',
    `<rect y="77" width="100%" height="${height - 77 - (stats ? 67 : 0)}" fill="url(#grid)"/>`,
    compact ? "" : label(g.name, 42, 45, 21, text, width - 84, 650),
    label(
      num(g.rate) +
        " rps   ·   " +
        g.reads +
        "% reads   ·   " +
        g.nodes.length +
        " nodes   ·   " +
        g.edges.length +
        " links",
      42,
      compact ? 55 : 68,
      compact ? 25 : 13,
      muted,
      width - 84,
    ),
  ];
  for (const edge of g.edges) {
    const a = positions.get(edge.source)!,
      b = positions.get(edge.target)!;
    const sx = a.x + w,
      sy = a.y + h / 2,
      tx = b.x,
      ty = b.y + h / 2;
    const c = Math.max(34, (tx - sx) / 2);
    const path =
      tx < sx
        ? "M" +
          sx +
          " " +
          sy +
          " Q" +
          (sx + 22) +
          " " +
          sy +
          " " +
          (sx + 22) +
          " " +
          (sy - 24) +
          " L" +
          (sx + 22) +
          " " +
          (sy - 70) +
          " L" +
          (tx - 22) +
          " " +
          (ty - 70) +
          " L" +
          (tx - 22) +
          " " +
          (ty - 24) +
          " Q" +
          (tx - 22) +
          " " +
          ty +
          " " +
          tx +
          " " +
          ty
        : "M" +
          sx +
          " " +
          sy +
          " C" +
          (sx + c) +
          " " +
          sy +
          " " +
          (tx - c) +
          " " +
          ty +
          " " +
          tx +
          " " +
          ty;
    body.push(
      '<path d="' +
        path +
        '" stroke="' +
        line +
        '" stroke-width="' +
        (compact ? 4 : 2) +
        '" fill="none"/>',
      '<path d="M' + tx + " " + ty + ' l-10 -5 v10 Z" fill="' + line + '"/>',
    );
  }
  for (const n of g.nodes) {
    const p = positions.get(n.id)!;
    const m = stats?.nodes[n.id];
    const unavailable = n.down || g.outages?.includes(n.region ?? "East");
    const color = unavailable ? fault : line;
    body.push(
      `<rect x="${p.x}" y="${p.y}" width="${w}" height="${h}" rx="11" fill="${card}" stroke="${unavailable ? fault : border}" stroke-width="${compact ? 2.5 : 1.25}"/>`,
      `<rect x="${p.x + 14}" y="${p.y + (compact ? 55 : 52)}" width="160" height="${compact ? 36 : 22}" rx="5" fill="${color}" fill-opacity=".08"/>`,
      ...(compact
        ? [
            label(n.name, p.x + 14, p.y + 39, 25, text, 160, 600),
            label(
              unavailable ? "Offline" : num(n.capacity) + " rps",
              p.x + 21,
              p.y + 80,
              21,
              color,
              146,
              550,
            ),
          ]
        : [
            label(n.name, p.x + 14, p.y + 24, 15, text, 160, 600),
            label(
              n.type + (n.region ? " · " + n.region : ""),
              p.x + 14,
              p.y + 45,
              12,
              muted,
              160,
            ),
            label(
              unavailable ? "Offline" : num(n.capacity) + " rps capacity",
              p.x + 21,
              p.y + 67,
              13,
              color,
              146,
              550,
            ),
            label(
              m
                ? num(m.rate) + " rps · " + num(m.depth) + " queued"
                : n.delay + " ms delay",
              p.x + 14,
              p.y + 87,
              12,
              muted,
              160,
            ),
          ]),
    );
  }
  if (stats)
    body.push(
      label(
        "Sim " +
          (stats.time / 1000).toFixed(1) +
          "s   ·   " +
          num(stats.ok) +
          " rps completed   ·   p95 " +
          (stats.p95 == null ? "—" : num(stats.p95) + " ms") +
          "   ·   " +
          stats.error.toFixed(2) +
          "% errors",
        42,
        height - 36,
        14,
        text,
        width - 84,
      ),
    );
  return {
    width,
    height,
    svg:
      '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      width +
      '" height="' +
      height +
      '" viewBox="0 0 ' +
      width +
      " " +
      height +
      '" font-family="Inter, system-ui, sans-serif">' +
      body.join("") +
      "</svg>",
  };
}

export function download(blob: Blob, ext: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "overload." + ext;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 15000);
}
export function vector(svg: string) {
  return new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
}
export async function raster({
  width,
  height,
  svg,
}: ReturnType<typeof diagram>) {
  const scale = Math.min(
    2,
    8192 / width,
    8192 / height,
    Math.sqrt(16000000 / (width * height)),
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  const image = new Image();
  image.src = URL.createObjectURL(vector(svg));
  try {
    await image.decode();
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error("Canvas unavailable");
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(Error("PNG unavailable"))),
        "image/png",
      ),
    );
  } finally {
    URL.revokeObjectURL(image.src);
    canvas.width = 0;
  }
}

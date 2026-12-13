// Regenerate the static map texture only when its cartography changes.
import { chromium } from "playwright";
import { writeFile } from "node:fs/promises";
import { feature, mesh } from "topojson-client";
import land from "world-atlas/countries-50m.json" with { type: "json" };
const browser = await chromium.launch({ args: ["--mute-audio"] });
try {
  const page = await browser.newPage();
  const result = await page.evaluate(paint, {
    countries: feature(land, land.objects.countries),
    coast: mesh(land, land.objects.countries, (a, b) => a === b),
    borders: mesh(land, land.objects.countries, (a, b) => a !== b),
  });
  await writeFile(
    "public/atlas.webp",
    Buffer.from(result.split(",")[1], "base64"),
  );
} finally {
  await browser.close();
}

function paint({ countries, coast, borders }) {
  const map = document.createElement("canvas");
  map.width = 4096;
  map.height = 2048;
  const c = map.getContext("2d");
  c.scale(2, 2);
  let seed = 3;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const gradient = (stops) => {
    let g = c.createLinearGradient(0, 0, 0, 1024);
    stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
    return g;
  };
  c.fillStyle = gradient([
    "#99e7db",
    "#2189a6",
    "#13a3bf",
    "#167d9e",
    "#93e5de",
  ]);
  c.fillRect(0, 0, 2048, 1024);
  // Natural Earth has already split features at the date line. Rewrapping
  // a ring with an exact 180° coordinate can move a whole continent off-canvas.
  function project([lng, lat]) {
    return [((180 + lng) * 2048) / 360, ((90 - lat) * 1024) / 180];
  }
  function lines(rings, dest = new Path2D(), close = false) {
    for (const ring of rings) {
      // The same date-line vertex may be encoded as either -180 or +180.
      // Select the edge of the sheet nearest the rest of this feature.
      const neighbor = ring.find(([x]) => Math.abs(x) < 180)?.[0] ?? 0;
      let prev = neighbor;
      ring.forEach(([lon, lat], i) => {
        if (lat > -80 && close) lon += 360 * Math.round((prev - lon) / 360);
        if (lat <= -80 && Math.abs(lon) === 180) lon = prev < 0 ? -180 : 180;
        const move = !i || (!close && Math.abs(lon - prev) > 180);
        dest[move ? "moveTo" : "lineTo"](...project([lon, lat]));
        prev = lon;
      });
      if (close) dest.closePath();
    }
    return dest;
  }
  const path = new Path2D();
  for (const { geometry: g } of countries.features) {
    if (g.type === "Polygon") lines(g.coordinates, path, true);
    if (g.type === "MultiPolygon")
      g.coordinates.forEach((rings) => lines(rings, path, true));
  }
  for (const [lat, lon, expected] of [
    [-22, 17, true],
    [52, -1, true],
    [48, 2, true],
    [32, 101, true],
    [-8.4, 115.2, true],
    [42, -102, true],
    [-17, -55, true],
    [-25, 134, true],
    [-80, 65, true],
    [0, -31, false],
    [0, -145, false],
  ]) {
    if (
      c.isPointInPath(path, ...project([lon, lat]).map((x) => 2 * x)) !==
      expected
    )
      throw new Error("Land/sea check failed at " + [lat, lon]);
  }
  const shoreline = lines(coast.coordinates);
  c.lineJoin = "round";
  for (const [w, s] of [
    [14, "#81f1d75c"],
    [7, "#95eed9aa"],
    [3.2, "#267662"],
    [1.6, "#ffec97"],
  ]) {
    c.strokeStyle = s;
    c.lineWidth = w;
    c.stroke(shoreline);
  }
  c.fillStyle = gradient([
    "#fffce0",
    "#a7c950",
    "#ecc369",
    "#60b243",
    "#a7c444",
    "#f3c466",
    "#ffffed",
  ]);
  c.fill(path);
  c.save();
  c.clip(path);
  for (let i = 0; i < 17000; i++) {
    c.fillStyle = rand() > 0.5 ? "#17482717" : "#ffea8d22";
    c.beginPath();
    c.arc(rand() * 2048, rand() * 1024, rand() * 18, 0, Math.PI * 2);
    c.fill();
  }
  for (let i = 0; i < 4000; i++) {
    let x = rand() * 2048,
      y = rand() * 1024;
    c.fillStyle = "#216b4388";
    c.beginPath();
    c.moveTo(x - 3, y + 3);
    c.lineTo(x, y - 4);
    c.lineTo(x + 3, y + 3);
    c.fill();
  }
  c.restore();
  c.strokeStyle = "#6e622583";
  c.lineWidth = 0.9;
  c.stroke(lines(borders.coordinates));
  c.strokeStyle = "#fffdce36";
  c.lineWidth = 1;
  for (let x = 0; x < 2048; x += 2048 / 24) {
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x, 1024);
    c.stroke();
  }
  for (let y = 0; y < 1024; y += 1024 / 12) {
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(2048, y);
    c.stroke();
  }
  for (let i = 0; i < 950; i++) {
    const x = rand() * 2048,
      y = rand() * 1024;
    if (c.isPointInPath(path, x * 2, y * 2)) continue;
    c.strokeStyle = "#e7fff967";
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + 4, y - 3, x + 8, y);
    c.quadraticCurveTo(x + 12, y - 3, x + 16, y);
    c.stroke();
  }
  return map.toDataURL("image/webp", 0.86);
}

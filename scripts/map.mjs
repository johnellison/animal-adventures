// Regenerate the static map texture only when its cartography changes.
import { chromium } from "playwright";
import { writeFile } from "node:fs/promises";
import { feature } from "topojson-client";
import land from "world-atlas/land-110m.json" with { type: "json" };
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const result = await page.evaluate(paint, feature(land, land.objects.land));
  await writeFile(
    "public/atlas.webp",
    Buffer.from(result.split(",")[1], "base64"),
  );
} finally {
  await browser.close();
}

function paint(continents) {
  const map = document.createElement("canvas");
  map.width = 2048;
  map.height = 1024;
  const c = map.getContext("2d");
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
  const path = new Path2D();
  function draw(rings) {
    for (const ring of rings) {
      // Unwrap islands straddling the international date line.
      let prev = ring[0][0];
      ring.forEach(([x, y], i) => {
        if (x - prev > 180) x -= 360;
        if (x - prev < -180) x += 360;
        path[i ? "lineTo" : "moveTo"](
          ((180 + x) * 2048) / 360,
          ((90 - y) * 1024) / 180,
        );
        prev = x;
      });
      if (ring.some(([, lat]) => lat < -82)) {
        path.lineTo(((180 + prev) * 2048) / 360, 1024);
        path.lineTo(((180 + ring[0][0]) * 2048) / 360, 1024);
      }
      path.closePath();
    }
  }
  for (const f of continents.features) {
    const g = f.geometry;
    if (g.type === "Polygon") draw(g.coordinates);
    if (g.type === "MultiPolygon") g.coordinates.forEach(draw);
  }
  c.lineJoin = "round";
  for (const [w, s] of [
    [23, "#81f1d75c"],
    [12, "#95eed9aa"],
    [6, "#267662"],
    [3, "#ffec97"],
  ]) {
    c.strokeStyle = s;
    c.lineWidth = w;
    c.stroke(path);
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
    if (c.isPointInPath(path, x, y)) continue;
    c.strokeStyle = "#e7fff967";
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + 4, y - 3, x + 8, y);
    c.quadraticCurveTo(x + 12, y - 3, x + 16, y);
    c.stroke();
  }
  return map.toDataURL("image/webp", 0.94);
}

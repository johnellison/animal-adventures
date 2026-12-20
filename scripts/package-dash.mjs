// Self-contained deployment root. Keep the two Vercel links separate and
// include only the four dinosaur models and modules that actually run the race.
import { mkdirSync, copyFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../", import.meta.url));
const site = resolve(root, "dino-site");
function include(from, to = from) {
  const dest = resolve(site, to);
  mkdirSync(dirname(dest), { recursive: true });
  copyFileSync(resolve(root, from), dest);
}
for (const file of [
  "package.json",
  "package-lock.json",
  "astro.config.mjs",
  "tsconfig.json",
  "vercel.json",
  ".vercelignore",
  "LICENSE",
  "api/room.mjs",
  "server/rooms.mjs",
])
  include(file);
for (const name of [
  "dash.ts",
  "dash.css",
  "dashScene.ts",
  "ankylosaurus.ts",
  "climb.ts",
  "rules.mjs",
  "online.ts",
  "ridge.ts",
  "dragon.ts",
  "audio.ts",
  "dashAudio.ts",
])
  include("src/" + name);
for (const file of ["stage.ts", "base.css", "pages/index.astro"])
  include("dino/" + file, "src/" + file);
for (const model of ["Trex", "Triceratops", "Velociraptor", "Parasaurolophus"])
  include("public/models/" + model + ".glb");
include("dino/summit.svg", "public/summit.svg");
include("dino/credits.txt", "public/credits.txt");
include("LICENSE", "public/LICENSE.txt");
writeFileSync(
  resolve(site, ".gitignore"),
  ".vercel/\n.env*\nnode_modules/\n.astro/\ndist/\n",
);

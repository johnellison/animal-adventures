# Wild Atlas

[Play the game](https://wild-atlas-game.vercel.app)

Five mystery animals, one expedition through the Americas. Spin the globe, follow clues and collect discoveries in your field journal. Designed for children aged five to eight playing with a grown-up. A full expedition takes about 10–15 minutes.

## Play on a call

Share the game tab with sound. Pick **Start expedition**. Let one explorer choose a clue and the other make the first guess, then swap jobs. You decide when the animal appears. Try turning the animal, opening the illustrated close-up and asking the question on the last fact button.

| Key | Action |
| --- | --- |
| 1, 2, 3 | Look, listen, discover |
| G | Picture choices |
| R | Reveal |
| Left, right | Rotate globe or animal |
| N | Advance after a reveal |
| Escape | Close a dialog or return to the room |

There is no microphone, account, advertising or in-game telemetry. Discoveries and the current stop are stored in this browser when available. The hosting service may keep normal web request logs. Sound effects are imaginative reconstructions. The animals and scenery are stylised illustrations and 3D models. Colorado and Bali are previews.

## Run locally

Use Node 22.12 or later in the 22.x line, npm and Python 3. All assets are local. No API keys are needed.

```sh
npm ci
npm run build
python3 -m http.server 4313 --bind 127.0.0.1 --directory dist
```

Open [localhost](http://127.0.0.1:4313). To work on the game with hot reload, run `npm run dev` on loopback. To check the built game, install the test browsers with `npx playwright install chromium webkit` and run `npm test`.

Only publish the contents of `dist/` as static files. Astro 6.3.8 is pinned as a development tool. Its build toolchain has known advisories. Keep the development server private and build only trusted content. Do not enable server rendering, remote image processing or public uploads without reassessing the dependencies.

## Build an encounter

The route, source links and copy live in [animals.ts](src/animals.ts). The order also indexes the habitat and portrait sheets, biome scenery, sound cues and camera angles. A new stop needs a matching entry in those resources, answer choices and route navigation. The stage loads local glTF models and falls back to illustrated portraits when 3D is unavailable.

The globe uses a pre-rendered map texture so that young players on slower devices can start quickly. After installing the test browsers, run `npm run map` to regenerate it from the world-atlas data.

## Credits

The game code and original illustrations are distributed under the [MIT license](LICENSE) to the extent rights apply. See [asset credits and third-party licences](public/credits.txt). Wildlife references are linked in the encounter data. Please check factual clues against a park, scientific or museum source before contributing.

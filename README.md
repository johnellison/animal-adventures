# Wild Atlas

[Play the game](https://wild-atlas-game.vercel.app)

Solve 107 wildlife mysteries. Start in the Americas, meet dinosaurs and explore habitats from the Arctic to the reefs of Indonesia. Each animal has three clues, an illustrated reveal, three facts and a question. Fifteen also have interactive 3D models. Play at your own pace, for one stop or the entire expedition.

## Dino Dash

[Play Dino Dash directly](https://dino-dash-mountain.vercel.app) to open the standalone dinosaur picker. Choose **Race solo** or **Play together**. Everyone in a room must use the same site. The standalone game has its own room service, so Wild Atlas room codes stay in Wild Atlas.

Choose Dino Dash in the expedition room. Pick a T. rex, Velociraptor or Triceratops with the arrows. Tap Easy to switch to Expert for a quicker opponent. Start the race and your dinosaur runs uphill automatically. Beat Pip, the blue dinosaur, to the summit.

Tap the trail, use Jump, or press Space or ↑ when a star gets close. Each race shuffles the gaps and stacks of one to four logs, with two open stretches where you can jump just for a star. Stars give a speed boost. Hit a stack and you stop until you jump. Watch for two dragon dives. When Jump changes to **Duck**, tap once or press Space to duck until the dragon passes. If it catches you, it lifts you for about a second before letting go. Pause using the pause button, P or Escape. Switching tabs pauses the race too. Your fastest time stays on this device. The 3D race needs WebGL. You can return to the globe at any time without changing your expedition or fox race.

### Play together online

For two or three racers, open **Dino Dash → Play together → Create room**. Share the eight-character code or use **Copy invite link** privately on the call. Each guest uses a separate browser or device and taps **Join**. Choose a dinosaur inside the room. If someone else has it, tap **Ask to swap**. The other racer can tap **Accept swap**. Everyone taps **I’m ready**, then the host selects **Start together**. Each player gets a different dinosaur and sees their own in the front lane. All dinosaurs run and jump equally. Every lane shares the same obstacles and dragon locations. Check the other racers’ stars below the progress bar. The first to the summit wins. You have 53 seconds to finish, including time spent in another tab. The host can start a rematch from the results.

No names or accounts are needed. Anyone with the code can take a free seat, so keep it private. If you refresh, use **Play together → Join** in the same tab to reclaim your seat when session storage is available. Rooms expire after 90 minutes. The host can close a room earlier.

## Race the Fox

Play as one team. Pick a picture and lock in each guess. Collect five stars before the fox collects three paw prints for misses. Each shuffled race has up to seven different animals. Expert mode allows two clues and no peek. The race and regular expedition save separately on this device. Review answers on the result screen, then race again.

## Play on a call

Share the game tab with sound. Pick **Start expedition**. Let one explorer choose a clue and the other make the first guess, then swap jobs. You decide when the animal appears. Try **Tiny peek** if you get stuck. Open the illustrated close-up or ask the question on the last fact button. **Next animal** moves straight to the next mystery. The journal collects discoveries regardless of your guesses.

Drag to turn the globe, hover over a pin to read the place name, and click it to visit. Choose a region in **Destinations** or use **Spin the globe** for a surprise. Try **Venom & poison** to compare defences, **Wild sounds** for 29 listening challenges, **Bali** to travel around the island or **England** to discover six local species. Tap to skip the dive from the globe. With reduced motion or without WebGL the surprise opens immediately.

## Listening together

Tap the wave icon on any of the 107 stops to play one of 34 quiet habitat recordings. The ear icon plays a short animal recording where available. These sounds are optional and play one at a time. Open **How to play** after a reveal to see what you heard. Some habitats use recordings from similar environments elsewhere. Prehistoric stops use modern natural sounds. See the [listening guide](public/audio/field-guide.md) for all stops, sources and individual licences.

In Cockscomb Basin choose **Forest sounds** for a quiet loop of [Belize – Jungle at Night](https://freesound.org/people/RTB45/sounds/325320/) by RTB45, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The excerpt was recorded in Cayo, Belize, trimmed and faded. It continues across clues and stops when you leave the encounter. The buttons are silent and mute also silences the discovery chord.

| Key         | Action                               |
| ----------- | ------------------------------------ |
| 1, 2, 3     | Select a clue, hardest first         |
| G           | Picture choices                      |
| R           | Reveal                               |
| Left, right | Rotate globe or animal               |
| N           | Advance after a reveal               |
| Escape      | Close a dialog or return to the room |

There is no microphone, account, advertising or in-game telemetry. Discoveries and the current stop are stored in this browser when available. The hosting service may keep normal web request logs. The rattlesnake sound illustrates the group. Its species is unconfirmed. The bald eagle recording includes coots. The orca and humpback recordings come from Alaska. The artwork and models are stylised, and the colours of extinct animals are imaginative.

## Run locally

Use Node 22.12 or later in the 22.x line, npm and Python 3. All assets are local. No API keys are needed for solo play.

```sh
npm ci
npm run build
python3 -m http.server 4313 --bind 127.0.0.1 --directory dist
```

Open [localhost](http://127.0.0.1:4313). To work on the game with hot reload, run `npm run dev` on loopback. To check the built game, install the test browsers with `npx playwright install chromium webkit` and run `npm test`.

Serving only `dist/` supports solo play. For online racing, deploy the repository root to Vercel with a dedicated private Blob store connected via `BLOB_READ_WRITE_TOKEN` and set a random `CRON_SECRET` in production. The room API stores hashed seat identifiers, dinosaur choices, readiness and race timing including jumps. A daily job removes expired data. Never put these secrets in client code.

Astro 6.3.8 is pinned as a development tool. Its build toolchain has known advisories. Keep the development server private and build only trusted content. Do not enable server rendering, remote image processing or public uploads without reassessing the dependencies.

### Deploy Dino Dash separately

Run these commands from the repository root. The packaging step copies the racing modules, four models, independent start page, credits and room API into the ignored `dino-site/` directory. Repeat it after changing a race module.

```sh
npm run package:dash
npm ci --prefix dino-site
npm run build --prefix dino-site
npx playwright test --config dino/playwright.config.ts
```

Deploy from inside `dino-site/` using its own Vercel project link. Configure a separate private Blob store and production `CRON_SECRET` for that project. Keep the repository root linked to Wild Atlas. For solo play, the standalone static output is `dino-site/dist/`.

## Build an encounter

The route, source links and copy live in [animals.ts](src/animals.ts) and [deck.ts](src/deck.ts). The order also indexes the habitat and portrait sheets, biome scenery, sound cues and camera angles. A new stop needs a matching entry in those resources, answer choices and route navigation. The stage loads local glTF models and falls back to illustrated portraits when 3D is unavailable.

The globe uses a pre-rendered map texture so that young players on slower devices can start quickly. After installing the test browsers, run `npm run map` to regenerate it from the world-atlas data.

## Credits

The game code and original illustrations are distributed under the [MIT license](LICENSE) to the extent rights apply. See [asset credits and third-party licences](public/credits.txt). Wildlife references are linked in the encounter data. Please check factual clues against a park, scientific or museum source before contributing.

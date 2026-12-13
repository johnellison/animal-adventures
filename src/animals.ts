import { calls } from "./recordings";
import { extra } from "./deck";
export interface AnimalEncounter {
  id: string;
  name: string;
  place: string;
  coords: [number, number];
  model: string;
  biome?: number;
  question: string;
  clues: [string, string, string];
  facts: [string, string, string];
  ask: string;
  source: string;
}
export const animals: AnimalEncounter[] = [
  {
    id: "wolf",
    name: "Gray wolf",
    place: "Yellowstone, USA",
    coords: [44.9, -110.2],
    model: "Wolf",
    question: "Who am I?",
    clues: [
      "Several travellers left what looks like one line of prints in the snow. They stepped in each other’s tracks.",
      "My family marks the edges of our territory with messages others can smell.",
      "Our voices can reach the next valley. We’re wild relatives of dogs that live in packs.",
    ],
    facts: [
      "A howl can help wolves find their pack when they’re far apart.",
      "A pack is usually a family. Older wolves help look after the pups.",
      "Gray wolves can have black, white or gray fur.",
    ],
    ask: "Can you make a howl for the rest of your pack to answer?",
    source: "https://www.nps.gov/yell/learn/nature/wolf.htm",
  },
  {
    id: "shark",
    name: "Great white shark",
    place: "Farallon Islands, California",
    coords: [37.7, -123],
    model: "Shark",
    question: "What’s swimming below us?",
    clues: [
      "I have special sensors in my snout. They pick up the tiny electric fields of hidden animals.",
      "Parts of my body stay warmer than the surrounding seawater. Seals are on the menu.",
      "I have rows of replacement teeth, a grey back and a white belly. My skeleton is cartilage.",
    ],
    facts: [
      "Great whites visit these California islands in autumn, when there are lots of seals nearby.",
      "A dark back blends into deep water. A white belly blends into the bright sky above.",
      "Some great whites travel thousands of miles across the Pacific Ocean.",
    ],
    ask: "If you looked up from the seafloor, which colour would be hardest to see?",
    source: "https://farallones.noaa.gov/eco/sharks/sharks_nat_history.html",
  },
  {
    id: "snake",
    name: "Sidewinder rattlesnake",
    place: "Sonoran Desert, Arizona",
    coords: [32, -112.9],
    model: "Sidewinder",
    question: "Who am I?",
    clues: [
      "A row of parallel marks crosses the dune. They point at an angle to the direction I travelled.",
      "Pits near my eyes detect the warmth of a passing mouse, even in darkness.",
      "Two scales look like horns above my eyes. I move sideways and can shake a rattle on my tail.",
    ],
    facts: [
      "Sidewinders lift parts of their bodies as they move. Look for a row of little lines in the sand.",
      "There’s a raised scale above each eye. They look like tiny horns.",
      "A rattle is a warning. Give wild snakes plenty of space.",
    ],
    ask: "Can you draw my sideways tracks in the air with a finger?",
    source: "https://www.nps.gov/orpi/learn/nature/rattlesnakes.htm",
  },
  {
    id: "frog",
    name: "Blue poison dart frog",
    place: "Sipaliwini, Suriname",
    coords: [2, -56.1],
    model: "Frog",
    question: "Who am I?",
    clues: [
      "I live near streams but I’m a poor swimmer. There’s no webbing between my toes.",
      "My striking colours are a warning, not a disguise. I look for tiny prey in daylight.",
      "I’m a tiny amphibian with cobalt skin and black spots. My skin is poisonous.",
    ],
    facts: [
      "These little frogs live near streams, but they are poor swimmers. Their toes have no webbing.",
      "A grown frog can be shorter than your little finger.",
      "Blue poison frogs look for food in daylight. Their bold colour warns other animals to leave them alone.",
    ],
    ask: "Why might a tiny animal want to be easy to spot?",
    source:
      "https://www.amnh.org/exhibitions/frogs-a-chorus-of-colors/poison-dart-frog-vivarium/blue-poison-frog",
  },
  {
    id: "triceratops",
    name: "Triceratops",
    place: "Ancient Montana, USA",
    coords: [47, -106],
    model: "Triceratops",
    question: "Who am I?",
    clues: [
      "My beak cuts plants and batteries of teeth slice them. I lived alongside a two-fingered giant.",
      "I carried a huge bony frill above my neck and walked on four legs.",
      "Count my horns. Two above my eyes and one over my nose!",
    ],
    facts: [
      "My name means “three-horned face”. Find all three horns as you spin me around.",
      "My beak helped me snip off plants to eat.",
      "Scientists have found my fossil horns in rocks in Montana from about 68 million years ago.",
    ],
    ask: "What colour would you give my frill? Fossils don’t tell us everything!",
    source:
      "https://www.floridamuseum.ufl.edu/fossilproject/blog/featured-fossil-triceratops-vs-tyrannosaurus/",
  },
  ...extra,
];
export function tile(index: number) {
  return `background-position:${(index % 3) * 50}% ${index > 2 ? 100 : 0}%`;
}

export const allIds = animals.map((_, i) => i);
const sheets = [
  "/deck0.webp",
  "/deck1.webp",
  "/deck2.webp",
  "/deck3.webp",
  "/deck4.webp",
  "/deck5.webp",
  "/deck6.webp",
  "/deck7.webp",
  "/deck8.webp",
  "/deck9.webp",
  "/deck10.webp",
  "/deck11.webp",
  "/deck12.webp",
  "/deck13.webp",
  "/deck14.webp",
  "/deck15.webp",
  "/deck16.webp",
];
export function portraitStyle(i: number) {
  if (i < 5) return tile(i);
  const n = i - 5;
  return (
    tile(n % 6) + ";background-image:url(" + sheets[Math.floor(n / 6)] + ")"
  );
}
export function habitatStyle(i: number) {
  const n = animals[i].biome ?? i;
  return tile(n % 6) + (n >= 6 ? ";background-image:url(/places.webp)" : "");
}
export const regions = [
  {
    name: "The Americas",
    image: 0,
    ids: [
      11, 5, 24, 17, 2, 71, 19, 65, 7, 10, 73, 13, 3, 21, 68, 9, 25, 16, 0, 72,
      22, 26, 23, 8, 74, 12, 6, 20, 27, 15, 18, 28, 14, 1, 66, 67, 69, 70, 75,
      76,
    ],
  },
  {
    name: "Prehistoric Earth",
    image: 4,
    ids: [32, 29, 92, 31, 33, 4, 34, 30, 89, 90, 91, 93, 94],
  },
  {
    name: "Indonesia",
    image: 5,
    ids: [38, 37, 78, 82, 40, 35, 36, 39, 61, 64, 87, 88],
  },
  { name: "Australia", image: 11, ids: [44, 41, 46, 43, 45, 42, 77, 79, 80] },
  { name: "Frozen North", image: 7, ids: [49, 47, 50, 48, 51, 52] },
  {
    name: "Africa",
    image: 6,
    ids: [54, 55, 53, 57, 56, 58, 95, 96, 97, 98, 99, 100],
  },
  { name: "Ocean explorers", image: 9, ids: [59, 60, 62, 63, 83, 84, 85, 86] },
  { name: "California", image: 10, ids: [17, 18, 1, 22, 63, 70, 65] },
  { name: "Colorado", image: 0, ids: [10, 68, 6, 30, 90] },
  { name: "Bali", image: 5, ids: [37, 38, 39, 61, 78, 87, 88] },
  {
    name: "Venom & poison",
    image: 2,
    ids: [73, 78, 66, 45, 65, 79, 2, 3, 61, 67, 74, 80, 81, 96, 25, 41, 86, 35],
  },
  {
    name: "Wild sounds",
    image: 0,
    ids: animals.flatMap((a, i) => (calls[a.id] ? [i] : [])),
  },
  { name: "England", image: 0, ids: [101, 102, 103, 104, 105, 106] },
];
export function shuffle(ids: number[]) {
  const a = ids.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function itinerary() {
  const route = regions.slice(0, 7).map((r) => r.ids.slice());
  // Include any species outside the seven main routes, such as the Indian king cobra.
  route.push(regions[12].ids.slice());
  const scheduled = new Set(route.flat());
  route.push(allIds.filter((i) => !scheduled.has(i)));
  const order: number[] = [];
  for (const i of [0, 0, 0, 0, 1, 2, 3, 4, 0, 5, 6, 0, 1, 2])
    order.push(route[i].shift()!);
  while (route.some((r) => r.length))
    for (const r of route) if (r.length) order.push(r.shift()!);
  return order;
}

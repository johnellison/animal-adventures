export interface AnimalEncounter {
  id: string;
  name: string;
  place: string;
  coords: [number, number];
  model: string;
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
    question: "Who’s hiding in the pines?",
    clues: [
      "Four toes on each paw. Two pointy ears above the grass.",
      "A long howl rolls across the valley. Another voice answers!",
      "My family travels together. We’re called a pack.",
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
      "A triangle cuts through the water. A white belly flashes below.",
      "You hear bubbles and waves. I swim past without a growl or a splash.",
      "My teeth grow in rows. When I lose one, another takes its place.",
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
    question: "Who made those tracks?",
    clues: [
      "Slanted lines cross the sand. I have no feet at all!",
      "That buzzing rattle comes from the end of my tail.",
      "I move sideways, lifting loops of my body over the sand.",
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
    question: "What just hopped past?",
    clues: [
      "I’m bright blue with tiny black spots. I could sit on a spoon.",
      "Hear the trickling stream? Look on the rocks beside it.",
      "My bright skin warns hungry animals that I’m poisonous.",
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
    question: "Who’s shaking the ground?",
    clues: [
      "A huge bony frill rises above the ferns. I walk on four legs.",
      "Imagine my heavy footsteps. Nobody has ever heard my real voice.",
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
];
export function tile(index: number) {
  return `background-position:${(index % 3) * 50}% ${index > 2 ? 100 : 0}%`;
}

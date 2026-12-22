// Six items, rolled by race position: leaders defend, the tail comes back
// by driving, never by deleting the leader. Sandbagging decays the table.

export const ITEMS = {
  soap: {
    id: "soap", name: "SOAP BAR", icon: "soap",
    line: "drop it behind you — crossers spin once",
  },
  towel: {
    id: "towel", name: "TOWEL SHIELD", icon: "towel",
    line: "a warm towel ring blocks one hit",
  },
  bucket: {
    id: "bucket", name: "BUCKET SPLASH", icon: "bucket",
    line: "splash the kart ahead — it spins once",
  },
  steam: {
    id: "steam", name: "STEAM BOOST", icon: "steam",
    line: "1.5s of steam: fast, and suds cannot touch you",
  },
  plunger: {
    id: "plunger", name: "PLUNGER SEEKER", icon: "plunger",
    line: "homes on the kart ahead — 1s warning, blockable",
  },
  spincycle: {
    id: "spincycle", name: "SPIN CYCLE", icon: "spincycle",
    line: "4s untouchable boost — drive yourself back",
  },
};

// Weights per position band: [1st, 2nd-3rd, 4th-5th, 6th-8th]
export const ITEM_TABLE_BY_RACE_POSITION = {
  soap:      [38, 26, 14, 6],
  towel:     [34, 28, 16, 8],
  bucket:    [16, 24, 26, 16],
  steam:     [8, 14, 24, 26],
  plunger:   [4, 8, 16, 24],
  spincycle: [0, 0, 4, 20],
};

export function positionBand(position) {
  if (position <= 1) return 0;
  if (position <= 3) return 1;
  if (position <= 5) return 2;
  return 3;
}

// Sitting still or reversing to farm a strong item decays its weight.
export function sandbaggingWeightDecay(itemId, kart) {
  if (itemId !== "spincycle" && itemId !== "plunger") return 1;
  if (kart.speed < 800) return 0.15;
  if (kart.speed < 2200) return 0.5;
  return 1;
}

export function rollItemForPosition(position, kart, rng) {
  const band = positionBand(position);
  let total = 0;
  const weights = [];
  for (const id of Object.keys(ITEM_TABLE_BY_RACE_POSITION)) {
    const w = ITEM_TABLE_BY_RACE_POSITION[id][band] * sandbaggingWeightDecay(id, kart);
    weights.push([id, w]);
    total += w;
  }
  let roll = rng.next() * total;
  for (const [id, w] of weights) {
    roll -= w;
    if (roll <= 0) return ITEMS[id];
  }
  return ITEMS.soap;
}

// Screenshot staging: each shot is a real race state, stepped through the
// same simulation the player drives — gold drift, a rival spun on your suds,
// the drain shortcut airborne, the finish receipt. Nothing is composited.

import { SEG_LEN } from "./config.js";
import { createRace, updateRace } from "./race-director.js";
import { FOUR_WASHHOUSE_TRACKS } from "./tracks-washhouses.js";
import { laySoapTrailWhileDrifting } from "./soap-trails.js";
import { ITEMS } from "./items-by-position.js";
import { makeRng } from "./random.js";

function layAt(race, dist, offset, owner, tier, bornAgo) {
  const ghost = { dist, offset, id: owner };
  laySoapTrailWhileDrifting(race.soapField, ghost, race.now - bornAgo, tier);
}

function place(kart, dist, offset, speed) {
  kart.dist = dist;
  kart.offset = offset;
  kart.speed = speed;
}

function baseRace(seed) {
  // All four shots tell one race: Laundry Roof, race 3 of the cup, hot wash.
  const race = createRace(FOUR_WASHHOUSE_TRACKS[1], false, 2, makeRng(seed));
  race.phase = "racing";
  return race;
}

export function stageCoverGoldDriftShot(seed) {
  const race = baseRace(seed);
  const TL = race.trackLength;
  race.now = 74.2;
  race.raceTime = 74.2;
  const [player, mop, captain, pearl, baron, towel, duke, rinse] = race.karts;
  // Lap 2 ends: five karts in frame, checker line ahead, Pearl spun
  // in the gold suds you laid through the last bend. You are 5th, hunting.
  place(player, 2 * TL - 6500, 0.05, 10200);
  player.drifting = true;
  player.driftDir = 1;
  player.driftCharge = 1.62;
  player.driftTier = 2;
  player.item = ITEMS.plunger;
  player.lapTimes = [37.4, 36.9];
  player.lapStartAt = 74.3;
  player.stats.goldDrifts = 2;
  player.stats.rivalsSpun = 1;
  place(mop, 2 * TL + 1900, -0.25, 10100);          // leader, in sight
  place(captain, 2 * TL + 200, 0.18, 9900);
  place(baron, 2 * TL - 1500, 0.58, 9700);
  place(pearl, 2 * TL - 3100, -0.42, 2400);         // spun on your suds ahead-left
  pearl.spinUntil = race.now + 0.85;
  pearl.invulnerableUntil = race.now + 2.8;
  pearl.steerVisual = 0.7;
  place(towel, 2 * TL - 15000, -0.4, 9400);
  place(duke, 2 * TL - 22000, 0.15, 9300);
  place(rinse, 2 * TL - 30000, -0.7, 9100);
  // Your gold suds arc from behind you, through Pearl, toward the line.
  for (let i = 0; i < 30; i++) {
    layAt(race, 2 * TL - 8100 + i * 155, -0.52 + Math.sin(i * 0.55) * 0.12, 0, 2, 1.8 - i * 0.05);
  }
  for (let i = 0; i < 8; i++) {
    layAt(race, 2 * TL + 900 + i * 200, 0.55 - i * 0.05, 4, 1, 2.4 - i * 0.1);
  }
  race.banner = { text: "PEARL SPUN ON YOUR SUDS!", until: race.now + 2 };
  race.messages = [{ text: "FINAL LAP NEXT. MOP'S NEXT.", at: race.now }];
  race.positionHistory = [8, 7, 6, 6, 5, 5, 5, 5];
  // Step the real simulation: still sliding toward the line.
  for (let i = 0; i < 8; i++) {
    updateRace(race, { steer: 1, throttle: true, brake: false, drift: true, useItem: false }, 1 / 60);
  }
  race.banner = { text: "PEARL SPUN ON YOUR SUDS!", until: race.now + 2 };
  race.messages = [{ text: "FINAL LAP NEXT. MOP'S NEXT.", at: race.now }];
  return race;
}

export function stageGridCupBoardShot(seed) {
  const race = baseRace(seed);
  race.phase = "racing";
  race.now = 0.35;
  race.raceTime = 0.35;
  // GO! moment: the whole grid lunges, player at the back earning it.
  race.karts.forEach((kart, i) => {
    kart.speed = 3400 - i * 90;
    kart.boostUntil = race.now + 0.5;
    kart.boostRatio = 1.18;
  });
  race.karts[0].speed = 2600;
  race.banner = { text: "GO! — 8 KARTS, 3 LAPS", until: race.now + 2 };
  race.messages = [{ text: "RACE 3 OF 4. MIND THE SUDS.", at: race.now }];
  for (let i = 0; i < 10; i++) {
    updateRace(race, { steer: 0, throttle: true, brake: false, drift: false, useItem: false }, 1 / 60);
  }
  race.banner = { text: "GO! — 8 KARTS, 3 LAPS", until: race.now + 2 };
  return race;
}

export function stageDrainShortcutShot(seed) {
  const race = baseRace(seed);
  const TL = race.trackLength;
  const rampDist = race.rampSeg * SEG_LEN;
  race.now = 91.2;
  race.raceTime = 91.2;
  const [player, mop, captain, pearl, baron, towel, duke, rinse] = race.karts;
  place(player, 2 * TL + rampDist - 900, 0.78, 10500);
  player.airUntil = race.now + 0.8;
  player.cycleUntil = race.now + 2.6;
  player.item = null;
  player.lapTimes = [37.4, 36.9];
  player.lapStartAt = 74.3;
  player.stats.goldDrifts = 4;
  player.stats.rivalsSpun = 2;
  player.stats.shortcuts = 1;
  player.stats.itemsUsed = 5;
  place(mop, 2 * TL + rampDist + 6500, -0.2, 10000);
  place(captain, 2 * TL + rampDist - 5200, -0.45, 9700);
  place(pearl, 2 * TL + rampDist - 9100, 0.1, 9500);
  place(baron, 2 * TL + rampDist - 13800, -0.65, 9400);
  place(towel, 2 * TL + rampDist - 18700, 0.4, 9200);
  place(duke, 2 * TL + rampDist - 24100, -0.15, 9100);
  place(rinse, 2 * TL + rampDist - 30200, 0.6, 8900);
  for (let i = 0; i < 10; i++) {
    layAt(race, 2 * TL + rampDist - 5200 + i * 210, -0.4 + Math.sin(i) * 0.2, 0, 2, 2 - i * 0.12);
  }
  race.banner = { text: "DRAIN CUT — P6 TO P2!", until: race.now + 2 };
  race.messages = [{ text: "SPIN CYCLE SPENT. MIND THE LANDING.", at: race.now }];
  race.positionHistory = [8, 7, 6, 5, 5, 4, 3, 3, 2];
  for (let i = 0; i < 3; i++) {
    updateRace(race, { steer: 0, throttle: true, brake: false, drift: false, useItem: false }, 1 / 60);
  }
  race.banner = { text: "DRAIN CUT — P6 TO P2!", until: race.now + 2 };
  race.messages = [{ text: "SPIN CYCLE SPENT. MIND THE LANDING.", at: race.now }];
  return race;
}

export function stageFinishReceiptShot(seed) {
  const race = baseRace(seed);
  const TL = race.trackLength;
  race.now = 112.4;
  race.raceTime = 112.4;
  const [player, mop, captain, pearl, baron, towel, duke, rinse] = race.karts;
  place(player, 3 * TL + 900, 0.1, 8200);
  player.finishedAt = 112.4;
  player.lapTimes = [37.4, 36.9, 38.1];
  player.stats = {
    goldDrifts: 5, rivalsSpun: 3, ownSpins: 0, shortcuts: 2,
    slipstreams: 2, itemsUsed: 6, hitsLanded: 3, spinsTaken: 1,
  };
  const behind = [
    [mop, 5200, 0.3], [captain, 9800, -0.4], [pearl, 14600, 0.55],
    [baron, 19800, -0.2], [towel, 25400, 0.35], [duke, 31200, -0.55],
    [rinse, 37900, 0.15],
  ];
  for (const [kart, back, off] of behind) {
    place(kart, 3 * TL - back, off, 9000);
    kart.lapTimes = [44, 43.5];
  }
  race.phase = "results";
  race.positionHistory = [8, 8, 7, 6, 6, 5, 4, 4, 3, 3, 2, 2, 1];
  race.banner = null;
  return race;
}

export const SHOT_STAGERS = {
  cover: stageCoverGoldDriftShot,
  grid: stageGridCupBoardShot,
  shortcut: stageDrainShortcutShot,
  finish: stageFinishReceiptShot,
};

export function shotCupState() {
  return {
    active: true, raceIndex: 2, startTrack: 3,
    points: { 0: 14, 1: 16, 2: 13, 3: 11, 4: 7, 5: 5, 6: 8, 7: 4 },
  };
}

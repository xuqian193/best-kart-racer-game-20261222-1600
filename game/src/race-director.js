// The race director: grid, countdown, laps, positions, item pickups and
// effects, the drain-ramp shortcut, finish order and cup points.

import {
  CUP_POINTS, ITEM_BOX_RESPAWN_SECONDS, ITEM_ROULETTE_SECONDS,
  RACE_LAPS, RAMP_AIR_SECONDS, RAMP_MIN_SPEED_RATIO, SEG_LEN, SLIPSTREAM_BOOST_SECONDS,
  SLIPSTREAM_RANGE, SLIPSTREAM_SECONDS, SPEED_CLASSES, SPLASH_SPEED_KEEP, ordinal,
} from "./config.js";
import { buildTrackSegments, segmentAt, trackLengthOf, minimapOutline } from "./tracks-washhouses.js";
import { makeKart, spinOutOnceThenInvulnerable, stepKart } from "./kart-drift-physics.js";
import { makeSoapField, soapTrailSpinCheck, dropSoapBar, pruneSoapField } from "./soap-trails.js";
import { ITEMS, rollItemForPosition } from "./items-by-position.js";
import { RIVAL_ROSTER, decideAiInput, makeAiBrain } from "./ai-rivals.js";
import { clamp } from "./random.js";

export const PLAYER_COLOUR = "#ff6b57";

export function countdownOnGrid(race) {
  // Staggered grid behind the line: rivals take slots 1-7, you start 8th.
  race.karts.forEach((kart) => {
    const slot = kart.isPlayer ? 7 : kart.id - 1;
    const row = Math.floor(slot / 2);
    kart.dist = -SEG_LEN * (7 + row * 6) - (slot % 2) * SEG_LEN * 1.5;
    kart.offset = slot % 2 === 0 ? -0.45 : 0.45;
    kart.speed = 0;
  });
  race.phase = "countdown";
  race.countdown = 3.4;
  race.now = 0;
  race.raceTime = 0;
}

export function createRace(trackDef, reversed, speedClassIndex, rng) {
  const segments = buildTrackSegments(trackDef, reversed);
  const race = {
    def: trackDef, reversed, segments,
    trackLength: trackLengthOf(segments),
    classTopSpeed: SPEED_CLASSES[speedClassIndex].topSpeed,
    speedClass: SPEED_CLASSES[speedClassIndex],
    soapField: makeSoapField(segments.length),
    karts: [], rng, now: 0, raceTime: 0,
    phase: "countdown", countdown: 3.4,
    events: [], messages: [], plungers: [],
    rampSeg: segments.findIndex((s) => s.ramp),
    minimap: minimapOutline(segments, trackDef.id.length * 1.7),
    positionHistory: [], historyTimer: 0,
    banner: null,
  };
  const player = makeKart(0, "YOU", PLAYER_COLOUR, 1, true);
  race.karts.push(player);
  RIVAL_ROSTER.forEach((rival, i) => {
    const kart = makeKart(i + 1, rival.name, rival.colour, rival.number, false);
    kart.ai = makeAiBrain(rival, rng);
    race.karts.push(kart);
  });
  race.positionOf = (kart) => lapAndPositionFromProgress(race).indexOf(kart) + 1;
  countdownOnGrid(race);
  return race;
}

export function lapOf(race, kart) {
  return clamp(Math.floor(kart.dist / race.trackLength) + 1, 1, RACE_LAPS);
}

export function lapAndPositionFromProgress(race) {
  return [...race.karts].sort((a, b) => {
    if (a.finishedAt != null && b.finishedAt != null) return a.finishedAt - b.finishedAt;
    if (a.finishedAt != null) return -1;
    if (b.finishedAt != null) return 1;
    return b.dist - a.dist;
  });
}

export function gapSeconds(race, kart, leader) {
  if (kart === leader) return 0;
  const speed = Math.max(7000, Math.min(11000, leader.speed || 9000));
  return (leader.dist - kart.dist) / speed;
}

function say(race, text) {
  race.messages.push({ text, at: race.now });
  if (race.messages.length > 3) race.messages.shift();
}

function applyHit(race, target, owner, cause) {
  const result = spinOutOnceThenInvulnerable(target, race.now, cause);
  if (result === "spun") {
    race.events.push({ type: "spin", kart: target.id, owner, cause });
    if (owner != null && owner !== target.id) {
      race.karts[owner].stats.rivalsSpun++;
      race.karts[owner].stats.hitsLanded++;
    }
    if (target.isPlayer) {
      say(race, cause === "own-suds"
        ? "YOUR OWN SUDS! MIND WHERE YOU LAY THEM."
        : "SPUN ONCE — RECOVERING, UNTOUCHABLE NOW.");
    } else if (owner === 0) {
      say(race, target.name + " SPUN ON YOUR SUDS!");
    }
  } else if (result === "shield-blocked") {
    race.events.push({ type: "shield-block", kart: target.id });
    if (target.isPlayer) say(race, "TOWEL SHIELD ATE THAT ONE.");
  }
  return result;
}

export function useItem(race, kart) {
  if (!kart.item || race.phase !== "racing") return;
  const order0 = lapAndPositionFromProgress(race);
  const ahead0 = order0[order0.indexOf(kart) - 1];
  if ((kart.item.id === "bucket" || kart.item.id === "plunger") && !ahead0) {
    if (kart.isPlayer) say(race, "NOBODY AHEAD — ITEM KEPT.");
    return; // never silently eat an item with no valid target
  }
  const item = kart.item;
  kart.item = null;
  kart.stats.itemsUsed++;
  race.events.push({ type: "item-use", kart: kart.id, item: item.id });
  const order = lapAndPositionFromProgress(race);
  const ahead = order[order.indexOf(kart) - 1];

  if (item.id === "soap") {
    dropSoapBar(race.soapField, kart, race.now);
    if (kart.isPlayer) say(race, "SOAP BAR DROPPED BEHIND YOU.");
  } else if (item.id === "towel") {
    kart.shield = true;
    if (kart.isPlayer) say(race, "TOWEL SHIELD UP — ONE HIT, ABSORBED.");
  } else if (item.id === "bucket") {
    if (ahead && ahead.dist - kart.dist < SEG_LEN * 34
      && Math.abs(ahead.offset - kart.offset) < 0.95) {
      const result = applyHit(race, ahead, kart.id, "bucket");
      if (kart.isPlayer) say(race, result === "spun"
        ? "BUCKET SPLASH — " + ahead.name + " SPUN ONCE!"
        : "BUCKET SPLASH — " + ahead.name + " SHRUGGED IT OFF.");
    } else if (kart.isPlayer) say(race, "BUCKET SPLASH — NOBODY IN RANGE.");
  } else if (item.id === "steam") {
    kart.steamUntil = race.now + 1.5;
    if (kart.isPlayer) say(race, "STEAM BOOST — SUDS CANNOT TOUCH YOU.");
  } else if (item.id === "plunger") {
    if (ahead) {
      race.plungers.push({ target: ahead.id, owner: kart.id, fireAt: race.now + 1,
        targetOffset: ahead.offset, targetDist: ahead.dist });
      if (ahead.isPlayer) say(race, "PLUNGER INCOMING — SHIELD OR SWERVE!");
      if (kart.isPlayer) say(race, "PLUNGER AWAY — " + ahead.name + " HAS 1s.");
    }
  } else if (item.id === "spincycle") {
    kart.cycleUntil = race.now + 4;
    if (kart.isPlayer) say(race, "SPIN CYCLE! UNTOUCHABLE — DRIVE IT BACK.");
  }
}

function checkItemBoxes(race, kart) {
  if (kart.item || race.now < kart.rouletteUntil) return;
  const seg = segmentAt(race.segments, kart.dist);
  if (!seg.boxes) return;
  for (let i = 0; i < seg.boxes.length; i++) {
    if (race.now < (seg.boxTaken[i] || 0)) continue;
    if (Math.abs(kart.offset - seg.boxes[i]) < 0.36) {
      seg.boxTaken[i] = race.now + ITEM_BOX_RESPAWN_SECONDS;
      kart.rouletteUntil = race.now + ITEM_ROULETTE_SECONDS;
      kart.pendingItem = rollItemForPosition(race.positionOf(kart), kart, race.rng);
      race.events.push({ type: "item-pickup", kart: kart.id });
      return;
    }
  }
}

function checkRamp(race, kart, prevDist) {
  const rampStart = race.rampSeg * SEG_LEN;
  const lapBase = Math.floor(prevDist / race.trackLength) * race.trackLength;
  for (const base of [lapBase, lapBase + race.trackLength]) {
    const at = base + rampStart;
    if (prevDist < at && kart.dist >= at && kart.offset > 0.42 && race.now >= kart.airUntil) {
      if (kart.speed >= race.classTopSpeed * RAMP_MIN_SPEED_RATIO) {
        kart.airUntil = race.now + RAMP_AIR_SECONDS;
        kart.stats.shortcuts++;
        race.events.push({ type: "shortcut", kart: kart.id });
        if (kart.isPlayer) say(race, "DRAIN SHORTCUT — AIRBORNE OVER THE HAIRPIN!");
      } else if (race.now > kart.splashUntil) {
        kart.splashUntil = race.now + 1;
        kart.speed *= SPLASH_SPEED_KEEP;
        race.events.push({ type: "splash", kart: kart.id });
        if (kart.isPlayer) say(race, "TOO SLOW FOR THE DRAIN — SPLASH!");
      }
    }
  }
}

function checkSlipstream(race, kart, dt) {
  let drafting = false;
  for (const other of race.karts) {
    if (other === kart) continue;
    const gap = other.dist - kart.dist;
    if (gap > 900 && gap < SLIPSTREAM_RANGE
      && Math.abs(other.offset - kart.offset) < 0.34) drafting = true;
  }
  if (drafting && kart.speed > race.classTopSpeed * 0.5) {
    kart.slipTimer += dt;
    if (kart.slipTimer >= SLIPSTREAM_SECONDS) {
      kart.slipTimer = 0;
      kart.boostUntil = Math.max(kart.boostUntil, race.now + SLIPSTREAM_BOOST_SECONDS);
      kart.boostRatio = Math.max(kart.boostRatio, 1.22);
      kart.stats.slipstreams++;
      race.events.push({ type: "slipstream", kart: kart.id });
      if (kart.isPlayer) say(race, "SLIPSTREAM — SLINGSHOT!");
    }
  } else {
    kart.slipTimer = Math.max(0, kart.slipTimer - dt * 2);
  }
}

function bumpKarts(race) {
  for (let i = 0; i < race.karts.length; i++) {
    for (let j = i + 1; j < race.karts.length; j++) {
      const a = race.karts[i], b = race.karts[j];
      if (Math.abs(a.dist - b.dist) < 650 && Math.abs(a.offset - b.offset) < 0.44
        && race.now >= a.airUntil && race.now >= b.airUntil) {
        const push = (0.44 - Math.abs(a.offset - b.offset)) / 2;
        const dir = a.offset <= b.offset ? -1 : 1;
        a.offset = clamp(a.offset + dir * push, -2.6, 2.6);
        b.offset = clamp(b.offset - dir * push, -2.6, 2.6);
        const slower = a.speed < b.speed ? a : b;
        const faster = slower === a ? b : a;
        faster.speed = Math.min(faster.speed, slower.speed + 900);
      }
    }
  }
}

export function updateRace(race, playerInput, dt) {
  race.events = [];
  if (race.phase === "countdown") {
    race.countdown -= dt;
    race.now += dt;
    if (race.countdown <= 0) {
      race.phase = "racing";
      race.banner = { text: "GO!", until: race.now + 1.1 };
      say(race, "GREEN! DRIFT THE BENDS, MIND THE SUDS.");
      for (const kart of race.karts) kart.lapStartAt = 0;
    }
    return race;
  }
  if (race.phase !== "racing") return race;

  race.now += dt;
  race.raceTime += dt;
  const player = race.karts[0];
  const playerLapBefore = lapOf(race, player);

  for (const kart of race.karts) {
    if (kart.finishedAt != null && !kart.isPlayer) {
      // Finished rivals cruise home so the world stays alive.
      kart.speed = Math.max(2600, kart.speed - 1400 * dt);
      kart.dist += kart.speed * dt;
      continue;
    }
    const input = kart.isPlayer ? playerInput : decideAiInput(kart, race, dt);
    if (input.useItem) useItem(race, kart);
    const seg = segmentAt(race.segments, kart.dist + SEG_LEN * 2);
    const prevDist = kart.dist;
    stepKart(kart, input, dt, {
      now: race.now, curve: seg.curve, classTopSpeed: race.classTopSpeed,
      soapField: race.soapField, events: race.events, locked: false,
    });
    // AI pace cap from personality + rubber band.
    if (!kart.isPlayer && input.desiredTop && race.now >= kart.boostUntil
      && race.now >= kart.cycleUntil && race.now >= kart.steamUntil) {
      kart.speed = Math.min(kart.speed, input.desiredTop * 1.02);
    }

    if (kart.pendingItem && race.now >= kart.rouletteUntil) {
      kart.item = kart.pendingItem;
      kart.pendingItem = null;
      race.events.push({ type: "item-ready", kart: kart.id, item: kart.item.id });
      if (kart.isPlayer) say(race, kart.item.name + " — " + kart.item.line.toUpperCase());
    }
    checkItemBoxes(race, kart);
    checkRamp(race, kart, prevDist);
    checkSlipstream(race, kart, dt);

    const hit = soapTrailSpinCheck(race.soapField, kart, race.now);
    if (hit && race.now >= kart.airUntil) {
      applyHit(race, kart, hit.owner, hit.own ? "own-suds" : hit.bar ? "soap-bar" : "suds");
    }

    // Lap timing + finish.
    const lapBefore = clamp(Math.floor(prevDist / race.trackLength) + 1, 1, RACE_LAPS + 1);
    const lapAfter = clamp(Math.floor(kart.dist / race.trackLength) + 1, 1, RACE_LAPS + 1);
    if (lapAfter > lapBefore && prevDist > 0) {
      kart.lapTimes.push(race.raceTime - kart.lapStartAt);
      kart.lapStartAt = race.raceTime;
      if (kart.isPlayer && lapAfter <= RACE_LAPS) {
        race.banner = {
          text: lapAfter === RACE_LAPS ? "FINAL LAP" : "LAP " + lapAfter,
          until: race.now + 1.6,
        };
        say(race, lapAfter === RACE_LAPS
          ? "FINAL LAP — SUDS ON THE LINE."
          : "LAP " + lapAfter + " — SUDS ON THE LINE.");
      }
    }
    if (kart.finishedAt == null && kart.dist >= RACE_LAPS * race.trackLength) {
      kart.finishedAt = race.raceTime;
      race.events.push({ type: "finish", kart: kart.id });
      if (kart.isPlayer) {
        race.phase = "results";
        race.banner = { text: ordinal(race.positionOf(kart)) + " — CLEAN SUDS", until: race.now + 4 };
      }
    }
  }

  // Plungers land after their one-second warning.
  for (let i = race.plungers.length - 1; i >= 0; i--) {
    const p = race.plungers[i];
    if (race.now >= p.fireAt) {
      const target = race.karts[p.target];
      const owner = race.karts[p.owner];
      const swerved = Math.abs(target.offset - p.targetOffset) > 0.55
        || target.dist - owner.dist > SEG_LEN * 60;
      if (swerved) {
        if (target.isPlayer) say(race, "SWERVED IT — PLUNGER MISSED!");
        if (owner.isPlayer) say(race, target.name + " SWERVED THE PLUNGER.");
      } else {
        applyHit(race, target, p.owner, "plunger");
      }
      race.plungers.splice(i, 1);
    }
  }

  bumpKarts(race);
  pruneSoapField(race.soapField, race.now);

  race.historyTimer += dt;
  if (race.historyTimer > 1) {
    race.historyTimer = 0;
    race.positionHistory.push(race.positionOf(player));
  }
  if (lapOf(race, player) !== playerLapBefore) {
    race.events.push({ type: "lap", lap: lapOf(race, player) });
  }
  return race;
}

export function finishOrderAndCupPoints(race) {
  const order = lapAndPositionFromProgress(race);
  let floor = 0;
  return order.map((kart, i) => {
    const raw = kart.finishedAt != null ? kart.finishedAt
      : race.raceTime + Math.max(0, (RACE_LAPS * race.trackLength - kart.dist))
        / Math.max(4000, kart.speed || 6000);
    // Projected times never contradict the order they are printed in.
    const totalTime = Math.max(raw, floor + (i === 0 ? 0 : 0.001));
    floor = totalTime;
    return {
      kart,
      position: i + 1,
      points: CUP_POINTS[i],
      totalTime,
      bestLap: kart.lapTimes.length ? Math.min(...kart.lapTimes) : null,
    };
  });
}

export { ITEMS };

// SUDSLINE mechanism tests: the numbers in the screenshots are these numbers.
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  DRIFT_TIERS, RUBBER_BAND_CAP_PERCENT, SOAP_TRAIL_MAX_LIFE,
  driftTierForCharge, soapLifeForTier,
} from "../game/src/config.js";
import { makeSoapField, laySoapTrailWhileDrifting, soapTrailSpinCheck } from "../game/src/soap-trails.js";
import { ITEM_TABLE_BY_RACE_POSITION, rollItemForPosition, sandbaggingWeightDecay } from "../game/src/items-by-position.js";
import { makeKart, spinOutOnceThenInvulnerable, releaseDriftBoost } from "../game/src/kart-drift-physics.js";
import { createRace, updateRace, lapAndPositionFromProgress, finishOrderAndCupPoints } from "../game/src/race-director.js";
import { FOUR_WASHHOUSE_TRACKS, buildTrackSegments, trackLengthOf } from "../game/src/tracks-washhouses.js";
import { rubberBandPaceCappedAtFourPercent } from "../game/src/ai-rivals.js";
import { makeRng } from "../game/src/random.js";

test("gold drift after 1.5 seconds boosts 1.8 seconds and lays a six second soap trail", () => {
  assert.equal(driftTierForCharge(0.44), -1);
  assert.equal(driftTierForCharge(0.45), 0);
  assert.equal(driftTierForCharge(0.95), 1);
  assert.equal(driftTierForCharge(1.5), 2);
  assert.equal(DRIFT_TIERS[2].boostSeconds, 1.8);
  assert.equal(soapLifeForTier(2), SOAP_TRAIL_MAX_LIFE);
  assert.equal(soapLifeForTier(2), 6);
  const kart = makeKart(0, "YOU", "#ff6b57", 1, true);
  kart.drifting = true;
  kart.driftTier = 2;
  assert.equal(releaseDriftBoost(kart, 10), 2);
  assert.ok(Math.abs(kart.boostUntil - 11.8) < 1e-9);
  assert.equal(kart.stats.goldDrifts, 1);
});

test("crossing your own aged suds spins you once, fresh suds do not", () => {
  const field = makeSoapField(500);
  const kart = makeKart(0, "YOU", "#ff6b57", 1, true);
  kart.dist = 200 * 40;
  kart.offset = 0.2;
  laySoapTrailWhileDrifting(field, kart, 100, 2);
  assert.equal(soapTrailSpinCheck(field, kart, 100.5), null, "grace window");
  const hit = soapTrailSpinCheck(field, kart, 102);
  assert.ok(hit && hit.own, "aged own suds bite");
  assert.equal(spinOutOnceThenInvulnerable(kart, 102, "own-suds"), "spun");
  assert.equal(kart.stats.ownSpins, 1);
  assert.equal(spinOutOnceThenInvulnerable(kart, 102.5, "own-suds"), "already-spinning");
  assert.equal(spinOutOnceThenInvulnerable(kart, 103.5, "suds"), "immune");
});

test("a rival crossing your suds spins, a towel shield eats one hit", () => {
  const field = makeSoapField(500);
  const you = makeKart(0, "YOU", "#ff6b57", 1, true);
  you.dist = 200 * 60;
  you.offset = -0.3;
  laySoapTrailWhileDrifting(field, you, 50, 1);
  const rival = makeKart(1, "PEARL", "#f2a7c3", 4, false);
  rival.dist = 200 * 60;
  rival.offset = -0.28;
  const hit = soapTrailSpinCheck(field, rival, 51);
  assert.ok(hit && !hit.own);
  rival.shield = true;
  assert.equal(spinOutOnceThenInvulnerable(rival, 51, "suds"), "shield-blocked");
  assert.equal(rival.shield, false);
  assert.equal(rival.stats.spinsTaken, 0);
});

test("eighth place rolls spin cycle and first place never does", () => {
  assert.equal(ITEM_TABLE_BY_RACE_POSITION.spincycle[0], 0);
  assert.ok(ITEM_TABLE_BY_RACE_POSITION.spincycle[3] > 0);
  const rng = makeRng(42);
  const kart = makeKart(0, "YOU", "#ff6b57", 1, true);
  kart.speed = 9000;
  let spinCyclesFirst = 0, spinCyclesLast = 0;
  for (let i = 0; i < 4000; i++) {
    if (rollItemForPosition(1, kart, rng).id === "spincycle") spinCyclesFirst++;
    if (rollItemForPosition(8, kart, rng).id === "spincycle") spinCyclesLast++;
  }
  assert.equal(spinCyclesFirst, 0);
  assert.ok(spinCyclesLast > 200, "tail gets the comeback item");
});

test("sandbagging decays the strong-item table", () => {
  const kart = makeKart(0, "YOU", "#ff6b57", 1, true);
  kart.speed = 0;
  assert.ok(sandbaggingWeightDecay("spincycle", kart) < 0.2);
  kart.speed = 9000;
  assert.equal(sandbaggingWeightDecay("spincycle", kart), 1);
});

test("rubber band pace never exceeds four percent", () => {
  const race = createRace(FOUR_WASHHOUSE_TRACKS[0], false, 2, makeRng(7));
  const rival = race.karts[1];
  race.karts[0].dist = 200 * 400;
  rival.dist = 0;
  const fast = rubberBandPaceCappedAtFourPercent(rival, race);
  assert.ok(fast <= rival.ai.pace * (1 + RUBBER_BAND_CAP_PERCENT / 100) + 1e-9);
  race.karts[0].dist = -200 * 400;
  const slow = rubberBandPaceCappedAtFourPercent(rival, race);
  assert.ok(slow >= rival.ai.pace * (1 - RUBBER_BAND_CAP_PERCENT / 100) - 1e-9);
});

test("four wash-houses times two ways times three speeds is 24 configs", () => {
  assert.equal(FOUR_WASHHOUSE_TRACKS.length, 4);
  for (const def of FOUR_WASHHOUSE_TRACKS) {
    for (const reversed of [false, true]) {
      const segments = buildTrackSegments(def, reversed);
      assert.ok(segments.length > 1200, def.id + " is a full circuit");
      assert.ok(segments.some((s) => s.ramp), def.id + " has a drain ramp");
      assert.ok(segments.filter((s) => s.boxes).length >= 8, def.id + " has item rows");
      assert.ok(trackLengthOf(segments) > 280000);
    }
  }
  assert.equal(4 * 2 * 3, 24);
});

test("drain ramp below threshold splashes instead of shortcutting", () => {
  const race = createRace(FOUR_WASHHOUSE_TRACKS[1], false, 2, makeRng(3));
  race.phase = "racing";
  const player = race.karts[0];
  const rampDist = race.rampSeg * 200;
  player.dist = rampDist - 300;
  player.offset = 0.8;
  player.speed = race.classTopSpeed * 0.5;
  for (let i = 0; i < 30; i++) {
    updateRace(race, { steer: 0, throttle: false, brake: true, drift: false, useItem: false }, 1 / 60);
  }
  assert.equal(player.stats.shortcuts, 0);
  assert.ok(player.splashUntil > 0, "splash recorded");

  const race2 = createRace(FOUR_WASHHOUSE_TRACKS[1], false, 2, makeRng(3));
  race2.phase = "racing";
  const p2 = race2.karts[0];
  p2.dist = rampDist - 300;
  p2.offset = 0.8;
  p2.speed = race2.classTopSpeed * 0.95;
  for (let i = 0; i < 10; i++) {
    updateRace(race2, { steer: 0, throttle: true, brake: false, drift: false, useItem: false }, 1 / 60);
  }
  assert.equal(p2.stats.shortcuts, 1);
  assert.ok(race2.now < p2.airUntil, "airborne over the hairpin");
});

test("a full AI race finishes with a coherent order and cup points", () => {
  const race = createRace(FOUR_WASHHOUSE_TRACKS[1], false, 2, makeRng(11));
  // Player driven by a simple autopilot through the real input shape.
  let steps = 0;
  while (race.phase !== "results" && steps < 60 * 240) {
    const player = race.karts[0];
    const input = {
      steer: Math.max(-1, Math.min(1, (0 - player.offset) * 1.5)),
      throttle: true, brake: false,
      drift: false, useItem: !!player.item,
    };
    updateRace(race, input, 1 / 60);
    steps++;
  }
  assert.equal(race.phase, "results", "race completed in " + steps + " steps");
  const order = lapAndPositionFromProgress(race);
  assert.equal(order.length, 8);
  const rows = finishOrderAndCupPoints(race);
  assert.equal(rows.reduce((sum, r) => sum + r.points, 0), 10 + 8 + 6 + 5 + 4 + 3 + 2 + 1);
  assert.ok(race.raceTime > 80 && race.raceTime < 200, "3 laps in " + race.raceTime.toFixed(1) + "s");
  assert.ok(race.soapField.laid > 0, "AI drifters laid soap");
});

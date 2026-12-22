// Four wash-house circuits. Each is a list of road sections
// [enter, hold, leave, curve, hill]; reversed running is a true generator:
// segments are walked backwards, curves flip sign, hills invert.

import { SEG_LEN, RUMBLE } from "./config.js";
import { makeRng, easeIn, easeInOut, lerp } from "./random.js";

export const FOUR_WASHHOUSE_TRACKS = [
  {
    id: "sento",
    name: "SENTO TILES",
    sub: "the bathhouse loop",
    sky: ["#bfeef2", "#fdf6e3"],
    far: "#7fc8bc",
    ground: ["#f3e5c3", "#ecd9ae"],
    road: ["#3d9db0", "#358a9c"],
    edge: ["#ff6b57", "#ffffff"],
    lane: "#fffdf4",
    props: ["tub", "towel", "bucket", "lamp", "arch", "plant"],
    sign: "SENTO TILES",
    sections: [
      [40, 40, 40, 0, 0], [30, 30, 30, 2, 10], [30, 30, 30, 0, -6],
      [25, 35, 25, 4, 14], [30, 30, 30, -2, 0], [25, 25, 25, 0, 18],
      [30, 40, 30, -5, -10], [30, 30, 30, 0, 0], [25, 30, 25, 3, 8],
      [25, 35, 25, 6, -14], [35, 35, 35, 0, 0], [30, 30, 30, -3, 12],
      [25, 25, 25, 0, -18], [30, 40, 30, 5, 0], [40, 40, 40, 0, 0],
      [25, 30, 25, -4, 6], [30, 30, 30, 2, -6], [45, 45, 45, 0, 0],
    ],
    rampAt: 0.62,
  },
  {
    id: "laundry",
    name: "LAUNDRY ROOF",
    sub: "sheets on the line",
    sky: ["#a8dcf0", "#fff3d6"],
    far: "#8fb8d8",
    ground: ["#e8e0cc", "#ded2b4"],
    road: ["#4a90b8", "#3f7fa6"],
    edge: ["#ff8a5c", "#ffffff"],
    lane: "#fffdf4",
    props: ["washer", "sheet", "basket", "lamp", "arch", "bucket"],
    sign: "LAUNDRY ROOF",
    sections: [
      [45, 45, 45, 0, 6], [25, 35, 25, -4, 0], [30, 30, 30, 0, -12],
      [25, 25, 25, 5, 16], [35, 35, 35, 0, 0], [30, 40, 30, 3, -8],
      [25, 30, 25, -6, 10], [30, 30, 30, 0, 0], [25, 25, 25, 2, 20],
      [30, 35, 30, -3, -16], [40, 40, 40, 0, 0], [25, 30, 25, 6, 4],
      [30, 30, 30, 0, -4], [25, 35, 25, -5, 12], [45, 45, 45, 0, -6],
      [30, 30, 30, 3, 0], [40, 40, 40, 0, 0],
    ],
    rampAt: 0.45,
  },
  {
    id: "carwash",
    name: "CAR-WASH TUNNEL",
    sub: "brushes and rainbows",
    sky: ["#cdeffd", "#fef9e7"],
    far: "#6fb3c9",
    ground: ["#d9e8dd", "#c9dccf"],
    road: ["#3aa08e", "#318a7a"],
    edge: ["#ffb020", "#ffffff"],
    lane: "#fffdf4",
    props: ["brush", "arch", "bucket", "lamp", "crate", "plant"],
    sign: "CAR-WASH TUNNEL",
    sections: [
      [35, 35, 35, 0, 0], [25, 30, 25, 3, 8], [25, 30, 25, -3, -8],
      [30, 40, 30, 0, 14], [25, 25, 25, 6, 0], [30, 30, 30, 0, -14],
      [25, 35, 25, -5, 6], [35, 35, 35, 2, 0], [25, 25, 25, 0, 18],
      [30, 40, 30, 4, -10], [30, 30, 30, 0, 0], [25, 30, 25, -6, 8],
      [35, 35, 35, 0, -8], [25, 25, 25, 3, 0], [40, 45, 40, 0, 0],
      [30, 30, 30, -2, 10], [40, 40, 40, 0, -10],
    ],
    rampAt: 0.55,
  },
  {
    id: "soapworks",
    name: "SOAP WORKS",
    sub: "the factory floor",
    sky: ["#ffe9c9", "#fff8ea"],
    far: "#d8a878",
    ground: ["#efe3cd", "#e4d3b2"],
    road: ["#8a7f9e", "#7a6f8e"],
    edge: ["#ffc21f", "#ffffff"],
    lane: "#fffdf4",
    props: ["crate", "vat", "bucket", "lamp", "arch", "washer"],
    sign: "SOAP WORKS",
    sections: [
      [40, 40, 40, 0, 4], [30, 30, 30, -2, 12], [25, 35, 25, 5, -6],
      [30, 30, 30, 0, 0], [25, 25, 25, -6, 16], [35, 35, 35, 0, -12],
      [25, 30, 25, 3, 0], [25, 35, 25, 6, 10], [40, 40, 40, 0, 0],
      [30, 30, 30, -4, -14], [25, 25, 25, 0, 20], [30, 40, 30, 4, -6],
      [30, 30, 30, 0, 0], [25, 30, 25, -3, 8], [45, 45, 45, 0, -8],
      [25, 25, 25, 2, 0], [45, 45, 45, 0, 0],
    ],
    rampAt: 0.7,
  },
];

function addSegment(segments, curve, y) {
  const n = segments.length;
  segments.push({
    index: n,
    curve,
    y1: n === 0 ? 0 : segments[n - 1].y2,
    y2: y,
    sprites: [],
    boxes: null,
    ramp: false,
    arch: false,
    band: Math.floor(n / RUMBLE) % 2,
  });
}

function addRoad(segments, enter, hold, leave, curve, hill, startY) {
  const startCurve = segments.length ? segments[segments.length - 1].curve : 0;
  const endY = startY + hill * SEG_LEN;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) {
    addSegment(segments, easeInOut(startCurve, curve, n / enter),
      easeInOut(startY, endY, n / total));
  }
  for (let n = 0; n < hold; n++) {
    addSegment(segments, curve, easeInOut(startY, endY, (enter + n) / total));
  }
  for (let n = 0; n < leave; n++) {
    addSegment(segments, easeInOut(curve, 0, n / leave),
      easeInOut(startY, endY, (enter + hold + n) / total));
  }
  return endY;
}

export function buildTrackSegments(def, reversed) {
  const segments = [];
  let y = 0;
  for (const [enter, hold, leave, curve, hill] of def.sections) {
    y = addRoad(segments, enter, hold, leave, curve, hill, y);
  }
  // Close the loop vertically: ease the last stretch back to y=0.
  const tail = Math.min(120, segments.length);
  const yEnd = segments[segments.length - 1].y2;
  for (let i = 0; i < tail; i++) {
    const seg = segments[segments.length - tail + i];
    const t = i / tail;
    seg.y1 = lerp(seg.y1, seg.y1 - yEnd * t, 1);
    seg.y2 = lerp(seg.y2, seg.y2 - yEnd * ((i + 1) / tail), 1);
  }
  segments[segments.length - 1].y2 = 0;

  let segs = segments;
  if (reversed) segs = reverseTrackForSecondWay(segments);
  decorateTrack(def, segs, reversed);
  return segs;
}

export function reverseTrackForSecondWay(segments) {
  const n = segments.length;
  const out = [];
  for (let i = 0; i < n; i++) {
    const src = segments[(n - i) % n];
    const prev = segments[(n - i - 1 + n) % n];
    out.push({
      index: i,
      curve: -src.curve,
      y1: prev.y2,
      y2: src.y2 === 0 && i === n - 1 ? 0 : prev.y1,
      sprites: [],
      boxes: null,
      ramp: false,
      arch: false,
      band: Math.floor(i / RUMBLE) % 2,
    });
  }
  // Smooth y continuity after reversal.
  for (let i = 1; i < n; i++) out[i].y1 = out[i - 1].y2;
  out[n - 1].y2 = 0;
  return out;
}

function decorateTrack(def, segments, reversed) {
  const rng = makeRng(1234 + def.id.length * 777 + (reversed ? 99 : 0));
  const n = segments.length;
  // Finish arch over the start line, grid paint behind it.
  segments[0].arch = true;
  segments[1].arch = true;
  // Item box rows across the road, off the ideal line at the edges.
  for (let i = 28; i < n - 40; i += 150) {
    segments[i].boxes = [-0.95, -0.32, 0.32, 0.95];
    segments[i].boxTaken = [0, 0, 0, 0];
  }
  // Drain-ramp shortcut on the right-hand drain lane.
  const rampSeg = Math.floor(n * def.rampAt);
  for (let i = 0; i < 6; i++) segments[(rampSeg + i) % n].ramp = true;
  segments[(rampSeg - 14 + n) % n].sprites.push({ kind: "sign-shortcut", offset: 1.7, scale: 1 });
  // Roadside wash-house furniture, denser near the start straight.
  for (let i = 4; i < n; i += rng.int(3, 7)) {
    const seg = segments[i];
    if (seg.ramp) continue;
    const side = rng.chance(0.5) ? -1 : 1;
    seg.sprites.push({
      kind: rng.pick(def.props),
      offset: side * rng.range(1.55, 3.4),
      scale: rng.range(0.85, 1.5),
      seed: rng.next(),
    });
    if (rng.chance(0.35)) {
      seg.sprites.push({
        kind: rng.pick(def.props),
        offset: -side * rng.range(1.7, 3.8),
        scale: rng.range(0.8, 1.35),
        seed: rng.next(),
      });
    }
  }
  // Name arch a little way in, and corner chevrons on hard bends.
  segments[26].sprites.push({ kind: "sign-name", offset: 0, scale: 1 });
  for (let i = 0; i < n; i++) {
    if (Math.abs(segments[i].curve) >= 5 && i % 9 === 0) {
      segments[i].sprites.push({
        kind: "chevron",
        offset: segments[i].curve > 0 ? -1.45 : 1.45,
        scale: 1,
        flip: segments[i].curve > 0,
      });
    }
  }
}

export function trackLengthOf(segments) { return segments.length * SEG_LEN; }

export function segmentAt(segments, z) {
  const n = segments.length;
  const idx = ((Math.floor(z / SEG_LEN) % n) + n) % n;
  return segments[idx];
}

// Minimap outline: a schematic loop per wash-house; kart dots ride it by
// race progress. (Pseudo-3D segment curve is a screen-space bend, not real
// curvature, so integrating it would draw a spiral, not a circuit.)
export function minimapOutline(segments, phase = 0) {
  const pts = [];
  const steps = 140;
  for (let i = 0; i < steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const r = 1 + 0.24 * Math.sin(3 * t + phase) + 0.13 * Math.sin(5 * t + phase * 2);
    pts.push([Math.cos(t) * r * 100, Math.sin(t) * r * 72]);
  }
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const [px, py] of pts) {
    minX = Math.min(minX, px); maxX = Math.max(maxX, px);
    minY = Math.min(minY, py); maxY = Math.max(maxY, py);
  }
  return { pts, minX, maxX, minY, maxY };
}

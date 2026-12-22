// SUDSLINE main loop: menu, cup flow, race rendering, pause, and the
// screenshot states (?shot=cover|grid|shortcut|finish&seed=1).

import { PLAYER_Z, VIEW_H, VIEW_W } from "./config.js";
import { createRace, updateRace, finishOrderAndCupPoints } from "./race-director.js";
import { FOUR_WASHHOUSE_TRACKS } from "./tracks-washhouses.js";
import { drawRoadAndRivals } from "./road-pseudo3d.js";
import { drawKartWithDriver, drawNameTag } from "./render-karts.js";
import {
  drawCupBoard, drawFinishReceipt, drawMenu, drawRaceHud,
} from "./render-hud.js";
import { makeInput } from "./input.js";
import { makeAudio } from "./audio.js";
import { SHOT_STAGERS, shotCupState } from "./shots.js";
import { makeRng } from "./random.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const input = makeInput(canvas);
const audio = makeAudio();
const params = new URLSearchParams(location.search);
const seed = Number(params.get("seed") || 1);

const menu = { track: 1, reversed: false, speedClass: 2, mouseSteer: false, cup: true };
let mode = "menu";
let race = null;
let cup = { active: false, raceIndex: 0, points: {} };
let paused = false;
let menuRects = null;
let cupPointsAwarded = false;
let lastCountdownBeep = 4;

function fitCanvas() {
  const scale = Math.min(innerWidth / VIEW_W, innerHeight / VIEW_H);
  canvas.style.width = Math.floor(VIEW_W * scale) + "px";
  canvas.style.height = Math.floor(VIEW_H * scale) + "px";
}
addEventListener("resize", fitCanvas);
fitCanvas();

function startRace(trackIndex, raceIndex) {
  const def = FOUR_WASHHOUSE_TRACKS[trackIndex % FOUR_WASHHOUSE_TRACKS.length];
  race = createRace(def, menu.reversed, menu.speedClass,
    makeRng(seed * 1000 + raceIndex * 77 + trackIndex));
  cup.raceIndex = raceIndex;
  cupPointsAwarded = false;
  lastCountdownBeep = 4;
  mode = "race";
  paused = false;
  audio.unlock();
}

function startFromMenu() {
  cup = { active: menu.cup, raceIndex: 0, points: {}, startTrack: menu.track };
  input.mouseSteer = menu.mouseSteer;
  startRace(menu.track, 0);
}

let lastAwardedRows = null;
function awardCupPointsOnce() {
  if (cupPointsAwarded || !race) return;
  cupPointsAwarded = true;
  lastAwardedRows = finishOrderAndCupPoints(race);
  for (const row of lastAwardedRows) {
    cup.points[row.kart.id] = (cup.points[row.kart.id] || 0) + row.points;
  }
}
function voidAwardedCupPoints() {
  if (!lastAwardedRows) return;
  for (const row of lastAwardedRows) {
    cup.points[row.kart.id] = (cup.points[row.kart.id] || 0) - row.points;
  }
  lastAwardedRows = null;
  cupPointsAwarded = false;
}

function handleEvents() {
  for (const event of race.events) {
    const mine = event.kart === 0;
    if (event.type === "drift-tier" && mine) audio.tier(event.tier);
    else if (event.type === "drift-boost" && mine) audio.boost();
    else if (event.type === "item-pickup" && mine) audio.pickup();
    else if (event.type === "item-ready" && mine) audio.itemReady();
    else if (event.type === "spin" && (mine || event.owner === 0)) audio.spin();
    else if (event.type === "splash" && mine) audio.splash();
    else if (event.type === "shortcut" && mine) audio.shortcut();
    else if (event.type === "slipstream" && mine) audio.slipstream();
    else if (event.type === "finish" && mine) audio.finish();
  }
}

function renderRace() {
  const player = race.karts[0];
  const cameraDist = player.dist - PLAYER_Z;
  drawRoadAndRivals(ctx, race, cameraDist, player.offset);
  // Hero player kart, big at the bottom of the frame.
  const bounce = Math.sin(race.now * 22) * Math.min(3, player.speed / 4000);
  const lift = race.now < player.airUntil ? 120 : 0;
  const heroW = 364;
  const heroX = VIEW_W / 2 - 24 + player.steerVisual * 42;
  const heroY = VIEW_H - 44 + bounce;
  drawKartWithDriver(ctx, player, heroX, heroY, heroW, race.now, { lift });
  drawNameTag(ctx, player, heroX, heroY - heroW * 0.76 - lift, 1.25);
  if (race.phase !== "results") drawRaceHud(ctx, race, { hideStandings: race.phase === "countdown" || params.get("shot") === "grid" });
  if (race.phase === "countdown" || params.get("shot") === "grid") {
    drawCupBoard(ctx, race, cup.active ? cup : { raceIndex: 0, points: {} },
      VIEW_W - 392, 292, 370);
  }
  if (race.phase === "results") {
    awardCupPointsOnce();
    drawFinishReceipt(ctx, race, cup);
  }
  if (paused) {
    ctx.fillStyle = "rgba(13,59,66,0.55)";
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = "#fffdf4";
    ctx.font = "900 72px 'Arial Black', Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("PAUSED", VIEW_W / 2, VIEW_H / 2 - 20);
    ctx.font = "800 24px Arial, sans-serif";
    ctx.fillText("P resume · R restart · ESC menu · N mute", VIEW_W / 2, VIEW_H / 2 + 36);
  }
}

function menuKeys() {
  const p = input.pressed;
  if (p.has("1")) menu.track = 0;
  if (p.has("2")) menu.track = 1;
  if (p.has("3")) menu.track = 2;
  if (p.has("4")) menu.track = 3;
  if (p.has("arrowleft") || p.has("arrowright")) menu.reversed = !menu.reversed;
  if (p.has("arrowup")) menu.speedClass = Math.min(2, menu.speedClass + 1);
  if (p.has("arrowdown")) menu.speedClass = Math.max(0, menu.speedClass - 1);
  if (p.has("m")) menu.mouseSteer = !menu.mouseSteer;
  if (p.has("c")) menu.cup = !menu.cup;
  if (p.has("enter") || p.has(" ")) { audio.unlock(); startFromMenu(); }
  if (input.clicked && menuRects) {
    const { clickX, clickY } = input;
    menuRects.trackCards.forEach((r, i) => {
      if (clickX >= r.x && clickX <= r.x + r.w && clickY >= r.y && clickY <= r.y + r.h) {
        menu.track = i; audio.click();
      }
    });
    menuRects.options.forEach((r, i) => {
      if (clickX >= r.x && clickX <= r.x + r.w && clickY >= r.y && clickY <= r.y + r.h) {
        if (i === 0) menu.reversed = !menu.reversed;
        if (i === 1) menu.speedClass = (menu.speedClass + 1) % 3;
        if (i === 2) menu.mouseSteer = !menu.mouseSteer;
        if (i === 3) menu.cup = !menu.cup;
        audio.click();
      }
    });
    const s = menuRects.start;
    if (clickX >= s.x && clickX <= s.x + s.w && clickY >= s.y && clickY <= s.y + s.h) {
      audio.unlock();
      startFromMenu();
    }
  }
}

function raceKeys() {
  const p = input.pressed;
  if (p.has("n")) audio.toggleMute();
  if (race.phase === "results") {
    if (p.has("enter")) {
      if (cup.active && cup.raceIndex < 3) {
        startRace(menu.track + cup.raceIndex + 1, cup.raceIndex + 1);
      } else {
        mode = "menu";
      }
    }
    if (p.has("r")) { voidAwardedCupPoints(); startRace(menu.track + cup.raceIndex, cup.raceIndex); }
    if (p.has("escape")) mode = "menu";
    return;
  }
  if (p.has("p")) paused = !paused;
  if (p.has("escape")) { if (paused) { paused = false; mode = "menu"; } else paused = true; }
  if (p.has("r")) startRace(menu.track + cup.raceIndex, cup.raceIndex);
}

// Screenshot mode: stage a real race state, render it, flag ready.
const shotName = params.get("shot");
if (shotName && SHOT_STAGERS[shotName]) {
  race = SHOT_STAGERS[shotName](seed);
  cup = shotCupState();
  mode = "race";
  renderRace();
  window.__shotReady = true;
  window.__race = race;
} else {
  let last = performance.now();
  let accumulator = 0;
  const STEP = 1 / 60;
  function frame(nowMs) {
    requestAnimationFrame(frame);
    let dt = Math.min(0.1, (nowMs - last) / 1000);
    last = nowMs;
    if (mode === "menu") {
      menuKeys();
      menuRects = drawMenu(ctx, menu, nowMs / 1000);
      audio.engineOff();
    } else if (mode === "race" && race) {
      raceKeys();
      if (!paused && race.phase !== "results") {
        accumulator += dt;
        const drive = input.driveInput();
        let first = true;
        while (accumulator >= STEP) {
          const stepInput = first ? drive : { ...drive, useItem: false };
          first = false;
          const before = race.phase;
          updateRace(race, stepInput, STEP);
          handleEvents();
          if (before === "countdown" && race.phase === "racing") audio.countdown(true);
          accumulator -= STEP;
        }
        if (race.phase === "countdown") {
          const beep = Math.ceil(race.countdown - 0.4);
          if (beep < lastCountdownBeep && beep >= 1) {
            lastCountdownBeep = beep;
            audio.countdown(false);
          }
        }
        const player = race.karts[0];
        audio.engine(player.speed / race.classTopSpeed, player.drifting);
      } else {
        audio.engineOff();
      }
      renderRace();
    }
    input.endFrame();
  }
  requestAnimationFrame(frame);
}

window.__game = {
  get mode() { return mode; },
  get race() { return race; },
  startFromMenu,
  menu,
};

// Synthesised sound: engine pitch follows speed, drift squeals, tiers ding,
// spins slide down, the finish gets a little horn. No audio files.

export function makeAudio() {
  let ctx = null, engine = null, engineGain = null, muted = false;
  function ensure() {
    if (ctx) return true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      engine = ctx.createOscillator();
      engine.type = "sawtooth";
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 900;
      engine.connect(filter).connect(engineGain).connect(ctx.destination);
      engine.start();
    } catch { return false; }
    return true;
  }
  function blip(freq, dur, type = "sine", gain = 0.16, slideTo = null) {
    if (muted || !ensure()) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }
  return {
    unlock() { if (ensure() && ctx.state === "suspended") ctx.resume(); },
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; },
    get muted() { return muted; },
    engine(speedRatio, drifting) {
      if (!ctx || muted) return;
      engine.frequency.value = 55 + speedRatio * 165 + (drifting ? 22 : 0);
      engineGain.gain.value = 0.028 + speedRatio * 0.03;
    },
    engineOff() { if (engineGain) engineGain.gain.value = 0; },
    tier(t) { blip([660, 880, 1320][t], 0.16, "sine", 0.18); },
    boost() { blip(320, 0.4, "sawtooth", 0.1, 980); },
    pickup() { blip(920, 0.12, "triangle", 0.16, 1380); },
    itemReady() { blip(1180, 0.14, "triangle", 0.16); },
    spin() { blip(720, 0.7, "sine", 0.2, 140); },
    splash() { blip(300, 0.35, "triangle", 0.18, 90); },
    shortcut() { blip(520, 0.5, "triangle", 0.16, 1240); },
    slipstream() { blip(440, 0.4, "sine", 0.14, 990); },
    countdown(final) { blip(final ? 1046 : 523, final ? 0.5 : 0.22, "square", 0.12); },
    finish() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.4, "triangle", 0.18), i * 140)); },
    click() { blip(700, 0.07, "triangle", 0.1); },
  };
}

// Keyboard + mouse. WASD/arrows drive, Space drifts (and lays the soap),
// E or click fires the item, mouse can steer if you switch it on.

export function makeInput(canvas) {
  const keys = new Set();
  const state = {
    keys,
    mouseX: 0.5, mouseSteer: false, clicked: false, clickX: 0, clickY: 0,
    pressed: new Set(),
  };
  window.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
    if (!keys.has(k)) state.pressed.add(k);
    keys.add(k);
  });
  window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
  canvas.addEventListener("mousemove", (e) => {
    const rect = canvas.getBoundingClientRect();
    state.mouseX = (e.clientX - rect.left) / rect.width;
    state.mouseY = (e.clientY - rect.top) / rect.height;
  });
  canvas.addEventListener("mousedown", (e) => {
    const rect = canvas.getBoundingClientRect();
    state.clicked = true;
    state.clickX = (e.clientX - rect.left) / rect.width * canvas.width;
    state.clickY = (e.clientY - rect.top) / rect.height * canvas.height;
  });

  state.driveInput = function driveInput() {
    let steer = 0;
    if (keys.has("a") || keys.has("arrowleft")) steer -= 1;
    if (keys.has("d") || keys.has("arrowright")) steer += 1;
    if (steer === 0 && state.mouseSteer) {
      steer = Math.max(-1, Math.min(1, (state.mouseX - 0.5) * 3.2));
      if (Math.abs(steer) < 0.12) steer = 0;
    }
    return {
      steer,
      throttle: keys.has("w") || keys.has("arrowup"),
      brake: keys.has("s") || keys.has("arrowdown"),
      drift: keys.has(" ") || keys.has("shift"),
      useItem: state.pressed.has("e") || state.clicked,
    };
  };
  state.endFrame = function endFrame() {
    state.pressed.clear();
    state.clicked = false;
  };
  return state;
}

// Golden Hour Cup — keyboard and mouse, read into one small input object the
// match steps from. WASD or arrows to move, J to pass, K to shoot, Shift to
// sprint, a click to pass toward a spot, P or Escape for tactics.

import { PITCH } from './config.js';

export function makeInput() {
  return {
    mx: 0, my: 0, // movement vector, -1..1
    pass: false, // edge-triggered: consumed by the match step
    shoot: false,
    sprint: false,
    click: false,
    clickX: 0, clickY: 0, // pitch coordinates of the last click
    keys: new Set(),
  };
}

const MOVE_KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

export function attachInput(input, canvas, hooks) {
  function recompute() {
    let mx = 0;
    let my = 0;
    for (const code of input.keys) {
      const v = MOVE_KEYS[code];
      if (v) {
        mx += v[0];
        my += v[1];
      }
    }
    input.mx = mx;
    input.my = my;
    input.sprint = input.keys.has('ShiftLeft') || input.keys.has('ShiftRight');
  }

  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyJ') input.pass = true;
    if (e.code === 'KeyK') input.shoot = true;
    if (e.code === 'KeyP' || e.code === 'Escape') hooks.onPause();
    if (e.code === 'Enter') hooks.onEnter();
    if (e.code === 'KeyM') hooks.onMute();
    if (MOVE_KEYS[e.code] || e.code === 'Space') e.preventDefault();
    input.keys.add(e.code);
    recompute();
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.code);
    recompute();
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    recompute();
  });

  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const cx = (e.clientX - rect.left) * scaleX;
    const cy = (e.clientY - rect.top) * scaleY;
    input.clickX = cx - PITCH.x;
    input.clickY = cy - PITCH.y;
    input.click = true;
  });
}

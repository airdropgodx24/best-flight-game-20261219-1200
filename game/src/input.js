// Emberline input: keyboard + mouse. Arrows / WASD fly, R/F throttle,
// SPACE drops water, C swaps chase/cockpit, P pauses, ENTER starts.
// Mouse steer: hold and drag — offset from press point banks/pitches.

export function makeInput(canvas, hooks) {
  const keys = new Set();
  const mouse = { down: false, x0: 0, y0: 0, x: 0, y: 0 };
  addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.key.toLowerCase());
    if (e.key === ' ') hooks.drop();
    if (e.key.toLowerCase() === 'c') hooks.camera();
    if (e.key.toLowerCase() === 'p') hooks.pause();
    if (e.key === 'Enter') hooks.start();
  });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  canvas.addEventListener('pointerdown', (e) => {
    mouse.down = true; mouse.x0 = mouse.x = e.clientX; mouse.y0 = mouse.y = e.clientY;
    hooks.gesture();
  });
  addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
  addEventListener('pointerup', () => { mouse.down = false; });
  canvas.addEventListener('dblclick', () => hooks.drop());

  return function readInput() {
    let bank = 0, pitch = 0, throttleDelta = 0;
    if (keys.has('arrowleft') || keys.has('a')) bank -= 1;
    if (keys.has('arrowright') || keys.has('d')) bank += 1;
    if (keys.has('arrowup') || keys.has('w')) pitch += 1;
    if (keys.has('arrowdown') || keys.has('s')) pitch -= 1;
    if (keys.has('r') || keys.has('shift')) throttleDelta += 1;
    if (keys.has('f') || keys.has('control')) throttleDelta -= 1;
    if (mouse.down) {
      bank += Math.max(-1, Math.min(1, (mouse.x - mouse.x0) / 190));
      pitch += Math.max(-1, Math.min(1, (mouse.y0 - mouse.y) / 170));
    }
    return {
      bank: Math.max(-1, Math.min(1, bank)),
      pitch: Math.max(-1, Math.min(1, pitch)),
      throttleDelta,
    };
  };
}

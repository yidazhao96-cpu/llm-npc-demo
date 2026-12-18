// 键盘输入（DOM 依赖）
export function createInput() {
  const held = new Set();
  const pressed = new Set();

  const map = {
    up: ['KeyW', 'ArrowUp'],
    down: ['KeyS', 'ArrowDown'],
    left: ['KeyA', 'ArrowLeft'],
    right: ['KeyD', 'ArrowRight'],
  };
  const dir = (name) => map[name].some((c) => held.has(c));

  window.addEventListener('keydown', (e) => {
    if (!held.has(e.code)) pressed.add(e.code);
    held.add(e.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
  });
  window.addEventListener('keyup', (e) => held.delete(e.code));
  window.addEventListener('blur', () => {
    held.clear();
    pressed.clear();
  });

  return {
    get up() { return dir('up'); },
    get down() { return dir('down'); },
    get left() { return dir('left'); },
    get right() { return dir('right'); },
    get run() { return held.has('ShiftLeft') || held.has('ShiftRight'); },
    wasPressed(code) { return pressed.has(code); },
    clearPressed() { pressed.clear(); },
  };
}

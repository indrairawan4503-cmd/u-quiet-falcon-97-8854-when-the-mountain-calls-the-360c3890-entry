// Keyboard turns: one keypress, one turn. Held keys do nothing — this is a
// turn-based climb, not a real-time dodge. One-shot presses (start, pause,
// torch, ration, use, wait) are queued as actions and taken once by the loop,
// so a press between two frames is never lost and never counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const MOVES = {
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  KeyK: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
  KeyJ: [0, 1],
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  KeyH: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
  KeyL: [1, 0],
};
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target) {
  let actions = 0;
  const queue = [];

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (MOVES[event.code] !== undefined) {
      const [dx, dy] = MOVES[event.code];
      queue.push({ type: 'move', dx, dy });
    } else if (event.code === 'KeyT') queue.push({ type: 'torch' });
    else if (event.code === 'KeyR') queue.push({ type: 'ration' });
    else if (event.code === 'KeyE') queue.push({ type: 'interact' });
    else if (event.code === 'Period' || event.code === 'NumpadDecimal') queue.push({ type: 'wait' });
    else if (CONFIRM.has(event.code)) actions |= ACTION_CONFIRM;
    else if (PAUSE.has(event.code)) actions |= ACTION_PAUSE;
    else return;
    event.preventDefault();
  });
  target.addEventListener('pointerdown', () => {
    actions |= ACTION_CONFIRM;
  });

  return {
    /** The queued turn actions since the last call, in order. */
    takeTurns() {
      const taken = queue.splice(0, queue.length);
      return taken;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}

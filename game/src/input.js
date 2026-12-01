// Keyboard and pointer input. Held keys steer the gardener; one-shot presses
// (start, end the day, pause, tool keys) are queued as bit flags and taken once
// by the loop, so a press between two frames is never lost and never counted
// twice. Pointer clicks act on whatever is under the cursor: a bed, a seed in
// the pouch, a tool in the belt, the sell button, or the end-day button.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_END_DAY = 4;
export const ACTION_CYCLE_SEED = 8;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const END_DAY = new Set(['KeyE']);
const CYCLE_SEED = new Set(['KeyQ']);
const TOOL_KEYS = { Digit1: 'cangkul', Digit2: 'benih', Digit3: 'siram', Digit4: 'panen' };

export function createInput(target) {
  let left = false;
  let right = false;
  let up = false;
  let down = false;
  let actions = 0;
  let toolKey = null;
  let click = null;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (END_DAY.has(event.code)) {
      if (!event.repeat) actions |= ACTION_END_DAY;
    } else if (CYCLE_SEED.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CYCLE_SEED;
    } else if (TOOL_KEYS[event.code]) {
      toolKey = TOOL_KEYS[event.code];
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    left = false; right = false; up = false; down = false;
  });
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    const scaleX = 1280 / rect.width;
    const scaleY = 720 / rect.height;
    click = { x: (event.clientX - rect.left) * scaleX, y: (event.clientY - rect.top) * scaleY };
  });

  return {
    /** Steering direction: -1, 0 or 1 on each axis. */
    direction() {
      return { x: (right ? 1 : 0) - (left ? 1 : 0), y: (down ? 1 : 0) - (up ? 1 : 0) };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The tool key pressed since the last call, if any. */
    takeToolKey() {
      const taken = toolKey;
      toolKey = null;
      return taken;
    },
    /** The pointer click since the last call, in 1280x720 field coordinates. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
  };
}

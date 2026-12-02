// Keyboard and pointer input. The world reads a plain state object: four held directions,
// a pointer position (in logical field coordinates) while the pointer is down or moving,
// and edge-triggered flags for confirm (start / restart) and pause.

export function createInput(canvas, toLogical) {
  const input = {
    left: false,
    right: false,
    up: false,
    down: false,
    pointerActive: false,
    pointerX: 0,
    pointerY: 0,
    confirmPressed: false,
    pausePressed: false,
  };

  const held = {
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
  };

  window.addEventListener('keydown', (event) => {
    const direction = held[event.code];
    if (direction) {
      input[direction] = true;
      event.preventDefault();
    } else if (event.code === 'Enter' || event.code === 'Space') {
      input.confirmPressed = true;
      event.preventDefault();
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      input.pausePressed = true;
    }
  });
  window.addEventListener('keyup', (event) => {
    const direction = held[event.code];
    if (direction) input[direction] = false;
  });
  window.addEventListener('blur', () => {
    input.left = input.right = input.up = input.down = false;
  });

  const setPointer = (event) => {
    const point = toLogical(event.clientX, event.clientY);
    input.pointerX = point.x;
    input.pointerY = point.y;
  };
  canvas.addEventListener('pointerdown', (event) => {
    input.pointerActive = true;
    input.confirmPressed = true;
    setPointer(event);
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (input.pointerActive) setPointer(event);
  });
  const release = () => { input.pointerActive = false; };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  /** Edge-triggered flags are consumed once a frame has read them. */
  input.endFrame = () => {
    input.confirmPressed = false;
    input.pausePressed = false;
  };
  return input;
}

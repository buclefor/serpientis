// Button handling that reacts to the finger itself. On a busy page iOS can drop the "click"
// it derives from a touch, which would leave a button looking dead.

const CLICK_GAP = 700; // milliseconds in which the click derived from a handled touch is ignored
let lastTap = -Infinity;

/** Calls `action(button)` when a button matching `selector` inside `container` is tapped. */
export function onTap(container, selector, action) {
  let pressed = null;

  const run = (button) => {
    lastTap = performance.now();
    action(button);
  };
  container.addEventListener('pointerdown', (event) => {
    const button = event.target.closest(selector);
    pressed = button && !button.disabled ? { button, id: event.pointerId } : null;
  });
  container.addEventListener('pointerup', (event) => {
    const { button, id } = pressed || {};
    pressed = null;
    if (!button || id !== event.pointerId) return;
    const box = button.getBoundingClientRect();
    const inside = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
    if (inside) run(button);
  });
  container.addEventListener('pointercancel', () => { pressed = null; });
  // Keyboards and VoiceOver only produce clicks.
  container.addEventListener('click', (event) => {
    const button = event.target.closest(selector);
    if (button && performance.now() - lastTap > CLICK_GAP) run(button);
  });
}

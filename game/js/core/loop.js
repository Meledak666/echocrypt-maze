// Fixed-timestep game loop: simulation advances in 1/120s slices whatever the
// display refresh rate is, rendering happens once per animation frame.

export function startLoop(update, render) {
  const STEP = 1 / 120;
  let last = performance.now();
  let accumulator = 0;
  let raf = 0;
  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25; // tab was asleep; do not fast-forward the run
    accumulator += dt;
    while (accumulator >= STEP) {
      update(STEP);
      accumulator -= STEP;
    }
    render(now / 1000);
  };
  raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(raf);
}

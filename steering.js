// Visual steering only. Angles start at 12 o'clock and increase to the driver's left.
const DrivingWheel = (() => {
  'use strict';
  const LOCK = 2.4, REST = 1.25, TRAVEL = 1.83;
  const clamp = x => Math.max(0, Math.min(1, x));
  const smooth = x => x * x * (3 - 2 * x);

  // Ease only the ends of the slide to avoid a burst of speed halfway through.
  function slide(x) {
    const k = .2;
    if (x < k) return x * x / (2 * k * (1 - k));
    if (x > 1 - k) return 1 - (1 - x) ** 2 / (2 * k * (1 - k));
    return (x - k / 2) / (1 - k);
  }

  function pose(hand, side, angle, motion) {
    const turn = Math.sign(angle), a = Math.abs(angle);
    // The rising hand repositions first. The other pulls the rim down until
    // the new grip is secure. Reversing follows the same path in reverse.
    const t = slide(clamp(side === turn ? (a - 1.27) / .99 : (a - .38) / .82));
    hand.angle = side * REST + angle - turn * TRAVEL * t;
    hand.lift = 4 * t * (1 - t) * motion;
  }

  function create() {
    const left = {angle: REST, lift: 0}, right = {angle: -REST, lift: 0};
    let motion = 0, reach = 0, hold = 0;
    return {
      angle: 0, left, right, gear: 0,
      shift() { hold = .58; },
      update(steer, dt) {
        if (!(dt > 0)) return;
        // Limit only the animation speed on abrupt full-lock reversals.
        const target = LOCK * Math.max(-1, Math.min(1, steer));
        const step = 8.4 * Math.min(dt, .05);
        const delta = Math.max(-step, Math.min(step, target - this.angle));
        this.angle += delta;
        // Close the fingers again if the driver stops partway through a slide.
        const moving = clamp(Math.abs(delta) / (dt * 2.5));
        motion = Math.max(motion - dt * 9, Math.min(moving, motion + dt * 15));
        const outbound = Math.min(hold, dt);
        hold -= outbound;
        reach = clamp(Math.min(1, reach + outbound / .18) - (dt - outbound) / .18);
        this.gear = smooth(reach);
        pose(left, 1, this.angle, motion * (1 - clamp(reach * 4)));
        pose(right, -1, this.angle, motion);
      }
    };
  }
  return {create};
})();

import {TAU} from './circuits.js';

// The fork and the main road use the same cross sections. At both ends
// the displacement and its derivative are zero, even in a banked turn.
export function makeShortcut(track) {
  const entry = TAU * .30, exit = TAU * .39;
  const offset = t => t <= 0 || t >= 1 ? 0 : -22 * Math.sin(Math.PI * t) ** 2;
  const section = (t, lane) => track.sample(entry + (exit-entry)*t, offset(t) + lane);
  return {
    entry, exit, offset,
    sample(t, lane = 0) {
      const p = section(t, lane);
      const a = section(t - .001, lane), b = section(t + .001, lane);
      p.yaw = Math.atan2(b.x-a.x, b.z-a.z);
      p.grade = (b.y-a.y) / Math.hypot(b.x-a.x, b.z-a.z);
      return p;
    }
  };
}

// Progress is unwrapped across laps. Offsets are relative to the main road.
export function forkProgress(distance, fork) {
  return (distance % TAU - fork.entry) / (fork.exit - fork.entry);
}

export function roadOffset(racer, fork) {
  return racer.shortcut ? fork.offset(forkProgress(racer.distance, fork)) : 0;
}

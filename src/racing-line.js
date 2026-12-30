import {TAU} from './circuits.js';
import {KART_LENGTH, KART_WIDTH, LANE_CENTERS} from './road.js';
import {roadOffset} from './shortcut.js';

// Evaluate nearby lanes at intervals, keeping the preferred line between
// decisions. Steering remains continuous and contact can displace any kart.
export function pickRacingLine(r, race, track, unitsPerSecond) {
  const scale = track.length / TAU;
  const sight = Math.max(40, unitsPerSecond * .85);
  const offset = roadOffset(r, race.secret);
  const obstacles = race.obstacles.filter(o => {
    const ahead = ((o.phase - r.distance) % TAU + TAU) % TAU * scale;
    return ahead > 0 && ahead < sight;
  });
  let best = r.targetLane, bestCost = Infinity;
  for (const lane of LANE_CENTERS) {
    let cost = .35 * Math.abs(r.lane-lane) + (lane === r.targetLane ? 0 : .7);
    for (const o of obstacles) {
      if (Math.abs(o.lane-lane) < o.width + KART_WIDTH/2) cost += 10;
    }
    for (const other of race.racers) {
      if (r.ghost || other.ghost || other === r || other.finished || other.ejected) continue;
      const delta = other.distance - r.distance;
      const gap = (delta - Math.round(delta / TAU)*TAU) * scale;
      if (gap < -18 || gap > sight) continue;
      const lateral = other.lane + roadOffset(other, race.secret) - offset;
      const inLane = Math.abs(lateral-lane) < KART_WIDTH;
      const crossing = (lateral-r.lane)*(lateral-lane) < 0;
      if (!inLane && !crossing) continue;
      if (Math.abs(gap) < KART_LENGTH+2) cost += 15;
      else if (inLane && gap > 0 && other.speed < r.speed+.05) {
        const catchUp = (r.speed-other.speed)*unitsPerSecond/Math.max(1,r.speed);
        if (gap < 12 + catchUp*.75) cost += 6;
      }
    }
    if (cost < bestCost) {
      bestCost = cost;
      best = lane;
    }
  }
  return best;
}

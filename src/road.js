// Dimensions in scene units. Include the wheel nuts and both bumpers.
export const KART_WIDTH = 2.5;
export const KART_LENGTH = 3.4;
export const ROAD_HALF = 8.4;
export const LANE_LIMIT = ROAD_HALF - KART_WIDTH / 2 - 0.3;
export const LANE_CENTERS = [-5.7, -1.9, 1.9, 5.7];

export function clampLane(lane) {
  return Math.max(-LANE_LIMIT, Math.min(LANE_LIMIT, lane));
}

// +lane points left in the chase camera. The player starts near the middle.
export function gridSlot(slot) {
  const row = Math.floor(slot / LANE_CENTERS.length);
  const column = [2, 1, 3, 0][slot % LANE_CENTERS.length];
  return {lane: LANE_CENTERS[column], offset: -3.4 - row * 5};
}

// Dimensions in scene units. Include the wheel nuts and both bumpers.
export const KART_WIDTH = 2.5;
export const KART_LENGTH = 3.4;
export const ROAD_HALF = 8.4;
export const LANE_LIMIT = ROAD_HALF - KART_WIDTH / 2 - 0.3;
export const LANE_CENTERS = [-5.7, -1.9, 1.9, 5.7];

export function clampLane(lane) {
  return Math.max(-LANE_LIMIT, Math.min(LANE_LIMIT, lane));
}

// The host deals the nine grid boxes once. Driver IDs never change.
export function drawGrid(count,random=Math.random) {
  const slots=Array.from({length:count},(_,i)=>i);
  for(let i=count-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [slots[i],slots[j]]=[slots[j],slots[i]];
  }
  return slots;
}
export function validGrid(slots,count){
  return Array.isArray(slots)&&slots.length===count&&new Set(slots).size===count&&
    slots.every(i=>Number.isInteger(i)&&i>=0&&i<count);
}
export function gridSlot(slot) {
  const row=Math.floor(slot/2);
  return {lane:slot%2===0?3.7:-3.7,offset:-4.5-row*9-(slot%2)*1.7};
}

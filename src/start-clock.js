export const shots=4,shotSeconds=4;
export const gridSeconds=7; // Four seconds for the starter, then 3, 2, 1.
export const raceLead=shots*shotSeconds+gridSeconds;
export const calls=['start-go','start-one','start-two','start-three','start-ready'];
export function startCue(left){
  return left>gridSeconds?null:calls[Math.min(4,Math.ceil(Math.max(0,left)))];
}
export function skipTour(state){
  if(!state.online&&!state.paused&&state.countdown>gridSeconds)state.countdown=gridSeconds;
}
import {KART_WIDTH, KART_LENGTH} from './road.js';

const HALF_W = KART_WIDTH / 2;
const HALF_L = KART_LENGTH / 2;
const REACH_SQ = KART_WIDTH ** 2 + KART_LENGTH ** 2;
const SKIN = .003;

function footprint(racer, pointAtRacer) {
  const p = pointAtRacer(racer);
  return {
    loop:p.loop, steep:Math.abs(p.grade)>.19,racer, x:p.x, y:p.y + racer.jumpY, z:p.z,
    sin:Math.sin(p.yaw+racer.heading), cos:Math.cos(p.yaw+racer.heading)
  };
}

// Project both chassis onto the lateral and forward axes of each kart.
// World coordinates also handle the lap seam and cars on separate branches.
function overlap(a, b, track) {
  if((a.loop||b.loop||a.steep||b.steep)&&!a.racer.free&&!b.racer.free&&!a.racer.shortcut&&!b.racer.shortcut){
    // Unroll the road for the footprint test on vertical and inverted sections.
    const delta=(b.racer.distance-a.racer.distance)/(Math.PI*2);
    const dz=(delta-Math.round(delta))*track.length;
    if(Math.abs(dz)>5)return null;
    const flat=(r,z)=>({x:r.lane,y:r.jumpY,z,cos:Math.cos(r.heading),sin:Math.sin(r.heading)});
    return overlap(flat(a.racer,0),flat(b.racer,dz),track);
  }
  const x = b.x-a.x, z = b.z-a.z;
  if (x*x+z*z >= REACH_SQ || Math.abs(a.y-b.y) >= 1.12) return null;
  const cos = Math.abs(a.cos*b.cos + a.sin*b.sin);
  const sin = Math.abs(a.sin*b.cos - a.cos*b.sin);
  const width = HALF_W*(1+cos) + HALF_L*sin;
  const length = HALF_L*(1+cos) + HALF_W*sin;
  const sideA = x*a.cos-z*a.sin, sideB = x*b.cos-z*b.sin;
  const alongA = x*a.sin+z*a.cos, alongB = x*b.sin+z*b.cos;
  const side = width - Math.max(Math.abs(sideA),Math.abs(sideB));
  const along = length - Math.max(Math.abs(alongA),Math.abs(alongB));
  if (side <= 0 || along <= 0) return null;
  return {side, along, sign:sideA+sideB >= 0 ? 1 : -1, aBehind:alongA+alongB >= 0};
}

function separateSides(a, b, sign, depth) {
  const amount = depth + SKIN;
  const share = (a.shield > 0) === (b.shield > 0) ? .5 : a.shield > 0 ? .15 : .85;
  a.lane-=sign*amount*share;
  b.lane+=sign*amount*(1-share);
  return true;
}

function bumpSides(a, b, sign) {
  const closing = Math.max(0,(a.steerSpeed-b.steerSpeed)*sign);
  const impulse = Math.min(7, 2.4 + closing*.4);
  for (const r of [a,b]) {
    if (r.shield > 0) continue;
    r.pushSpeed = (r === a ? -sign : sign)*impulse*(r.index===6?.55:1);
    r.speed *= .96;
  }
}

function bumpRear(rear, front, impact) {
  // The front kart receives momentum without jumping past track triggers.
  const transfer = front.shield > 0 ? 0 : impact*.55;
  const drop = rear.shield > 0 ? .45 : .65;
  front.speed += Math.min(transfer, Math.max(0, front.max+3-front.speed));
  rear.speed = Math.max(0, Math.min(front.speed, rear.speed-impact*drop));
}

// Resolve every unique pair, including AI vs AI. The per-pair timers only
// suppress repeated impact effects. Separation still runs on every step.
export function resolveKartContacts(racers, track, pointAtRacer, time, onContact) {
  const cars = racers.filter(r => !r.finished && !r.ejected)
    .map(r => footprint(r,pointAtRacer));
  for (let pass=0; pass<24; pass++) {
    let shifted = false;
    for (let i=0; i<cars.length; i++) {
      const a = cars[i].racer;
      if (a.ejected) continue;
      for (let j=i+1; j<cars.length; j++) {
        const b = cars[j].racer;
        if (b.ejected) continue;
        const hit = overlap(cars[i],cars[j],track);
        if (!hit) continue;
        const rear = hit.aBehind ? a : b, front = hit.aBehind ? b : a;
        const closing = Math.max(0, rear.speed-front.speed);
        const fresh = a.contactUntil[b.index] <= time;
        // If a landing or a merge leaves no room across the road, let
        // the trailing kart fall in line instead of pinning it in a pack.
        const wedged = pass >= 12 && hit.side > .06;
        let lateral = !wedged && hit.side < hit.along;
        if(a.free||b.free){
          // Lanes have no meaning during free flight. Resolve in world space.
          const dx=cars[i].x-cars[j].x,dz=cars[i].z-cars[j].z;
          const gap=Math.hypot(dx,dz),amount=(Math.min(hit.side,hit.along)+SKIN)/(a.free&&b.free?2:1);
          for(const r of [a,b])if(r.free){
            const push=r===a?amount:-amount;
            r.free.x+=push*(gap?dx/gap:1);
            r.free.z+=push*(gap?dz/gap:0);
          }
          if(fresh){
            a.contactUntil[b.index]=b.contactUntil[a.index]=time+.38;
            onContact(rear,front,lateral,closing);
          }
          cars[i]=footprint(a,pointAtRacer);cars[j]=footprint(b,pointAtRacer);
          continue;
        }
        if (lateral) lateral = separateSides(a,b,hit.sign,hit.side);
        if (!lateral) {
          rear.distance -= track.phaseForUnits(hit.along + SKIN);
          if (closing > 0) bumpRear(rear, front, closing);
        } else if (fresh) {
          bumpSides(a,b,hit.sign);
        }
        if (fresh) {
          a.contactUntil[b.index] = b.contactUntil[a.index] = time + .38;
          onContact(rear,front,lateral,closing);
        }
        cars[i] = footprint(a,pointAtRacer);
        cars[j] = footprint(b,pointAtRacer);
        shifted = true;
        if (a.ejected) break;
      }
    }
    if (!shifted) break;
  }
}

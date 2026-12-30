import {canTarget} from './knockout.js';
import {impulse} from './impacts.js';
import {KART_WIDTH, KART_LENGTH} from './road.js';

const HALF_W = KART_WIDTH / 2;
const HALF_L = KART_LENGTH / 2;
const REACH_SQ = KART_WIDTH ** 2 + KART_LENGTH ** 2;
const SKIN = .003;

function footprint(racer, pointAtRacer) {
  const p = pointAtRacer(racer);
  return {
    yaw:p.yaw,loop:p.loop, steep:Math.abs(p.grade)>.19,racer, x:p.x, y:p.y + racer.jumpY, z:p.z,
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
  // Opposing noses cancel when averaging the two forward axes.
  if(a.cos*b.cos+a.sin*b.sin<-.55){
    const yaw=a.yaw??0;
    const lateral=x*Math.cos(yaw)-z*Math.sin(yaw);
    return {side,along,sign:lateral>=0?1:-1,aBehind:x*Math.sin(yaw)+z*Math.cos(yaw)>=0};
  }
  return {side, along, sign:sideA+sideB >= 0 ? 1 : -1, aBehind:alongA+alongB >= 0};
}

function separateSides(a, b, sign, depth) {
  const amount = depth + SKIN;
  const {share}=impulse(a,b,0);
  a.lane-=sign*amount*share;
  b.lane+=sign*amount*(1-share);
  return true;
}

function bumpSides(a, b, sign) {
  const closing = Math.max(0,(a.steerSpeed-b.steerSpeed)*sign);
  const {loss,gain}=impulse(a,b,closing);
  a.pushSpeed-=sign*Math.min(19,loss);
  b.pushSpeed+=sign*Math.min(19,gain);
}

function bumpRear(rear,front,closing){
  // Project the impulse back onto each driver's forward direction.
  const dirA=Math.sign(Math.cos(rear.heading)),dirB=Math.sign(Math.cos(front.heading));
  const {loss,gain}=impulse(rear,front,closing*10);
  rear.speed=Math.max(0,rear.speed-dirA*loss/10);
  front.speed=Math.min(Math.max(front.speed,front.max+3),Math.max(0,front.speed+dirB*gain/10));
}

// Resolve every unique pair, including AI vs AI. The per-pair timers only
// suppress repeated impact effects. Separation still runs on every step.
export function resolveKartContacts(racers, track, pointAtRacer, time, onContact) {
  const cars = racers.filter(canTarget)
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
        const closing = Math.max(0, rear.speed*Math.cos(rear.heading)-front.speed*Math.cos(front.heading));
        const fresh = a.contactUntil[b.index] <= time;
        // If a landing or a merge leaves no room across the road, let
        // the trailing kart fall in line instead of pinning it in a pack.
        const wedged = pass >= 12 && hit.side > .06;
        let lateral = !wedged && hit.side < hit.along;
        if(a.free||b.free){
          // Lanes have no meaning during free flight. Resolve in world space.
          const dx=cars[i].x-cars[j].x,dz=cars[i].z-cars[j].z;
          const gap=Math.hypot(dx,dz),amount=Math.min(hit.side,hit.along)+SKIN;
          const share=a.free&&b.free?impulse(a,b,0).share:a.free?1:0;
          for(const r of [a,b])if(r.free){
            const push=r===a?amount*share:-amount*(1-share);
            r.free.x+=push*(gap?dx/gap:1);
            r.free.z+=push*(gap?dz/gap:0);
          }
          if(fresh){
            if(lateral)bumpSides(a,b,hit.sign);
            else bumpRear(rear,front,closing);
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

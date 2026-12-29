import {Vector2} from 'three';

function signedArea(vertices){
  return vertices.reduce((sum,p,i)=>sum+p.cross(vertices[(i+1)%vertices.length]),0)/2;
}

export function interiorAngles(vertices){
  const direction=Math.sign(signedArea(vertices));
  return vertices.map((p,i)=>{
    const incoming=p.clone().sub(vertices[(i+vertices.length-1)%vertices.length]);
    const outgoing=vertices[(i+1)%vertices.length].clone().sub(p);
    return 180-direction*Math.atan2(incoming.cross(outgoing),incoming.dot(outgoing))*180/Math.PI;
  });
}

// A self-avoiding orthogonal walk, including intermediate cells of long
// edges. The last two steps have to close the loop on both axes.
function walk(count,random){
  const points=[new Vector2()],used=new Set(['0,0']);
  let budget=600;
  function extend(i){
    if(--budget<0)return false;
    const start=points[i],axis=i%2?'y':'x';
    const steps=i===0?[2]:i>=count-2?[-start[axis]]:[-2,-1,1,2];
    for(let j=steps.length-1;j>0;j--){
      const k=Math.floor(random()*(j+1));[steps[j],steps[k]]=[steps[k],steps[j]];
    }
    for(const step of steps){
      if(step===0||Math.abs(step)>2)continue;
      const end=start.clone();end[axis]+=step;
      if(Math.abs(end[axis])>2*Math.floor((count-i-1)/2))continue;
      const middle=start.clone().lerp(end,.5);
      const key=end.x+','+end.y,half=middle.x+','+middle.y;
      if(used.has(half)||i!==count-1&&used.has(key))continue;
      if(i===count-1)return true;
      points.push(end);used.add(key);used.add(half);
      if(extend(i+1))return true;
      points.pop();used.delete(key);used.delete(half);
    }
    return false;
  }
  if(!extend(0)||Math.abs(signedArea(points))<count*.81)return;
  if(signedArea(points)<0)points.reverse();
  return points;
}

// Preserve closure after varying edge lengths by apportioning the residual
// to the edges on each axis. Leave room for the angled corners below.
function stretch(points,random){
  const steps=points.map((p,i)=>points[(i+1)%points.length].clone().sub(p));
  for(const axis of ['x','y']){
    const active=steps.filter(s=>s[axis]!==0);
    for(const s of active){
      const v=s[axis];
      s[axis]=Math.sign(v)*((Math.abs(v)===1?6.05:8.95)+(random()-.5)*.45);
    }
    const delta=active.reduce((sum,s)=>sum+s[axis],0)/active.length;
    for(const s of active)s[axis]-=delta;
  }
  const p=new Vector2();
  return steps.map(step=>{const start=p.clone();p.add(step);return start});
}

function tilt(vertices,target,random){
  const n=vertices.length,indices=vertices.map((_,i)=>i),changed=new Set();
  for(let i=n-1;i>0;i--){
    const j=Math.floor(random()*(i+1));[indices[j],indices[i]]=[indices[i],indices[j]];
  }
  for(const i of indices){
    if(changed.size===target)break;
    const prev=(i+n-1)%n,next=(i+1)%n;
    if(changed.has(prev)||changed.has(next))continue;
    const p=vertices[i],a=vertices[prev],b=vertices[next];
    if(p.clone().sub(a).cross(b.clone().sub(p))<=0)continue;
    const amount=Math.min(p.distanceTo(a)-5.15,.58+random()*.8);
    if(amount<.46||Math.hypot(amount,p.distanceTo(b))>=9.98)continue;
    p.addScaledVector(a.clone().sub(p).normalize(),amount);
    changed.add(i);
  }
}

function distSq(point,a,b){
  const u=b.clone().sub(a);
  const t=Math.max(0,Math.min(1,point.clone().sub(a).dot(u)/u.lengthSq()));
  return u.multiplyScalar(t).add(a).distanceToSquared(point);
}

function clear(vertices){
  const n=vertices.length;
  for(let i=0;i<n;i++){
    const a=vertices[i],b=vertices[(i+1)%n],edge=b.clone().sub(a);
    if(edge.length()<5.01||edge.length()>9.99)return false;
    for(let j=i+2;j<n;j++){
      if(i===0&&j===n-1)continue;
      const c=vertices[j],d=vertices[(j+1)%n],other=d.clone().sub(c);
      if(edge.cross(c.clone().sub(a))*edge.cross(d.clone().sub(a))<=0&&
         other.cross(a.clone().sub(c))*other.cross(b.clone().sub(c))<=0)return false;
      if(Math.min(distSq(a,c,d),distSq(b,c,d),distSq(c,a,b),distSq(d,a,b))<3.3**2)return false;
    }
  }
  return true;
}

export function generateTechnicalPolygon(random,obtuse){
  for(let trial=0;trial<400;trial++){
    const points=walk(28+2*Math.floor(random()*6),random);
    if(!points)continue;
    const vertices=stretch(points,random);
    tilt(vertices,obtuse,random);
    if(!clear(vertices))continue;
    const count=interiorAngles(vertices).filter(a=>a>90.00001&&a<179.99999).length;
    if(count!==obtuse)continue;
    const center=vertices.reduce((sum,p)=>sum.add(p),new Vector2()).divideScalar(vertices.length);
    return vertices.map(p=>p.sub(center));
  }
  throw new Error('Não foi possível gerar circuito com '+obtuse+' ângulos obtusos.');
}

// Replace each turn with a tangent circular arc. At most 47% of either
// incident edge is trimmed, so adjacent turns can never overlap.
export function roundTechnicalPolygon(vertices,unitsPerCm,phases,theme){
  const origin=new Vector2(),tau=Math.PI*2;
  const map=vertices.map(p=>p.clone().multiplyScalar(unitsPerCm));
  const corners=map.map((p,i)=>{
    const incoming=p.clone().sub(map[(i+map.length-1)%map.length]);
    const outgoing=map[(i+1)%map.length].clone().sub(p);
    const turn=Math.atan2(incoming.cross(outgoing),incoming.dot(outgoing));
    const tangent=Math.tan(Math.abs(turn)/2);
    const radius=Math.min(70,.47*Math.min(incoming.length(),outgoing.length())/tangent);
    const trim=radius*tangent;
    incoming.normalize();outgoing.normalize();
    const start=p.clone().addScaledVector(incoming,-trim);
    const end=p.clone().addScaledVector(outgoing,trim);
    const center=start.clone().addScaledVector(new Vector2(-incoming.y,incoming.x),Math.sign(turn)*radius);
    return {start,end,center,incoming,outgoing,turn,radius};
  });
  const sections=[];
  let perimeter=0;
  for(const [i,c] of corners.entries()){
    const arcLength=Math.abs(c.turn)*c.radius;
    sections.push({start:perimeter,length:arcLength,arc:c});
    perimeter+=arcLength;
    const lineLength=c.end.distanceTo(corners[(i+1)%corners.length].start);
    sections.push({start:perimeter,length:lineLength,point:c.end,direction:c.outgoing});
    perimeter+=lineLength;
  }
  // Keep the grid on a straight and put the wide split on an outward
  // bend where the innermost lane cannot double back on itself.
  const at=s=>sections.findLast(segment=>segment.start<=s);
  let start=0,best=-Infinity;
  for(const line of sections){
    if(line.arc||line.length<38)continue;
    const candidate=line.start+line.length*.58;
    let tightest=Infinity;
    for(let i=0;i<=100;i++){
      const t=i/100;
      const {arc}=at((candidate+perimeter*(.30+.09*t))%perimeter);
      if(arc?.turn>0)tightest=Math.min(tightest,arc.radius-22*Math.sin(Math.PI*t)**2);
    }
    const score=Math.min(58,tightest)+line.length*.04;
    if(score>best){best=score;start=candidate}
  }
  const strength=({mountain:3,sky:2.4,sea:.48,lava:.7,earth:1.7})[theme]??1.4;
  const frequencies=[2,4,7],heights=[6,3.4,1.3],count=3072;
  function elevation(u){
    let y=8,grade=0;
    for(let i=0;i<3;i++){
      const f=frequencies[i]*tau,wave=f*u+phases[i];
      y+=strength*heights[i]*Math.sin(wave);
      grade+=strength*heights[i]*f*Math.cos(wave)/perimeter;
    }
    return {y,grade};
  }
  // Integrate the vertical profile and resample uniformly by 3-D distance.
  const cumulative=[0],ds=perimeter/count;
  for(let i=0;i<count;i++){
    const {grade}=elevation((i+.5)/count);
    cumulative.push(cumulative[i]+Math.hypot(1,grade)*ds);
  }
  const length=cumulative[count],samples=[];
  let j=0;
  for(let i=0;i<count;i++){
    const d=length*i/count;
    while(cumulative[j+1]<d)j++;
    const u=(j+(d-cumulative[j])/(cumulative[j+1]-cumulative[j]))/count;
    const along=(start+u*perimeter)%perimeter,section=at(along),s=along-section.start;
    const {arc}=section;
    let p,dir;
    if(arc){
      const sign=Math.sign(arc.turn);
      dir=arc.incoming.clone().rotateAround(origin,sign*s/arc.radius);
      p=arc.center.clone().addScaledVector(new Vector2(dir.y,-dir.x),sign*arc.radius);
    }else{
      dir=section.direction;p=section.point.clone().addScaledVector(dir,s);
    }
    samples.push({x:p.x,z:p.y,dx:dir.x,dz:dir.y,...elevation(u),bank:.048*Math.sin(tau*u*5+phases[1])});
  }
  return {length,samples,minRadius:Math.min(...corners.map(c=>c.radius))};
}

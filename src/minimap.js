import {airTarget} from './air-crossing.js';
import {TAU} from './circuits.js';
import {ROAD_HALF} from './road.js';

// The positive lane axis points to the driver's left. Use a common 200-unit
// dial for projection, clipping and drawing at any CSS size or pixel density.
const radius=100, ahead=14;
// At the top of a vertical loop the kart is upside down. Its horizontal
// tangent is then reversed, even though the base road's yaw is unchanged.
function bearing(track,position,phase){
  if(!position.loop)return position.yaw;
  const delta=track.phaseForUnits(.5);
  const a=track.sample(phase-delta),b=track.sample(phase+delta);
  return Math.atan2(b.x-a.x,b.z-a.z);
}
export function mapView(track,road,player) {
  const {x,z}=player.group.position;
  const yaw=bearing(track,road,player.distance);
  const scale=radius/(68+Math.min(10,player.speed)*9);
  const c=Math.cos(yaw),s=Math.sin(yaw);
  return {x,z,yaw,scale,project(point){
    const dx=point.x-x,dz=point.z-z;
    const u=(-c*dx+s*dz)*scale,v=ahead-(s*dx+c*dz)*scale;
    return {x:u,y:v,visible:u*u+v*v<radius*radius};
  }};
}

export function nearbyRacers(view,player,racers){
  const markers=[];
  for(const r of racers){
    if(r===player||r.finished)continue;
    const point=view.project(r.group.position);
    if(point.visible)markers.push({...point,index:r.index,color:r.color});
  }
  return markers;
}

// Sample the actual road once, including the deformed approach to vertical
// loops. Bounds keep the redraw local even on tracks several kilometres long.
function sampleRoute(length,sample){
  const n=Math.ceil(length/3),chunks=[];
  for(let i=0;i<n;i+=24){
    const path=new Path2D();
    let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
    for(let j=i;j<=Math.min(i+24,n);j++){
      const {x,z}=sample(j/n);
      if(j===i)path.moveTo(x,z);else path.lineTo(x,z);
      left=Math.min(left,x);right=Math.max(right,x);
      top=Math.min(top,z);bottom=Math.max(bottom,z);
    }
    chunks.push({left,right,top,bottom,path});
  }
  return chunks;
}
function section(chunks,v){
  const r=(radius+ahead)/v.scale+ROAD_HALF+2;
  const path=new Path2D();
  for(const c of chunks){
    if(c.left<=v.x+r&&c.right>=v.x-r&&c.top<=v.z+r&&c.bottom>=v.z-r)path.addPath(c.path);
  }
  return path;
}
const maps=new WeakMap();
export function createMinimap(canvas,track,fork){
  if(!maps.has(track)){
    maps.set(track,{
      road:sampleRoute(track.length,t=>track.sample(t*TAU)),
      branch:sampleRoute(track.length*(fork.exit-fork.entry)/TAU,t=>fork.sample(t)),
      finish:track.sample(0)
    });
  }
  const route=maps.get(track),ctx=canvas.getContext('2d');
  const density=canvas.width/(radius*2);
  const arrow=new Path2D('M0 -12 L9 9 L0 5 L-9 9 Z');
  const tip=new Path2D('M-3 2 L0 -1 L3 2');
  const stroke=(path,color,width)=>{
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke(path);
  };
  const dot=(x,y,r,color)=>{
    ctx.beginPath();ctx.arc(x,y,r,0,TAU);
    ctx.fillStyle=color;ctx.fill();
  };
  let markers=[];
  function draw(player,racers,road,gate,time=0){
    const v=mapView(track,road,player);
    ctx.setTransform(density,0,0,density,canvas.width/2,canvas.height/2);
    ctx.clearRect(-radius,-radius,radius*2,radius*2);
    ctx.lineJoin='round';ctx.lineCap='round';
    ctx.save();
    ctx.translate(0,ahead);
    ctx.rotate(v.yaw);
    ctx.scale(-v.scale,-v.scale);
    ctx.translate(-v.x,-v.z);
    const main=section(route.road,v),branch=section(route.branch,v);
    for(const path of [main,branch])stroke(path,'#95bcd5',(ROAD_HALF*2)+2.4/v.scale);
    for(const path of [main,branch])stroke(path,'#284862',ROAD_HALF*2);
    stroke(main,'#152f49',ROAD_HALF*1.64);
    ctx.setLineDash([3/v.scale,5/v.scale]);
    stroke(branch,'#67efff',2.2/v.scale);
    ctx.setLineDash([]);
    // The gold line follows the player's current branch and wraps at the seam.
    const guidance=new Path2D();
    for(let i=-5;i<=34;i++){
      const phase=player.distance+track.phaseForUnits(i*4/v.scale);
      const t=(phase%TAU-fork.entry)/(fork.exit-fork.entry);
      const p=player.shortcut&&t>=0&&t<=1?fork.sample(t):track.sample(phase);
      if(i===-5)guidance.moveTo(p.x,p.z);else guidance.lineTo(p.x,p.z);
      if(i===10||i===20){
        ctx.save();ctx.translate(p.x,p.z);ctx.rotate(-bearing(track,p,phase));
        ctx.scale(-1/v.scale,-1/v.scale);stroke(tip,'#ffefb2',2.8);ctx.restore();
      }
    }
    if(!player.free)stroke(guidance,'#ffcd5940',6/v.scale);
    if(!player.free)stroke(guidance,'#ffdc82',1.9/v.scale);
    for(const gap of track.crossings||[]){
      const air=new Path2D();
      for(let d=gap.start;d<gap.end;d+=2){
        const p=track.sample(track.phaseForUnits(d));
        if(d===gap.start)air.moveTo(p.x,p.z);else air.lineTo(p.x,p.z);
      }
      stroke(air,'#060d20',ROAD_HALF*2);
      ctx.setLineDash([4/v.scale,3/v.scale]);stroke(air,'#51f7ff',3/v.scale);ctx.setLineDash([]);
    }
    const f=route.finish;
    if(v.project(f).visible){
      ctx.translate(f.x,f.z);ctx.rotate(-f.yaw);
      const d=ROAD_HALF/4;
      for(let i=-4;i<4;i++)for(let j=0;j<2;j++){
        ctx.fillStyle=(i+j)%2?'#fff9dd':'#071120';ctx.fillRect(i*d,j*d,d+.12,d+.12);
      }
    }
    ctx.restore();
    for(const route of track.crossings||[]){
      for(const ring of route.rings){
        const mark=v.project(airTarget(ring,time));
        if(mark.visible)dot(mark.x,mark.y,3.6,ring.moving?'#ffba28':'#26eeff');
      }
      if(player.free&&route.gate+1===player.nextGate&&Math.hypot(player.free.x-route.exit.x,player.free.z-route.exit.z)<70){
        gate={...route.exit,landing:true};
      }
    }
    if(gate){
      const q=v.project(gate),d=Math.hypot(q.x,q.y),k=Math.min(1,84/(d||1));
      ctx.save();ctx.translate(q.x*k,q.y*k);
      const color=player.missed?'#ff7348':'#49eeff';
      if(k<1){
        ctx.rotate(Math.atan2(q.x,-q.y));
        ctx.fillStyle=color;stroke(arrow,'#071426',4);ctx.fill(arrow);
      }else{
        dot(0,0,10,'#041533');dot(0,0,8,color);
        ctx.fillStyle='#071426';ctx.textAlign='center';ctx.font='bold 13px sans-serif';
        ctx.fillText(gate.phase===TAU?'F':gate.landing?'↓':gate.air?'✈':String(gate.index+1),0,4);
      }
      ctx.restore();
    }
    markers=nearbyRacers(v,player,racers);
    for(const m of markers){
      dot(m.x,m.y,5.9,'#051120');
      dot(m.x,m.y,4.8,'#fff5d5');
      dot(m.x,m.y,3.85,m.color);
    }
    ctx.save();ctx.translate(0,ahead);ctx.rotate(-player.heading);
    stroke(arrow,'#340f1f',4.5);
    stroke(arrow,'#fff8e2',2.2);
    ctx.fillStyle='#ff4455';ctx.fill(arrow);
    ctx.fillStyle='#ff9d86';ctx.beginPath();ctx.moveTo(0,-11);ctx.lineTo(0,4);ctx.lineTo(-7,7);ctx.fill();
    ctx.restore();
  }
  return {draw,markers:()=>markers};
}

const TAU=2*Math.PI;
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
const hills=(u,start,top,edge,end,height)=>height*(smooth((u-start)/(top-start))-smooth((u-edge)/(end-edge)));
const roller=new Map([[3,1],[7,1],[10,1],[11,2],[14,1],[16,1],[17,2],[18,2],[19,3],[21,1],[27,2],[31,1]]);
const features={
  0:'Passo de gelo',1:'Vale alpino',2:'Descida glacial',3:'Loop polar',
  6:'Túnel do lago',7:'Loop da cascata',10:'Loop vulcânico',11:'Loop duplo',
  14:'Loop do cânion',15:'Mergulho no deserto',
  16:'Órbita baixa',17:'Loop duplo no espaço',18:'Loop duplo no céu',19:'Três loops',
  20:'Recife submerso',21:'Loop submarino',22:'Túnel de vidro',23:'Dois mergulhos',
  26:'Colinas de terra',27:'Loop duplo de barro',28:'Descida vertical',29:'Dois precipícios',30:'Queda livre',31:'Pico e loop'
};
function elevation(i,u){
  if(i===6||i===22||i===23)return hills(u,.078,.121,.21,.255,-40)+(i===23?hills(u,.55,.60,.78,.823,-54):0);
  if(i===2||i===15||i>=28){
    const k=i===30?128:i===2?75:96;
    return hills(u,.008,.105,.115,.144,k)+hills(u,.217,.45,.516,.552,k*.78)
      +(i===29||i===30?hills(u,.59,.76,.80,.824,k):0);
  }
  if(i===18||i===19||i===26)return hills(u,.257,.303,.318,.366,46)+hills(u,.349,.388,.4,.44,37);
  return 0;
}
export function shapeCircuit(track){
  const i=track.index,base=track.length,raw=track.sample;
  const space=i===16||i===17,deep=i===20||i===21;
  track.biome=space?'space':deep?'deep':track.theme;
  track.feature=features[i];
  const samples=track.samples,n=samples.length;
  for(let j=0;j<n;j++)samples[j].y+=elevation(i,j/n);
  const loops=track.loops=[],pads=track.pads=[];
  let extra=0;
  const count=roller.get(i)||0;
  const windows=count===3?[[.05,.12],[.46,.56],[.705,.83]]:count===2?[[.055,.135],[.55,.78]]:i===31?[[.64,.8]]:[[.05,.156]];
  for(let k=0;k<count;k++){
    // Fit the helix into a straight section, away from the split and the grid.
    const [from,to]=windows[k];
    let cost=Infinity,at=0;
    for(let j=Math.ceil(n*from);j<n*to;j++){
      const d=j*base/n,p=raw(d*TAU/base);
      let score=0;
      for(const delta of [-61,-55,-48,-40,-25,-10,15,30,60]){
        const a=raw((d+delta)*TAU/base);
        score+=(delta<0?8:.24)*(1-Math.cos(a.yaw-p.yaw))+Math.abs(a.grade)*.003;
      }
      if(score<cost){cost=score;at=d}
    }
    const radius=32+((i*5+k*13)%15),span=radius*TAU;
    const center=raw(at/base*TAU);
    loops.push({at,center,radius,start:at+extra,end:at+extra+span,span});
    extra+=span;
    for(let j=0;j<n;j++){
      const p=samples[j],s=Math.abs(j*base/n-at);
      const amount=smooth((80-s)/55);
      p.y+=(center.y-p.y)*amount;
      p.bank*=1-amount;
    }
  }
  for(let j=0;j<n;j++){
    const a=samples[(j+n-1)%n],b=samples[(j+1)%n];
    samples[j].grade=(b.y-a.y)*n/(2*base);
  }
  track.length=base+extra;
  track.lengthMeters=Math.round(track.length*3);
  const phase=track.phaseForUnits=d=>d*TAU/track.length;
  for(const loop of loops){
    loop.entry=phase(loop.start);loop.exit=phase(loop.end);
    for(const gap of [51,18])pads.push(phase(loop.start-gap));
  }
  track.tubes=[22,23].includes(i)?[[.077,.256]]:[];
  track.dives=i===6?[[.077,.256,-7]]:i===23?[[.55,.825,-5]]:[];
  if(!loops.length)return;
  // One full turn with 24 units between entry and exit lanes. A smooth
  // lateral sweep keeps both limbs of the loop clear at the crossing.
  track.sample=function(progress,lane=0){
    const d=((progress/TAU%1)+1)%1*track.length;
    let removed=0;
    for(const l of loops){
      if(d<l.start-125)break;
      if(d>l.end+125){removed+=l.span;continue}
      const {center:c,radius:r}=l;
      if(d>=l.start&&d<=l.end){
        const t=(d-l.start)/l.span,pitch=TAU*t;
        const z=r*Math.sin(pitch),x=lane+24*(smooth(t)-.5);
        return {x:c.x+Math.sin(c.yaw)*z+Math.cos(c.yaw)*x,
          y:c.y+r*(1-Math.cos(pitch)),z:c.z+Math.cos(c.yaw)*z-Math.sin(c.yaw)*x,
          yaw:c.yaw,grade:0,pitch,bank:0,loop:l};
      }
      const ahead=d<l.start,gap=ahead?l.start-d:d-l.end;
      const reach=ahead?65:88,a=Math.max(0,Math.min(1,(125-gap)/reach));
      const p=raw((d-removed-(ahead?0:l.span))*TAU/base,(ahead?-12:12)*smooth(a));
      p.yaw-=Math.atan(72*a*(1-a)/reach);
      p.x+=lane*Math.cos(p.yaw);p.z-=lane*Math.sin(p.yaw);p.y+=lane*p.bank;
      return p;
    }
    return raw((d-removed)*TAU/base,lane);
  };
  // Terrain must follow the displaced approach lanes, not fill the loop.
  track.samples=Array.from({length:n},(_,j)=>track.sample(j*TAU/n)).filter(p=>!p.loop);
}
export function safePhases(track,values){
  if(!track.loops.length)return values;
  const ranges=[[.018,.278],[.417,.961]];
  for(const l of track.loops){
    const a=(l.start-93)/track.length,b=(l.end+65)/track.length;
    for(let j=ranges.length-1;j>=0;j--){
      const [lo,hi]=ranges[j];
      if(hi<=a||lo>=b)continue;
      ranges.splice(j,1,...[[lo,a],[b,hi]].filter(([x,y])=>y>x));
    }
  }
  const total=ranges.reduce((s,[a,b])=>s+b-a,0);
  return values.map((_,j)=>{
    let t=(j+.5)/values.length*total;
    for(const [a,b] of ranges){
      if(t<b-a)return TAU*(a+t);
      t-=b-a;
    }
  });
}

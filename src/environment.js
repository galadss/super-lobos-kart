const tau=2*Math.PI;
const schedule=['DTND','DTDN','NTND','DTDT','NNDT','NNTD','DTND','TDNN'];
const arcades=new Map([[0,.58],[2,.655],[4,.44],[7,.72],[8,.56],[11,.85],
  [13,.715],[15,.625],[18,.445],[24,.185],[27,.855],[28,.59],[30,.43],[31,.21]]);
const presets={
  D:{name:'Dia',sky:'#3387d6',fog:'#b3ddf2',ambient:'#e0f6ff',light:'#fff1d2',strength:3.05,fill:1.84,height:.58},
  T:{name:'Entardecer',sky:'#52498d',fog:'#fa9767',ambient:'#ffd5ca',light:'#ffad5c',strength:3.45,fill:1.48,height:.145},
  N:{name:'Noite',sky:'#040923',fog:'#223860',ambient:'#9fbcff',light:'#a0cfff',strength:1.45,fill:1.05,height:.34}
};
export function prepareEnvironment(track){
  const {index:i,biome,theme}=track;
  const mode=schedule[i>>2][i%4],light={...presets[mode],dark:mode==='N',dusk:mode==='T'};
  if(biome==='space')Object.assign(light,{sky:'#03021a',fog:'#100e33',light:'#ffdfa9'});
  if(biome==='deep')Object.assign(light,{sky:'#26c6dd',fog:'#064266',light:'#61f2ff',name:'Abissal'});
  if(theme==='lava')light.fog=light.dark?'#451933':'#eb8053';
  track.light=light;
  const at=arcades.get(i);
  track.tunnel=at?[at,at+(.055+.007*(i%4))]:null;
  track.drop=['sky','mountain','lava','sea'].includes(theme)&&biome!=='deep'||[2,7,15].includes(i);
  // One source of truth for the walls, warning strips and collision solver.
  const n=Math.ceil(track.length/6);
  track.edges=new Int8Array(n*2);
  for(let j=0;j<n;j++){
    const u=(j+.5)/n,d=u*track.length;
    if(u>.292&&u<.398)continue;
    const covered=inTunnel(track,u*tau)||track.tubes.some(([a,b])=>u>=a&&u<=b);
    const loop=track.loops.some(l=>d>=l.start-66&&d<=l.end+27);
    if(!track.drop&&!covered&&!loop)continue;
    const a=track.sample(track.phaseForUnits(d-16)),b=track.sample(track.phaseForUnits(d+16));
    const bend=Math.sin(b.yaw-a.yaw);
    for(const side of [-1,1]){
      const interval=(d+i*97+(side>0?117:0))%265;
      const guard=covered||loop||d<128||d>track.length-75||side*bend<-.22||interval<172;
      track.edges[2*j+(side>0?1:0)]=guard?1:-1;
    }
  }
}
const fraction=phase=>((phase/tau)%1+1)%1;
export function inTunnel(track,phase){
  const u=fraction(phase);
  return !!track.tunnel&&u>=track.tunnel[0]&&u<=track.tunnel[1];
}
// 1 is protected, -1 is an exposed drop, 0 is a conventional shoulder.
export function edgeAt(track,phase,side){
  if(!track.edges)return 0;
  return track.edges[2*Math.floor(fraction(phase)*track.edges.length/2)+(side>0?1:0)];
}

import {inGap} from './air-crossing.js';
import * as T from 'three';
import {inTunnel} from './environment.js';
import {tileSurface} from './visibility.js';

// Approximate lamp pools in track coordinates. There is only one dynamic
// light on the kart and one shadow casting light regardless of track length.
export function asphalt(base,track,colors,clock){
  const m=base.clone();
  m.userData.transient=true;
  m.onBeforeCompile=program=>{
    program.uniforms.stripeA={value:new T.Color(colors[0])};
    program.uniforms.stripeB={value:new T.Color(colors[1])};
    program.uniforms.roadTime=clock;
    program.uniforms.raceNight={value:track.light.dark?1:track.light.dusk?.43:0};
    program.vertexShader='attribute vec3 laneUV; varying vec3 vRoad;\n'+program.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nvRoad=laneUV;');
    program.fragmentShader='varying vec3 vRoad; uniform vec3 stripeA,stripeB; uniform float raceNight,roadTime;\n'+program.fragmentShader.replace(
      '#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      vec2 grid=floor(vRoad.xy*19.);
      vec3 rnd=fract(grid.xyx*vec3(.1031,.11369,.13787));
      rnd+=dot(rnd,rnd.yzx+19.19);
      float grain=fract((rnd.x+rnd.y)*rnd.z)-.5;
      float shade=smoothstep(.0,1.,vRoad.z);
      float dx=abs(vRoad.x);
      float dist=mod(vRoad.y+18.,36.)-18.;
      float fall=exp(-.013*dist*dist-.043*pow(abs(dx-5.4),2.));
      float tubes=exp(-.055*pow(abs(mod(vRoad.y+6.,12.)-6.),2.));
      diffuseColor.rgb*=1.+grain*.24*(1.-smoothstep(6.,26.,vViewPosition.z));
      totalEmissiveRadiance+=vec3(.21,.20,.145)*fall*raceNight*(1.-shade);
      float rim=exp(-1.3*abs(dx-8.1));
      float wave=sin(vRoad.y*.23-roadTime*2.);
      vec3 tint=mix(stripeA,stripeB,.5+.5*wave);
      totalEmissiveRadiance+=tint*rim*(.14+.26*max(raceNight,shade));
      float dash=step(.72,fract((vRoad.y-abs(dx-7.66)*3.-roadTime*5.)*.15));
      totalEmissiveRadiance+=tint*dash*.85*(1.-smoothstep(.14,.19,abs(dx-7.66)));
      `).replace(
      '#include <opaque_fragment>',`
      outgoingLight=mix(outgoingLight,outgoingLight*.23+vec3(.043,.093,.147)*(.5+tubes),shade);
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey=()=> 'lb-asphalt-1';
  return m;
}

export const atmosphere=`
  uniform vec3 horizon,zenith;
  uniform vec3 sunDir;
  uniform float stars;
  varying vec3 direction;
  void main(){
    vec3 v=normalize(direction);
    vec3 sky=mix(horizon,zenith,smoothstep(-.08,.62,v.y));
    float glow=max(dot(sunDir,v),0.);
    sky+=mix(vec3(.94,.41,.13),vec3(.08,.27,.62),stars)*pow(glow,32.)*.46;
    vec3 p=floor(v*410.);
    float n=fract(sin(dot(p,vec3(23.4,78.2,12.4)))*523.75);
    sky+=stars*smoothstep(.997,1.,n)*smoothstep(.05,.45,v.y)*.64;
    gl_FragColor=vec4(sky,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function roadside(root,track,boxes,material){
  const n=track.edges.length/2,ds=track.length/n;
  const guard=[],stripe=[],caution=[],poles=[],bulbs=[];
  function place(list,d,x,y,...size){
    const p=track.sample(track.phaseForUnits(d),x);
    list.push({p:{...p,y:p.y+y},size});
  }
  for(let j=0;j<n;j++){
    const d=(j+.5)*ds;
    if(inGap(track,d,3))continue;
    if(track.loops.some(l=>d>l.start-65&&d<l.end+24))continue;
    for(const s of [-1,1]){
      const edge=track.edges[2*j+(s>0?1:0)];
      if(edge>0){
        place(guard,d,8.68*s,.57,.38,1.16,ds*1.15);
        place(stripe,d,8.64*s,1.09,.44,.12,ds*1.14);
        place(stripe,d,8.45*s,.52,.12,.9,.15);
      }else if(edge<0){
        for(const k of [-1,1])place(caution,d+k*1.4,8.02*s,.088,.32,.07,1.89);
      }
    }
  }
  if(track.light.dark||track.light.dusk){
    for(let d=0;d<track.length-12;d+=36){
      const phi=track.phaseForUnits(d),u=d/track.length;
      if(inGap(track,d,4)||inTunnel(track,phi)||track.sample(phi).loop||track.tubes.some(([a,b])=>u>a&&u<b))continue;
      for(const s of [-1,1]){
        if(s<0&&u>.29&&u<.405)continue;
        place(poles,d,s*9.52,3.38,.17,6.78,.21);
        place(poles,d,s*8.49,6.75,2.28,.24,.51);
        place(bulbs,d,s*7.52,6.57,1.3,.15,.59);
        place(stripe,d,s*9.5,5.67,.2,.63,.23);
      }
    }
  }
  boxes(root,guard,material('#172d48',.34),'rail');
  boxes(root,poles,material('#26314b',.26),'post');
  boxes(root,stripe,material('#48eaff',1.58),'rail');
  boxes(root,caution,material('#ff510d',1.85));
  boxes(root,bulbs,material('#fff1bd',4));
  if(!track.tunnel)return;

  // A continuous vaulted shell with recessed luminaires and portal ribs.
  const [a,b]=track.tunnel.map(u=>u*track.length);
  const count=Math.ceil((b-a)/2),layers=new Map();
  const arch=[[-10,-1],[-10,2],[-10,2.23],[-10,5.2],[-8.4,8.4],[-5.1,10.3],[-3.8,10.6],[-3.2,10.69],[0,11]];
  arch.push(...arch.slice(0,-1).reverse().map(([x,h])=>[-x,h]));
  function slice(i){
    const d=a+(b-a)*i/count;
    return arch.map(([x,h])=>{
      const p=track.sample(track.phaseForUnits(d),x);
      return [p.x,p.y+h,p.z];
    });
  }
  let cur=slice(0);
  for(let j=0;j<count;j++){
    const next=slice(j+1);
    for(let k=0;k<arch.length-1;k++){
      const band=Math.min(k,arch.length-2-k),rib=j%6===0||j===count-1;
      const color=band===1?'#00ceff':band===6&&!rib?'#deffff':
        rib?(j===0||j===count-1?'#62e5ff':'#101a2a'):band%2?'#354965':'#1d3148';
      if(!layers.has(color))layers.set(color,{v:[],ix:[]});
      const {v,ix}=layers.get(color),p=v.length/3;
      v.push(...cur[k],...next[k],...cur[k+1],...next[k+1]);
      ix.push(p,p+1,p+2,p+1,p+3,p+2);
    }
    cur=next;
  }
  for(const [color,{v,ix}] of layers){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(ix);
    const m=new T.MeshBasicMaterial({color,side:T.DoubleSide,toneMapped:false});
    m.userData.transient=true;tileSurface(root,g,m,'roof');
  }
}

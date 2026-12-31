import * as T from 'three';

// Coarse swell moves the mesh. Fine ripples, glints and the wake are shaded
// in world coordinates so adjacent terrain tiles meet without seams.
export function createWater(track){
  const time={value:0},wake={value:Array.from({length:4},()=>new T.Vector4(0,0,-50,0))};
  const memory=new WeakMap();
  function material(surface){
    const glass=surface==='lake'||surface==='roof';
    const m=new T.MeshBasicMaterial({transparent:glass,depthWrite:!glass,side:T.DoubleSide,
      opacity:surface==='lake'?.65:glass?.81:1,toneMapped:false});
    m.userData.transient=true;
    m.customProgramCacheKey=()=>surface+track.light.dark;
    m.onBeforeCompile=s=>{
      s.uniforms.flowTime=time;s.uniforms.wake=wake;
      const floor=surface==='floor';
      s.vertexShader='uniform float flowTime; varying vec3 ocean;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float t=flowTime;
        transformed.y+=${floor?'0.':'0.27'}*(sin(position.x*.27+position.z*.23+t*1.7)+.62*cos(position.z*.43-position.x*.11-t*1.3));
        ocean=transformed;`);
      s.fragmentShader='uniform float flowTime; uniform vec4 wake[4]; varying vec3 ocean;\n'+s.fragmentShader.replace('#include <color_fragment>',`
        float t=flowTime;
        vec2 q=ocean.xz;
        float a=sin(dot(q,vec2(.49,.72))+t*1.65);
        float b=sin(q.y*1.38+a*1.42-t*2.1);
        float c=cos(q.x*1.14+q.y*.71+t*1.32+b);
        float lace=1.-smoothstep(.0,.16,abs(b+c+.32*a));
        vec3 ray=normalize(cameraPosition-ocean);
        ${glass?'diffuseColor.a*=mix(.19,1.,smoothstep(4.,14.,distance(cameraPosition,ocean)));':''}
        vec3 n=normalize(vec3(.12*c+.06*a,1.,.09*b-.05*c));
        float rim=pow(1.-abs(dot(ray,n)),3.);
        float sun=pow(max(0.,dot(reflect(-ray,n),normalize(vec3(.4,.58,-.8)))),40.);
        float foam=0.;
        ${surface==='lake'?`for(int i=0;i<4;i++){
          float age=t-wake[i].z;
          float d=length(q-wake[i].xy);
          foam+=wake[i].w*max(0.,1.-age*.66)*(1.-smoothstep(.12,.64,abs(d-1.-age*4.+a*.18)));
        }`:''}
        vec3 water=mix(vec3(.003,.057,.16),vec3(.015,.55,.62),.43+.19*a+.09*b+.08*c);
        water+=vec3(.31,.72,.84)*rim+vec3(.91,.97,1.)*(sun+.85*foam+.34*smoothstep(1.48,1.91,b+c));
        ${floor?'water=vec3(.004,.083,.13)+vec3(.01,.12,.15)*(.9+a*.41+lace);':'water+=vec3(.04,.16,.15)*lace;'}
        diffuseColor.rgb=water*${track.light.dark?'.58':'1.'};`);
    };
    return m;
  }
  let cursor=0;
  function update(t,racers=[]){
    if(t<time.value)for(const w of wake.value)w.z=-50;
    time.value=t;
    if(!track.dives.length)return;
    for(const r of racers){
      const p=r.group.position,f=r.group.userData.immersion||0;
      const old=memory.get(r);
      if(!old){memory.set(r,{wet:f>.5,time:-1});continue}
      const crossing=old.wet!==(f>.5);
      if(!r.ejected&&(crossing||f>0&&f<1&&t-old.time>.18)){
        wake.value[cursor++%4].set(p.x,p.z,t,crossing?1:.53);
        old.time=t;
      }
      old.wet=f>.5;
    }
  }
  return {material,time,update};
}

// Each part shares its fish's anchor in instanceMatrix. Animation survives
// view-distance compaction and does not require per-frame CPU matrix writes.
export function swim(material,kind,clock){
  material.customProgramCacheKey=()=>kind;
  material.onBeforeCompile=s=>{
    s.uniforms.swimTime=clock;
    s.vertexShader='uniform float swimTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 home=instanceMatrix[3].xyz;
      float seed=dot(home.xz,vec2(.043,.071));
      float t=swimTime;
      ${kind==='bubble'?`
        float h=mod(t*(1.4+fract(seed)*1.3)+home.y,9.);
        transformed*=smoothstep(0.,1.,h)*(1.-smoothstep(7.6,9.,h));
        transformed+=vec3(.48*sin(seed+t*2.),h-4.5,.4*cos(seed+t))/length(instanceMatrix[0].xyz);`:`
        float f=t*.68+seed;
        float beat=sin(t*7.6+home.y*1.7);
        ${kind==='tail'?'transformed.x+=beat*.47;':'transformed.x+=beat*.09;'}
        vec3 size=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        vec3 v=transformed*size;
        float angle=-f;
        v.xz=mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*v.xz;
        transformed=(v+vec3(4.3*cos(f),.96*sin(f*1.8),4.3*sin(f)))/size;`}
    `);
  };
}

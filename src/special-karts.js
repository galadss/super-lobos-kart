import * as THREE from 'three';

// Sections run tail to nose: z, half-width, floor, roof, optional lateral offset.
export function specialBody(b,e){
  const {add,dark}=b, pi=Math.PI, c=e.color;
  const gold='#ec8e12',chrome='#94aabe',ink='#090c18',pink='#ed117d',aqua='#30deff';
  const box=(...a)=>add('box',...a);
  const oval=(color,x,y,z,w,h=w,d=w)=>add('lens',color,x,y,z,w,h,d);
  const disk=(color,x,y,z,r,d)=>add('tube',color,x,y,z,r,d,r,pi/2);
  const sides=fn=>[-1,1].forEach(fn);
  function pipe(color,r,...points){
    const path=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    add(new THREE.TubeGeometry(path,points.length*3,r,6).toNonIndexed(),color,0,0,0,1,1,1);
  }
  function shell(color,sections,round=.3){
    const vertices=[];
    const rings=sections.map(([z,w,lo,hi,x=0])=>{
      const a=w*round,h=(hi-lo)*round*.55;
      return [[-w+a,lo],[w-a,lo],[w,lo+h],[w,hi-h],[w-a,hi],[-w+a,hi],[-w,hi-h],[-w,lo+h]]
        .map(([u,v])=>[x+u,v,z]);
    });
    rings.forEach((ring,i)=>{
      if(!i)return;
      const prev=rings[i-1];
      ring.forEach((p,j)=>{
        const k=(j+1)%8;
        vertices.push(...prev[j],...prev[k],...p,...p,...prev[k],...ring[k]);
      });
    });
    const tail=rings[0],nose=rings.at(-1);
    for(let j=1;j<7;j++)vertices.push(...tail[0],...tail[j+1],...tail[j],...nose[0],...nose[j],...nose[j+1]);
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    geo.computeVertexNormals();
    add(geo,color,0,0,0,1,1,1);
  }
  function jet(x,y,z,r,light){
    disk(ink,x,y,z,r,.22);
    disk(chrome,x,y,z-.115,r*.89,.055);
    disk(dark,x,y,z-.15,r*.74,.04);
    disk(light,x,y,z-.18,r*.48,.035);
  }
  const trim=[null,chrome,'#ffc321',gold,pink,gold,'#af52ff','#ff8299',chrome,'#bdcbd9'][e.edition];
  shell(ink,[[-1.42,.53,.24,.39],[-1,.71,.17,.42],[.96,.69,.17,.42],[1.46,.43,.24,.36]]);
  for(const z of [-1,1]){
    const rear=z<0, r=rear?.405:.35, t=rear?.245:.2;
    add('tube',chrome,0,r,z,.11,2,.11,0,0,pi/2);
    sides(s=>{
      const x=s*1.01;
      b.beginWheel();
      const profile=[[.54,-1],[.88,-1],[.99,-.81],[1,.81],[.88,1],[.54,1]]
        .map(([a,l])=>new THREE.Vector2(r*a,t*l));
      add(new THREE.LatheGeometry(profile,20).toNonIndexed(),'#141727',x,r,z,1,1,1,0,0,pi/2);
      for(const l of [-.42,.42])add('tube',ink,x+t*l,r,z,2*r+.003,.023,2*r+.003,0,0,pi/2);
      for(const [offset,size,color] of [[0,1.18,trim],[.015,.94,dark],[.031,.55,chrome],[.052,.32,ink]])
        add('tube',color,x+s*(t+offset),r,z,size*r,.045,size*r,0,0,pi/2);
      for(let j=0;j<5;j++){
        const a=j*2*pi/5;
        box(trim,x+s*(t+.024),r+Math.cos(a)*r*.34,z+Math.sin(a)*r*.34,.035,r*.27,.056,a);
      }
      b.endWheel(x,r,z,t);
    });
  }
  box(ink,0,.68,-.58,.86,.77,.2,-.16);
  pipe(chrome,.042,[0,.38,.78],[0,1.085,.37]);
  switch(e.id){
    case 'steve_mc':{
      const steel='#58637a',rim='#b5c0d2',shadow='#2b3448',plate='#7b869c';
      // Open mine cart, with square fittings and a raised engine behind the seat.
      box(shadow,0,.34,0,1.43,.25,2.84);
      box(ink,0,.51,0,1.24,.12,2.64);
      for(const s of [-1,1]){
        box(steel,s*.685,.64,0,.13,.61,2.85);
        box(rim,s*.69,.956,0,.15,.075,2.94);
        box(shadow,s*.755,.44,0,.04,.09,2.77);
        box(plate,s*.756,.715,0,.035,.32,1.23);
        box(steel,0,.63,s*1.39,1.46,.64,.14);
        box(rim,0,.956,s*1.398,1.52,.075,.15);
        box(shadow,0,.38,s*1.47,1.42,.11,.055);
        for(const side of [-1,1]){
          box(plate,side*.649,.65,s*1.47,.141,.6,.061);
          for(const y of [.47,.843])box(rim,side*.649,y,s*1.511,.078,.078,.036);
          box(rim,s*.786,.768,side*.49,.04,.066,.066);
        }
        disk(chrome,s*.5,1.04,-1.277,.25,.52);
        disk(ink,s*.5,1.04,-1.55,.179,.05);
        disk(shadow,s*.5,1.04,-1.58,.1,.018);
      }
      box(shadow,0,1.043,-1.095,.776,.445,.68);
      box(plate,0,1.272,-1.094,.65,.077,.6);
      box(ink,0,1.142,-1.45,.616,.147,.068);
      box('#ff1431',0,1.142,-1.492,.516,.077,.04);
      for(let j=-1;j<=1;j++)box(ink,0,1.314,-1.095+j*.133,.48,.018,.068);
      break;
    }
    case 'luke_jesus':{
      const oak='#683523',edge='#412018',grain='#e49c5b',ivory='#fff0d7';
      shell(oak,[[-1.41,.54,.29,.76],[-.85,.72,.22,.86],[.38,.75,.22,.52],[1.41,.61,.27,.5]]);
      for(let j=-3;j<=3;j++)box(j%2?c:'#c6804b',j*.17,.52,1.02,.16,.065,.84);
      box(edge,0,.35,1.49,1.55,.21,.17);
      box(c,0,.38,1.57,1.48,.145,.06);
      sides(s=>{
        pipe(c,.086,[s*.51,.75,-1.25],[s*.72,.74,-.42],[s*.77,.54,.45],[s*.59,.47,1.41]);
        pipe(oak,.075,[s*.45,.49,1.31],[s*.44,.73,.96],[s*.38,.74,.58]);
        box(ivory,s*.69,.49,0,.15,.26,.63);
        box('#941d34',s*.69,.5,0,.17,.28,.15,-.38);
        disk(chrome,s*.58,.36,-1.41,.21,.25);
        disk(ink,s*.58,.36,-1.55,.15,.04);
        disk(chrome,s*.6,.38,1.61,.08,.03);
      });
      // Round timber across the stern, with binding hoops and growth rings.
      disk(edge,0,.68,-1.08,.74,.75);
      for(const z of [-.83,-1.31])disk('#b37b48',0,.68,z,.78,.074);
      for(const [i,col] of [c,grain,oak,grain,c].entries())
        disk(col,0,.68,-1.46-i*.013,.64-i*.126,.025);
      break;
    }
    case 'rod_pinga':{
      shell('#6caacf',[[-1.46,.43,.24,1.13],[-.9,.57,.19,1.24],[-.49,.65,.2,.77],[.42,.65,.2,.75],[.77,.59,.22,1.02],[1.25,.5,.26,.94],[1.56,.34,.32,.82]],.58);
      sides(s=>{
        box('#eef5ff',s*.664,.56,0,.04,.49,.83);
        box('#183967',s*.69,.7,0,.02,.075,.29);
        box('#183967',s*.69,.55,0,.02,.34,.081,-s*.43);
        for(const h of [.43,.56])pipe(chrome,.048,[s*.52,h,1],[s*.62,h-.135,.59],[s*.69,h-.135,-.55],[s*.67,h+.31,-1.28]);
        for(let i=0;i<4;i++)box('#274763',s*(.57-i*.019),.69,.87+.105*i,.042,.19,.043,-.22);
      });
      disk(chrome,0,.59,1.55,.58,.12);
      disk(ink,0,.59,1.62,.47,.04);
      for(let j=-2;j<=2;j++)box(chrome,j*.075,.59,1.65,.028,.39-.042*j*j,.02);
      jet(0,.71,-1.43,.9,aqua);
      break;
    }
    case 'galinha_allen':{
      oval('#427f14',0,.46,-.48,1.54,.76,2.12);
      oval('#dd6402',0,.37,1,1.29,.44,1.24);
      for(let j=0;j<5;j++)for(let i=-2;i<=2;i++){
        const f=1-j*j*.018;
        oval((i+j)%2?'#ffad00':'#ffcb22',i*.271*f,.53+(.24-i*i*.053)*f-j*.03,.55+j*.239,.326*f,.36,.31);
      }
      sides(s=>{
        shell('#468a0d',[[-1.59,.025,1.28,1.33,s*.85],[-1.14,.17,.55,1.12,s*.54],[-.3,.16,.24,.74,s*.65],[.44,.09,.26,.67,s*.7],[.89,.02,.39,.46,s*.65]]);
        pipe('#a4d91a',.035,[s*.81,1.27,-1.55],[s*.71,.92,-1.04],[s*.814,.52,-.31],[s*.79,.49,.41]);
      });
      disk('#285613',0,.59,-1.4,.61,.18);
      disk(gold,0,.59,-1.51,.48,.08);
      disk('#ffdc40',0,.59,-1.56,.29,.05);
      break;
    }
    case 'micas_buu':{
      shell('#532211',[[-1.48,.68,.26,1.03],[-.68,.7,.22,1.03],[-.57,.73,.2,.61],[.42,.73,.2,.63],[.52,.69,.21,.83],[1.55,.67,.24,.45]],.12);
      for(let i=-1;i<=1;i++){
        for(let j=0;j<3;j++)box('#783015',i*.449,.886-j*.124,.66+j*.35,.421,.19,.345,.35);
        box('#642411',i*.45,1.06,-1.04,.42,.18,.75);
        for(let j=0;j<2;j++)box('#813819',i*.45,.61+j*.29,-1.51,.419,.27,.14);
      }
      for(const z of [-1.56,1.56]){
        box(gold,0,.345,z,1.4,.148,.15);
        for(let i=-4;i<=4;i++)box('#ffbe36',i*.15,.36,z,.16,.14,.16,0,0,i%2?.33:-.33);
      }
      sides(s=>box('#f4d7ab',s*.74,.54,0,.07,.18,1.09));
      break;
    }
    case 'mari_feiticeira':{
      shell('#074ab6',[[-1.42,.68,.28,.84],[-.41,.76,.2,.61],[.44,.73,.23,.67],[1.27,.54,.25,.54],[1.68,.17,.29,.4]]);
      shell(c,[[.43,.31,.53,1.01],[.89,.34,.38,.91],[1.55,.155,.34,.51]]);
      shell(pink,[[.69,.72,.22,.33],[1.25,.62,.21,.36],[1.7,.18,.24,.35]]);
      sides(s=>{
        shell(c,[[-1.59,.024,1.22,1.31,s*1.11],[-.98,.18,.6,.99,s*.56],[-.15,.23,.32,.69,s*.66],[.83,.09,.29,.58,s*.63]]);
        pipe(pink,.044,[s*1.08,1.26,-1.55],[s*.71,.9,-.91],[s*.89,.53,-.19],[s*.72,.41,.79]);
        jet(s*.376,.59,-1.39,.54,aqua);
      });
      box(gold,0,.809,1.14,.288,.11,.288,.59,.785);
      add(new THREE.OctahedronGeometry(.154),pink,0,.886,1.17,1,1,1);
      break;
    }
    case 'ale_natalina':{
      shell('#980a20',[[-1.52,.61,.28,.92],[-1.16,.68,.19,.91],[.57,.66,.2,.57],[1.39,.61,.24,.88],[1.54,.59,.39,.94]]);
      for(const z of [-1.54,1.56]){
        box(c,0,.647,z,1.19,.51,.082);
        box(gold,0,.93,z,1.31,.085,.1);
        for(let j=0;j<3;j++)box('#ffce65',0,.66,z*1.037,.37,.042,.035,0,0,j*pi/3);
      }
      sides(s=>{
        const x=s*.623;
        shell(c,[[-1.59,.089,.76,1.08,x],[-1.13,.109,.29,.94,x],[-.22,.132,.21,.61,x],[.49,.127,.24,.64,x],[1.25,.093,.31,.94,x],[1.54,.082,.72,.97,x]]);
        pipe(gold,.052, ...[[-1.46,.92],[-1.63,1.01],[-1.57,1.14],[-1.13,.96],[-.18,.616],[.5,.68],[1.28,1],[1.57,.98],[1.64,.81],[1.5,.77]].map(([z,y])=>[x+s*.072,y,z]));
        pipe(gold,.048,[x,.41,-1.57],[x,.111,-1.18],[x,.103,.99],[x,.214,1.53],[x,.51,1.67],[x,.59,1.55]);
        for(const z of [-1.61,1.62])oval(gold,x,.9,z,.18);
      });
      break;
    }
    case 'gio_negro':{
      shell('#260b44',[[-1.45,.66,.21,.88],[-.7,.72,.18,.81],[.31,.73,.2,.59],[1.41,.53,.21,.44],[1.63,.32,.24,.34]]);
      shell('#4d1187',[[.32,.39,.46,1.02],[.85,.37,.31,.88],[1.46,.21,.3,.47]],.61);
      for(let j=0;j<3;j++)box(c,0,.4+j*.175,-1.46,.66,.066,.063);
      sides(s=>{
        for(let j=0;j<3;j++){
          const z=.71-j*.52;
          shell(j===1?'#491383':'#33105c',[[z-.86,.02,1.05+j*.095,1.08+j*.095,s*.95],[z-.52,.2,.36,.79,s*.68],[z,.085,.29,.46,s*.63]]);
          pipe('#a631ee',.026,[s*.94,1.05+j*.095,z-.86],[s*.88,.67,z-.52],[s*.71,.4,z]);
        }
        jet(s*.49,.65,-1.425,.37,'#ee64ff');
        pipe(c,.04,[s*.69,.31,.76],[s*.56,.33,1.39],[0,.31,1.63]);
      });
      add('rim','#c167ff',0,.737,1.145,.443,.443,.443,-.97);
      add(new THREE.OctahedronGeometry(.162),aqua,0,.76,1.159,1,1,1);
      break;
    }
    case 'zane_sabao':{
      oval('#d54667',0,.46,0,1.74,.84,3.33);
      oval('#fc8390',0,.552,0,1.77,.48,3.38);
      add('rim','#ffb3ac',0,.78,0,1.78,3.17,1.91,pi/2);
      oval('#ac4652',0,.764,0,1.38,.087,2.65);
      sides(s=>{
        for(let j=0;j<10;j++){
          const x=s*(.46+.256*Math.sin(j*.93)),y=.53+.25*Math.cos(j*2.4)**2;
          const z=(j%2?1:-1)*(1.52-.36*Math.max(0,Math.sin(j*.93))),r=.205+.12*Math.cos(j*1.45)**2;
          oval(j%3?'#bcdfff':'#89c4ec',x,y,z,r);
          oval('#ffffff',x+.08*r,y+.31*r,z+Math.sign(z)*.37*r,r*.225);
        }
        jet(s*.4,.351,-1.399,.31,aqua);
      });
      break;
    }
  }
  const mesh=b.bake();
  mesh.material=mesh.material.clone();
  mesh.material.roughness=.77;
  mesh.material.metalness=.045;
  mesh.material.color.setScalar(.64);
  return mesh;
}

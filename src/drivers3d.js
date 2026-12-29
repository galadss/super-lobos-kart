import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Source rectangles for the nine portraits in roster order. Keep each
// driver's glasses, expression, beard and hair in the original pixel art.
const faces=[
  [72,49,216,188],[66,43,216,186],[65,42,219,189],
  [48,42,217,194],[30,23,202,182],[55,34,227,186],
  [68,39,220,185],[64,37,222,181],[50,38,239,181]
];
const rearBottom=[143,138,142,166,145,188,147,147,148];
const hair=[0x211b1c,0x2b2120,0x1e1516,0x55352a,0x20191a,0x3c2923,0x221918,0x33211e,0x432b21];
const fabric=0x151b27;
const paint=new T.MeshStandardMaterial({vertexColors:true,roughness:.85});
const loader=new T.TextureLoader();
function texture(src){
  const map=loader.load(src);
  map.colorSpace=T.SRGBColorSpace;
  map.magFilter=T.NearestFilter;
  map.minFilter=T.LinearMipmapLinearFilter;
  return map;
}
function parts(){
  const shapes=[];
  return {
    piece(color,x,y,z,w,h,d,rx=0,rz=0){
      const geo=new RoundedBoxGeometry(w,h,d,1,Math.min(w,h,d)*.32);
      geo.rotateX(rx);geo.rotateZ(rz);geo.translate(x,y,z);
      const tint=new T.Color(color),c=new Float32Array(geo.attributes.position.count*3);
      for(let i=0;i<c.length;i+=3)tint.toArray(c,i);
      geo.setAttribute('color',new T.BufferAttribute(c,3));
      shapes.push(geo);
    },
    build(){
      const geo=mergeGeometries(shapes);
      const obj=new T.Mesh(geo,paint);
      obj.castShadow=true;obj.receiveShadow=true;
      return obj;
    }
  };
}
function headShell(i){
  const pos=[],uv=[],idx=[],tint=[],g=new T.BufferGeometry();
  const xRadius=i===8?.62:i===3||i===5?.565:.51;
  const ring=[[-.49,.38],[-.435,.68],[-.33,.9],[-.16,1],[.08,1],[.25,.99],[.39,.87],[.465,.63],[.5,0]];
  const sideCount=16;
  for(const front of [true,false]){
    const start=idx.length,base=pos.length/3;
    const [x0,y0,x1,y1]=front?faces[i]:[80,7,220,rearBottom[i]];
    for(let j=0;j<ring.length;j++){
      const [y,r]=ring[j];
      for(let k=0;k<=sideCount;k++){
        const a=(k/sideCount-.5)*Math.PI;
        const x=Math.sign(a)*Math.abs(Math.sin(a))**.81*r;
        const z=Math.max(0,Math.cos(a))**.74*r;
        pos.push(xRadius*x,y,(front?1:-1)*z*.465);
        const s=.5+.5*x*(front?1:-1);
        uv.push((x0+s*(x1-x0))/300,1-(y0+(.5-y)*(y1-y0))/300);
        const shade=.7+.29*z;
        tint.push(shade,shade,shade);
        if(k<sideCount&&j<ring.length-1){
          const p=base+j*(sideCount+1)+k,q=p+sideCount+1;
          if(front)idx.push(p,p+1,q,p+1,q+1,q);
          else idx.push(p,q,p+1,p+1,q,q+1);
        }
      }
    }
    g.addGroup(start,idx.length-start,front?0:1);
  }
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('color',new T.Float32BufferAttribute(tint,3));
  g.setIndex(idx);g.computeVertexNormals();
  const mats=['driver-front','kart'].map(name=>new T.MeshBasicMaterial({
    map:texture('/images/'+name+'-'+i+'.png'),alphaTest:.47,vertexColors:true,toneMapped:false
  }));
  const shell=new T.Mesh(g,mats);
  shell.castShadow=true;
  return shell;
}
export function makeDriver(index,color){
  const driver=new T.Group(),body=parts(),head=new T.Group(),locks=parts();
  const coat=body.piece;
  coat(fabric,0,.916,-.25,.726,.665,.5,-.08);
  coat(color,0,1.095,-.29,.735,.18,.52);
  coat(0x384356,0,1.24,-.25,.62,.14,.42);
  for(const side of [-1,1]){
    coat(fabric,side*.206,.69,.18,.292,.24,.78,-.17);
    coat(color,side*.215,.67,.58,.23,.29,.22,.18);
    coat(color,side*.385,1.106,-.145,.265,.284,.345,.24);
    coat(fabric,side*.367,1.008,.136,.2,.22,.54,-.13,-.1*side);
    coat(color,side*.324,1.016,.337,.213,.225,.108);
    coat(0x2a3443,side*.264,1.038,.499,.208,.196,.216);
  }
  const dark=hair[index],long=index===3||index===5;
  locks.piece(dark,0,.006,-.049,index===8?.99:.864,.854,.71);
  if(long){
    locks.piece(dark,0,-.27,-.3,.96,1.09,.38,.19);
    for(const s of [-1,1])locks.piece(dark,s*.441,-.217,.033,.155,.947,.402,.08,s*.11);
  }
  const curled=[0,2,6,8].includes(index);
  const light=new T.Color(dark).multiplyScalar(1.7);
  for(let k=-2;k<=2;k++){
    const x=k*.171;
    const up=curled?Math.sin(k*7+index)*.06:.02;
    locks.piece(k%2?dark:light,x,.406-.6*x*x+up,-.02,.244,curled?.259:.16,.43,.07,k*.16-.19);
  }
  head.add(locks.build(),headShell(index));head.position.set(0,1.708,-.252);
  driver.add(body.build(),head);
  head.name='head';
  return driver;
}

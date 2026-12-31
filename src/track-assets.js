import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const palettes = [
  {base:'#718fa8', light:'#d9f5ff', dark:'#18354c', accent:'#38d9ff', foliage:'#245878', rock:'#68869c'},
  {base:'#79543a', light:'#c5efac', dark:'#243d32', accent:'#78e69c', foliage:'#30845a', rock:'#657867'},
  {base:'#554047', light:'#ffb47a', dark:'#30242e', accent:'#ff6339', foliage:'#9a4035', rock:'#59434e'},
  {base:'#b37a43', light:'#ffe3a1', dark:'#68432f', accent:'#ffca52', foliage:'#819246', rock:'#b77c52'},
  {base:'#a78fea',light:'#fff3ff',dark:'#443465',accent:'#ffd153',foliage:'#c79ffd',rock:'#8669a6'},
  {base:'#e27b4a',light:'#fffbec',dark:'#164070',accent:'#ff5639',foliage:'#36be8d',rock:'#ff9982'},
  {base:'#9c472a',light:'#ffe790',dark:'#522a1d',accent:'#fa4821',foliage:'#8fbf41',rock:'#9c7964'},
  {base:'#647888',light:'#f2fcff',dark:'#263548',accent:'#ee512e',foliage:'#256450',rock:'#5a697d'}
];

// Each entry has its own geometry recipe. The first ten belong to each region.
export const DECORATIONS = [
  ['Pinheiro nevado','pine'],['Bosque de pinheiros','grove'],['Agulhas de gelo','spire'],['Rocha glacial','boulder'],['Arquibancada polar','stands'],['Muro de pneus','tires'],['Torre de refletores','lights'],['Arco de largada','arch'],['Bandeiras da matilha','flags'],['Mirante de gelo','tower'],
  ['Cedro alto','cedar'],['Bosque de samambaias','ferns'],['Tronco caído','log'],['Pedras com musgo','mossrock'],['Arquibancada de madeira','standsWood'],['Cerca de toras','fence'],['Lanterna suspensa','lantern'],['Portal de raízes','roots'],['Totem da floresta','totem'],['Casa na árvore','treehouse'],
  ['Cristais de obsidiana','obsidian'],['Chaminé de lava','vent'],['Pedreira vulcânica','slag'],['Colunas de basalto','basalt'],['Tribuna da forja','standsMetal'],['Barreira industrial','steelwall'],['Farol térmico','beacon'],['Portão da forja','forgegate'],['Tubulação de pressão','pipes'],['Torre de resfriamento','cooling'],
  ['Cacto alto','cactus'],['Grupo de cactos','cacti'],['Arco de arenito','sandarch'],['Pedregulho dourado','sandrock'],['Arquibancada solar','standsSun'],['Muro de adobe','adobe'],['Refletor solar','solar'],['Portal do deserto','sunport'],['Moinho de vento','mill'],['Torre de vigia','watch'],
  ['Balão de corrida','balloon'],['Nuvem','cloud'],['Ilha celeste','isle'],['Anel dourado','halo'],['Torre orbital','orb'],['Dirigível','blimp'],['Arco de luz','lux'],['Foguete','rocket'],['Hélice','fan'],['Lua','moon'],
  ['Farol','beaconSea'],['Veleiro','sail'],['Boia','buoy'],['Recife','reef'],['Palmeira','palm'],['Prancha','board'],['Porto','dock'],['Ostra','pearl'],['Nadadeira','fin'],['Balsa','raft'],
  ['Celeiro','barn'],['Fardos','hay'],['Trator','tractor'],['Cerca do rancho','ranch'],['Caixa d’água','tank'],['Girassóis','flowers'],['Silo','silo'],['Carvalho','oak'],['Carroça','cart'],['Moinho de grãos','grain'],
  ['Chalé','cabin'],['Pinheiro alpino','alpine'],['Gôndola','gondola'],['Poste de esqui','ski'],['Pico nevado','peak'],['Antena','radio'],['Pedra guia','cairn'],['Túnel de pedra','ruin'],['Barraca','tent'],['Placa alpina','sign']
].map(([name,kind],id)=>({id,name,kind,theme:Math.floor(id/10)}));

export const OBSTACLES = [
  ['Rampa de gelo','ramp',0,'ramp',2.3,1.1],['Rampa estreita','ramp',1,'ramp',1.5,1.4],
  ['Rampa com bordas','ramp',2,'ramp',2.2,1.2],['Salto de placas','ramp',3,'ramp',2,1.3],
  ['Pedras soltas','rocks',0,'hit',1.7,1],['Bloco de cristal','crystal',0,'hit',1.6,1.6],
  ['Barril único','barrels',0,'hit',1,1.2],['Três barris','barrels',1,'hit',2,1.2],
  ['Pilha de pneus','tires',0,'hit',1.1,1.2],['Parede de pneus','tires',1,'hit',2.2,1.2],
  ['Cones de sinalização','cones',0,'slow',1.7,.8],['Zigue-zague de cones','cones',1,'slow',2,.8],
  ['Barreira baixa','barrier',0,'hit',2,.9],['Cavalete','barrier',1,'hit',1.8,1.3],
  ['Caixote','crates',0,'hit',1.1,1],['Caixas empilhadas','crates',1,'hit',1.6,1.9],
  ['Tronco na pista','log',0,'hit',2,.85],['Raízes expostas','roots',0,'slow',1.9,.65],
  ['Estacas de pedra','spikes',0,'hit',1.9,1.5],['Coluna rachada','pillar',0,'hit',1.2,1.8],
  ['Placas tombadas','panels',0,'slow',2,.6],['Armadilha de grades','grate',0,'slow',2,.35],
  ['Barreira de energia','energy',0,'hit',1.8,1.3],['Montículo de detritos','debris',0,'slow',2,.75]
].map(([name,kind,variant,effect,width,height],id)=>({id,name,kind,variant,effect,width,height,theme:Math.floor(id/6)}));

function wedgeGeometry() {
  const g = new THREE.BufferGeometry();
  // A solid wedge rising toward local +Z.
  const v = [-.5,0,-.5, .5,0,-.5, -.5,0,.5, .5,0,.5, -.5,1,.5, .5,1,.5];
  g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));
  g.setIndex([0,2,1,1,2,3, 0,1,4,1,5,4, 2,4,3,3,4,5, 0,4,2,1,3,5]);
  const result=g.toNonIndexed(); result.computeVertexNormals();
  result.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(result.attributes.position.count*2),2));
  return result;
}

const shapes = {
  box:new THREE.BoxGeometry(1,1,1), cyl:new THREE.CylinderGeometry(.5,.5,1,10),
  cone:new THREE.ConeGeometry(.5,1,7), ico:new THREE.IcosahedronGeometry(.5,1),
  rock:new THREE.DodecahedronGeometry(.5,0), sphere:new THREE.SphereGeometry(.5,10,7),
  ring:new THREE.TorusGeometry(.38,.12,7,16), wedge:wedgeGeometry()
};
// Keep the same transforms and palette for both tiers. Thin spikes and arches
// retain their outline instead of disappearing when their rings simplify.
const coarse={...shapes,cyl:new THREE.CylinderGeometry(.5,.5,1,5,1,true),
  cone:new THREE.ConeGeometry(.5,1,5,1,true),ico:new THREE.IcosahedronGeometry(.5,0),
  rock:new THREE.OctahedronGeometry(.56,0),sphere:new THREE.IcosahedronGeometry(.5,0),
  ring:new THREE.TorusGeometry(.38,.12,3,8)};
const bankMaterial=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.72,side:THREE.DoubleSide});
const materialCache = new Map(), modelCache = new Map();
function material(color) {
  if (!materialCache.has(color)) materialCache.set(color,new THREE.MeshStandardMaterial({color,roughness:.72,side:THREE.DoubleSide}));
  return materialCache.get(color);
}

function buildModel(spec,category,bank=false,far=false) {
  const p=palettes[spec.theme], parts=[];
  const add=(shape,x,y,z,sx,sy,sz,color,rx=0,ry=0,rz=0)=>{
    const mesh=new THREE.Mesh((far?coarse:shapes)[shape],material(p[color]||color));
    mesh.position.set(x,y,z); mesh.scale.set(sx,sy,sz); mesh.rotation.set(rx,ry,rz);
    mesh.updateMatrix();
    const source=mesh.geometry, geo=source.index?source.toNonIndexed():source.clone();
    geo.applyMatrix4(mesh.matrix); parts.push({geo,mat:mesh.material});
  };
  const box=(x,y,z,a,b,c,col,rx=0,ry=0,rz=0)=>add('box',x,y,z,a,b,c,col,rx,ry,rz);
  const pine=(x,z,h,col='foliage')=>{
    add('cyl',x,h*.23,z,h*.12,h*.46,h*.12,'base');
    if(far){
      add('cone',x,h*.52,z,h*.65,h*.62,h*.65,col);
      add('cone',x,h*.83,z,h*.41,h*.48,h*.41,'light');
      return;
    }
    for(let j=0;j<3;j++)add('cone',x,h*(.45+j*.19),z,h*(.65-j*.12),h*.48,h*(.65-j*.12),j===2?'light':col);
  };
  const rock=(x,z,s,col='rock',y=0)=>add('rock',x,y+s*.32,z,s,s*.75,s*.83,col,0,x*.7,z*.2);
  const tire=(x,y,z,s=1)=>add('ring',x,y,z,s,s,s,'dark',Math.PI/2);
  const crystal=(x,z,h,col='accent')=>{add('cyl',x,h*.35,z,h*.24,h*.7,h*.24,col,0,0,.09);add('cone',x-h*.03,h*.83,z,h*.24,h*.35,h*.24,col,0,0,.09)};
  const stand=(wood='base',seat='accent',levels=4)=>{
    for(let j=0;j<levels;j++){
      box(0,.18+j*.36,-j*.48,5,.36+j*.04,.52,wood);
      box(0,.4+j*.38,-j*.48,4.8,.13,.32,seat);
    }
    for(const x of [-2.4,2.4])box(x,.9,-.7,.13,1.8,2.4,'dark');
  };
  const arch=(col='base',top='accent',width=4,height=3)=>{
    for(const x of [-width/2,width/2]){box(x,height/2,0,.55,height,.65,col);box(x,.16,0,.95,.32,1,'dark')}
    box(0,height,0,width+.55,.58,.72,col);box(0,height+.32,0,width,.1,.75,top);
  };
  const flags=()=>{
    for(let i=0;i<3;i++){const x=(i-1)*1.2;box(x,1.5,0,.09,3,.09,'base');box(x+.4,2.53,0,.8,.72,.06,'accent')}
  };
  const kinds={
    balloon:()=>{box(0,.6,0,1,1,1,'dark');add('cone',0,2,0,2.5,2,2.5,'accent',Math.PI);add('sphere',0,3.6,0,3,3.6,3,'accent');add('ring',0,3.6,0,3.8,3.8,3.8,'light',Math.PI/2)},
    cloud:()=>{for(let i=-2;i<=2;i++)add('ico',i,Math.cos(i),.3*i,2.9,2.7,2.8,'light')},
    isle:()=>{add('cone',0,-1,0,5,4,5,'rock',Math.PI);add('cyl',0,1,0,5,.4,5,'foliage');pine(0,0,3)},
    halo:()=>add('ring',0,3,0,6,6,6,'accent'),
    orb:()=>{crystal(0,0,4);add('sphere',0,4,0,2,2,2,'light')},
    blimp:()=>{add('sphere',0,2,0,5,2,2,'light');box(0,.9,0,1.4,.8,1,'dark');box(-2.3,2.5,0,1,1.4,.2,'accent')},
    lux:()=>{arch('foliage','light',4,5);crystal(0,0,2)},
    rocket:()=>{add('cyl',0,2,0,1.3,3.5,1.3,'light');add('cone',0,4.4,0,1.3,1.5,1.3,'accent');box(0,.6,0,2.2,1,.2,'base')},
    fan:()=>{add('ring',0,2,0,5,5,5,'base');for(let j=0;j<3;j++)box(0,2,0,3.4,.32,.2,'accent',0,0,j*1.047)},
    moon:()=>{add('sphere',0,2,0,3,3,3,'light');add('ring',0,2,0,5,5,5,'accent',1.1,0,.2)},
    beaconSea:()=>{for(let i=0;i<5;i++)add('cyl',0,.7+i*1.3,0,2.6-i*.22,1.3,2.6-i*.22,i%2?'accent':'light');add('cone',0,7,0,2.6,1,2.6,'dark')},
    sail:()=>{box(0,.4,0,3,.8,1.7,'base');box(0,2,0,.12,4,.12,'dark');add('wedge',0,1,0,.16,3,2.5,'light',0,1.57)},
    buoy:()=>{add('cone',0,1,0,1.8,2,1.8,'accent');tire(0,.5,0,2);add('sphere',0,2,0,.65,.65,.65,'light')},
    reef:()=>{rock(0,0,3);for(let x=-1;x<=1;x++)box(x*.55,1.3,0,.32,2,.3,'accent',0,0,-x*.45)},
    palm:()=>{add('cyl',0,2,0,.4,4,.4,'base');for(let j=0;j<6;j++)add('ico',Math.cos(j)*1.25,4,Math.sin(j)*1.25,3,.4,.85,'foliage',0,-j,.15)},
    board:()=>{for(let i=0;i<3;i++)add('sphere',i-1,1.2,0,.9,3,.22,i%2?'accent':'light',0,0,.3)},
    dock:()=>{box(0,.7,0,5,.3,2,'base');for(const x of [-2,2])for(const z of [-1,1])add('cyl',x,.5,z,.3,2,.3,'dark')},
    pearl:()=>{add('sphere',0,.4,0,3,.8,3,'rock');add('sphere',0,1,0,1.3,1.3,1.3,'light')},
    fin:()=>{add('wedge',0,0,0,.6,1.8,2.1,'dark');add('ring',0,.1,0,3,.32,3,'light',1.57)},
    raft:()=>{for(let i=-2;i<=2;i++)add('cyl',i*.6,.3,0,.6,4,.6,'base',1.57);box(.6,1,0,1,1,1,'light')},
    barn:()=>{box(0,1.5,0,4,3,3,'base');box(0,1,1.52,1.6,2,.1,'dark');for(const i of [-1,1])box(i,3.5,0,2.7,.2,3.6,'light',0,0,-i*.45)},
    hay:()=>{for(let i=-1;i<=1;i++)add('cyl',i,1+(i===0?1.6:0),0,2,2,2,'light',1.57)},
    tractor:()=>{box(0,1.3,0,3,1,1.7,'accent');box(-.8,2.3,0,1.3,1.4,1.6,'base');for(const i of [-1,1])for(const j of [-1,1])add('cyl',i,.8,j,.98-i*.5,.56,.98-i*.5,'dark',1.57)},
    ranch:()=>{for(const i of [-2,0,2])box(i,1,0,.22,2,.24,'base');for(const y of [.7,1.4])box(0,y,0,5,.28,.2,'light')},
    tank:()=>{for(const x of [-1,1])for(const z of [-1,1])box(x,2,z,.25,4,.25,'dark');add('cyl',0,4.1,0,3,2,3,'rock');add('cone',0,5.6,0,3.3,1.2,3.3,'base')},
    flowers:()=>{for(let i=-1;i<=1;i++){box(i,1,0,.08,2,.08,'foliage');add('cyl',i,2,0,.92,.17,.92,'light',1.57);add('sphere',i,2,.1,.5,.5,.2,'dark')}},
    silo:()=>{add('cyl',0,2.5,0,3,5,3,'rock');add('cone',0,5.6,0,3.4,1.2,3.4,'accent')},
    oak:()=>{add('cyl',0,1.7,0,.8,3.4,.8,'base');for(const i of [-1,0,1])add('ico',i,4-i*i,.2*i,3,3,3,'foliage')},
    cart:()=>{box(0,1.2,0,3,1,2,'base');for(const z of [-1,1])add('ring',0,.8,z,2,2,2,'dark')},
    grain:()=>{kinds.mill();box(0,1,0,1.5,2,1.5,'base')},
    cabin:()=>{kinds.barn();box(1,4.1,0,.5,1.6,.5,'dark')},
    alpine:()=>{pine(-.8,0,6);pine(1,0,4);rock(0,.7,1.8)},
    gondola:()=>{box(0,6,0,5,.12,.1,'dark');box(0,5,0,.12,2,.1,'dark');box(0,3,0,2.5,2,1.8,'accent');box(0,3.4,0,2.55,.8,1.86,'dark')},
    ski:()=>{for(const i of [-1,1])box(i,2,0,.15,4,.15,'accent');box(0,3,0,2,1,.1,'light')},
    peak:()=>{add('cone',0,3,0,6,6,6,'rock');add('cone',0,5,0,2.1,2.1,2.1,'light')},
    radio:()=>{add('cone',0,4,0,1.2,8,1.2,'base');add('cyl',0,6,0,2,.3,2,'light',.9);add('sphere',0,8,0,.44,.44,.44,'accent')},
    cairn:()=>{for(let i=0;i<5;i++)rock(.15*Math.sin(i),0,2-i*.3,i%2?'light':'base',i*.65)},
    ruin:()=>{arch('rock','light',3,4);rock(1.8,0,2)},
    tent:()=>{add('cone',0,1.5,0,4,3,4,'accent');box(0,.7,1,.8,1.4,.6,'dark')},
    sign:()=>{box(0,1.5,0,.3,3,.3,'base');for(const i of [-1,1])box(.5*i,2.2+i*.38,0,2,.5,.18,i===1?'accent':'light')},
    pine:()=>pine(0,0,4.8), grove:()=>{pine(-1.3,0,3.8);pine(1,0,4.6);pine(0,1,3.2)},
    spire:()=>{crystal(0,0,4);crystal(-.8,.4,2.6);crystal(.8,.1,2.1)},
    boulder:()=>{rock(0,0,3);rock(1.5,.4,1.3);rock(-1,.5,1.5,'light')},
    stands:()=>stand(), tires:()=>{for(let x=-2;x<=2;x++)for(let y=0;y<3;y++)tire(x*.73,.15+y*.28,0,.85)},
    lights:()=>{box(0,2.4,0,.18,4.8,.18,'base');box(0,4.5,0,2,.16,.18,'dark');for(let i=-1;i<=1;i++)box(i*.65,4.6,.12,.5,.42,.25,'light')},
    arch:()=>arch(), flags,
    tower:()=>{box(0,1.4,0,2,2.8,2,'base');box(0,2.9,0,2.7,.3,2.7,'dark');box(0,3.5,0,1.5,.9,1.5,'accent');add('cone',0,4.3,0,2,1,2,'light')},
    cedar:()=>pine(0,0,6,'foliage'),
    ferns:()=>{for(let i=0;i<5;i++){const x=(i-2)*.55;add('cone',x,.55,Math.sin(i)*.6,.7,1.1,.7,'foliage',0,0,(i-2)*.13)}},
    log:()=>{add('cyl',0,.5,0,1,3.8,1,'base',0,0,Math.PI/2);for(const x of [-1.9,1.9])add('cyl',x,.5,0,.76,.04,.76,'light',0,0,Math.PI/2)},
    mossrock:()=>{rock(0,0,2.7);add('ico',0,1.45,0,1.8,.55,1.5,'foliage');rock(-1.3,.3,1.1)},
    standsWood:()=>{stand('base','foliage',5);box(0,2,-2,5,.2,.25,'light')},
    fence:()=>{for(let x=-2;x<=2;x++)box(x, .8,0,.2,1.6,.2,'base');for(const y of [.5,1.2])box(0,y,0,4.5,.18,.18,'base')},
    lantern:()=>{box(0,1.6,0,.2,3.2,.2,'base');box(.65,3.1,0,1.5,.14,.16,'base');box(1.2,2.7,0,.5,.7,.5,'accent')},
    roots:()=>{arch('base','foliage',3,3);for(const x of [-1.7,1.7])add('ico',x,.3,0,1.5,.6,1.6,'base')},
    totem:()=>{box(0,1.5,0,.65,3,.65,'base');for(let y=.7;y<3;y+=.7)add('ico',0,y,.32,.6,.6,.25,'accent')},
    treehouse:()=>{pine(0,0,4);box(1.3,2.5,0,1.8,1.5,1.8,'base');add('cone',1.3,3.5,0,2.5,1.2,2.5,'dark')},
    obsidian:()=>{crystal(0,0,4,'dark');crystal(.8,.3,2.7,'accent');crystal(-.7,0,3,'dark')},
    vent:()=>{add('cyl',0,1,0,2,2,2,'rock');add('ring',0,2,0,2,2,2,'accent',Math.PI/2);add('ico',0,2.1,0,1.4,.3,1.4,'accent')},
    slag:()=>{for(let i=0;i<5;i++)rock(Math.cos(i*1.7)*1.1,Math.sin(i*1.7),1+i*.18,'rock')},
    basalt:()=>{for(let i=0;i<5;i++)add('cyl',(i-2)*.48,1+i*.19,0,.65,2+i*.38,.65,'rock')},
    standsMetal:()=>{stand('dark','accent',4);box(0,1.9,-1.6,5.4,.2,.4,'base')},
    steelwall:()=>{for(let i=-2;i<=2;i++){box(i*.8,.8,0,.72,1.6,.26,'base');box(i*.8,1.3,.15,.5,.1,.1,'accent')}},
    beacon:()=>{add('cyl',0,1.7,0,.5,3.4,.5,'dark');add('sphere',0,3.5,0,1,1,1,'accent')},
    forgegate:()=>{arch('dark','accent',4,3.7);for(const x of [-2,2])add('cyl',x,1.8,0,.85,3.6,.85,'base')},
    pipes:()=>{for(let i=0;i<3;i++){add('cyl',0,.6+i*.55,0,.5,4,.5,'base',0,0,Math.PI/2);add('ring',1.8,.6+i*.55,0,.6,.6,.6,'accent',0,Math.PI/2)}},
    cooling:()=>{add('cyl',0,1.6,0,2.6,3.2,2.6,'base');add('ring',0,3.1,0,2.8,2.8,2.8,'dark',Math.PI/2)},
    cactus:()=>{add('cyl',0,1.8,0,.65,3.6,.65,'foliage');for(const s of [-1,1]){box(s*.55,1.7,0,1,.35,.35,'foliage');add('cyl',s,2.05,0,.38,1.2,.38,'foliage')}},
    cacti:()=>{for(let i=-1;i<=1;i++){add('cyl',i*.9,1.1+(.3*(i===0)),0,.4,2.2+.6*(i===0),.4,'foliage');add('cyl',i*.9+.3,1.3,0,.25,.9,.25,'foliage')}},
    sandarch:()=>{arch('rock','light',3.7,2.7);rock(-1.9,0,1.6);rock(1.9,0,1.6)},
    sandrock:()=>{rock(0,0,3.1);rock(-1.2,0,1.8,'light')},
    standsSun:()=>{stand('rock','accent',3);box(0,1.7,-1.3,5,.15,.5,'light')},
    adobe:()=>{for(let y=0;y<3;y++)for(let x=0;x<5;x++)box((x-2)*.8+(y%2)*.3,.27+y*.52,0,.76,.48,.65,'rock')},
    solar:()=>{box(0,1.3,0,.2,2.6,.2,'base');box(0,2.5,0,2.8,.18,1.6,'dark',.35);box(0,2.62,0,2.5,.05,1.3,'accent',.35)},
    sunport:()=>{arch('rock','light',3.6,3);add('sphere',0,3.65,0,.8,.8,.8,'accent')},
    mill:()=>{add('cone',0,1.6,0,1.9,3.2,1.9,'base');for(let i=0;i<4;i++){const a=i*Math.PI/2;box(Math.sin(a)*.9,2.8+Math.cos(a)*.9,.55,.25,1.7,.12,'light',0,0,-a)}},
    watch:()=>{for(const x of [-.7,.7])for(const z of [-.7,.7])box(x,1.5,z,.17,3,.17,'base');box(0,2.9,0,2, .25,2,'rock');add('cone',0,3.6,0,2.5,1.2,2.5,'accent')},
    ramp:()=>{const v=spec.variant,w=spec.width;add('wedge',0,0,0,w,spec.height,3+v*.25,'base');for(const s of [-1,1])box(s*w*.43,spec.height*.52,0,.1,.1,3.2,'accent',-.28);if(v>1)for(let x=-1;x<=1;x++)box(x*w*.23,spec.height*.55,0,.1,.08,2.8,'light',-.28)},
    rocks:()=>{rock(-.45,0,1.2);rock(.45,.1,1.1,'light')},
    crystal:()=>{crystal(0,0,1.8);crystal(.55,0,1.1)},
    barrels:()=>{for(let i=0;i<=spec.variant*2;i++){const x=(i-spec.variant)*.65;add('cyl',x,.57,0,.65,1.14,.65,'base');for(const y of [.2,.9])add('ring',x,y,0,.68,.68,.68,'dark',Math.PI/2)}},
    cones:()=>{for(let i=0;i<3;i++){const x=(i-1)*.65,z=spec.variant?(i%2)*.6:0;box(x,.06,z,.48,.12,.48,'dark');add('cone',x,.45,z,.43,.8,.43,'accent')}},
    barrier:()=>{box(0,.68,0,2,.48,.3,'accent');for(const x of [-.75,.75])box(x,.35,0,.16,.7,.52,'dark');if(spec.variant)box(0,1.1,0,1.7,.18,.22,'light')},
    crates:()=>{box(-.25,.5,0,.95,1,.95,'base');box(.46,.44,.1,.8,.88,.8,'rock');if(spec.variant)box(-.1,1.43,0,.86,.86,.86,'base')},
    log:()=>{add('cyl',0,.43,0,.85,2,.85,'base',0,0,Math.PI/2);for(const x of [-1,1])add('cyl',x,.43,0,.65,.04,.65,'light',0,0,Math.PI/2)},
    spikes:()=>{for(let i=0;i<3;i++)add('cone',(i-1)*.65,.65,0,.55,1.3+i*.15,.55,'rock')},
    pillar:()=>{add('cyl',0,.9,0,1.15,1.8,1.15,'rock',0,0,.08);add('rock',.1,1.75,0,.9,.4,.9,'light')},
    panels:()=>{for(let i=-1;i<=1;i++)box(i*.65,.3,i%2*.3,.6,.12,1.3,'base',.28,0,.12)},
    grate:()=>{box(0,.08,0,2,.16,1.4,'dark');for(let i=-3;i<=3;i++)box(i*.26,.18,0,.09,.08,1.3,'base')},
    energy:()=>{for(const x of [-.85,.85])box(x,.65,0,.25,1.3,.35,'dark');for(let y=.35;y<1.2;y+=.35)box(0,y,0,1.6,.1,.18,'accent')},
    debris:()=>{rock(-.5,0,1.1);rock(.5,.2,1);add('ico',0,.35,-.4,.8,.6,.8,'base')}
  };
  (kinds[spec.kind]||(()=>rock(0,0,1)))();
  if(bank){
    for(const {geo,mat} of parts){
      const colors=new Float32Array(geo.attributes.position.count*3);
      for(let i=0;i<colors.length;i+=3)mat.color.toArray(colors,i);
      geo.setAttribute('color',new THREE.BufferAttribute(colors,3));
    }
    return mergeGeometries(parts.map(p=>p.geo),false);
  }
  const group=new THREE.Group();group.name=spec.name;
  const byMaterial=new Map();
  for(const part of parts){const a=byMaterial.get(part.mat)||[];a.push(part.geo);byMaterial.set(part.mat,a)}
  for(const [mat,geos] of byMaterial){const mesh=new THREE.Mesh(mergeGeometries(geos,false),mat);mesh.userData.sharedTrackGeometry=true;mesh.castShadow=category==='obstacle';mesh.receiveShadow=true;group.add(mesh)}
  return group;
}

export function getTrackModel(category,id) {
  const key=category+':'+id;
  if(!modelCache.has(key))modelCache.set(key,buildModel((category==='decor'?DECORATIONS:OBSTACLES)[id],category));
  return modelCache.get(key).clone();
}

export function decorationBank(id,count){
  const key='bank:'+id;
  if(!modelCache.has(key)){
    const high=buildModel(DECORATIONS[id],'decor',true);
    const low=buildModel(DECORATIONS[id],'decor',true,true);
    modelCache.set(key,{high,low:low.attributes.position.count<high.attributes.position.count*.85?low:null});
  }
  const {high,low}=modelCache.get(key);
  const mesh=new THREE.InstancedMesh(high,bankMaterial,count);
  mesh.userData.sharedTrackGeometry=true;mesh.userData.solid='land';
  mesh.userData.coarse=low;
  return mesh;
}

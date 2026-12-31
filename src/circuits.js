import {buildCrossings} from './air-crossing.js';
import {prepareEnvironment} from './environment.js';
import {shapeCircuit} from './coaster.js';
import * as THREE from 'three';
import {generateTechnicalPolygon,roundTechnicalPolygon,interiorAngles} from './technical-layout.js';

export const TAU = Math.PI * 2;
export const METERS_PER_UNIT = 3;
export const METERS_PER_CM = 60;
const UNITS_PER_CM = METERS_PER_CM / METERS_PER_UNIT;

export const GRAND_PRIX = [
  {name:'Aurora Boreal', region:'Cordilheira de gelo', theme:'ice', color:'#55e5ff', circuits:['Picos da Aurora','Vale dos Lobos','Geleira do Norte','Cristal Negro']},
  {name:'Floresta Selvagem', region:'Bosques ancestrais', theme:'forest', color:'#72e99a', circuits:['Trilha dos Cedros','Raízes do Vale','Mata Esmeralda','Cachoeira Verde']},
  {name:'Forja Vulcânica', region:'Campos de lava', theme:'lava', color:'#ff8853', circuits:['Caldeira Rubra','Rio de Magma','Forja de Obsidiana','Cinzas do Vulcão']},
  {name:'Desfiladeiro Solar', region:'Cânions dourados', theme:'desert', color:'#ffd36b', circuits:['Arco de Arenito','Dunas de Ouro','Passo do Falcão','Fenda Solar']},
  {name:'Além do Céu',region:'Órbita e ilhas flutuantes',theme:'sky',color:'#d4aaff',circuits:['Anéis de Órion','Espiral Lunar','Jardins Suspensos','Voo da Matilha']},
  {name:'Mar de Safira',region:'Lagos e profundezas',theme:'sea',color:'#31efea',circuits:['Cidade Submersa','Abismo Coral','Lago de Vidro','Maré Dupla']},
  {name:'Rali da Terra',region:'Campos e trilhas de barro',theme:'earth',color:'#f6bb7a',circuits:['Terra Batida','Fazenda do Sol','Vale dos Moinhos','Serra Vermelha']},
  {name:'Picos do Trovão',region:'Montanhas e precipícios',theme:'mountain',color:'#b1d8ff',circuits:['Serra do Lobo','Passo das Águias','Alto da Tempestade','Cume do Mundo']}
];

export const CIRCUITS = GRAND_PRIX.flatMap((gp, gpIndex) =>
  gp.circuits.map((name, round) => ({name, gpIndex, round, theme:gp.theme, seed:7319 + gpIndex * 1709 + round * 397}))
);

export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function makePolygon(random) {
  const count = 27 + Math.floor(random() * 12);
  for (let attempt = 0; attempt < 500; attempt++) {
    const radius = count * 7.4 / TAU;
    const phase = random() * TAU;
    const a = random() * TAU, b = random() * TAU, c = random() * TAU;
    const strength = Math.max(.45, 1 - attempt / 250);
    const stretch = 1 + (.08 + random()*.35)*strength, rotation=random()*TAU;
    const points = Array.from({length:count}, (_, i) => {
      const angle = phase + TAU * (i + (random() - .5) * .24) / count;
      const r = radius * (1 + strength * (.18*Math.sin(2*angle+a) + .09*Math.sin(3*angle+b) + .04*Math.sin(5*angle+c)));
      const x=Math.cos(angle)*r*stretch, y=Math.sin(angle)*r/stretch;
      return new THREE.Vector2(x*Math.cos(rotation)-y*Math.sin(rotation),x*Math.sin(rotation)+y*Math.cos(rotation));
    });
    const edges = points.map((p,i) => p.distanceTo(points[(i+1)%count]));
    const low = 5 / Math.min(...edges), high = 10 / Math.max(...edges);
    if (low > high) continue;
    const scale = low + (high-low) * (.35 + random()*.3);
    return points.map(p => p.multiplyScalar(scale));
  }
  throw new Error('Não foi possível fechar o polígono do circuito.');
}

const cache = new Map();
export function createCircuit(index) {
  if (cache.has(index)) return cache.get(index);
  const info = CIRCUITS[index];
  const random = seededRandom(info.seed);
  const technical=index>=16||info.round>=2;
  if(technical){random();random();random()}
  const target=technical?Math.floor(random()*9):0;
  const polygon = technical?generateTechnicalPolygon(random,target):makePolygon(random);
  const obtuse=interiorAngles(polygon).filter(a=>a>90.00001&&a<179.99999).length;
  const phases = [random()*TAU, random()*TAU, random()*TAU];
  const makeSmooth=()=>{
  const vertices = polygon.map((p,i) => {
    const t = TAU*i/polygon.length;
    const y = 8 + 5.2*Math.sin(2*t+phases[0]) + 3*Math.sin(3*t+phases[1]) + 1.2*Math.sin(5*t+phases[2]);
    return new THREE.Vector3(p.x*UNITS_PER_CM, y, p.y*UNITS_PER_CM);
  });
  const curve = new THREE.CatmullRomCurve3(vertices, true, 'centripetal');
  curve.arcLengthDivisions = 2048;
  const length = curve.getLength();
  const count = 1536;
  const samples = Array.from({length:count}, (_,i) => {
    const u = i/count, p = curve.getPointAt(u), tangent = curve.getTangentAt(u);
    const flat = Math.hypot(tangent.x,tangent.z) || 1;
    return {x:p.x,y:p.y,z:p.z,dx:tangent.x/flat,dz:tangent.z/flat,grade:tangent.y/flat,bank:.035*Math.sin(TAU*u*4+phases[1])};
  });
  return {samples,length};
  };
  const {samples,length,minRadius}=technical?roundTechnicalPolygon(polygon,UNITS_PER_CM,phases,info.theme):makeSmooth();
  const count=samples.length;
  const track = {technical,obtuse,minRadius,
    ...info, index, polygon:polygon.map(p=>[p.x,p.y]), length,
    lengthMeters:Math.round(length*METERS_PER_UNIT), samples,
    phaseForUnits: units => units*TAU/length,
    sample(phase, lane=0) {
      const f = ((phase/TAU%1)+1)%1*count, i=Math.floor(f), t=f-i;
      const a=samples[i], b=samples[(i+1)%count], lerp=(x,y)=>x+(y-x)*t;
      const dx=lerp(a.dx,b.dx), dz=lerp(a.dz,b.dz), n=Math.hypot(dx,dz)||1;
      return {x:lerp(a.x,b.x)+dz/n*lane, y:lerp(a.y,b.y)+lerp(a.bank,b.bank)*lane,
        z:lerp(a.z,b.z)-dx/n*lane, yaw:Math.atan2(dx,dz), grade:lerp(a.grade,b.grade),bank:lerp(a.bank,b.bank)};
    }
  };
  shapeCircuit(track);
  prepareEnvironment(track);
  buildCrossings(track);
  cache.set(index,track);
  return track;
}

export function circuitMapSvg(index) {
  const track=createCircuit(index), points=track.polygon;
  const xs=points.map(p=>p[0]), ys=points.map(p=>p[1]);
  const minX=Math.min(...xs), maxX=Math.max(...xs), minY=Math.min(...ys), maxY=Math.max(...ys);
  const scale=Math.min(180/(maxX-minX),90/(maxY-minY));
  const ox=(200-(maxX-minX)*scale)/2, oy=(110-(maxY-minY)*scale)/2;
  const path=points.map(([x,y],i)=>(i?'L':'M')+(ox+(x-minX)*scale).toFixed(1)+' '+(oy+(y-minY)*scale).toFixed(1)).join(' ')+' Z';
  return '<svg viewBox="0 0 200 110" aria-hidden="true"><path d="'+path+'" fill="none" stroke="currentColor" stroke-width="8" opacity=".18" stroke-linejoin="round"/><path d="'+path+'" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/></svg>';
}

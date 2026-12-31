import {hazardLane} from './districts.js';
import {targetGate,chargeApproach,flyAI,airCue,approachGap,laneDistance,resetAirRun} from './air-crossing.js';
import {activate,nearest,rare,timers,traps,trapHit,tickPowers} from './powers.js';
import {createChaseCamera} from './chase-camera.js';
import {KO_TIME,returnToRace,tickProtection,canTarget,heavyCollision} from './knockout.js';
import {jump,gravity,touchDown,releaseSuspension,mass} from './impacts.js';
import {classify,showStandings,points} from './cup.js';
import {previewSeconds,mountPreview,previewCamera,victoryLap} from './cinematic.js';
import {cockpit} from './steering.js';
import {racingDetail} from './race-lod.js';
import {riderPlane,dress,faceCamera} from './rider.js';
import {special,editions,riderId} from './editions.js';
import {atmosphere} from './lighting.js';
import {checkPass,scoredDistance,gateCue} from './checkpoints.js';
import {inTunnel} from './environment.js';
import * as THREE from 'three';
import {TAU, createCircuit, METERS_PER_UNIT} from './circuits.js';
import {KART_WIDTH, KART_LENGTH, LANE_CENTERS, gridSlot, drawGrid} from './road.js';
import {forkProgress, roadOffset} from './shortcut.js';
import {resolveKartContacts} from './kart-contacts.js';
import {pickRacingLine} from './racing-line.js';
import {createImpactSparks} from './impact-sparks.js';
import {buildCircuitWorld,disposeCircuitWorld} from './track-world.js';
import {modesMarkup,grandPrixMarkup,courseMarkup} from './championship-ui.js';
import './championship.css';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/barlow-condensed/latin-900.css';
import '@fontsource/barlow-condensed/latin-900-italic.css';
import '@fontsource/nunito/latin-700.css';
import '@fontsource/nunito/latin-900.css';
import './style.css';
import './home.css';
import './flow.css';

const root=document.querySelector('#app'),ui=document.createElement('div');ui.id='ui';root.appendChild(ui);
const fullscreenButton=document.createElement('button');fullscreenButton.className='fullscreen-toggle';fullscreenButton.type='button';fullscreenButton.title='Ativar tela cheia';fullscreenButton.setAttribute('aria-label','Ativar tela cheia');fullscreenButton.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>';root.appendChild(fullscreenButton);
function syncFullscreenButton(){const active=!!document.fullscreenElement,label=active?'Sair da tela cheia':'Ativar tela cheia';fullscreenButton.title=label;fullscreenButton.setAttribute('aria-label',label);fullscreenButton.innerHTML=active?'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3v3H5M16 3v3h3M8 21v-3H5M16 21v-3h3"/></svg>':'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>';fullscreenButton.classList.toggle('is-fullscreen',active)}
fullscreenButton.addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else{fullscreenButton.title='Tela cheia indisponível — use F11';fullscreenButton.setAttribute('aria-label','Tela cheia indisponível — use F11');toast('TELA CHEIA INDISPONÍVEL — USE F11')}}catch{fullscreenButton.title='Tela cheia bloqueada pelo navegador — use F11';fullscreenButton.setAttribute('aria-label','Tela cheia bloqueada pelo navegador — use F11');toast('NAVEGADOR BLOQUEOU A TELA CHEIA — USE F11')}});document.addEventListener('fullscreenchange',syncFullscreenButton);syncFullscreenButton();
const clamp=THREE.MathUtils.clamp,mix=THREE.MathUtils.lerp;
import {drivers,driverSelection} from './drivers.js';
import {createPowerFX} from './power-fx.js';
import {limitMotion,angleDelta,applyEngine,driveAI,manualSteer,advanceHuman,updateDrift,chargeDrift,gearFor} from './handling.js';
import './driver-stats.css';
import {playerName,bindProfile,mountControls,touch,resetTouch} from './player-ui.js';
import './mobile.css';
import {tune,preset} from './parts.js';
import {makeGarage} from './garage.js';
import {fitKit,deployWings,rollTyres} from './kart-kit.js';
import {immersion,submerge} from './submarine.js';
import {resolveCrates,animateCrate,refill,stealBoxes,cargoRenderer} from './pickups.js';
import {updateFlight} from './flight.js';
import {drawTurnGuide} from './turn-guide.js';
import {createLobby} from './lobby.js';
import {packRace,readRace,netInput,playback} from './network.js';
import {createAudio} from './audio.js';
import {createProgress,feat,guide,trophies} from './achievements.js';
import './achievements.css';
import {mountHUD,paintItem} from './race-hud.js';
import './race-hud.css';
const progress=createProgress({getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v)});
const mixer=createAudio();
const S={gpIndex:0,circuitIndex:0,championship:false,round:0,cupScores:[],view:'home',selected:4,racers:[],crates:[],hazards:[],ramps:[],obstacles:[],secret:null,particles:null,paused:false,countdown:3,time:0,nitro:26,score:0,message:'',messageTime:0,lookBack:false,settings:{shake:false,snow:true},padFamily:'keyboard',padName:'',padIndex:-1,oldButtons:[],focus:0,repeat:0,optionReturn:'home'};
const remotes=new Map();
let choice=null,timeline,sequence=0,recentInputs=[],netClock=0, pendingItems=0, spectator=false;
const lobby=createLobby({ui,drivers,unlocked:progress.unlocked,onBack:renderHome,
  onWait(){choice=null;setView('lobby')},
  onPick(used,submit){
    if(!choice){S.previewEdition=0;S.pick=S.selected}
    choice={used,submit};
    if(used.includes(S.pick)){S.pick=drivers.findIndex((_,i)=>!used.includes(i));S.previewEdition=0}
    renderCharacters();
  },
  onGarage(slot,submit,edition){choice=null;openGarage(slot,kit=>{setView('lobby');submit(kit)},goOnline,true,edition)},
  onStart({trackIndex,players,slot,cup,stages}){
    timeline=playback();sequence=0;recentInputs=[];choice=null;S.netFrame=0;
    remotes.clear();pendingItems=0;netClock=0;spectator=slot===null;
    S.championship=cup;S.stages=stages;S.selected=slot??players[0].slot;
    setCircuit(trackIndex);startRace();
  },
  onInput(slot,input){
    if(!lobby.host||S.view!=='race'||!S.racers[slot]||S.racers[slot].ai)return;
    const last=remotes.get(slot);
    if(input.action===0||input.action===1){useItem(input.action,S.racers[slot],!!input.look);return}
    if(!Number.isSafeInteger(input.seq))return;
    if(last&&input.seq<=last.seq){last.pressed|=input.pressed&3;return}
    remotes.set(slot,{...netInput(input),seq:input.seq,at:performance.now(),pressed:(last?.pressed||0)|(input.pressed&3)});
  },
  onSnapshot(data){
    if(S.view!=='race'||!timeline.push(data))return;
    if(data.done&&readRace(S,data,pointAt,powerFX)){S.finalOrder=data.order;renderResults()}
  },
  onEnd(message){
    choice=null;
    if(S.view==='results')return;
    S.online=false;setView('lobby');lobby.open();
    const el=ui.querySelector('#net-status');if(el)el.textContent=message;
  }
});
function goOnline(){
  choice=null;S.online=false;
  setView('lobby');lobby.open();
}
const scene=new THREE.Scene();scene.background=new THREE.Color('#07172b');scene.fog=new THREE.FogExp2('#07172b',.0048);
const followKart=createChaseCamera();
const camera=new THREE.PerspectiveCamera(54,innerWidth/innerHeight,.1,650);
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.16;root.prepend(renderer.domElement);
const ambient=new THREE.HemisphereLight(0x9ddfff,0x253452,1.55);scene.add(ambient);
const moonLight=new THREE.DirectionalLight(0xa9e3ff,2.7);moonLight.position.set(-20,32,17);moonLight.castShadow=true;moonLight.shadow.mapSize.set(1024,1024);moonLight.shadow.camera.left=-42;moonLight.shadow.camera.right=42;moonLight.shadow.camera.top=42;moonLight.shadow.camera.bottom=-42;scene.add(moonLight);
const fill=new THREE.PointLight(0x22d8ff,42,72,2);scene.add(fill);
const mat=(color,roughness=.8,extra={})=>new THREE.MeshStandardMaterial({color,roughness,...extra});
const sky=new THREE.Group();
const skyMaterial=new THREE.ShaderMaterial({
  side:THREE.BackSide,depthWrite:false,
  uniforms:{horizon:{value:new THREE.Color()},zenith:{value:new THREE.Color()},
    stars:{value:0},sunDir:{value:new THREE.Vector3()}},
  vertexShader:'varying vec3 direction; void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:atmosphere
});
const skyDome=new THREE.Mesh(new THREE.SphereGeometry(480,32,16),skyMaterial);skyDome.renderOrder=-1000;sky.add(skyDome);
const skySun=new THREE.Mesh(new THREE.SphereGeometry(8,24,16),new THREE.MeshBasicMaterial({color:0xffffff,fog:false,toneMapped:false}));sky.add(skySun);
const haloCanvas=document.createElement('canvas');haloCanvas.width=128;haloCanvas.height=128;
const haloCtx=haloCanvas.getContext('2d'),haloGradient=haloCtx.createRadialGradient(64,64,8,64,64,63);
haloGradient.addColorStop(0,'rgba(255,255,255,.55)');haloGradient.addColorStop(.35,'rgba(255,255,255,.18)');haloGradient.addColorStop(1,'rgba(255,255,255,0)');
haloCtx.fillStyle=haloGradient;haloCtx.fillRect(0,0,128,128);
const skyHalo=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(haloCanvas),transparent:true,depthWrite:false,fog:false,blending:THREE.AdditiveBlending}));
skyHalo.scale.set(55,55,1);sky.add(skyHalo);scene.add(sky);

function box(parent,x,y,z,sx,sy,sz,m,cast=true){const o=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),m);o.position.set(x,y,z);o.castShadow=cast;o.receiveShadow=true;parent.add(o);return o}
let currentTrack=createCircuit(0),trackWorld=null;
function setCircuit(index){
  if(trackWorld&&currentTrack.index===index){S.circuitIndex=index;S.gpIndex=currentTrack.gpIndex;S.round=currentTrack.round;return}
  const next=createCircuit(index);
  if(trackWorld)disposeCircuitWorld(trackWorld.root,scene);
  currentTrack=next;S.circuitIndex=index;S.gpIndex=next.gpIndex;S.round=next.round;
  trackWorld=buildCircuitWorld(next,scene);
  S.crates=trackWorld.crates;S.ramps=trackWorld.ramps;S.obstacles=trackWorld.obstacles;S.secret=trackWorld.shortcut;
  const start=next.sample(0);camera.position.set(start.x+12,start.y+14,start.z+16);
  const {light,biome}=next;
  scene.background.set(light.fog);scene.fog.color.set(light.fog);
  scene.fog.density=biome==='space'?.0026:biome==='deep'?.008:light.dark?.0041:.00345;
  ambient.color.set(light.ambient);ambient.intensity=light.fill;
  moonLight.color.set(light.light);moonLight.intensity=light.strength;
  fill.color.set(light.dark?'#a5ebff':'#fff1cf');
  skyMaterial.uniforms.horizon.value.set(light.fog);
  skyMaterial.uniforms.zenith.value.set(light.sky);
  skyMaterial.uniforms.stars.value=light.dark&&biome!=='deep'?1:0;
  skySun.material.color.set(light.light);skyHalo.material.color.set(light.light);
  skySun.scale.setScalar(light.dusk?1.62:1);
  const direction=new THREE.Vector3(Math.sin(start.yaw+.35),light.height,Math.cos(start.yaw+.35)).normalize().multiplyScalar(270);
  skyMaterial.uniforms.sunDir.value.copy(direction).normalize();
  skySun.position.copy(direction);skyHalo.position.copy(direction);
}
function pointAt(progress,lane=0){return currentTrack.sample(progress,lane)}
function phaseUnits(units){return currentTrack.phaseForUnits(units)}
import {driftFX} from './drift-fx.js';
const trails=driftFX(scene);
const sparks = createImpactSparks(scene);
const powerFX=createPowerFX(scene);
const speedScale = 20 / 3.6 / METERS_PER_UNIT * 5.25;
function raceOrder(){
  return [...S.racers].sort((a,b)=>a.finished && b.finished
    ? a.finishTime-b.finishTime
    : a.finished ? -1 : b.finished ? 1 : scoredDistance(b,trackWorld.gates)-scoredDistance(a,trackWorld.gates) || a.slot-b.slot);
}
function racerPoint(r){
  if(r.free)return {...r.free,y:r.free.y-r.jumpY,yaw:r.travel,grade:0,bank:0};
  if (r.shortcut) {
    const t = forkProgress(r.distance, S.secret);
    if (t >= 0 && t <= 1) return S.secret.sample(t, r.lane);
  }
  return pointAt(r.distance, r.lane);
}
setCircuit(0);
const drawCargo=cargoRenderer(scene,S.crates[0].group.children[0]);
function kartTube(parent,points,radius,material){const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(p[0],p[1],p[2]))),mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,Math.max(12,points.length*7),radius,8,false),material);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh}
function kartRod(parent,a,b,radius,material){const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),direction=end.clone().sub(start),mesh=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,direction.length(),10),material);mesh.position.copy(start).add(end).multiplyScalar(.5);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),direction.normalize());mesh.castShadow=true;parent.add(mesh);return mesh}
function kartPanel(parent,points,y,material,slope=0){const shape=new THREE.Shape();shape.moveTo(points[0][0],points[0][1]);for(let i=1;i<points.length;i++)shape.lineTo(points[i][0],points[i][1]);shape.closePath();const geometry=new THREE.ExtrudeGeometry(shape,{depth:.16,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.035,bevelThickness:.035});geometry.rotateX(Math.PI/2);if(slope){const positions=geometry.attributes.position;for(let i=0;i<positions.count;i++)positions.setY(i,positions.getY(i)-Math.max(0,positions.getZ(i)-.55)*slope);positions.needsUpdate=true;geometry.computeVertexNormals()}const mesh=new THREE.Mesh(geometry,material);mesh.position.y=y;mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh}
function batchKartMeshes(group,body){const batches=new Map();for(const mesh of group.children){if(!mesh.isMesh)continue;const list=batches.get(mesh.material)||[];list.push(mesh);batches.set(mesh.material,list)}let bodyMesh=body;for(const [material,meshes] of batches){if(meshes.length<2)continue;const geometries=meshes.map(mesh=>{mesh.updateMatrix();const geometry=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();geometry.applyMatrix4(mesh.matrix);return geometry}),merged=mergeGeometries(geometries,false);if(!merged)continue;const combined=new THREE.Mesh(merged,material);combined.castShadow=meshes.some(mesh=>mesh.castShadow);combined.receiveShadow=meshes.some(mesh=>mesh.receiveShadow);for(const mesh of meshes)group.remove(mesh);group.add(combined);if(meshes.includes(body))bodyMesh=combined}return bodyMesh}
function makeKart(d,i){
 const g=new THREE.Group(),paint=mat(d.color,.36,{metalness:.25}),trim=mat('#e9f7ff',.3,{metalness:.58}),frame=mat('#465b70',.48,{metalness:.68}),dark=mat('#121b28',.6,{metalness:.25}),rubber=mat('#111820',.72),rim=mat(d.color,.3,{metalness:.55}),lamp=mat('#d9fbff',.2,{emissive:'#60eaff',emissiveIntensity:2.3}),tail=mat('#ff405e',.25,{emissive:'#ff173d',emissiveIntensity:1.2});
 // Compact open-frame chassis with a low seat and visible mechanical structure.
 box(g,0,.31,0,1.08,.18,2.72,dark);
 for(const side of [-1,1]){
  kartTube(g,[[side*.48,.31,-1.42],[side*.73,.31,-1.14],[side*.75,.33,.65],[side*.49,.35,1.39]],.065,frame);
  kartTube(g,[[side*.76,.3,-1.25],[side*.78,.32,.93]],.045,trim);
 }
 kartTube(g,[[-.65,.35,-1.35],[0,.34,-1.55],[.65,.35,-1.35]],.07,frame);
 kartTube(g,[[-.62,.34,1.25],[0,.34,1.53],[.62,.34,1.25]],.07,frame);
 const body=box(g,0,.36,0,.66,.17,1.75,paint);
 for(const z of [1.02,-1.02])kartRod(g,[-1.1,.4,z],[1.1,.4,z],.075,frame);
 for(const side of [-1,1]){
  box(g,side*.47,.45,1.48,.15,.07,.12,lamp);
  box(g,side*.46,.43,-1.49,.19,.13,.1,tail);
 }
 // Seat, steering column, and a recognizable steering wheel.
 box(g,0,.53,-.28,.73,.13,.82,dark);
 box(g,0,.82,-.65,.68,.65,.18,mat('#1a2635',.5));
 for(const side of [-1,1])box(g,side*.39,.69,-.3,.12,.25,.62,frame);
 kartRod(g,[0,.64,.67],[0,1.085,.37],.045,frame);
 // Front bumper, pedals, and race-number panel.
 kartTube(g,[[-.77,.35,1.2],[-.85,.35,1.48],[-.48,.36,1.62],[0,.36,1.66],[.48,.36,1.62],[.85,.35,1.48],[.77,.35,1.2]],.075,trim);
 box(g,-.17,.45,.91,.18,.055,.27,frame);box(g,.17,.45,.91,.18,.055,.27,frame);
 const numberCanvas=document.createElement('canvas');numberCanvas.width=128;numberCanvas.height=128;const numberCtx=numberCanvas.getContext('2d');numberCtx.fillStyle='#ecf6ff';numberCtx.fillRect(0,0,128,128);numberCtx.fillStyle='#122338';numberCtx.font='bold italic 88px sans-serif';numberCtx.textAlign='center';numberCtx.textBaseline='middle';numberCtx.fillText(String(i+1).padStart(2,'0'),64,68);const numberMap=new THREE.CanvasTexture(numberCanvas);numberMap.colorSpace=THREE.SRGBColorSpace;const numberPlate=new THREE.Mesh(new THREE.PlaneGeometry(.42,.42),mat('#ffffff',.4,{map:numberMap}));numberPlate.rotation.x=-Math.PI/2+Math.atan(.16);numberPlate.position.set(0,.72-(1.08-.55)*.16+.045,1.08);g.add(numberPlate);
 const driver=riderPlane();
 g.userData.body=batchKartMeshes(g,body);
 g.userData.driver=driver;g.userData.distant=riderPlane();
 const thrown=new THREE.Group(),twin=riderPlane(true);
 thrown.add(twin);thrown.visible=false;
 g.userData.ejectedSprite=thrown;
 g.userData.controls=cockpit(drivers[i].color);
 g.add(driver,g.userData.controls.group);scene.add(g,thrown);return g
}
const kartGroups=drivers.map(makeKart);
const details=kartGroups.map((g,i)=>racingDetail(scene,g,drivers[i].color));
const garage=makeGarage(ui,renderer,scene,drivers,kartGroups);
function openGarage(i,done=startRace,back=renderCharacters,online=false,edition=S.edition){
  const variant=special(i,edition);
  if(variant&&!progress.unlocked(variant))return;
  setView('garage');
  garage.open(i,done,back,online,variant);
}
function createRacer(i,ai){
  const kit=ai?[i,(i*3)%10,(i*7)%10,(i*9)%10]:lobby.active?lobby.players.find(p=>p.slot===i)?.kit:special(i,S.edition)?.kit||preset(i);
  const d=tune(drivers[i],i,kit);
  d.rider=riderId(i,d.edition);
  dress(kartGroups[i],d.rider);
  fitKit(kartGroups[i],d.color,d.kit);
  const slot=S.grid[i];
  const {lane,offset} = gridSlot(slot);
  return {
    ...d, index:i, ai, slot,laps:0,nextGate:0,missed:false,free:null, group:kartGroups[i], distance:phaseUnits(offset),
    speed:0, lane, targetLane:lane, steerSpeed:0, pushSpeed:0, nextDecision:.85+slot*.03,
    jumpY:0, verticalVelocity:0, grounded:true, jumpCharge:0, airTime:0,
    jumpHeldLast:false, trickHeldLast:false, trickTimer:0, drifting:false, driftTime:0,
    bearing:null, travel:null, slip:0, driftSide:0, scrape:0, score:0,nitro:26,
    boostTime:0, nitroActive:false, shield:0, contactUntil:new Float32Array(drivers.length),
    knockTime:0, knockSource:null, slideYaw:0, turnRate:0, heading:0, spin:0, spinTime:0,
    trackHitCooldown:0, rampCooldown:0, shortcut:false, hitTimer:0, recovery:0,
    ejected:false, ghost:false, falling:false, ejectionTimer:0, ejectionSide:1, finished:false,
    ejectionKartPosition:new THREE.Vector3(), ejectionKartVelocity:new THREE.Vector3(),
    ejectionDriverPosition:new THREE.Vector3(), ejectionDriverVelocity:new THREE.Vector3(),
    reserve:0,protectCargo:0,steals:0,collected:0,feats:0,items:[i===1?'Turbo':null,null],nextUse:2.5,stamina:d.air,airRest:0,flying:false,flightSpent:false,
    aiPhase:Math.random()*TAU
  };
}
function placeRacer(r){
  const elapsed=Math.max(0,S.time-(r.wingTime||0));
  r.wingTime=S.time;
  r.wingAmount=clamp((r.wingAmount||0)+(r.flying?1:-1)*elapsed*5.5,0,1);
  deployWings(r.group,r.wingAmount);
  if(r.ejected){const p=pointAt(r.distance,r.lane);r.group.position.copy(r.ejectionKartPosition);if(r.falling){
    r.group.rotation.set(-r.ejectionSpin*.28,p.yaw,r.ejectionSide*r.ejectionSpin*.36,'YXZ');
    r.group.userData.driver.visible=true;
    r.group.userData.ejectedSprite.visible=false;return;
  }
  r.group.rotation.set(r.ejectionSpin*.8,p.yaw+r.ejectionSpin*.45,r.ejectionSpin);r.group.userData.driver.visible=false;
    const thrown=r.group.userData.ejectedSprite;
    thrown.visible=true;thrown.position.copy(r.ejectionDriverPosition);
    thrown.rotation.set(r.ejectionSpin*.6,p.yaw+r.ejectionSpin,r.ejectionSpin*.9);return;
  }
  const p=racerPoint(r),pitch=p.pitch??Math.atan(p.grade);
  const submerged=immersion(currentTrack,r.distance,p.y+r.jumpY);
  submerge(r.group,submerged);
  r.aimYaw=r.travel??p.yaw+r.heading;
  r.aimPitch=pitch;
  const lift=.08+r.jumpY+submerged*(.12+.046*Math.sin(S.time*4+r.index));
  r.group.position.set(p.x-lift*Math.sin(p.yaw)*Math.sin(pitch),p.y+lift*Math.cos(pitch),p.z-lift*Math.cos(p.yaw)*Math.sin(pitch));
  const yaw=p.yaw+r.heading+r.slideYaw+r.spin;
  r.group.rotation.set(-pitch,p.yaw,Math.atan(p.bank||0),'YXZ');
  r.group.rotateY(yaw-p.yaw);
  if(r.free){r.group.rotateX(-Math.atan2(r.verticalVelocity,54));r.group.rotateZ(r.wheelInput*.22)}
  if(r.trickTimer>0)r.group.rotateX(r.trickTimer/.28*TAU);
  r.group.userData.driver.visible=true;r.group.userData.ejectedSprite.visible=false;
  r.group.userData.body.material.emissive.set(r.shield>0?'#2fe8ff':'#000000');r.group.userData.body.material.emissiveIntensity=r.shield>0?.75:0;
}
function ejectRacer(r,side=1,missile=false){
  if(r.ejected||r.finished||(missile?(r.ghost||r.shield>0):!r.free))return false;
  r.heavyKO=heavyCollision(r,missile,S.time);
  r.falling=!missile;
  r.ghost=false;r.recovery=0;r.shield=0;
  for(const key of timers)r[key]=0;
  const p=racerPoint(r),out=new THREE.Vector3(Math.cos(p.yaw)*side,0,-Math.sin(p.yaw)*side),forward=new THREE.Vector3(Math.sin(p.yaw),0,Math.cos(p.yaw));
  r.travel=r.bearing=null;r.heading=0;r.slip=r.driftSide=0;
  r.ejected=true;r.flying=false;r.ejectionTimer=KO_TIME;r.ejectionSide=side;r.ejectionSpin=0;
  r.knockSource=null; r.knockTime=0; r.spinTime=0; r.spin=0;
  r.turnRate=0; r.heading=0; r.slideYaw=0; r.boostTime=0; r.nitroActive=false;
  const launch=r.falling?2:1.3;
  const forwardSpeed=Math.min(3,r.speed*.6);
  r.ejectionKartPosition.set(p.x,p.y+r.jumpY+.08,p.z);
  r.ejectionGround=r.ejectionKartPosition.y;
  r.ejectionKartVelocity.copy(out).multiplyScalar(launch).addScaledVector(forward,forwardSpeed);
  r.ejectionKartVelocity.y=r.falling?1:5.8;
  r.ejectionDriverPosition.copy(r.ejectionKartPosition).add(new THREE.Vector3(0,1.25,0));
  r.ejectionDriverVelocity.copy(out).multiplyScalar(launch+2).addScaledVector(forward,forwardSpeed+1);
  r.ejectionDriverVelocity.y=9.1;
  r.free=null;r.surfaceV=null;
  r.speed=0; r.pushSpeed=0; r.steerSpeed=0; r.drifting=false; r.driftTime=0; r.trickTimer=0;
  r.grounded=false;r.group.userData.driver.visible=r.falling;r.group.userData.ejectedSprite.visible=!r.falling;
  if(r.heavyKO)r.group.visible=false;
  if(!r.ai)tell(r,missile?'NOCAUTE POR MÍSSIL!':'FORA DA PISTA!',KO_TIME);
  return true;
}
function updateEjection(r,dt){
  r.ejectionTimer-=dt;
  if(!r.heavyKO){
    r.ejectionSpin+=dt*10;r.ejectionKartVelocity.y-=18*dt;r.ejectionDriverVelocity.y-=19*dt;
    for(const v of [r.ejectionKartVelocity,r.ejectionDriverVelocity]){v.x*=Math.pow(.985,dt*60);v.z*=Math.pow(.985,dt*60)}
    r.ejectionKartPosition.addScaledVector(r.ejectionKartVelocity,dt);r.ejectionDriverPosition.addScaledVector(r.ejectionDriverVelocity,dt);
    const terrain=trackWorld.ground(r.ejectionKartPosition.x,r.ejectionKartPosition.z)+.08;
    const impactY=r.falling?terrain:Math.max(terrain,r.ejectionGround);
    if(r.ejectionKartPosition.y<impactY){
      r.ejectionKartPosition.y=impactY;
      r.ejectionKartVelocity.multiplyScalar(.54);
      r.ejectionKartVelocity.y=Math.abs(r.ejectionKartVelocity.y)*.45;
    }
    r.ejectionDriverPosition.y=Math.max(r.ejectionGround+.25,r.ejectionDriverPosition.y);
  }
  if (r.ejectionTimer <= 0) {
    const failed=approachGap(currentTrack,r);
    if(failed&&r.nextGate>=failed.gate&&r.nextGate<=failed.gate+1&&laneDistance(currentTrack,r)<failed.end+12){
      r.nextGate=failed.gate;
      resetAirRun(r,failed,currentTrack);
    }
    if(r.missed){
      r.distance=r.laps*TAU+(r.nextGate?trackWorld.gates[r.nextGate-1].phase:0)+phaseUnits(10);
      r.missed=false;r.shortcut=false;
    }
    const floor = r.distance < 0 ? r.distance : Math.floor(r.distance/TAU)*TAU;
    r.distance = Math.max(floor, r.distance-phaseUnits(8));
    const recover=trackWorld.gates[r.nextGate];
    if(r.nextGate<6&&r.distance%TAU>recover.phase&&r.distance%TAU<5.99){
      r.distance=r.laps*TAU+recover.phase-phaseUnits(20);
    }
    if (r.shortcut && forkProgress(r.distance,S.secret)<0) r.shortcut=false;
    const gap=approachGap(currentTrack,r);
    if(gap&&laneDistance(currentTrack,r)>=gap.start-8&&laneDistance(currentTrack,r)<=gap.end){
      r.nextGate=Math.min(r.nextGate,gap.gate);
      resetAirRun(r,gap,currentTrack);
    }
    const loop=racerPoint(r).loop;
    if(loop){
      r.distance=Math.floor(r.distance/TAU)*TAU+loop.entry-phaseUnits(65);
      r.shortcut=false;
    }
    // Prefer a clear lane near the collision rather than landing in traffic.
    const offset = roadOffset(r,S.secret);
    const cost = lane => {
      let penalty = r.falling?Math.abs(lane):Math.abs(lane - r.lane - r.ejectionSide);
      for(const other of S.racers) {
        if(other===r || other.finished || other.ejected) continue;
        const gap = (other.distance-r.distance)/TAU;
        if(Math.abs(gap-Math.round(gap))*currentTrack.length < KART_LENGTH*2 &&
          Math.abs(lane+offset-other.lane-roadOffset(other,S.secret)) < KART_WIDTH) penalty+=20;
      }
      return penalty;
    };
    r.targetLane = r.lane = LANE_CENTERS.reduce((a,b)=>cost(a)<=cost(b)?a:b);
    r.previousDistance=r.distance;
    returnToRace(r,racerPoint(r),speedScale);
    if(!r.ai){tell(r,'DE VOLTA À PISTA  •  INVENCÍVEL POR 3 S',1);}
  }
}
const keys=Object.create(null);
const tapped=new Set();
window.addEventListener('keydown',e=>{
  if(document.querySelector('.slk-editor[open]'))return;
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();
  if(S.view==='garage'){
    if(e.code==='Escape')garage.back();
    else if(e.code==='Enter'){e.preventDefault();garage.accept()}
    else if(e.code.startsWith('Arrow'))garage.move(Number(e.code==='ArrowRight')-Number(e.code==='ArrowLeft'),Number(e.code==='ArrowDown')-Number(e.code==='ArrowUp'));
    return;
  }
  if(S.view!=='race'&&S.view!=='lobby'){
    if(e.code==='Escape')goBack();
    if(e.code.startsWith('Arrow')){
      const stride=S.view==='characters'?3:S.view==='course'?2:1;
      moveFocus(e.code==='ArrowRight'?1:e.code==='ArrowLeft'?-1:e.code==='ArrowDown'?stride:-stride);
      focusTargets()[S.focus]?.focus({preventScroll:true});
    }
    if(e.code==='Enter'&&!e.target.closest?.('button')){e.preventDefault();activateFocus()}
    return;
  }
  keys[e.code]=true;
  if(e.repeat || S.view!=='race')return;
  if(e.code==='Escape'||e.code==='KeyP'){togglePause();return}
  if(!S.online&&!S.paused&&S.countdown>3&&e.code==='Enter')S.countdown=3;
  if(S.paused || S.countdown>0)return;
  if(e.code==='Space'||e.code==='KeyF')tapped.add(e.code);
  if(e.code==='KeyQ'||e.code==='Digit1')useItem(0);
  if(e.code==='KeyE'||e.code==='Digit2')useItem(1);
});
window.addEventListener('keyup',e=>keys[e.code]=false);
window.addEventListener('blur',()=>{
  for(const k in keys)keys[k]=false;
  tapped.clear();
  if(S.view==='race'&&!S.paused&&!lobby.active)togglePause();
});
const families={xbox:{name:'XBOX',south:'A',east:'B',west:'X',north:'Y',lb:'LB',rb:'RB',lt:'LT',rt:'RT',start:'MENU',l3:'L3',r3:'R3'},dualsense:{name:'DUALSENSE',south:'×',east:'○',west:'□',north:'△',lb:'L1',rb:'R1',lt:'L2',rt:'R2',start:'OPTIONS',l3:'L3',r3:'R3'},pro:{name:'PRO CONTROLLER',south:'B',east:'A',west:'Y',north:'X',lb:'L',rb:'R',lt:'ZL',rt:'ZR',start:'+',l3:'L3',r3:'R3'},generic:{name:'CONTROLE',south:'A',east:'B',west:'X',north:'Y',lb:'L1',rb:'R1',lt:'L2',rt:'R2',start:'START',l3:'L3',r3:'R3'}};
function identifyPad(id){
  // Some Xbox devices report "Xbox Wireless Controller", so check the
  // explicit names and vendor IDs before Sony's generic Bluetooth name.
  if(/xbox|xinput|microsoft|\b045e\b/i.test(id))return 'xbox';
  if(/nintendo|pro\s*controller|switch|joy.?con|\b057e\b/i.test(id))return 'pro';
  if(/dual.?sense|dual.?shock|playstation|wireless controller|sony|\b054c\b/i.test(id))return 'dualsense';
  return 'generic';
}
function readPad(dt){
  let pads=[];
  try{pads=[...(navigator.getGamepads?.()||[])].filter(p=>p&&p.connected)}catch{}
  const pad=pads.find(p=>p.index===S.padIndex)||pads[0]||null,just=new Set();
  if(pad){
    S.padIndex=pad.index;
    const family=identifyPad(pad.id);
    if(family!==S.padFamily){S.padFamily=family;S.padName=families[family].name;refreshController()}
    const down=pad.buttons.map(b=>b.pressed||b.value>.55);
    down.forEach((v,i)=>{if(v&&!S.oldButtons[i])just.add(i)});
    if(just.size)mixer.unlock();
    S.oldButtons=down;
  }else{
    S.padIndex=-1;
    if(S.padFamily!=='keyboard'){S.padFamily='keyboard';S.padName='';S.oldButtons=[];refreshController()}
  }
  const x=pad?.axes?.[0]||0,y=pad?.axes?.[1]||0;
  if(S.view!=='race'&&pad){
    S.repeat=Math.max(0,S.repeat-dt);
    const dx=Number(pad.buttons[15]?.pressed||0)-Number(pad.buttons[14]?.pressed||0);
    const dy=Number(pad.buttons[13]?.pressed||0)-Number(pad.buttons[12]?.pressed||0);
    const nx=Math.abs(x)>.58?Math.sign(x):dx,ny=Math.abs(y)>.58?Math.sign(y):dy;
    if(S.repeat<=0&&(nx||ny)){
      const stride=S.view==='characters'?3:S.view==='course'?2:1;
      if(S.view==='garage')garage.move(nx,ny);else if(S.view==='lobby')lobby.navigate(nx,ny);else moveFocus(ny?ny*stride:nx);
      S.repeat=.19;
    }
    if(just.has(0)){if(S.view==='garage')garage.accept();else if(S.view==='lobby')lobby.activate();else activateFocus()}
    if(just.has(1))goBack();
  }else if(pad){
    if(just.has(9))togglePause();
    if(ui.querySelector('#net-leave')){
      if(just.has(0))togglePause();
      else if(just.has(1))goOnline();
      return {pad,just,x};
    }
    if(!S.paused){
      if(just.has(10))useItem(0,undefined,!!down[3]);
      if(just.has(11))useItem(1,undefined,!!down[3]);
    }
  }
  return{pad,just,x};
}
const touchScreen=matchMedia('(pointer:coarse)');
function controlRows(){
 const f=S.padName?families[S.padFamily]:null;
 const mobile=!f&&touchScreen.matches;
 const jump=f?.south||(mobile?'Pulo':'Espaço');
 return [
  ['ACELERAR',f?.rt||(mobile?'Gás':'W / ↑')],
  ['FREAR',f?.lt||(mobile?'Freio':'S / ↓')],
  ['TURBO NITRO',f?.rb||(mobile?'Nitro':'Shift')],
  ['OLHAR PARA TRÁS',f?.north||(mobile?'Olhar':'C')],
  ['PULO / VOO',jump+' · '+(f?'Analógico ↕':mobile?'Direção ↕':'I / K ↕')],
  ['MANOBRA NO AR',f?.west||(mobile?'Manobra':'F')],
  ['DRIFT','Segure '+(f?.lb||(mobile?'Drift':'X'))],
  ['ITENS',f?f.l3+' / '+f.r3:mobile?'Toque no poder':'Q / E']
 ];
}
function refreshController(){
 const device=S.padName?'🎮 '+S.padName+' CONECTADO':touchScreen.matches?'TOQUE':'⌨ TECLADO';
 document.querySelectorAll('.controller-status').forEach(e=>e.textContent=device);
 if(S.view==='race'){itemsHUD()}
 const f=S.padName?families[S.padFamily]:null;
 if(S.view==='options'){
  const rows=controlRows();
  document.querySelectorAll('.setting-row span').forEach((e,i)=>e.textContent=rows[i][1]);
 }
 if(S.view==='home'){
  const footer=document.querySelector('.footer-controls');
  if(footer){
   const items=f?[[f.rt,'ACELERAR'],[f.lt,'FREAR'],[f.rb,'NITRO'],[f.north,'OLHAR'],[f.south,'PULO / VOO'],[f.lb,'DRIFT']]:[['W','ACELERAR'],['S','FREAR'],['SHIFT','NITRO'],['C','OLHAR'],['ESPAÇO','PULO / VOO'],['X','DRIFT']];
   footer.innerHTML=items.map(([key,label])=>'<span><b>'+key+'</b> '+label+'</span>').join('');
  }
 }
}
function setView(v){
  const playing=v==='race';
  const ratio=playing?Math.min(devicePixelRatio,1.25):Math.min(devicePixelRatio,v==='garage'?1.25:.78);
  if(S.view!==v){resolution=ratio;renderer.setPixelRatio(ratio);frameSamples=elapsed=0}
  moonLight.castShadow=playing&&!S.economy;
  if(!playing)for(const update of details)update(null,camera);
  if(!playing){trails.clear();sparks.clear();powerFX.clear();moonLight.intensity=currentTrack.light.strength;fill.intensity=0}
  if(S.view==='garage'&&v!=='garage')garage.close();resetTouch();S.view=v;S.paused=false;document.body.dataset.view=v;document.body.classList.toggle('race-active',v==='race');if(v!=='race'){kartGroups.forEach(g=>{g.visible=false;g.userData.ejectedSprite.visible=false})}else{S.racers.forEach(r=>r.group.visible=!r.finished)}}
function option(action,title,detail,num,cls=''){return'<button class="menu-option '+cls+'" data-action="'+action+'"><span class="option-index">'+num+'</span><span class="option-copy"><b>'+title+'</b><small>'+detail+'</small></span><span class="option-arrow">↗</span></button>'}
function bind(){
  ui.querySelectorAll('[data-action]').forEach(b=>b.addEventListener('click',()=>act(b.dataset.action)));
  ui.querySelectorAll('[data-pilot]').forEach(b=>b.addEventListener('click',()=>{S.pick=Number(b.dataset.pilot);S.previewEdition=Number(b.dataset.edition);renderCharacters()}));
  ui.querySelectorAll('[data-gp]').forEach(b=>b.addEventListener('click',()=>{setCircuit(Number(b.dataset.gp)*4);if(S.championship)act('start-cup');else renderCourse()}));
  ui.querySelectorAll('[data-circuit]').forEach(b=>b.addEventListener('click',()=>{S.championship=false;setCircuit(Number(b.dataset.circuit));renderCharacters()}));
  focusStyle()
}
function act(a){
  if(choice&&a==='return-course')return goOnline();
  if(S.online&&S.view==='results'&&a==='next-round')return lobby.next(S.stages);
  if(a==='online'){goOnline();return}
  if(a==='results-course' && S.online){S.online=false;goOnline();return}
  if(a==='achievements'||a==='guide')renderInfo(a);
  else if(a==='solo'){S.championship=false;setView('course');S.focus=0;ui.innerHTML=modesMarkup();bind();refreshController()}
  else if(a==='single-track'||a==='cup-mode'){S.championship=a==='cup-mode';renderGrandPrix()}
  else if(a==='quick'){S.championship=false;startRace()}
  else if(a==='options'){S.optionReturn=S.paused?'pause':'home';renderOptions()}
  else if(a==='back-options'){S.optionReturn==='pause'?(renderRaceHUD(),renderPause()):renderHome()}
  else if(a==='start-cup'){S.championship=true;S.stages=[];S.cupScores=drivers.map(()=>0);setCircuit(S.gpIndex*4);S.round=0;renderCharacters()}
  else if(a==='next-round'){setCircuit(S.gpIndex*4+S.round+1);startRace()}
  else if(a==='editions'){
    if(S.previewEdition){S.previewEdition=0;S.pick=S.selected}
    else{S.previewEdition=1;S.pick=editions[0].slot}
    renderCharacters();
  }
  else if(a==='launch'){
    const variant=special(S.pick,S.previewEdition);
    if(variant&&!progress.unlocked(variant))return;
    if(choice){
      if(!choice.used.includes(S.pick))choice.submit(S.pick,S.previewEdition);
      return;
    }
    S.selected=S.pick;S.edition=S.previewEdition;
    openGarage(S.selected);
  }
  else if(a==='return-gp'||(S.championship&&['return-course','results-course','exit'].includes(a)))renderGrandPrix();
  else if(a==='return-course'||a==='results-course'||a==='exit'){S.championship=false;renderCourse()}
  else if(a==='home')renderHome();
  else if(a==='resume'){S.paused=false;renderRaceHUD()}
  else if(a==='restart')startRace();
  else if(a==='pause')togglePause();
  else if(a==='toggle-shake'){S.settings.shake=!S.settings.shake;renderOptions()}
  else if(a==='music'||a==='effects'||a==='voice'){mixer.cycle(a);renderOptions()}
  else if(a==='toggle-snow'){S.settings.snow=!S.settings.snow;renderOptions()}
}
function renderInfo(a){
 setView(a);S.focus=0;
 ui.innerHTML=a==='achievements'?progress.markup():guide;
 bind();refreshController();
}
function renderHome(){
 S.focus=0;
 setView('home');
 ui.innerHTML=`<div class="home-screen">
   <div class="home-background" aria-hidden="true"></div>
   <header class="home-header">
     <button type="button" class="profile-badge" title="Editar nome" aria-label="Editar nome do jogador">
       <div class="profile-avatar"><img src="/images/lobos-brancos-poster.png" alt=""></div>
       <div class="profile-details"><b></b><span>✎ EDITAR NOME</span></div>
     </button>
     <div class="home-actions">
       <button class="home-icon" data-action="notify" aria-label="Notificações" title="Notificações">♧</button>
       <span class="action-divider"></span>
       <button class="home-icon" data-action="options" aria-label="Opções" title="Opções">⚙</button>
       <span class="action-divider"></span>
       <button class="home-icon" data-action="power" aria-label="Sobre o jogo" title="Sobre o jogo">⏻</button>
     </div>
   </header>
   <main class="home-layout">
     <section class="home-main">
       <div class="home-wordmark"><span class="wordmark-wolf"><img src="/images/lobos-brancos-poster.png" alt=""></span><div><b>SUPER</b><strong>LOBOS KART</strong><small class="game-name">LOBOS BRANCOS</small></div></div>
       <div class="home-welcome"><span>BEM-VINDO AO CLUBE</span><b>A PISTA É SUA.</b></div>
       <nav class="home-menu" aria-label="Menu principal">
         <button class="menu-option primary-option" data-action="solo"><span class="menu-icon">◉</span><span class="menu-copy"><b>SINGLEPLAYER</b><small>Uma jornada. O pódio é seu.</small></span><span class="menu-arrow">›</span></button>
         <button class="menu-option" data-action="online"><span class="menu-icon">♟</span><span class="menu-copy"><b>MULTIPLAYER</b><small>Chame sua matilha.</small></span><span class="menu-arrow">›</span></button>
         <button class="menu-option" data-action="achievements"><span class="menu-icon">🏆</span><span class="menu-copy"><b>CONQUISTAS</b><small>Seu mural de troféus.</small></span><span class="menu-arrow">›</span></button>
         <button class="menu-option" data-action="options"><span class="menu-icon">⚙</span><span class="menu-copy"><b>OPÇÕES</b><small>Controles e experiência.</small></span><span class="menu-arrow">›</span></button>
       </nav>
     </section>
     <aside class="pack-card">
       <img src="/images/wolf-pack.webp" alt="A matilha Lobos Brancos reunida">
       <div><b>FAÇA PARTE DA NOSSA MATILHA!</b><p>Jogue, evolua, conquiste e compartilhe essa jornada com a gente!</p><button data-action="guide">SAIBA MAIS <span>›</span></button></div>
     </aside>
   </main>
   <footer class="home-footer">
     <button class="quick-launch" data-action="quick"><span class="play-triangle">▶</span><span><b>TESTE RÁPIDO</b><small>Entre no jogo agora!</small></span></button>
     <div class="footer-controls"><span><b>W</b> ACELERAR</span><span><b>S</b> FREAR</span><span><b>SHIFT</b> NITRO</span><span><b>C</b> OLHAR</span><span><b>ESPAÇO</b> PULO / VOO</span><span><b>X</b> DRIFT</span></div>
     <div class="browser-ready"><i>╱╱</i> FEITO PARA JOGAR DIRETO NO NAVEGADOR <i>╱</i></div>
     <div class="controller-status">⌨ TECLADO</div>
   </footer>
 </div>`;
 bindProfile(ui);
 ui.querySelector('[data-action="notify"]').onclick=()=>toast(progress.notification());
 ui.querySelector('[data-action="power"]').onclick=()=>renderInfo('guide');
 bind();
 refreshController();
}
function renderGrandPrix(){setView('course');S.focus=0;ui.innerHTML=grandPrixMarkup(S.championship);bind();refreshController()}
function renderCourse(){setView('course');S.focus=0;ui.innerHTML=courseMarkup(S.gpIndex);bind();refreshController()}
function renderCharacters(){
  S.pick??=S.selected;S.previewEdition??=0;
  setView('characters');S.focus=S.previewEdition||S.pick+1;
  ui.innerHTML=driverSelection(S.pick,choice?'MULTIPLAYER':currentTrack.name,S.previewEdition,progress.unlocked);
  if(choice){
    ui.querySelector('.back-link').textContent='← SAIR DA SALA';
    for(const b of ui.querySelectorAll('[data-pilot]'))if(choice.used.includes(+b.dataset.pilot))b.classList.add('net-used');
    const launch=ui.querySelector('[data-action=launch]');
    if(launch){
      launch.disabled=choice.used.includes(S.pick);
      launch.textContent=launch.disabled?'EM USO':'CONFIRMAR PILOTO →';
    }
  }
  bind();refreshController();
}
function renderOptions(){const rows=controlRows();setView('options');ui.innerHTML='<div class="screen-topline"><div class="brand-mini"><span>🐺</span><b>LOBOS BRANCOS<small>AJUSTES DE CORRIDA</small></b></div><div class="controller-status">⌨ TECLADO</div></div><main class="panel content-panel options-panel"><div class="eyebrow">SISTEMA　 /　 CONTROLES E EXPERIÊNCIA</div><h1>Opções.</h1><section class="settings-grid"><div class="settings-block"><h2>CONTROLES</h2>'+rows.map(r=>'<div class="setting-row"><b>'+r[0]+'</b><span>'+r[1]+'</span></div>').join('')+'</div><div class="settings-block"><h2>EXPERIÊNCIA</h2><button class="setting-toggle" data-action="toggle-shake"><span>Vibração no impacto</span><b>'+(S.settings.shake?'ATIVA':'DESATIVADA')+'</b></button><button class="setting-toggle" data-action="toggle-snow"><span>Partículas e efeitos de drift</span><b>'+(S.settings.snow?'ATIVAS':'DESATIVADAS')+'</b></button><button class="setting-toggle" data-action="music"><span>Música</span><b>'+mixer.volume.music*100+'%</b></button><button class="setting-toggle" data-action="effects"><span>Motor e efeitos</span><b>'+mixer.volume.effects*100+'%</b></button><button class="setting-toggle" data-action="voice"><span>Narradora</span><b>'+mixer.volume.voice*100+'%</b></button><p class="settings-note">Segure o drift e vire para escolher o lado. Vire mais para fechar a curva ou contra para abrir. Solte o drift para alinhar o kart. O nitro é manual.</p></div></section><button class="back-link" data-action="back-options">'+(S.optionReturn==='pause'?'← VOLTAR À CORRIDA':'← VOLTAR AO MENU')+'</button></main>';bind();refreshController()}
let minimap;
function renderRaceHUD(){
  setView('race');
  const player=S.racers[S.selected];
  minimap=mountHUD(ui,player,currentTrack,S.secret,mixer,togglePause);
  mountControls(ui,useItem,tapped);
  mountPreview(ui,S,currentTrack);
  if(S.online){
    const status=document.createElement('span');status.className='online-info';
    ui.querySelector('.race-interface').appendChild(status);
    if(spectator){
      ui.querySelector('.touch-drive').remove();
      ui.querySelector('#minimap').setAttribute('aria-label','A seta vermelha indica o kart acompanhado. Os pontos são os adversários próximos.');
      ui.querySelectorAll('.item-slot').forEach(button=>button.disabled=true);
    }
  }
  itemsHUD();updateReadouts(player);
}
function renderPause(){S.paused=true;const o=document.createElement('div');o.className='pause-overlay';o.id='pause-overlay';o.innerHTML='<section class="pause-card"><div class="eyebrow">CORRIDA PAUSADA</div><h1>Respira, piloto.</h1><button class="primary-cta" data-action="resume">CONTINUAR <span>→</span></button><button class="pause-action" data-action="restart">↻　RECOMEÇAR CORRIDA</button><button class="pause-action" data-action="options">⚙　OPÇÕES</button><button class="pause-action" data-action="exit">←　SAIR PARA PERCURSOS</button></section>';ui.appendChild(o);o.querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>act(b.dataset.action));S.focus=0;focusStyle()}
function renderResults(){
  S.score=S.racers[S.selected].score;
  setView('results');
  const results=S.online&&S.finalOrder?S.finalOrder.map(i=>S.racers[i]):raceOrder();
  let order=results;
  if(S.championship){
    S.stages[S.round]=results.map(r=>r.index);
    const {totals,ranking}=classify(S.stages);
    S.cupScores=totals;
    if(S.round===3)order=ranking.map(i=>S.racers[i]);
  }
  const finalCup=S.championship&&S.round===3;
  const hero=S.championship&&!finalCup?S.racers[S.selected]:order[0];
  S.parade={time:0,kart:hero.group,lane:hero.lane};
  deployWings(hero.group,0);
  document.body.classList.remove('nitro-active');
  const top=order.slice(0,3),step=(r,n)=>'<div class="podium-step step-'+n+'"><img class="winning-kart" src="/riders/'+r.rider+'-card.webp" alt=""><span class="medal">'+['','🥇','🥈','🥉'][n]+'</span><b>'+r.name+'</b><small>'+(finalCup?S.cupScores[r.index]+' PONTOS':S.championship?'+'+points[n-1]+' PTS':r.finished?formatTime(r.finishTime):'VOLTA '+clamp(r.laps+1,1,3))+'</small><strong>'+n+'</strong></div>';
  const earned=spectator?[]:progress.finish(S.racers[S.selected],S.circuitIndex,S.online,
    results[0].index===S.selected,finalCup&&order[0].index===S.selected);
  const next=S.championship&&!finalCup;
  S.resultsDelay=S.online||finalCup?0:next?15:12;
  S.focus=0;
  ui.innerHTML='<div class="screen-topline"><div class="brand-mini"><span>🐺</span><b>LOBOS BRANCOS<small>RESULTADO</small></b></div></div><main class="panel result-panel"><div class="eyebrow">'+(finalCup?'CLASSIFICAÇÃO FINAL':currentTrack.name.toUpperCase())+'　 /　 '+(S.championship?'GRAND PRIX · '+(S.round+1)+'/4':'CORRIDA')+'</div><h1>'+(finalCup?'🏆 Campeão do Grand Prix':'A matilha chegou.')+'</h1><p class="panel-lede">'+(top[0].index===S.selected?'Você conquistou o topo.':'A próxima volta é sua.')+'</p><div class="podium">'+step(top[1],2)+step(top[0],1)+step(top[2],3)+'</div><div class="result-summary"><span>TEMPO FINAL <b>'+formatTime(S.time)+'</b></span><span>'+(S.championship?'SEUS PONTOS':'PONTOS DE AÇÃO')+' <b>'+(S.championship?S.cupScores[S.selected]:S.score)+'</b></span></div><button class="primary-cta" data-action="'+(next?'next-round':'results-course')+'">'+(S.online?'VOLTAR ÀS SALAS':next?'PRÓXIMA ETAPA':finalCup?'VOLTAR AOS GRAND PRIX':'VOLTAR AOS PERCURSOS')+' <span id="return-time">→</span></button></main>';
  if(S.online&&next){
    const cta=ui.querySelector('.primary-cta');
    cta.textContent=lobby.host?'PRÓXIMA ETAPA →':'SAIR DA SALA';
    if(!lobby.host){cta.dataset.action='results-course';ui.querySelector('.panel-lede').textContent='Aguardando o anfitrião iniciar a próxima etapa.'}
  }
  const rewards=editions.filter(e=>earned.includes(trophies[e.trophy][0]));
  if(S.championship){
    const panel=ui.querySelector('.result-panel');
    if(finalCup)panel.querySelector('h1').textContent='🏆 '+top[0].name+' venceu!';
    showStandings(panel,S.stages,S.racers,S.selected);
  }
  if(rewards.length)ui.querySelector('.result-panel .panel-lede').textContent='Desbloqueio • '+rewards.map(e=>e.name).join(' e ');
  bind();refreshController()
}
function formatTime(t){return String(Math.floor(t/60)).padStart(2,'0')+':'+(t%60).toFixed(2).padStart(5,'0')}
function focusTargets(){
  if(S.view==='achievements'||S.view==='guide')return [...ui.querySelectorAll('.back-link')];
  return [...ui.querySelectorAll('.menu-option:not(.locked-option),.quick-launch,.edition-tab,.driver-card,.primary-cta,.gp-card,.circuit-card,.setting-toggle,.pause-action')];
}
function moveFocus(n){
  const a=focusTargets();
  if(!a.length)return;
  S.focus=(S.focus+n+a.length)%a.length;
  focusStyle();
}
function focusStyle(){
  const a=focusTargets();
  if(S.focus>=a.length)S.focus=0;
  a.forEach((e,i)=>e.classList.toggle('controller-focus',i===S.focus));
}
function activateFocus(){
  const a=focusTargets();
  const selected=a[S.focus];
  selected?.click();
  if(selected?.hasAttribute('data-pilot')){
    S.focus=Math.max(0,focusTargets().findIndex(el=>el.dataset.action==='launch'));
    focusStyle();
  }
}
function goBack(){if(S.view==='garage'){garage.back();return}if(S.view==='lobby'){lobby.back();return}if(S.view==='results'&&S.online){act('results-course');return}if(S.view==='home')return;if(S.view==='race'){togglePause();return}if(S.view==='options'){S.optionReturn==='pause'?(renderRaceHUD(),renderPause()):renderHome();return}if(S.view==='characters'){act('return-course');return}if(S.view==='course'&&ui.querySelector('[data-gp]')){act('solo');return}if(S.view==='course'&&ui.querySelector('.circuit-grid')){renderGrandPrix();return}renderHome()}
function togglePause(){if(S.view!=='race')return;
  resetTouch();tapped.clear();
  if(lobby.active){
    const open=ui.querySelector('#net-leave');
    if(open){open.remove();return}
    const modal=document.createElement('div');
    modal.className='pause-overlay';modal.id='net-leave';
    modal.innerHTML='<section class="pause-card"><h1>Corrida online</h1><p>A partida continua. '+(lobby.host?'Sair encerra a sala para todos.':'')+'</p><button class="primary-cta">Continuar</button><button class="pause-action">Sair da sala</button></section>';
    ui.appendChild(modal);modal.querySelector('button').onclick=()=>modal.remove();
    modal.querySelector('.pause-action').onclick=goOnline;
    return;
  }
S.paused=!S.paused;if(S.paused)renderPause();else renderRaceHUD()}
function startRace(){
  mixer.reset();
  garage.close();
  S.gpIndex=currentTrack.gpIndex; S.round=currentTrack.round; S.circuitIndex=currentTrack.index;
  S.rank=r=>raceOrder().indexOf(r)+1;
  S.cooldowns={};
  S.hazards=[]; S.missiles=[]; S.time=0; S.countdown=3+previewSeconds; S.nitro=26; S.score=0;
  powerFX.clear();
  S.message=''; S.messageTime=0; S.paused=false; S.lookBack=false; S.bump=0;
  tapped.clear();
  sparks.clear();trails.clear();
  S.online=lobby.active;S.finalOrder=null;
  S.grid=S.online?lobby.grid:drawGrid(drivers.length);
  if(!S.online)spectator=false;
  S.racers=drivers.map((_,i)=>{
    const human=S.online&&lobby.players.find(p=>p.slot===i);
    const r=createRacer(i,S.online?!human:i!==S.selected);
    if(human)r.name=human.name;
    else if(!S.online&&i===S.selected&&playerName()!=='Piloto')r.name=playerName();
    return r;
  });
  S.crates.forEach(c=>{c.active=true;c.respawn=0;c.group.visible=true});
  S.racers.forEach(placeRacer);
  renderRaceHUD();
}
function leader(){return raceOrder().find(r=>!r.finished)}
function useItem(slot,p=S.racers[S.selected],rear=!p?.ai&&!!(keys.KeyC||touch.KeyC||S.lookBack)){
  if(spectator)return;
  if(lobby.active&&!lobby.host){lobby.sendInput({...S.lastInput,look:rear,action:slot});return}
  if(!p || S.countdown>0 || p.ejected || !p.items[slot])return;
  let item=p.items[slot];
  if(p.jam>0&&item!=='Reparo'){tell(p,'EMP • ITENS BLOQUEADOS');return}
  if(rare.includes(item)){
    if(S.rank(p)<7){
      item='Turbo';
    }else if(S.time<S.cooldowns[item]){
      tell(p,item.toUpperCase()+' EM RECARGA • '+Math.ceil(S.cooldowns[item]-S.time)+' s');return;
    }
  }
  if(item==='Turbo'){
    p.boostTime=2.8;
    p.speed=Math.min(p.max+5.5,p.speed+1.35);
    powerFX.burst(p.group.position,'turbo',p);
    tell(p,p.items[slot]===item?'TURBO ATIVADO':'FORA DO ÚLTIMO TRIO • TURBO ATIVADO');
  } else if(item==='Míssil'||item==='Torpedo'){
    const big=item==='Torpedo';
    const target=big?leader():rear?nearest(S.racers,p,145,true):S.racers
      .filter(r=>r!==p&&canTarget(r)&&r.distance>p.distance&&r.distance-p.distance<phaseUnits(145)&&r.shortcut===p.shortcut)
      .sort((a,b)=>a.distance-b.distance)[0];
    if(!target||target===p||!canTarget(target)){
      tell(p,big?'LÍDER INDISPONÍVEL':(rear?'SEM ALVO ATRÁS':'SEM ALVO À FRENTE')+' • MÍSSIL GUARDADO');return;
    }
    const at=racerPoint(p);
    const angle=p.travel??at.yaw;
    const direction=new THREE.Vector3(Math.sin(angle),0,Math.cos(angle)).multiplyScalar(rear&&!big?-1:1);
    const position=p.group.position.clone().addScaledVector(direction,1);
    position.y+=1.72;
    const duration=big?3.1:clamp(.32+position.distanceTo(target.group.position)/185,.36,1.05);
    S.missiles.push({owner:p,target,position,direction,age:0,duration,big,rear:rear&&!big,
      start:position.clone(),phase:p.distance,goal:p.distance+(target.distance-p.distance+TAU*5)%TAU});
    tell(p,item.toUpperCase()+(rear&&!big?' ATRÁS':'')+' › '+target.name.toUpperCase(),.9);
  } else if(traps.includes(item)){
    if(p.free){tell(p,'POUSE PARA SOLTAR '+item.toUpperCase());return}
    const distance=p.distance-phaseUnits(2.25);
    const lane=p.lane+roadOffset({...p,distance},S.secret);
    const position=pointAt(distance,lane);
    S.hazards.push({distance,lane,position,kind:item,life:12,owner:p.index});
    powerFX.burst(position,'banana');
    tell(p,item.toUpperCase()+' NA PISTA');
  } else if(item==='Lobinho'){
    p.shield=4.8; p.knockTime=0; p.pushSpeed=0; p.spinTime=0;
    powerFX.burst(p.group.position,'shield',p);
    tell(p,'ESCUDO DO LOBINHO');
  }else if(!activate(item,p,S.racers,tell,powerFX.burst)){
    tell(p,item==='Mola'?'POUSE PARA USAR A MOLA':'SEM ALVO VÁLIDO • ITEM GUARDADO');return;
  }
  if(item==='Raio'||item==='Torpedo')S.cooldowns[item]=S.time+12;
  p.items[slot]=null;
  refill(p,awardItem,S.rank);
  itemsHUD();
}

function updateMissiles(dt){
  if(!S.missiles.length)return;
  S.missiles=S.missiles.filter(m=>{
    if(m.big)m.target=leader();
    const {target,owner}=m;
    m.age+=dt;
    if(!target||target===owner||!canTarget(target)||(!m.big&&!m.rear&&target.shortcut!==owner.shortcut)){
      powerFX.burst(m.position,'missile');
      tell(owner,'ALVO PERDIDO');
      return false;
    }
    // Recompute remaining travel when the leader changes, including the lap seam.
    const t=Math.min(1,m.age/m.duration);
    if(m.big){
      m.goal+=angleDelta(target.distance,m.goal);
      const gap=m.goal-m.phase;
      m.phase+=gap*Math.min(1,dt/Math.max(dt,m.duration-m.age+dt));
    }
    const at=racerPoint({distance:m.big?m.phase:mix(owner.distance,target.distance,t),
      lane:mix(owner.lane,target.lane,t),shortcut:target.shortcut});
    const lift=mix(1.75+owner.jumpY,.78+target.jumpY,t)+Math.sin(t*Math.PI)*1.65;
    const pitch=at.pitch??Math.atan(at.grade),along=-Math.sin(pitch)*lift;
    let x=at.x+along*Math.sin(at.yaw),y=at.y+Math.cos(pitch)*lift,z=at.z+along*Math.cos(at.yaw);
    if(m.big){
      y+=Math.sin(t*Math.PI)*3;
      if(t>.9){
        const end=racerPoint(target),u=(t-.9)*10;
        x=mix(x,end.x,u);z=mix(z,end.z,u);y=mix(y,end.y+target.jumpY+1,u);
      }
    }else if(m.rear||m.reflected){
      const end=racerPoint(target);
      x=mix(m.start.x,end.x,t);z=mix(m.start.z,end.z,t);
      y=mix(m.start.y,end.y+target.jumpY+1,t)+Math.sin(t*Math.PI)*1.25;
    }else if(target.free||owner.free){
      const a=racerPoint(owner),b=racerPoint(target);
      x=mix(a.x,b.x,t);z=mix(a.z,b.z,t);y=mix(a.y,b.y,t)+lift;
    }
    m.direction.set(x-m.position.x,y-m.position.y,z-m.position.z).normalize();
    m.position.set(x,y,z);
    if(t<1)return true;
    if(!m.big&&!m.reflected&&target.shield<=0&&target.mirror>0&&canTarget(owner)){
      target.mirror=0;m.reflected=true;m.age=0;m.start=m.position.clone();
      m.owner=target;m.target=owner;m.duration=.9;
      powerFX.burst(m.position,'shield',target);tell(owner,'MÍSSIL REFLETIDO!');return true;
    }
    if(target.shield>0){
      target.voiceEvent="block";
      powerFX.burst(m.position,'shield',target);
      tell(owner,'ESCUDO ABSORVEU O MÍSSIL');
    }else knockOut(target,owner,target.lane>=0?1:-1,true);
    return false;
  });
}
function itemsHUD(){
  const p=S.racers[S.selected];if(!p)return;
  const f=S.padName?families[S.padFamily]:null;
  [0,1].forEach(i=>{
    const e=document.querySelector('#item'+i);
    if(!e)return;
    paintItem(e,p.items[i],f?[f.l3,f.r3][i]:['Q','E'][i]);
  });
}
function showEffects(p){
  const active=[];
  const sec=t=>t.toFixed(1).replace('.',',')+' s';
  const meter=ui.querySelector('.flight-meter');
  if(meter){
    meter.style.setProperty('--energy',100*p.stamina/p.air+'%');
    meter.classList.toggle('active',p.flying);
    setText('.flight-meter span',p.flying?'VOO '+sec(p.stamina):p.stamina<.55?'RECARGA':'VOO');
  }
  if(S.missiles.some(m=>m.big&&m.target===p))active.push('⚠ TORPEDO');
  if(S.lookBack&&p.items.includes('Míssil'))active.push(nearest(S.racers,p,145,true)?'MÍSSIL • ALVO ATRÁS':'MÍSSIL • SEM ALVO');
  for(const [key,label] of Object.entries({slow:'LENTO',jam:'EMP',oil:'ÓLEO',mirror:'ESPELHO',magnet:'ÍMÃ',draft:'VÁCUO',ballast:'LASTRO',wings:'ASAS'}))
    if(p[key]>0)active.push(label+' '+sec(p[key]));
  if(p.reserve)active.push('▣ '+p.reserve+' EM RESERVA');
  if(p.shield>0)active.push('LOBINHO '+sec(p.shield));
  if(p.boostTime>0)active.push('TURBO '+sec(p.boostTime));
  if(p.recovery>0)active.push((p.ghost?'INVENCÍVEL ':'PROTEÇÃO ')+sec(p.recovery));
  setText('#effect-time',active.join('   ·   '));
  setText('#score',p.score ? p.score+' PTS' : '');
}
function toast(text){
  ui.querySelector('.club-notice')?.remove();
  const note=document.createElement('div');
  note.setAttribute('role','status');note.className='club-notice';note.textContent=text;
  ui.appendChild(note);setTimeout(()=>note.remove(),2100);
}
function awardItem(r,item,crate){
  if(r.index===S.selected)itemsHUD();
  powerFX.burst(r.group.position,'turbo',r);
  if(!item){r.feats|=feat.cargo;tell(r,'CAIXA NA TRASEIRA   •   '+r.reserve+' EM RESERVA',1.05);return}
  if(!(r.noticeEnd>S.time))tell(r,(crate?.district?crate.district.title.toUpperCase()+' • ':'')+item.toUpperCase()+' COLETADO',crate?.district?1.55:.78);
  if(r.ai)r.nextUse=Math.max(r.nextUse,S.time+.9);
}
function crossedPhase(previous,current,phase){
  return Math.floor((previous-phase)/TAU) < Math.floor((current-phase)/TAU);
}
function updateTrackInteractions(p,dt){
  p.rampCooldown=Math.max(0,p.rampCooldown-dt);
  p.trackHitCooldown=Math.max(0,p.trackHitCooldown-dt);
  const crossed=phase=>crossedPhase(p.previousDistance,p.distance,phase);
  if(p.free)return;
  if(p.ai&&p.shortcut && crossed(S.secret.exit)) p.shortcut=false;
  else if((p.ai&&!p.shortcut&&crossed(S.secret.entry)&&p.lane<0)||(!p.ai&&p.shortcut&&!p.wasFork&&roadOffset(p,S.secret)<-10)){
    p.shortcut=true;p.wasFork=true;p.feats|=feat.fork;
    p.boostTime=Math.max(p.boostTime,.8);
    if(!p.ai){p.nitro=clamp(p.nitro+16,0,100);tell(p,'ATALHO SECRETO! +NITRO',1.5);}
  }
  if(!p.shortcut&&forkProgress(p.distance,S.secret)>1)p.wasFork=false;
  if(p.shortcut)return;
  for(const pad of currentTrack.pads){
    if(!crossed(pad)||p.jumpY>1.15)continue;
    p.speed=Math.max(10.8,p.speed+1);
    p.boostTime=Math.max(p.boostTime,3.1);
    powerFX.burst(p.group.position,'turbo',p);
    tell(p,'ACELERADOR  •  LOOP À FRENTE',.85);
  }
  const road=pointAt(p.distance);
  if(!road.loop&&!p.flying&&p.grounded&&road.grade<-.35){
    // Descents add speed while coasting but brakes still work.
    const slope=Math.min(1,-road.grade);
    if(!p.braking)p.speed=Math.min(Math.max(p.speed,p.max+2.5),p.speed+6*slope*dt);
  }
  if(road.loop){
    const {loop,pitch}=road;
    if(crossed(loop.entry)){
      p.flying=false;p.grounded=true;p.jumpY=0;p.verticalVelocity=0;p.drifting=false;p.driftTime=0;
      p.travel=p.bearing=road.yaw;p.slip=0;p.heading=0;p.turnRate=0;
    }
    p.speed=Math.max(0,p.speed-3.8*Math.sin(pitch)*dt);
    if(p.speed<3.75&&pitch<Math.PI*1.1){
      p.distance=Math.floor(p.distance/TAU)*TAU+loop.entry-phaseUnits(65);
      p.previousDistance=p.distance;p.bearing=p.travel=null;p.heading=0;p.lane=0;
      p.speed=2;p.boostTime=0;p.knockTime=0;p.recovery=Math.max(p.recovery,1.3);
      tell(p,'POUCA VELOCIDADE  •  USE O ACELERADOR',1.35);
    }
    return;
  }
  for(const ramp of S.ramps){
    if(!crossed(ramp.phase) || Math.abs(p.lane-ramp.lane)>ramp.width || p.rampCooldown>0 || !p.grounded) continue;
    p.bounces=p.rebound=0;p.jumpCharge=.48;p.grounded=false;p.verticalVelocity=10.5;p.jumpY=.04;p.airTime=0;p.rampCooldown=1.2;p.boostTime=Math.max(p.boostTime,.55);
    if(!p.ai){tell(p,'RAMPA! MANOBRA NO AR',1);}
  }
  if(p.shield>0 || p.trackHitCooldown>0) return;
  for(const o of S.obstacles){
    if(!crossed(o.phase)||p.jumpY>=o.height*.8)continue;
    const lane=hazardLane(o,S.time);
    if(Math.abs(p.lane-lane)>=o.width+KART_WIDTH/2)continue;
    const side=p.lane<=lane?-1:1;
    p.trackHitCooldown=.82;
    if(o.effect==='hit' && p.speed>6.2)p.knockTime=.36;
    p.speed *= o.effect==='slow' ? .75 : .56;
    p.hitTimer=.72;
    p.pushSpeed=side*3;
    if(!p.ai){tell(p,'OBSTÁCULO! DESVIE NA PRÓXIMA',1.2);}
    break;
  }
}

function steer(r,input,dt){
  r.wheelInput=r.spinTime>0?0:input;
  if(!r.ai){manualSteer(r,input,dt,racerPoint(r));return}
  const prior=r.lane;
  const offRoad=driveAI(r,currentTrack,input,dt);
  if(!r.spinTime)r.wheelInput=clamp(input+r.roadSteer,-1,1);
  if(offRoad){
    const p=racerPoint(r);
    if(p.loop||trackWorld.collision({...p,y:p.y+r.jumpY},false)){
      r.lane=prior;r.pushSpeed*=-.35;
    }else if(!trackWorld.surface(p.x,p.z,p.y)){
      r.free={x:p.x,y:p.y+r.jumpY,z:p.z};r.grounded=false;
      r.travel=r.bearing=p.yaw;r.verticalVelocity=0;
    }
  }
}
function updateJump(r,dt,held){
  if(r.grounded)return;
  gravity(r,dt,held);
  if(!r.ai||r.free)return;
  r.jumpY+=r.verticalVelocity*dt;
  if(r.jumpY<=0&&r.verticalVelocity<0)touchDown(r,-r.verticalVelocity);
}
function updatePlayer(p,input,dt){
  p.pitchInput=input.pitch||0;
  const press=input.jump&&!p.jumpHeldLast;
  const disabled=p.knockTime>0||p.spinTime>0;
  releaseSuspension(p,input.drift||input.brake||press);
  updateFlight(p,dt,press,disabled);
  if(p.flying)p.feats|=feat.flight;
  if(press && !disabled && p.grounded){
    jump(p);
  }
  if(!p.flying)updateJump(p,dt,input.jump);
  if(input.trick && !p.trickHeldLast && !p.grounded && !p.bounces && p.airTime>.055 && p.trickTimer<=0){
    const gain=p.index===4?26:13;
    p.feats|=feat.trick;p.score+=100; p.nitro=clamp(p.nitro+gain,0,100); p.trickTimer=.28;
    tell(p,'MANOBRA +100　 NITRO +'+gain,1.25);
  }
  if(updateDrift(p,input.drift,disabled)===3)p.feats|=feat.drift;
  steer(p,input.steer,dt);
  chargeDrift(p,dt);
  if(p.ejected)return false;
  p.nitroActive=!(p.jam>0) && input.turbo && p.nitro>0 && !input.brake && p.knockTime<=0 && p.spinTime<=0;
  if(p.nitroActive)p.nitro=Math.max(0,p.nitro-23*dt*(p.index===7?.7:1));
  p.braking=input.brake>0;p.throttle=input.accelerate;
  applyEngine(p,dt,input.accelerate,input.brake,p.nitroActive);
  return p.nitroActive;
}

function updateAI(r,dt,crossing){
  releaseSuspension(r,false);
  if(r.free){updateJump(r,dt,false);return}
  if(S.time>=r.nextUse&&r.items.some(Boolean)){
    const slot=r.items[1]&&(!r.items[0]||Math.random()<.5)?1:0;
    useItem(slot,r,r.items[slot]==='Míssil'&&!!nearest(S.racers,r,65,true)&&Math.random()<.4);
    r.nextUse=S.time+3.6+Math.random()*2;
  }
  const player=S.racers[S.selected];
  const gap=(player.distance-r.distance)/TAU*currentTrack.length;
  if(S.time>=r.nextDecision){
    r.targetLane=pickRacingLine(r,S,currentTrack,r.speed*speedScale);
    r.nextDecision=S.time+.14;
  }
  const line=r.targetLane+.12*Math.sin(S.time*.7+r.aiPhase);
  if(!r.flying)steer(r,clamp((line-r.lane)*.62,-1,1),dt);
  if(r.ejected)return;
  if(!crossing||!flyAI(r,crossing,laneDistance(currentTrack,r),dt,S.time))updateJump(r,dt,false);
  // Pace assistance starts gradually once the pack stretches. Rivals
  // still need time to reach their own top speed after every impact.
  const pace=.932+.013*Math.sin(S.time*.5+r.aiPhase)+clamp(gap*.00075,-.23,.13);
  const throttle=S.time<.08+.12*(1+Math.sin(r.aiPhase)) ? 0 : 1;
  // Rivals also have to lift before tight bends.
  const preview=currentTrack.sample(r.distance+phaseUnits(54)).yaw;
  const bend=Math.min(1,Math.abs(Math.sin(preview-currentTrack.sample(r.distance).yaw))*1.4);
  const cornerPace=1-bend*(.42-.014*r.handling);
  applyEngine(r,dt,throttle,0,false,pace*cornerPace);
}

function tell(r,text,seconds=1.15){
  if(r.ai||r.predicting)return;
  r.notice=text;
  r.noticeEnd=S.time+seconds;
  if(S.selected===r.index)raceMessage(text,seconds);
}
function raceMessage(text,seconds=1.15){
  S.message=text;
  S.messageTime=seconds;
}

function knockOut(victim,attacker,side,missile=false){
  if(!ejectRacer(victim,side,missile))return false;
  powerFX.burst(victim.ejectionKartPosition,'ko',victim);
  if(attacker && !attacker.ai){
    attacker.feats|=feat.impact;attacker.score+=250;
    attacker.nitro=clamp(attacker.nitro+24,0,100);
    tell(attacker,victim.name.toUpperCase()+' NOCAUTEADO!   +250   NITRO +24',1.65);
    S.bump=.22;
  }
  return true;
}

function kartImpact(rear,front,lateral,closing){
  const a=racerPoint(rear), b=racerPoint(front);
  a.y+=rear.jumpY; b.y+=front.jumpY;
  sparks.burst(a,b,rear.shield>0 || front.shield>0);
  const playerHit=rear.index===S.selected || front.index===S.selected;
  if(playerHit){S.bump=.11;mixer.play('crash',.41,1.18)}
  // The attack depends on closing speed. A glancing blow pushes the
  // victim away from the point of contact; steering can aim a central hit.
  const boosted=rear.nitroActive || rear.boostTime>0;
  const force=(closing+(boosted && closing>.45 ? 1.12 : 0))*2*mass(rear)/(mass(rear)+mass(front));
  const ram=Math.cos(rear.heading)>0&&Math.cos(front.heading)>0&&!lateral && force>=1.12 && rear.speed+closing*.65>3.6;
  if(!ram || front.recovery>0){
    for(const r of [front,rear])if(!(r.noticeEnd>S.time))tell(r,'TOQUE DE KART',.48);
    return;
  }
  if(front.shield>0){
    powerFX.burst(b,'shield',front);
    for(const r of [rear,front])tell(r,'ESCUDO DO LOBINHO');
    return;
  }
  const dx=(b.x-a.x)*Math.cos(b.yaw)-(b.z-a.z)*Math.sin(b.yaw);
  const side=Math.abs(dx)>.28 ? Math.sign(dx)
    : Math.sign(rear.turnRate) || Math.sign(front.lane) || 1;
  if(playerHit)S.bump=.26;

  front.knockTime=Math.min(.86,.35+force*.11);
  front.knockSource=rear;
  front.hardRamUntil=force>=3.5?S.time+2:0;
  front.pushSpeed=side*Math.min(18,3.4+force*3.2);
  front.drifting=false;front.driftTime=0;front.turnRate=0;
  powerFX.burst(b,'impact',front);
  if(!rear.ai)tell(rear,'BATIDA!   '+front.name.toUpperCase()+' DERRAPOU',.9);
  if(!front.ai)tell(front,'IMPACTO!   RECUPERE A DIREÇÃO',.85);
}

function updateHazards(dt){
  if(!S.hazards.length)return;
  S.hazards=S.hazards.filter(h=>{
    h.life-=dt;
    for(const r of S.racers){
      if(r.free||r.index===h.owner || r.ejected || r.finished || r.jumpY>.45 || r.recovery>0)continue;
      if(!crossedPhase(r.previousDistance,r.distance,h.distance))continue;
      const dx=r.lane+roadOffset(r,S.secret)-h.lane;
      if(Math.abs(dx)>KART_WIDTH/2+(h.kind==='Pregos'?1.7:h.kind==='Óleo'?1.15:.35))continue;
      powerFX.burst(h.position,r.shield>0?'shield':'banana',r);
      if(r.shield>0)r.voiceEvent='block';else if(h.kind==='Banana')r.voiceEvent='banana';
      if(r.shield>0)tell(r,'ESCUDO BLOQUEOU '+h.kind.toUpperCase());
      else{
        trapHit(r,h.kind,dx>=0?1:-1);
        if(h.kind==='Mina')r.knockSource=S.racers[h.owner];
        tell(r,h.kind.toUpperCase()+' NA PISTA!');
      }
      return false;
    }
    return h.life>0;
  });
}

function stepRace(p,input,dt){
  S.time+=dt;
  S.bump=Math.max(0,S.bump-dt);
  let boosting=false;
  for(const r of S.racers){
    limitMotion(r);
    r.previousDistance=r.distance;
    if(r.finished)continue;
    r.gateFrom=null;
    if(r.ejected){updateEjection(r,dt);continue}
    r.gateFrom=r.free||racerPoint(r);
    r.hitTimer=Math.max(0,r.hitTimer-dt);
    r.boostTime=Math.max(0,r.boostTime-dt);
    r.shield=Math.max(0,r.shield-dt);
    tickProtection(r,dt);
    tickPowers(r,dt);
    if(r.draft>0&&nearest(S.racers,r,32)&&!(r.jam>0)){
      r.boostTime=Math.max(r.boostTime,.32);
      r.speed=Math.min(r.speed+dt*2,Math.max(r.speed,r.max+2));
    }
    const remote=remotes.get(r.index);
    if(S.online&&!r.ai&&r!==p&&!lobby.players.some(u=>u.slot===r.index))r.ai=true;
    const crossing=chargeApproach(currentTrack,r);
    if(r.ai&&crossing&&r.flying&&r.stamina<=0){
      resetAirRun(r,crossing,currentTrack);
      r.gateFrom=null;
    }
    if(r.ai)updateAI(r,dt,crossing);
    else{
      const control=r===p?input:remote&&performance.now()-remote.at<650?remote:netInput({});
      if(control.seq)r.ack=control.seq;
      if(control.pressed&1){control.jump=true;r.jumpHeldLast=false}
      if(control.pressed&2)control.trick=true;
      control.pressed=0;
      const active=updatePlayer(r,control,dt);
      if(r===p)boosting=active;
      r.jumpHeldLast=control.jump;
      r.trickHeldLast=control.trick;
    }
  }
  p.jumpHeldLast=input.jump;
  p.trickHeldLast=input.trick;
  for(const r of S.racers){
    if(r.ejected||r.finished)continue;
    if(r.ai&&!r.free){
      r.distance+=phaseUnits(r.speed*speedScale*dt);
      if(!r.knockTime)r.knockSource=null;
    }
    else{
      r.scrape=Math.max(0,r.scrape-dt);
      const side=advanceHuman(r,currentTrack,racerPoint,dt,speedScale,trackWorld);
      if(side)knockOut(r,r.knockSource,Math.sign(side));
      if(!r.free&&!r.knockTime)r.knockSource=null;
    }
  }
  resolveKartContacts(S.racers,currentTrack,racerPoint,S.time,kartImpact);
  for(const r of S.racers){
    if(r.finished || r.ejected)continue;
    updateTrackInteractions(r,dt);
    limitMotion(r);
    if(!r.gateFrom)continue;
    const ring=r.ring||0,air=trackWorld.gates[r.nextGate].air;
    const end=r.free||racerPoint(r);
    const lap=checkPass(r,trackWorld.gates,r.gateFrom,end,S.time);
    if(air&&r.nextGate===air.gate&&r.ring>ring)tell(r,'ANEL '+r.ring+' • VOO RECARREGADO',.7);
    if(air&&r.nextGate>air.gate)tell(r,'TRAVESSIA COMPLETA • VOO RECARREGADO',1);
    const retry=trackWorld.gates[r.nextGate]?.air;
    if(r.missed&&retry&&r.grounded&&r.distance>=r.laps*TAU+retry.phase){
      resetAirRun(r,retry,currentTrack);
      tell(r,'PORTAL PERDIDO • ATIVE O VOO',2);
    }
    if(lap){
      // Keep the exact crossing point. Snapping back onto the line can
      // trigger a second crossing on the next physics step.
      const correction=(r.laps-Math.round(r.distance/TAU))*TAU;
      r.distance+=correction;
      r.previousDistance+=correction;
    }
    if(r.laps>=3){
      r.finished=true;
      r.finishTime=S.time;
      r.distance=TAU*3;
      if(r.ai){r.group.visible=false;r.group.userData.ejectedSprite.visible=false}
    }
  }
  resolveCrates(S,dt,awardItem);
  stealBoxes(S,currentTrack,dt,awardItem,(thief,owner)=>{
    thief.voiceEvent="steal";owner.voiceEvent="stolen";
    thief.feats|=feat.steal;
    tell(thief,'CAIXA ROUBADA DE '+owner.name.toUpperCase()+'!',1.25);
    tell(owner,thief.name.toUpperCase()+' ROUBOU SUA CAIXA!',1.25);
  });
  updateHazards(dt);
  updateMissiles(dt);
  return boosting;
}
function updateReadouts(p){
  if(S.online)setText('.online-info',(spectator?'ASSISTINDO A '+p.name:lobby.host?'ANFITRIÃO':'ONLINE')+
    '　•　'+lobby.players.length+' PILOTOS'+(lobby.ping?'　'+Math.round(lobby.ping)+' ms':''));
  const order=raceOrder();
  setText('#lap',clamp(p.laps+1,1,3)+' / 3');
  setText('#place',order.indexOf(p)+1+'º');
  setText('#time',formatTime(S.time));
  const speed=Math.round(p.speed*20);
  setText('#speed',String(speed).padStart(3,'0'));
  ui.querySelector('#speed-arc').setAttribute('stroke-dasharray',Math.min(100,speed/2.5)+' 100');
  setText('#gear',String(gearFor(p)));
  setText('#nitro',Math.round(p.nitro)+'%');
  ui.querySelector('#nitro-fill').style.width=p.nitro+'%';
  const jumpButton=ui.querySelector('[data-touch="Space"]');
  if(jumpButton){
    const action=p.flying?'Pousar':p.jumpY>0&&!p.ejected?'Voo':'Pulo';
    if(jumpButton.dataset.actionLabel!==action){
      jumpButton.dataset.actionLabel=action;
      jumpButton.querySelector('span').textContent=action;
      jumpButton.setAttribute('aria-label',action==='Pulo'?'Pular ou voar no ar':action==='Voo'?'Ativar voo':'Pousar');
    }
    jumpButton.classList.toggle('unavailable',action==='Voo'&&(p.flightSpent||p.stamina<.55));
  }
  showEffects(p);
  minimap.draw(p,S.racers,racerPoint(p),targetGate(trackWorld.gates,p,S.time),S.time);
}
function updateRace(dt,pad){
  if(S.paused || dt<=0)return;
  const p=S.racers[S.selected];
  const client=S.online&&!lobby.host;
  let ack=0,oldPose;
  if(client&&!spectator&&!p.ejected&&!p.free&&p.grounded&&S.time>0){
    oldPose={distance:p.distance,lane:p.lane,speed:p.speed,heading:p.heading,shortcut:p.shortcut};
  }
  if(client){
    const data=timeline.sample(dt,spectator?-1:S.selected);
    if(!data||!readRace(S,data,pointAt,powerFX))return;
    ack=data.ack?.[S.selected]||0;
    itemsHUD();
  }
  netClock+=dt;
  if(S.countdown>0){
    if(!S.online&&S.countdown>3&&pad.just?.has(0))S.countdown=3;
    if(!client)S.countdown=Math.max(0,S.countdown-dt);
    if(S.online&&!client&&netClock>=1/25){lobby.broadcast(packRace(S,false));netClock=0}
    if(client){S.racers.forEach(placeRacer);updateReadouts(p)}
    const c=document.querySelector('#count');
    if(c){c.textContent=S.countdown>3?'':S.countdown>0?String(Math.ceil(S.countdown)):'VAI!';c.classList.toggle('go',S.countdown<=0)}
    return;
  }
  if(S.time>.75){
    const c=ui.querySelector('#count');
    if(c?.textContent){c.textContent='';c.classList.remove('go')}
  }
  const b=pad.pad?.buttons||[];
  // The track's positive lateral axis points left when driving forward.
  const input={
    pitch:clamp((touch.pitch||0)+(Math.abs(pad.pad?.axes?.[1]||0)>.15?-pad.pad.axes[1]:0)+Number(!!(keys.KeyI||keys.ArrowUp))-Number(!!(keys.KeyK||keys.ArrowDown)),-1,1),
    accelerate:touch.KeyW||keys.KeyW||(!p.flying&&keys.ArrowUp) ? 1 : (b[7]?.value||0),
    brake:touch.KeyS||keys.KeyS||(!p.flying&&keys.ArrowDown) ? 1 : (b[6]?.value||0),
    turbo:!!touch.ShiftLeft||!!keys.ShiftLeft||!!keys.ShiftRight||!!b[5]?.pressed,
    look:!!touch.KeyC||!!keys.KeyC||!!b[3]?.pressed,
    drift:!!touch.KeyX||!!keys.KeyX||!!b[4]?.pressed,
    jump:!!touch.Space||!!keys.Space||tapped.has('Space')||!!b[0]?.pressed,
    trick:!!touch.KeyF||!!keys.KeyF||tapped.has('KeyF')||!!b[2]?.pressed,
    steer:clamp(Math.abs(pad.x)>.16 ? -Math.sign(pad.x)*(Math.abs(pad.x)-.16)/.84 :
      (touch.steer||0)+Number(!!(keys.KeyA||keys.ArrowLeft||b[14]?.pressed))-
      Number(!!(keys.KeyD||keys.ArrowRight||b[15]?.pressed)), -1,1)
  };
  // Fast taps may release and re-press between frames. Forward the edge,
  // separately from held state, once per frame even with physics substeps.
  input.pressed=(tapped.has('Space')||pad.just?.has(0)?1:0)|(tapped.has('KeyF')||pad.just?.has(2)?2:0);
  tapped.clear();
  S.lookBack=input.look;
  // Even with both boosts, travel stays below half a chassis per step.
  let done=false,boosting=p.nitroActive;
  if(client){
    const count=ui.querySelector('#count');
    if(count)count.textContent=S.time<.7?'VAI!':'';
    S.lastInput={...input,pressed:0};
    pendingItems|=input.pressed;
    if(!spectator){
      recentInputs.push({input,dt,seq:sequence+1});
      if(netClock>=1/40||pendingItems){
        lobby.sendInput({...input,pressed:pendingItems,seq:++sequence});pendingItems=0;netClock%=1/40;
      }
      // Rebuild a local prediction from the host ACK. No scoring, inventory,
      // opponent collisions or checkpoint changes are accepted from this copy.
      while(recentInputs.length&&recentInputs[0].seq<=ack)recentInputs.shift();
      let elapsedInput=0;
      for(let i=recentInputs.length-1;i>=0;i--){
        elapsedInput+=recentInputs[i].dt;
        if(elapsedInput>.22){recentInputs.splice(0,i+1);break}
      }
      if(!p.ejected&&!p.finished){
        const trial={...p,ai:false,predicting:true};
        let budget=.22;
        for(const frame of recentInputs){
          const elapsed=Math.min(budget,frame.dt),steps=Math.ceil(elapsed*144);
          if(!steps)break;
          budget-=elapsed;
          for(let i=0;i<steps;i++){
            updatePlayer(trial,frame.input,elapsed/steps);
            trial.jumpHeldLast=frame.input.jump;trial.trickHeldLast=frame.input.trick;
            if(advanceHuman(trial,currentTrack,racerPoint,elapsed/steps,speedScale,trackWorld)){budget=0;break}
          }
        }
        // Correct small clock/ACK variations over several rendered frames.
        // Never blend across branches, jumps, respawns or impacts.
        if(oldPose&&!trial.free&&trial.grounded&&!trial.knockTime&&!trial.scrape&&
          oldPose.shortcut===trial.shortcut&&Math.abs(oldPose.lane-trial.lane)<.8){
          const theta=trial.heading-trial.slip;
          const travel=(oldPose.speed+trial.speed)*.5*dt*speedScale;
          const expected=oldPose.distance+phaseUnits(travel*Math.cos(theta));
          const correction=expected-trial.distance;
          if(Math.abs(correction)<phaseUnits(3.2)){
            const decay=Math.exp(-18*dt);
            trial.distance+=correction*decay;
            trial.lane+=clamp(oldPose.lane+travel*Math.sin(theta)-trial.lane,-.35,.35)*decay;
          }
        }
        for(const k of ['grounded','free','lane','distance','heading','travel','bearing','jumpY','verticalVelocity','slip','speed','drifting','driftTime','wheelInput','flying','trickTimer','shortcut','nitroActive'])p[k]=trial[k];
      }
    }
  }else{
    const steps=Math.max(1,Math.ceil(dt*144));
    for(let i=0;i<steps&&!done;i++){
      boosting=stepRace(p,input,dt/steps);
      done=S.championship&&!S.online?p.finished:S.racers.some(r=>r.finished&&(!S.online||!r.ai));
    }
    if(S.online&&(netClock>=1/30||done)){
      const state=packRace(S,done);
      if(done)state.order=raceOrder().map(r=>r.index);
      lobby.broadcast(state);netClock%=1/30;
    }
  }
  S.racers.forEach(placeRacer);
  updateReadouts(p);
  if(!spectator){
    const newAwards=progress.watch(p);
    if(newAwards.length){
      const reward=editions.find(e=>newAwards.includes(trophies[e.trophy][0]));
      toast(reward?'PILOTO LIBERADO   •   '+reward.name.toUpperCase():'CONQUISTA   •   '+newAwards[0].toUpperCase());
    }
  }
  const gate=targetGate(trackWorld.gates,p,S.time);
  const cue=gateCue(p,gate,racerPoint(p));
  drawTurnGuide(ui,p,currentTrack,S.lookBack,airCue(currentTrack,p,S.time)||(p.missed?'FALTOU · '+cue:p.free||Math.hypot(gate.x-p.group.position.x,gate.z-p.group.position.z)<110?cue:''));
  if(p.scrape>0&&S.messageTime<=0)raceMessage('BORDA   •   VIRE PARA A PISTA',.34);
  if(!p.free&&!p.missed&&Math.cos(p.heading)<-.35 && S.messageTime<=0)raceMessage('SENTIDO CONTRÁRIO',.35);
  const t=document.querySelector('#toast');
  if(S.messageTime>0){
    setText('#toast',S.message);t?.classList.add('visible');S.messageTime-=dt;

  }else t?.classList.remove('visible');
  document.body.classList.toggle('nitro-active',boosting && !p.finished);
  if(done)renderResults();
}
function setText(s,v){const e=document.querySelector(s);if(e&&e.textContent!==v)e.textContent=v}
const oceanFog=new THREE.Color('#054466');
function updateCamera(dt){
  if(currentTrack.dives.length){
    const amount=S.view==='race'?S.racers[S.selected].group.userData.immersion||0:0;
    scene.fog.color.set(currentTrack.light.fog).lerp(oceanFog,amount);
    scene.fog.density=mix(currentTrack.light.dark?.0041:.00345,.014,amount);
  }
  const overlay=ui.querySelector('.track-preview');
  if(S.countdown<=3)overlay?.remove();
  if(S.view==='results'&&S.parade){
    victoryLap(camera,currentTrack,S.parade,dt);
    rollTyres(S.parade.kart,(23+24*Math.exp(-S.parade.time))*dt/5.25,0,dt);
    const data=S.parade.kart.userData;
    faceCamera(data.driver,camera,0);
    data.controls.pose(data.driver,0,dt);
  }else if(S.view==='race'&&S.countdown>3)previewCamera(camera,currentTrack,S.countdown,overlay);
  else if(S.view==='race'&&S.racers[S.selected]){
    const p=S.racers[S.selected], road=racerPoint(p);
    followKart(camera,p,road,S,dt);
  }else{
    camera.up.set(0,1,0);
    const p=pointAt(0),dir=new THREE.Vector3(Math.sin(p.yaw),0,Math.cos(p.yaw));
    const target=new THREE.Vector3(p.x,p.y+13+3*Math.cos(.26*S.pan),p.z).addScaledVector(dir,-23)
      .addScaledVector(new THREE.Vector3(dir.z,0,-dir.x),13*Math.sin(.19*S.pan));
    camera.position.lerp(target,1-Math.exp(-dt*3));
    camera.lookAt(new THREE.Vector3(p.x,p.y+1,p.z).addScaledVector(dir,12));camera.fov=mix(camera.fov,54,1-Math.exp(-dt*2));
  }
  camera.updateProjectionMatrix();
  if(S.view==='race'){
    if(S.countdown<=3)markStartingKart();
    for(const r of S.racers){
      details[r.index](r.finished?null:r,camera,S.economy,S.racers[S.selected]);
      const data=r.group.userData;
      if(!S.paused&&!r.ejected&&!r.finished&&S.countdown<=0)
        rollTyres(r.group,r.speed*20/3.6/METERS_PER_UNIT*dt,r.wheelInput||0,dt);
      if(data.ejectedSprite.visible)faceCamera(data.ejectedSprite.children[0],camera);
      if(!r.finished)faceCamera(r.group.visible?data.driver:data.distant,camera,clamp(r.slip,-.55,.55));
      if(r.group.visible&&!r.finished)data.controls.pose(data.driver,r.wheelInput||0,S.paused?0:dt);
    }
  }
  sky.position.copy(camera.position);
  const focus=S.view==='race'&&S.countdown<=3?S.racers[S.selected].group.position:camera.position;
  trackWorld.view(camera,S.view!=='race',S.economy,dt,focus);
  trackWorld.update(camera,S.view==='race'?S.time:S.pan,S.view==='race'?S.racers:[],S.view==='race'?9-S.countdown:0);
  moonLight.position.copy(camera.position).addScaledVector(skyMaterial.uniforms.sunDir.value,52);
  moonLight.target.position.copy(camera.position);if(!moonLight.target.parent)scene.add(moonLight.target);
}
// Show the selected kart in either starting column.
function markStartingKart(){
  if(S.countdown<=0){
    if(S.marker){S.marker.remove(); S.marker=null}
    return;
  }
  if(!S.marker?.isConnected){
    S.marker=document.createElement('span');
    S.marker.className='grid-marker';
    S.marker.textContent=spectator?S.racers[S.selected].name:'VOCÊ';
    ui.querySelector('.race-interface').appendChild(S.marker);
  }
  const at=S.racers[S.selected].group.position.clone();
  at.y+=2.55;
  camera.updateMatrixWorld();
  at.project(camera);
  S.marker.style.left=(at.x+1)*50+'%';
  S.marker.style.top=(1-at.y)*50+'%';
}
function updateWorld(dt,time){
  drawCargo(S,currentTrack);
  if(S.view==='race'&&!S.paused){
    sparks.update(dt);
    if(S.settings.snow)trails.update(dt,S.racers,camera);
    powerFX.update(dt,S.racers,S.hazards,S.missiles);
    for(const racer of S.racers)racer.trickTimer=Math.max(0,racer.trickTimer-dt);
  }
  for(const c of S.crates)animateCrate(c,S.view==='race'?S.time:S.pan);
  if(S.settings.snow&&S.particles){
    const region=currentTrack.gpIndex;
    const rises=[1,2,5].includes(region);
    const wind=[.22,.72,.4,6.2,1.1,.6,2.8,4.5][region];
    const step=S.paused?0:dt;
    const fx=S.particles.material;
    fx.color.set(region===0?'#e1faff':trackWorld.district.colors[region===2?0:1]);
    fx.size=region===3?.065:region===2?.14:.11;
    fx.opacity=region===6?.38:.68;
    S.particles.geometry.setDrawRange(0,region===0?750:region===2?530:340);
    const a=S.particles.geometry.attributes.position.array,px=camera.position.x,py=camera.position.y,pz=camera.position.z;
    for(let i=0;i<a.length;i+=3){a[i]+=wind*step;a[i+1]+=(rises?2.5:-2.5)*step;
      if(a[i+1]>py+36||a[i+1]<py-22)a[i+1]=py+(Math.random()-.4)*50;
      if(a[i]<px-55||a[i]>px+55)a[i]=px+(Math.random()-.5)*110;
      if(a[i+2]<pz-55||a[i+2]>pz+55)a[i+2]=pz+(Math.random()-.5)*110;
      if(a[i+1]<py-20)a[i+1]=py+30+Math.random()*20;
    }
    S.particles.geometry.attributes.position.needsUpdate=true;
  }
  if(S.particles)S.particles.visible=S.settings.snow;
  const p=S.view==='race'?S.racers[S.selected]:null;
  if(p){
    const inverted=Math.max(0,-camera.up.y);
    fill.position.copy(p.group.position).addScaledVector(camera.up,6).lerp(camera.position,.4);
    const tunnel=inTunnel(currentTrack,p.distance);
    const headlight=tunnel||currentTrack.light.dark;
    if(headlight)fill.position.addScaledVector(camera.getWorldDirection(new THREE.Vector3()),2.5);
    fill.intensity=(headlight?82:13)+inverted*98+(p.flying?34:0);
    moonLight.intensity=mix(moonLight.intensity,tunnel?.22:currentTrack.light.strength,1-Math.exp(-dt*10));
  }
}
function makeSnow(){const a=new Float32Array(750*3);for(let i=0;i<750;i++){a[i*3]=Math.random()*110-55;a[i*3+1]=1+Math.random()*47;a[i*3+2]=Math.random()*110-55}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(a,3));S.particles=new THREE.Points(g,new THREE.PointsMaterial({color:'#b9eaff',size:.11,transparent:true,opacity:.62}));S.particles.frustumCulled=false;scene.add(S.particles)}
makeSnow();
// Keep the physics clock independent of rendering throughput. The substeps
// inside updateRace limit collision travel even when a frame takes 120 ms.
let resolution=Math.min(devicePixelRatio,1.75),frameSamples=0,elapsed=0;
function adaptResolution(dt){
  if(dt<=0 || dt>.45 || S.paused || ['home','lobby'].includes(S.view))return;
  frameSamples++;
  elapsed+=dt;
  if(elapsed<1.3 || frameSamples<9)return;
  const fps=frameSamples/elapsed;
  const ceiling=Math.min(devicePixelRatio,S.view==='race'?1.75:S.view==='garage'?1.25:1);
  // Keep the quality decision stable between races to avoid repeatedly
  // compiling shadow variants on devices that cannot afford them.
  if(S.view==='race'&&fps<29&&!S.economy){
    S.economy=true;moonLight.castShadow=false;
  }
  let next=resolution;
  if(fps<31)next=Math.max(Math.min(S.view==='race'?.58:.52,ceiling),resolution*(fps<19 ? .65 : .85));
  if(fps>56)next=Math.min(ceiling,resolution+.085);
  if(Math.abs(next-resolution)>.02){
    resolution=next;
    renderer.setPixelRatio(resolution);
  }
  frameSamples=0;
  elapsed=0;
}
function frame(now){
  requestAnimationFrame(frame);
  const elapsed=(now-(S.last||now))/1000;
  S.last=now;
  adaptResolution(elapsed);
  const dt=Math.min(elapsed,.12),pad=readPad(dt);
  if(S.view==='results'&&S.resultsDelay>0&&!document.hidden){
    S.resultsDelay=Math.max(0,S.resultsDelay-elapsed);
    setText('#return-time',Math.ceil(S.resultsDelay)+' s →');
    if(!S.resultsDelay)act(S.championship&&S.round<3?'next-round':'results-course');
  }
  if(S.view==='race'&&!S.paused&&dt>0)updateRace(dt,pad);
  if(S.view==='race'&&S.paused&&pad.pad){
    const options=[...ui.querySelectorAll('#pause-overlay [data-action]')];
    const n=pad.just.has(13)||pad.just.has(15)?1:pad.just.has(12)||pad.just.has(14)?-1:0;
    if(n&&options.length){
      S.focus=(S.focus+n+options.length)%options.length;
      options.forEach((e,i)=>e.classList.toggle('controller-focus',i===S.focus));
    }
    if(pad.just.has(0))options[S.focus]?.click();
    if(pad.just.has(1))act('resume');
  }
  mixer.step(S,currentTrack);
  if(S.view==='garage'){garage.draw(dt);return}
  if(S.view==='home'||S.view==='lobby')return;
  if(document.hidden)return;
  if(S.view!=='race')S.pan=(S.pan||0)+dt;
  updateCamera(dt);
  updateWorld(dt,now/1000);
  renderer.render(scene,camera);
}
window.addEventListener('resize',()=>{
  camera.aspect=innerWidth/innerHeight;
  camera.updateProjectionMatrix();
  resolution=Math.min(devicePixelRatio,S.view==='race'?1.25:1);
  renderer.setPixelRatio(resolution);
  renderer.setSize(innerWidth,innerHeight);
});
touchScreen.addEventListener('change',refreshController);
window.addEventListener('gamepadconnected',refreshController);
window.addEventListener('gamepaddisconnected',refreshController);
// Development-only inspection and frame stepping for the browser playtest.
if(import.meta.env.DEV){
  window.render_game_to_text=()=>{
    const p=S.racers[S.selected];
    return JSON.stringify({mode:S.view,paused:S.paused,track:currentTrack.name,
      ...(S.view==='race'&&p?{
        time:S.time,countdown:S.countdown,lap:ui.querySelector('#lap').textContent,
        position:raceOrder().indexOf(p)+1,player:{index:p.index,rider:p.rider,free:!!p.free,y:p.group.position.y,ejected:p.ejected,ghost:p.ghost,recovery:p.recovery,gate:p.nextGate,missed:p.missed,frame:p.group.userData.driver.userData.direction,speed:Math.round(p.speed*20),
          x:p.group.position.x,z:p.group.position.z,heading:p.heading,lane:p.lane,phase:p.distance,
          drifting:p.drifting,driftSide:p.driftSide,slip:p.slip,turnRate:p.turnRate,wheelAngle:p.group.userData.controls.angle,
          boostTime:p.boostTime,nitroActive:p.nitroActive,weight:p.weight,bounces:p.bounces||0,maxSpeed:Math.round(p.max*20),flight:p.flying,stamina:p.stamina,jump:p.jumpY,score:p.score,
          nitro:p.nitro,items:p.items,shortcut:p.shortcut,lookBack:S.lookBack},
        touch,muted:mixer.muted,
        map:{coordinates:'origin=center, radius=100, x right, y down, player=(0,14), forward up',
          racers:minimap.markers()}
      }:{})});
  };
  window.advanceTime=ms=>{
    if(S.view!=='race'||S.online||S.paused||!Number.isFinite(ms))return;
    const steps=Math.ceil(ms*60/1000);
    for(let i=0;i<steps&&S.view==='race';i++)updateRace(ms/steps/1000,readPad(ms/steps/1000));
    S.last=performance.now();
  };
}
renderHome();requestAnimationFrame(frame);

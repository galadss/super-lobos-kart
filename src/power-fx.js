import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const PI = Math.PI;
const forward = new THREE.Vector3(0, 0, 1);

// Bake each multi-part prop into one mesh. Alpha is per vertex so the
// shield can have bright outlines without obscuring the kart or the pilot.
function part(shape, color, opacity = 1) {
  const geometry = shape.index ? shape.toNonIndexed() : shape;
  const count = geometry.attributes.position.count;
  const rgba = new THREE.BufferAttribute(new Float32Array(count * 4), 4);
  const c = new THREE.Color(color);
  for (let i = 0; i < count; i++) rgba.setXYZW(i, c.r, c.g, c.b, opacity);
  geometry.setAttribute('color', rgba);
  return geometry;
}

function ring(radius, thickness, height, color, opacity = 1) {
  return part(new THREE.TorusGeometry(radius, thickness, 5, 40)
    .rotateX(PI / 2).translate(0, height, 0), color, opacity);
}

function banana() {
  const parts = [
    ring(.91, .029, .055, '#ffe92d'),
    part(new THREE.CylinderGeometry(.105, .23, .8, 8).translate(0, .47, 0), '#ffd312'),
    part(new THREE.CylinderGeometry(.1, .11, .09, 8).translate(0, .91, 0), '#48260f')
  ];
  for (let i = 0; i < 4; i++) {
    const angle = PI * .5 * i;
    const peel = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, .36, .06), new THREE.Vector3(0, .23, .32),
      new THREE.Vector3(0, .12, .56), new THREE.Vector3(0, .22, .78)
    ]);
    parts.push(
      part(new THREE.TubeGeometry(peel, 8, .15, 7).scale(1.2, .7, 1).translate(0, .08, 0).rotateY(angle), '#ffb300'),
      part(new THREE.TubeGeometry(peel, 8, .12, 7).scale(1, .7, 1).translate(0, .13, 0).rotateY(angle), '#fff883'),
      part(new THREE.OctahedronGeometry(.08).translate(0, .24, .8).rotateY(angle), '#603204')
    );
  }
  return mergeGeometries(parts);
}

function missile() {
  const parts = [
    part(new THREE.CylinderGeometry(.25, .25, 1.25, 12).rotateX(PI / 2), '#ddf4ff'),
    part(new THREE.ConeGeometry(.26, .64, 12).rotateX(PI / 2).translate(0, 0, .94), '#ff4030'),
    part(new THREE.CylinderGeometry(.265, .265, .16, 12).rotateX(PI / 2).translate(0, 0, .42), '#25364b'),
    part(new THREE.CylinderGeometry(.2, .31, .3, 12).rotateX(PI / 2).translate(0, 0, -.69), '#4a5372'),
    part(new THREE.TorusGeometry(.24, .065, 6, 12).translate(0, 0, -.84), '#ff7019')
  ];
  for (let i = 0; i < 4; i++) {
    parts.push(part(new THREE.OctahedronGeometry(1).scale(.055, .39, .41)
      .rotateX(-.46).translate(0, .33, -.43).rotateZ(i * PI / 2), '#ff3733'));
  }
  return mergeGeometries(parts);
}

function shield() {
  const parts = [
    part(new THREE.SphereGeometry(1, 14, 8, 0, PI * 2, 0, PI / 2)
      .scale(1.6, 2.4, 1.98).translate(0, .16, 0), '#28dbff', .14),
    ring(1.6, .035, .16, '#80faff', .92).scale(1, 1, 1.24),
    ring(1.58, .018, .36, '#22daff', .72).scale(1, 1, 1.24)
  ];
  for (const sign of [-1, 1]) {
    parts.push(
      part(new THREE.ConeGeometry(.47, 1.2, 4).rotateZ(-sign * .39)
        .translate(sign * .97, 2.37, 0), '#49caff', .6),
      part(new THREE.ConeGeometry(.21, .74, 4).rotateZ(-sign * .39)
        .translate(sign * 1.01, 2.45, -.19), '#dcffff', .84)
    );
    for (const face of [-1, 1]) {
      parts.push(part(new THREE.OctahedronGeometry(1).scale(.35, .095, .075)
        .rotateZ(sign * .42).rotateY(sign * face * .4)
        .translate(sign * .62, 1.08, face * 1.7), '#adffff', .95));
    }
  }
  return mergeGeometries(parts);
}

// The origin sits on the exhaust port. Stretch only along local -Z.
function exhaust(hot, cold) {
  return mergeGeometries([
    part(new THREE.ConeGeometry(.26, 1.55, 8).rotateX(-PI / 2).translate(0, 0, -.75), '#ffffff', .96),
    part(new THREE.ConeGeometry(.32, 2.5, 8).rotateX(-PI / 2).translate(0, 0, -1.22), hot, .72),
    part(new THREE.ConeGeometry(.44, 3.45, 8).rotateX(-PI / 2).translate(0, 0, -1.68), cold, .34),
    part(new THREE.OctahedronGeometry(1).scale(.045, .04, 1.6).translate(.19, .05, -2.2), hot, .74),
    part(new THREE.OctahedronGeometry(1).scale(.065, .045, 1.8).translate(-.15, -.1, -2.7), hot, .84)
  ]);
}

export function createPowerFX(scene) {
  const layers = [];
  const solid = new THREE.MeshBasicMaterial({vertexColors:true, toneMapped:false});
  const glass = new THREE.MeshBasicMaterial({
    vertexColors:true, toneMapped:false, transparent:true, depthWrite:false
  });
  const light = glass.clone();
  light.blending = THREE.AdditiveBlending;

  // Reuse GPU buffers across races. At most one draw per active layer.
  function batch(geometry, material, capacity) {
    const mesh = new THREE.InstancedMesh(geometry, material, capacity);
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.visible = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.renderOrder = material.transparent ? 3 : 0;
    layers.push(mesh);
    scene.add(mesh);
    return (object, color) => {
      if (mesh.count >= capacity) return;
      object.updateMatrix();
      if (color) mesh.setColorAt(mesh.count, color);
      mesh.setMatrixAt(mesh.count++, object.matrix);
    };
  }
  const peel = batch(banana(), solid, 64);
  const mine=batch(mergeGeometries([
    part(new THREE.SphereGeometry(.53,10,7).translate(0,.53,0),'#351d32'),
    part(new THREE.CylinderGeometry(.15,.16,.24,8).translate(0,1.12,0),'#ff4231'),
    ring(.82,.065,.08,'#ff3623')]),solid,64);
  const slick=batch(mergeGeometries([
    part(new THREE.CylinderGeometry(1.22,1.25,.05,14).translate(0,.045,0),'#130d29'),
    ring(1.18,.055,.09,'#b470f7'),ring(.83,.025,.09,'#29ddff')]),solid,64);
  const nails=batch(mergeGeometries([
    part(new THREE.BoxGeometry(3.45,.14,.45).translate(0,.09,0),'#f76613'),
    ...Array.from({length:9},(_,i)=>part(new THREE.ConeGeometry(.16,.51,6).translate((i-4)*.39,.39,0),'#e7fbff'))]),solid,64);
  const bolt=batch(part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    [0,.4,0],[-.8,3,0],[.45,3.25,0],[-.6,6,.3],[.8,6.3,0],[0,9,0],[.6,14,.5]
  ].map(p=>new THREE.Vector3(...p)),false,'catmullrom',.05),24,.075,5),'#ffdf4b',.83),glass,9);
  const aura=batch(ring(1.6,.07,.28,'#ffffff',.84),light,32);
  const rocket = batch(missile(), solid, 24);
  const fire = batch(exhaust('#ffbc32', '#ff3a0c'), light, 24);
  const nitro = batch(exhaust('#41ecff', '#3257ff'), light, 18);
  const wolf = batch(shield(), glass, 9);
  const shock = batch(ring(1, .035, 0, '#ffffff'), light, 12);
  const shards = batch(part(new THREE.OctahedronGeometry(1), '#ffffff'), light, 12 * 18);
  const pose = new THREE.Object3D();
  const bursts = [];
  // Share the image source across racers but keep playback offsets independent.
  const loader=new THREE.TextureLoader();
  function sheet(url){
    const map=loader.load(url);
    map.colorSpace=THREE.SRGBColorSpace;
    map.magFilter=THREE.NearestFilter;
    map.repeat.set(.25,.5);
    return map;
  }
  const normalKO=sheet('/ko.webp'),heavyKO=sheet('/ko-heavy.webp');
  const explosions=new Map();
  function explode(position,racer){
    const heavy=!!racer.heavyKO;
    const key=racer.index+(heavy?9:0);
    let sprite=explosions.get(key);
    if(!sprite){
      const map=(heavy?heavyKO:normalKO).clone();
      sprite=new THREE.Sprite(new THREE.SpriteMaterial({map,depthWrite:false,toneMapped:false}));
      sprite.renderOrder=5;
      sprite.name=heavy?'KO-heavy':'KO';
      sprite.userData.heavy=heavy;
      scene.add(sprite);
      explosions.set(key,sprite);
    }
    sprite.position.copy(position);
    sprite.position.y+=heavy?2.36:1.35;
    sprite.visible=true;
    sprite.userData.age=0;
    sprite.userData.racer=racer;
  }
  function updateExplosions(dt){
    for(const sprite of explosions.values()){
      if(!sprite.visible)continue;
      const {age,heavy,racer}=sprite.userData;
      const duration=heavy?1.44:1.28;
      sprite.userData.age+=dt;
      if(age>=duration||!racer.ejected){sprite.visible=false;continue}
      const frame=Math.min(7,Math.floor(age*8/duration));
      sprite.material.map.offset.set((frame%4)/4,frame<4?.5:0);
      sprite.material.opacity=Math.min(1,(duration-age)/(heavy?.15:.22));
      const size=heavy?5.95:6.1+age*.6;
      sprite.scale.set(size,size*(heavy?400/448:528/384),1);
    }
  }
  const colors = {
    shield:0x41fff6, turbo:0x21bfff, banana:0xffe526, missile:0xff4b16, impact:0xffac50
  };
  let time = 0;

  function clear() {
    time = 0;
    bursts.length = 0;
    for(const sprite of explosions.values())sprite.visible=false;
    for (const mesh of layers) {
      mesh.count = 0;
      mesh.visible = false;
    }
  }

  function burst(position, type, anchor) {
    if(type==='ko'){explode(position,anchor);return}
    if (bursts.length >= 12) bursts.shift();
    bursts.push({
      center:new THREE.Vector3().copy(position), anchor, age:0,
      size:type === 'missile' ? 1.4 : 1,
      color:new THREE.Color(colors[type] ?? colors.impact)
    });
  }

  const tint = new THREE.Color();
  function updateBursts(dt) {
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.age += dt;
      const t = b.age / .42;
      if (t >= 1) { bursts.splice(i, 1); continue; }
      const origin = b.anchor?.group.position ?? b.center;
      const radius = b.size * (.38 + 2.55 * (1 - (1 - t) ** 3));
      pose.position.copy(origin);
      pose.position.y += .34;
      pose.rotation.set(0, 0, 0);
      pose.scale.setScalar(radius);
      tint.copy(b.color).multiplyScalar(1 - t);
      shock(pose, tint);
      for (let n = 0; n < 18; n++) {
        const angle = n * 2.4, reach = radius * (.76 + (n % 4) * .12);
        pose.position.set(
          origin.x + reach * Math.sin(angle),
          origin.y + .4 + (2.8 + (n % 6) * 1.3) * t * (1 - t),
          origin.z + reach * Math.cos(angle)
        );
        pose.rotation.set(t - .5, angle, 0, 'YXZ');
        pose.scale.set(.095, .105, .67).multiplyScalar((1 - t) * b.size);
        tint.copy(b.color).lerp(white, n % 3 === 0 ? .82 : .1);
        shards(pose, tint);
      }
    }
  }
  const white = new THREE.Color(0xffffff);

  function update(dt, racers, hazards, missiles) {
    time += dt;
    for (const mesh of layers) mesh.count = 0;
    for (const r of racers) {
      if (r.finished || r.ejected) continue;
      if(r.bolt>0){
        pose.position.copy(r.group.position);pose.rotation.set(0,Math.floor(time*12)*1.5,0);
        pose.scale.set(.78,.84,.78);bolt(pose);
      }
      const tint=r.bolt>0?0xffdc27:r.jam>0?0xb05aff:r.slow>0?0x47ceff:r.mirror>0?0xff86fe:
        r.magnet>0?0xff5744:r.ballast>0?0xffb037:r.draft>0?0x45ffba:r.wings>0?0xb8ffff:0;
      if(tint){
        pose.position.copy(r.group.position);pose.quaternion.copy(r.group.quaternion);
        pose.translateY(.4+.36*Math.sin(time*6));pose.scale.setScalar(1);
        aura(pose,new THREE.Color(tint));
      }
      if (r.shield > 0) {
        pose.position.copy(r.group.position);
        pose.quaternion.copy(r.group.quaternion);
        pose.scale.setScalar(1 + .018 * Math.sin(time * (r.shield < .7 ? 29 : 6)));
        wolf(pose);
      }
      if (!r.flying && !r.nitroActive && !(r.boostTime > 0)) continue;
      for (const side of [-1, 1]) {
        pose.quaternion.copy(r.group.quaternion);
        pose.position.set(.65 * side, .55, -1.56).applyQuaternion(pose.quaternion).add(r.group.position);
        const flicker = Math.sin(time * 43 + side);
        pose.scale.set(.83, .83, .48 + Math.min(.56, r.speed * .05) + .12 * flicker);
        nitro(pose);
      }
    }
    for (const h of hazards) {
      const p = h.position;
      pose.position.copy(p);
      pose.rotation.set(-(p.pitch ?? Math.atan(p.grade)), p.yaw, Math.atan(p.bank), 'YXZ');
      if(h.kind!=='Pregos')pose.rotateY(time*1.8);
      pose.scale.setScalar(h.life < 1 ? .91 + .09 * Math.sin(time * 24) : 1);
      const trap=h.kind==='Mina'?mine:h.kind==='Óleo'?slick:h.kind==='Pregos'?nails:peel;
      trap(pose);
    }
    for (const m of missiles) {
      pose.position.copy(m.position);
      pose.quaternion.setFromUnitVectors(forward, m.direction);
      pose.rotateZ(time * 7);
      const scale=m.big?2.45:1;
      pose.scale.setScalar(scale);
      rocket(pose);
      pose.translateZ(-.87*scale);
      pose.scale.set(.91,.91,1.25+.16*Math.sin(time*52)).multiplyScalar(scale);
      fire(pose);
    }
    updateBursts(dt);
    updateExplosions(dt);
    for (const mesh of layers) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }
  return {clear, update, burst};
}

import * as THREE from 'three';

// A small shared pool, so a pileup costs a single draw call.
export function createImpactSparks(scene) {
  const count = 72;
  const position = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  const color = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', position);
  geometry.setAttribute('color', color);
  const points = new THREE.Points(geometry, new THREE.PointsMaterial({
    size:.1, vertexColors:true, depthWrite:false, toneMapped:false,
    transparent:true, blending:THREE.AdditiveBlending
  }));
  points.frustumCulled = false;
  points.visible = false;
  scene.add(points);

  const sparks = Array.from({length:count}, () => ({life:0}));
  let cursor = 0;
  return {
    burst(p, q, shield) {
      for (let i=0; i<12; i++) {
        const j = cursor++ % count;
        position.setXYZ(j, (p.x+q.x)/2, (p.y+q.y)/2+.55, (p.z+q.z)/2);
        const spark = sparks[j];
        spark.life = .14 + Math.random()*.14;
        spark.dx = (Math.random()-.5)*9;
        spark.dy = 1 + Math.random()*5;
        spark.dz = (Math.random()-.5)*9;
        spark.shield = shield;
      }
    },
    clear() {
      for (const spark of sparks) spark.life = 0;
      points.visible = false;
    },
    update(dt) {
      let active = false;
      for (let i=0; i<count; i++) {
        const s = sparks[i];
        if (s.life <= 0) {
          color.setXYZ(i,0,0,0);
          continue;
        }
        s.life -= dt;
        s.dy -= 19*dt;
        const k = Math.min(1, Math.max(0, s.life*10));
        color.setXYZ(i, s.shield ? .16*k : k, .74*k, s.shield ? k : .19*k);
        position.setXYZ(i, position.getX(i)+s.dx*dt, position.getY(i)+s.dy*dt, position.getZ(i)+s.dz*dt);
        active = true;
      }
      points.visible = active;
      if (active) position.needsUpdate = color.needsUpdate = true;
    }
  };
}

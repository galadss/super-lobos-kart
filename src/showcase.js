import {Vector3} from 'three';
const routes=[0,4,8,12,16,20,24,26,28];
const clamp=t=>Math.max(0,Math.min(1,t));
export function showreel({S,ui,details,camera,scene,renderer,sky,fill,moonLight,skyMaterial,drivers,kartGroups,createRacer,placeRacer,setCircuit,world,track,powerFX,faceCamera,rollTyres,animateCrate}){
  let cast,shot=-1,impact=false;
  function reset(){
    camera.clearViewOffset();
    shot=-1;cast=null;
    S.time=0;
    powerFX.clear();
    for(const update of details)update(null,camera);
    for(const group of kartGroups)group.visible=false;
  }
  function draw(t,dt,home=false){
    const i=home?S.selected:Math.min(8,Math.floor(t/9));
    const u=home?0:t-9*i;
    const intro=!home&&u>.9&&u<3.65;
    const end=!home&&t>=81.7;
    const portrait=innerHeight>innerWidth;
    if(i!==shot){
      reset();shot=i;impact=false;
      if(!home)setCircuit(routes[i]);
      S.grid=drivers.map((_,j)=>j);
      cast=(home?[i]:[i,(i+1)%9,(i+5)%9]).map(j=>createRacer(j,true));
      if(!home){
        const plaque=ui.querySelector('.debut');
        plaque.style.setProperty('--ink',drivers[i].color);
        plaque.querySelector('b').textContent=drivers[i].name;
        plaque.querySelector('small').textContent='0'+(i+1)+'   /   '+track().name;
      }
    }
    const speed=home?0:43+i*2;
    const run=home?4:60+speed*(u-.93*clamp((u-.9)/2.75)*2.75);
    S.time=t;
    const hero=cast[0],g=hero.group;
    const jump=clamp((u-6.6)/1.85);
    cast.forEach((r,j)=>{
      r.group.visible=true;
      r.speed=speed/10;
      r.lane=home?0:j===0?1.3*Math.sin(u*.92):j===1?-3.6:4.1;
      r.distance=track().phaseForUnits(run+(j===0?0:j===1?12-11*clamp((u-6)/2):7+3*Math.sin(u)));
      r.wheelInput=home?.14:.38*Math.cos(u);
      r.heading=home?0:.12*r.wheelInput;
      r.nitroActive=!j&&u>3.6&&u<5;
      r.shield=!j&&i%3===0&&u>4.2&&u<7?3:0;
      r.bolt=j&&i%3===1&&u>5&&u<6?1:0;
      r.spin=j&&i%3!==0?Math.PI*2*clamp((u-(i%3===1?5:6))/.88):0;
      r.flying=!j&&i%2===0&&jump>0&&jump<1;
      r.jumpY=!j?Math.sin(jump*Math.PI)*3:0;
      placeRacer(r);
    });
    const local=(x,y,z)=>new Vector3(x,y,z).applyQuaternion(g.quaternion).add(g.position);
    let pos,aim=local(0,1.23,0),offset=0,dy=0;
    if(home){
      const a=.68+.31*Math.sin(t*.37);
      const d=portrait?11.5:6.75;
      pos=local(d*Math.sin(a),2.25+.25*Math.cos(t*.54),d*Math.cos(a));
      offset=portrait?0:-.205;dy=portrait?.19:.045;
    }else if(intro){
      pos=local((i%2?-1:1)*(2.8-.36*(u-1)),1.75,portrait?10.7:5.65);
      offset=portrait?0:.24;dy=portrait?.16:0;
    }else if(u<.91){
      pos=local((i%2?-1:1)*5,3.4,10-6*u);
    }else if(u<6.65){
      pos=local(0,3.9,-7.6);aim=local(0,1,5);
    }else{
      const a=(i%2?1:-1)*(.32+jump*2.3);
      pos=local(6*Math.sin(a),2.1,-6*Math.cos(a));
    }
    camera.up.set(0,1,0);camera.position.copy(pos);camera.lookAt(aim);
    camera.fov=home?43:intro?42:56;
    camera.setViewOffset(innerWidth,innerHeight,innerWidth*offset,innerHeight*dy,innerWidth,innerHeight);
    for(const r of cast){
      details[r.index](r,camera,true,hero);
      const data=r.group.userData;
      faceCamera(data.driver,camera,0);data.controls.pose(data.driver,r.wheelInput,dt);
      rollTyres(r.group,speed*dt*(intro?.07:1),r.wheelInput,dt);
    }
    const shots=[];
    if(!home){
      ui.querySelector('.debut').classList.toggle('on',intro);
      ui.querySelector('.final-title').classList.toggle('on',end);
      if(i%3===2&&u>4.25&&u<6.55){
        const a=local(0,1,1.8),b=cast[1].group.position.clone();b.y+=1;
        if(u<6)shots.push({position:a.clone().lerp(b,(u-4.25)/1.75),direction:b.sub(a).normalize(),big:true});
        else if(!impact){powerFX.burst(b,'missile');impact=true}
      }
    }
    powerFX.update(dt,cast,[],shots);
    for(const c of S.crates)animateCrate(c,t);
    sky.position.copy(camera.position);
    moonLight.position.copy(camera.position).addScaledVector(skyMaterial.uniforms.sunDir.value,52);
    moonLight.target.position.copy(camera.position);if(!moonLight.target.parent)scene.add(moonLight.target);
    fill.position.copy(pos).add(new Vector3(0,2,0));fill.intensity=55;
    world().view(camera,false,S.economy,dt,g.position);
    world().update(camera,t,cast,10);
    renderer.render(scene,camera);
  }
  return {draw,reset};
}
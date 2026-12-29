import {angleDelta} from './handling.js';

export function drawTurnGuide(ui,driver,track,reverse){
  const guide=ui.querySelector('.turn-guide');
  if(!guide)return;
  const prompt=guide.querySelector('b');
  const meter=guide.querySelector('i');
  meter.hidden=!driver.drifting;
  meter.style.setProperty('--charge',Math.min(100,driver.driftTime/1.75*100)+'%');
  const tier=driver.driftTime>=1.75?3:driver.driftTime>=1.05?2:driver.driftTime>=.42?1:0;
  meter.dataset.tier=tier;
  let cue='';
  if(!reverse&&!driver.ejected&&driver.speed>1.2){
    const preview=Math.min(107,Math.max(34,driver.speed*12));
    let before=track.sample(driver.distance).yaw;
    let arc=0;
    for(let i=1;i<=12;i++){
      const yaw=track.sample(driver.distance+track.phaseForUnits(preview*i/12)).yaw;
      const change=angleDelta(yaw,before);
      before=yaw;
      arc=change*arc<0?change:arc+change;
      if(Math.abs(arc)>.39)break;
    }
    if(Math.abs(arc)>.35)cue=arc>0?'❮❮  ESQUERDA':'DIREITA  ❯❯';
    if(driver.drifting)cue='DRIFT  '+['◇ ◇ ◇','◆ ◇ ◇','◆ ◆ ◇','◆ ◆ ◆'][tier];
  }
  if(prompt.textContent!==cue)prompt.textContent=cue;
  guide.hidden=!cue;
}
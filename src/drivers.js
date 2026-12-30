import {editions,riderId} from './editions.js';
import {trophies} from './achievements.js';
import {abilities,tune} from './parts.js';

export const drivers = [
  { name: 'Rod',    color: '#8a50ed', max: 9.0, accel: 5.7, launch: 5.4, drift:  9.3, handling:  6.5, role: 'Drift veloz' },
  { name: 'Clydes', color: '#f2d83c', max: 7.8, accel: 6.4, launch: 10,  drift:  7.3, handling:  7.2, role: 'Largada' },
  { name: 'Micas',  color: '#356ded', max: 8.7, accel: 6.9, launch: 8.8, drift:  5.2, handling:  6.8, role: 'Arranque e reta' },
  { name: 'Luiz',   color: '#72d63d', max: 6.9, accel: 7.5, launch: 8.1, drift:  9.1, handling: 10,   role: 'Curvas fechadas' },
  { name: 'Jeff',   color: '#f22f46', max: 8.2, accel: 7.7, launch: 7.6, drift:  7.6, handling:  7.7, role: 'Equilíbrio' },
  { name: 'Ale',    color: '#e348b2', max: 7.6, accel: 8.2, launch: 6.4, drift: 10,   handling:  8.5, role: 'Controle de drift' },
  { name: 'Gio',    color: '#e7edf1', max: 9.2, accel: 8.7, launch: 3.6, drift:  6.1, handling:  4.7, role: 'Retomada' },
  { name: 'Zane',   color: '#22b9dd', max: 9.8, accel: 3.0, launch: 5.6, drift:  6.3, handling:  4.1, role: 'Velocidade final' },
  { name: 'Vodka',  color: '#f49b2c', max: 7.3, accel: 9.8, launch: 9.2, drift:  6.5, handling:  8.6, role: 'Aceleração' }
].map((d,i)=>({
  ...d,weight:[6,5,8,4,5.5,3,10,7,2][i],ability:abilities[i],max:Math.round(d.max*7)/10,accel:Math.round(d.accel*8)/10,
  handling:Math.round(d.handling*8.5)/10,launch:Math.round(d.launch*8.4)/10,drift:Math.round(d.drift*8.4)/10
}));

const stats = [
  ['max', 'Vel. máxima', 'Velocidade máxima sem turbo'],
  ['accel', 'Aceleração', 'Rapidez para ganhar velocidade'],
  ['launch', 'Arranque', 'Aceleração nos primeiros 40 km/h'],
  ['drift', 'Drift', 'Resposta do kart ao ajustar o ângulo da derrapagem'],
  ['handling', 'Agilidade', 'Rapidez para fazer curvas e mudar de faixa'],
  ['weight', 'Peso', 'Mais peso transfere mais impulso e reduz o recuo nas batidas']
];

const number = index => String(index + 1).padStart(2, '0');
const topSpeed = driver => Math.round(driver.max * 20);

function driverCard(driver,index,selected,edition,locked){
  const current=selected===index&&edition===(driver.edition||0);
  return `<button class="driver-card${current ? ' selected' : ''}" data-pilot="${index}" data-edition="${driver.edition||0}" data-locked="${locked}" aria-pressed="${current}">
    <div class="driver-art">
      <img src="/riders/${riderId(index,driver.edition)}-card.webp" alt="${driver.name} no kart">
      <span>${locked?"🔒":number(index)}</span>
    </div>
    <span class="pilot-caption">
      <b>${driver.name}</b>
      <span class="pilot-speed">${topSpeed(driver)} km/h</span>
      <small>${locked?trophies[driver.trophy][0]:driver.kart||driver.role}</small>
    </span>
  </button>`;
}

function statRow(driver, [key, label, hint]) {
  const value = driver[key];
  const display = key === 'max'
    ? `${topSpeed(driver)} <em>km/h</em>`
    : `${value.toFixed(1).replace('.', ',')}<em>/10</em>`;
  return `<div class="pilot-stat" title="${hint}">
    <span>${label}</span><strong>${display}</strong>
    <span class="stat-meter" aria-hidden="true"><i style="width:${value * 10}%"></i></span>
  </div>`;
}

export function driverSelection(selected,trackName,edition,unlocked) {
  const variant=editions[edition-1];
  const model=e=>tune(drivers[e.slot],e.slot,e.kit);
  const driver=variant?model(variant):drivers[selected];
  const locked=variant&&!unlocked(variant);
  const cards=edition?editions.map(e=>driverCard(model(e),e.slot,selected,edition,!unlocked(e))):
    drivers.map((d,i)=>driverCard(d,i,selected,edition,false));
  return `<div class="screen-topline">
    <div class="brand-mini"><span>🐺</span><b>LOBOS BRANCOS<small>ESCOLHA O PILOTO</small></b></div>
    <div class="controller-status">⌨ TECLADO</div>
  </div>
  <main class="panel content-panel driver-panel">
    <div class="eyebrow">${trackName.toUpperCase()}　 /　 PILOTO</div>
    <h1>${edition?'Especiais':'Pilotos'} <button class="edition-tab" data-action="editions">${edition?'‹ Clássicos':'Especiais ›'}</button></h1>
    <div class="driver-layout">
      <div class="driver-grid">${cards.join('')}${edition?`<div class="edition-count"><b>${editions.filter(unlocked).length} / 7</b><span>Especiais liberados</span><small>Complete conquistas para ganhar pilotos com karts exclusivos.</small></div>`:''}</div>
      <aside class="driver-inspector">
        <div class="inspector-portrait">
          <img src="/riders/${riderId(selected,edition)}-card.webp" alt="Retrato de ${driver.name}">
          <span>${variant?variant.kart:"PILOTO "+number(selected)}</span>
        </div>
        <div class="inspector-name">
          <h2>${driver.name}</h2>
          <small>${locked?"Bloqueado":driver.ability[0]}</small>
        </div>
        <div class="pilot-stats">${stats.map(stat => statRow(driver, stat)).join('')}</div>
        ${locked?`<div class="unlock-rule"><b>${trophies[driver.trophy][0]}</b> ${trophies[driver.trophy][1]}</div>`:`<button class="primary-cta" data-action="launch">${edition?'VER KART':'PERSONALIZAR'} <span>→</span></button>`}
      </aside>
    </div>
    <button class="back-link" data-action="return-course">← TROCAR PERCURSO</button>
  </main>`;
}

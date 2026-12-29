import {abilities} from './parts.js';

export const drivers = [
  { name: 'Rod',    color: '#8a50ed', max: 9.0, accel: 5.7, launch: 5.4, drift:  9.3, handling:  6.5, role: 'Drift veloz' },
  { name: 'Clydes', color: '#f2d83c', max: 7.8, accel: 6.4, launch: 10,  drift:  7.3, handling:  7.2, role: 'Largada' },
  { name: 'Micas',  color: '#356ded', max: 8.7, accel: 6.9, launch: 8.8, drift:  5.2, handling:  6.8, role: 'Arranque e reta' },
  { name: 'Luiz',   color: '#72d63d', max: 6.9, accel: 7.5, launch: 8.1, drift:  9.1, handling: 10,   role: 'Curvas fechadas' },
  { name: 'Jeff',   color: '#f22f46', max: 8.2, accel: 7.7, launch: 7.6, drift:  7.6, handling:  7.7, role: 'Equilíbrio' },
  { name: 'Ale',    color: '#e348b2', max: 7.6, accel: 8.2, launch: 6.4, drift: 10,   handling:  8.5, role: 'Turbo de drift' },
  { name: 'Gio',    color: '#e7edf1', max: 9.2, accel: 8.7, launch: 3.6, drift:  6.1, handling:  4.7, role: 'Retomada' },
  { name: 'Zane',   color: '#22b9dd', max: 9.8, accel: 3.0, launch: 5.6, drift:  6.3, handling:  4.1, role: 'Velocidade final' },
  { name: 'Vodka',  color: '#f49b2c', max: 7.3, accel: 9.8, launch: 9.2, drift:  6.5, handling:  8.6, role: 'Aceleração' }
].map((d,i)=>({
  ...d,ability:abilities[i],max:Math.round(d.max*8.2)/10,accel:Math.round(d.accel*8)/10,
  handling:Math.round(d.handling*8.5)/10,launch:Math.round(d.launch*8.4)/10,drift:Math.round(d.drift*8.4)/10
}));

const stats = [
  ['max', 'Vel. máxima', 'Velocidade máxima sem turbo'],
  ['accel', 'Aceleração', 'Rapidez para ganhar velocidade'],
  ['launch', 'Arranque', 'Aceleração nos primeiros 40 km/h'],
  ['drift', 'Drift', 'Rapidez para carregar o turbo durante o drift'],
  ['handling', 'Agilidade', 'Rapidez para fazer curvas e mudar de faixa']
];

const number = index => String(index + 1).padStart(2, '0');
const topSpeed = driver => Math.round(driver.max * 20);

function driverCard(driver, index, selected) {
  return `<button class="driver-card${selected === index ? ' selected' : ''}" data-pilot="${index}" aria-pressed="${selected === index}">
    <div class="driver-art">
      <img src="/images/portrait-${index}.webp" alt="${driver.name} no kart">
      <span>${number(index)}</span>
    </div>
    <span class="pilot-caption">
      <b>${driver.name}</b>
      <span class="pilot-speed">${topSpeed(driver)} km/h</span>
      <small>${driver.role}</small>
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

export function driverSelection(selected, trackName) {
  const driver = drivers[selected];
  return `<div class="screen-topline">
    <div class="brand-mini"><span>🐺</span><b>LOBOS BRANCOS<small>ESCOLHA O PILOTO</small></b></div>
    <div class="controller-status">⌨ TECLADO</div>
  </div>
  <main class="panel content-panel driver-panel">
    <div class="eyebrow">${trackName.toUpperCase()}　 /　 PILOTO</div>
    <h1>Escolha seu piloto.</h1>
    <div class="driver-layout">
      <div class="driver-grid">${drivers.map((d, i) => driverCard(d, i, selected)).join('')}</div>
      <aside class="driver-inspector">
        <div class="inspector-portrait">
          <img src="/images/portrait-${selected}.webp" alt="Retrato de ${driver.name}">
          <span>PILOTO ${number(selected)}</span>
        </div>
        <div class="inspector-name">
          <h2>${driver.name}</h2>
          <small>${driver.ability[0]}</small>
        </div>
        <div class="pilot-stats">${stats.map(stat => statRow(driver, stat)).join('')}</div>
        <button class="primary-cta" data-action="launch">PERSONALIZAR <span>→</span></button>
      </aside>
    </div>
    <button class="back-link" data-action="return-course">← TROCAR PERCURSO</button>
  </main>`;
}

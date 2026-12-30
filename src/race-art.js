// The HUD shares a small vector atlas so the metalwork and controls remain
// sharp independently of WebGL's adaptive rendering resolution.
const cardinal=[0,90,180,270];
const repeat=(angles,body)=>angles.map(a=>'<g transform="rotate('+a+' 50 50)">'+body+'</g>').join('');
const tickMarks=Array.from({length:60},(_,i)=>i*6);
const metal='url(#hud-gold)',glass='url(#hud-glass)';
export function atlas(){
  return `<svg class="hud-atlas" width="0" height="0" aria-hidden="true"><defs>
    <linearGradient id="hud-gold" x2=".28" y2="1">
      <stop stop-color="#fff6d8"/><stop offset=".24" stop-color="#d7b476"/><stop offset=".5" stop-color="#ffefbb"/><stop offset=".78" stop-color="#aa804c"/><stop offset="1" stop-color="#e1c490"/>
    </linearGradient>
    <linearGradient id="hud-glass" x2="0" y2="1">
      <stop stop-color="#30445c"/><stop offset=".38" stop-color="#14273d"/><stop offset="1" stop-color="#071423"/>
    </linearGradient>
    <linearGradient id="hud-gem" x2=".75" y2="1">
      <stop stop-color="white"/><stop offset=".43" stop-color="#8aeeff"/><stop offset=".5" stop-color="#408ecc"/><stop offset="1" stop-color="#143461"/>
    </linearGradient>
    <linearGradient id="hud-flame" x2="0" y2="1">
      <stop stop-color="#fffbd6"/><stop offset=".4" stop-color="#ffe17b"/><stop offset="1" stop-color="#ff813d"/>
    </linearGradient>
    <g id="hud-jewel" stroke-linejoin="round">
      <path d="M0 -6 6 0 0 6 -6 0Z" fill="#0d1b2c" stroke="#090f18" stroke-width="2"/>
      <path d="M0 -6 6 0 0 6 -6 0Z" fill="#1e3348" stroke="${metal}" stroke-width="1.4"/>
      <path d="M0 -3.5 3.5 0 0 3.5 -3.5 0Z" fill="url(#hud-gem)" stroke="#ffeac0" stroke-width=".6"/>
    </g>
    <g id="hud-rim" fill="none">
      <circle cx="50" cy="50" r="48" stroke="#040d1b" stroke-width="4.9"/>
      <circle cx="50" cy="50" r="48.3" stroke="${metal}" stroke-width="2.2"/>
      <circle cx="50" cy="50" r="45.4" stroke="#fff0ca" stroke-width=".72"/>
      <circle cx="50" cy="50" r="42.7" stroke="#f2dcb6" opacity=".24" stroke-width=".8"/>
      <path d="M14 29A42 42 0 0 1 60 9" stroke="#fff" stroke-linecap="round" opacity=".48" stroke-width="1.3"/>
      ${repeat(cardinal,'<path d="M41 3L50 -1 59 3 50 4Z" fill="#caaa6a"/><use href="#hud-jewel" transform="translate(50 2) scale(.83)"/>')}
    </g>
    <g id="hud-compass" fill="none">
      <circle cx="50" cy="50" r="48.3" stroke="#0a1019" stroke-width="3.9"/>
      <circle cx="50" cy="50" r="49.4" stroke="${metal}" stroke-width="1.25"/>
      <circle cx="50" cy="50" r="45.5" stroke="${metal}" stroke-width=".8"/>
      ${repeat(tickMarks,'<path d="M50 1.5V3" stroke="#e4ca92" opacity=".65" stroke-width=".34"/>')}
      ${repeat([45,135,225,315],'<path d="M44 1L50 -3 56 1Z" fill="#1f384d" stroke="#ffe3af" stroke-width=".52"/><circle cx="50" cy="-.6" r=".8" fill="#e2c27d"/>')}
      ${repeat(cardinal,'<use href="#hud-jewel" transform="translate(50 2) scale(.8)"/>')}
    </g>
    <g id="hud-wolf">
      <path d="M50 27L39 30 23 17 22 39 12 51 21 51 17 57 29 59 28 65 43 73 50 82 57 73 72 65 71 59 83 57 79 51 88 51 78 39 77 17 61 30Z" fill="#295675" stroke="#93bed2" stroke-width="1.1"/>
      <path d="M25 23L36 34 28 33 25 39ZM75 23L64 34 72 33 75 39ZM23 48L32 41 45 45 50 56 55 45 68 41 77 48 69 47 62 56 58 56 64 61 55 69 50 76 45 69 36 61 42 56 38 56 31 47ZM43 61L50 59 57 61 50 67Z" fill="#09192e" fill-rule="evenodd"/>
      <path d="M31 46L42 49 45 54 38 53ZM69 46L58 49 55 54 62 53Z" fill="#affaff"/>
    </g>
    <g id="hud-stick" fill="none">
      <circle cx="50" cy="50" r="49" stroke="#f8dda4" stroke-width=".82"/>
      <circle cx="50" cy="50" r="38" stroke="${metal}" stroke-width="1.5"/>
      <circle cx="50" cy="50" r="35" stroke="#fff1c7" stroke-width=".35"/>
      ${repeat(cardinal,'<path d="M46 7L50 3 54 7 50 6Z M47 10L50 8 53 10" stroke="#f8d698" stroke-width=".5" fill="#cda767"/>')}
      <g opacity=".48"><use href="#hud-wolf" transform="translate(7 7) scale(.86)"/></g>
    </g>
    <g id="hud-panel">
      <path d="M8 45L22 15H94L105 9H295L306 15H378L392 45 378 76H306L295 81H105L94 76H22Z" fill="${glass}" stroke="#080f1b" stroke-width="5"/>
      <path d="M8 45L22 15H94L105 9H295L306 15H378L392 45 378 76H306L295 81H105L94 76H22Z" fill="none" stroke="${metal}" stroke-width="2.4"/>
      <path d="M14 45L27 20H373L386 45 373 71H27Z" fill="none" stroke="#f3d499" stroke-width=".95"/>
      <path d="M25 20H182L200 31 218 20H375L365 28H35Z" fill="#fff" opacity=".085"/>
      <path d="M22 15H185L200 21 215 15H378M22 76H185L200 69 215 76H378" fill="none" stroke="${metal}" stroke-width="1.65"/>
      <use href="#hud-jewel" transform="translate(12 45) scale(1.65)"/>
      <use href="#hud-jewel" transform="translate(388 45) scale(1.65)"/>
      <use href="#hud-jewel" transform="translate(200 11) scale(1.53)"/>
      <use href="#hud-jewel" transform="translate(200 79) scale(1.53)"/>
    </g>
    <g id="hud-dial" fill="none">
      <path d="M2 92L43 80 68 64 84 36Q200 -18 316 36L332 64 357 80 398 92V140H2Z" fill="${glass}" stroke="${metal}" stroke-width="2.7"/>
      <path d="M4 99L45 87 73 69 88 42Q200 -10 312 42L327 69 355 87 396 99" stroke="#d7af75" stroke-width="1.3"/>
      <path d="M93 44Q200 -4 307 44" stroke="#07111c" stroke-width="11"/>
      <path d="M93 44Q200 -4 307 44" stroke="${metal}" stroke-opacity=".45" stroke-width="8" stroke-dasharray="12 2"/>
      <path d="M200 6V28" stroke="#ffedbd" stroke-width="2"/>
      <use href="#hud-jewel" transform="translate(84 38)"/>
      <use href="#hud-jewel" transform="translate(316 38)"/>
    </g>
  </defs></svg>`;
}

export function art(id,box='0 0 100 100',extra=''){
  return '<svg class="art hud-'+id+'" viewBox="'+box+'" aria-hidden="true" preserveAspectRatio="none"><use href="#hud-'+id+'"/>'+extra+'</svg>';
}
const icons={
  KeyC:'<path d="M4 32Q31 -5 60 32Q31 69 4 32Z" fill="none" stroke-width="6"/><circle cx="32" cy="32" r="12"/><circle fill="#172e4e" cx="35" cy="28" r="4.5" stroke="none"/>',
  KeyW:'<path fill="url(#hud-flame)" stroke="none" d="M12 43Q0 31 16 20L29 12 23 22Q45 15 45 2 58 11 46 25L60 14Q58 38 38 45L42 34Z"/><g transform="rotate(40 27 40)"><rect x="15" y="19" width="24" height="40" rx="6" fill="#603827" stroke-width="4"/><path d="M21 28H33M21 36H33M21 44H33M21 52H33" stroke-width="4"/></g>',
  KeyS:'<path d="M51 17A24 24 0 1 1 38 9" fill="none" stroke-width="6"/><path d="M35 3L55 7 48 25Z"/><circle cx="31" cy="33" r="13" fill="none" stroke-width="7"/><path d="M31 10V20M31 46V56M9 33H19M44 33H54" stroke-width="4"/>',
  ShiftLeft:'<path fill="url(#hud-flame)" stroke="none" d="M29 24Q24 11 43 3L41 12 60 1 51 17 61 15Q57 28 40 30Z"/><g transform="rotate(43 26 38)" stroke="#c1efff" stroke-width="2.5"><path d="M21 16H31V24L38 30V50Q38 57 31 57H21Q14 57 14 50V30L21 24Z" fill="url(#hud-gem)"/><path d="M15 33H37M15 50H37M18 15H34" stroke-width="4"/><path d="M29 35L20 43H26L23 48 32 40H26Z" fill="#fff" stroke="none"/></g>',
  KeyF:'<path d="M9 26A23 23 0 0 1 49 16M55 38A23 23 0 0 1 15 48" fill="none" stroke-width="5"/><path d="M37 18L52 21 52 6ZM12 43L26 46 12 57Z"/><g transform="rotate(30 32 32)"><path d="M13 27H50L46 33H20ZM22 27L24 20H31L36 27Z"/><circle cx="22" cy="38" r="5"/><circle cx="42" cy="38" r="5"/></g>',
  Wings:'<path d="M31 29Q20 14 3 13L9 25 22 29 10 29 17 37 26 39 19 41 27 47 31 47ZM33 29Q44 14 61 13L55 25 42 29 54 29 47 37 38 39 45 41 37 47 33 47Z"/>',
  Space:'<path d="M4 54H59V58H4Z"/><path d="M11 45L32 29 53 45 53 35 32 19 11 35Z"/><path d="M15 23L32 10 49 23" stroke-width="5" fill="none"/>',
  KeyX:'<g transform="rotate(-23 37 27)"><rect x="21" y="8" width="24" height="40" rx="10"/><ellipse cx="42" cy="28" rx="13" ry="20" fill="#142238" stroke-width="3"/><ellipse cx="42" cy="28" rx="7" ry="12"/><path d="M24 12L30 18M21 22L28 29M21 33L29 41" stroke="#142238" stroke-width="3"/></g><path d="M3 36L17 42 8 27 26 44 36 49H53L6 58 15 51Z"/>',
  Turbo:'<path d="M29 5H53L36 26H51L17 60 24 36H11Z" fill="url(#hud-flame)"/>',
  'Míssil':'<path d="M15 34L7 32 20 20 28 21Q43 5 58 6 57 21 42 36L43 44 30 57 29 49Z"/><circle cx="40" cy="24" r="5" fill="#183355"/><path d="M17 40L4 60 24 47Z" fill="url(#hud-flame)"/>',
  Banana:'<path d="M43 4H51L50 15Q57 52 25 55L5 49Q29 46 33 32L46 14Z"/><path d="M40 27Q38 49 14 49M44 26Q39 48 59 45" fill="none" stroke="#d18d2d" stroke-width="4"/>',
  Lobinho:'<use href="#hud-wolf" transform="translate(-5 -5) scale(.74)"/>',
  sound:'<path d="M6 23H17L32 10V54L17 41H6Z"/><path d="M41 22Q51 32 41 42M49 13Q68 32 49 51" fill="none" stroke-width="5"/>',
  muted:'<path d="M6 23H17L32 10V54L17 41H6Z"/><path d="M41 24L57 40M57 24L41 40" fill="none" stroke-width="5"/>',
  pause:'<rect x="14" y="10" width="12" height="44" rx="2"/><rect x="38" y="10" width="12" height="44" rx="2"/>'
};
export function glyph(key){
  return '<svg class="hud-glyph" aria-hidden="true" viewBox="0 0 64 64" fill="'+metal+'" stroke="'+metal+'" stroke-linejoin="round" stroke-linecap="round">'+icons[key]+'</svg>';
}

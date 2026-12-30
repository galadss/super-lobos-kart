export const points=[10,8,7,6,5,4,3,2,1];

// Each entry stores the finishing order by driver slot, independent of the shuffled grid.
export function classify(stages){
  const totals=points.map(()=>0),wins=points.map(()=>0);
  for(const stage of stages){
    stage.forEach((id,pos)=>totals[id]+=points[pos]);
    wins[stage[0]]++;
  }
  const last=stages.at(-1);
  const ranking=[...last].sort((a,b)=>totals[b]-totals[a]||wins[b]-wins[a]||last.indexOf(a)-last.indexOf(b));
  return {totals,ranking};
}

export function showStandings(panel,stages,racers,selected){
  const {totals,ranking}=classify(stages);
  const board=document.createElement('section');
  board.className='tour-table';
  board.innerHTML='<b>GERAL</b><b>PILOTO</b><b>ETAPA</b><b>PTS</b>';
  ranking.forEach((id,i)=>{
    const row=document.createElement('div');
    row.className=id===selected?'your-row':'';
    for(const value of [(i+1)+'º',racers[id].name,'+'+points[stages.at(-1).indexOf(id)],totals[id]]){
      const col=document.createElement('span');
      col.textContent=value;
      row.append(col);
    }
    board.append(row);
  });
  const toggle=document.createElement('button');
  toggle.className='pause-action tour-toggle';
  toggle.textContent='Classificação geral';
  toggle.onclick=()=>{
    const expanded=panel.classList.toggle('expanded');
    toggle.textContent=expanded?'Ver pódio':'Classificação geral';
  };
  panel.querySelector('.podium').after(board);
  panel.querySelector('.primary-cta').after(toggle);
}

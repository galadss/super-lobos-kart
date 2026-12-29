const find=s=>document.querySelector(s);
const play=find('#launch'),update=find('#update'),bar=find('progress');
document.querySelectorAll('[data-act]').forEach(b=>b.onclick=()=>window.launcher.send(b.dataset.act));
play.onclick=()=>window.launcher.send('play');
update.onclick=()=>window.launcher.send(update.dataset.action);
window.launcher.listen(({stage,current,version,percent})=>{
  const states={
    checking:['Verificando versão…','Consultando a última versão no GitHub.'],
    ready:['Tudo pronto','Seu jogo está atualizado. Boa corrida!'],
    game:['Abrindo o jogo…','Preparando o circuito.'],
    pending:['Aguardando publicação','Esta versão ainda não consta como a última versão estável.','Verificar'],
    outdated:['Nova versão disponível','Atualize para a versão '+version+' para entrar na pista.','Atualizar'],
    downloading:['Baixando versão '+version,'Aguarde a verificação do instalador. '+percent+'%'],
    installing:['Instalador pronto','Conclua a instalação para reabrir o launcher.'],
    offline:['Não foi possível verificar a versão','Confira sua conexão e tente novamente para jogar.','Tentar de novo'],
    failed:['Atualização incompleta','Não foi possível baixar ou validar a versão '+version+'.','Tentar de novo'],
    launchError:['Falha ao abrir o jogo','Verifique os arquivos da instalação e tente novamente.','Verificar']
  };
  const [title,subtitle,cta]=states[stage];
  document.body.dataset.stage=stage;
  find('#version').textContent='Versão instalada　'+current;
  find('h2').textContent=title;find('p').textContent=subtitle;
  bar.hidden=!['downloading','checking'].includes(stage);
  if(stage==='checking')bar.removeAttribute('value');
  else bar.value=percent||0;
  play.disabled=stage!=='ready';
  update.hidden=!cta;
  update.textContent=cta||'';
  update.dataset.action=['failed','outdated'].includes(stage)?'update':'check';
  find('[data-act=check]').disabled=['downloading','checking','installing','game'].includes(stage);
  if(stage==='ready')play.focus({preventScroll:true});
});
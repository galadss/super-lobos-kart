const find=s=>document.querySelector(s);
const play=find('#launch'),update=find('#update'),bar=find('progress');
document.querySelectorAll('[data-act]').forEach(b=>b.onclick=()=>window.launcher.send(b.dataset.act));
play.onclick=()=>window.launcher.send('play');
update.onclick=()=>window.launcher.send(update.dataset.action);
window.launcher.listen(({stage,current,version,percent})=>{
  const states={
    idle:['Pronto para a largada?','A versão será verificada quando você clicar em Jogar.'],
    checking:['Verificando versão…','Consultando a última versão no GitHub.'],
    ready:['Tudo pronto','Seu jogo está atualizado. Boa corrida!'],
    game:['Abrindo o jogo…','Preparando o circuito.'],
    pending:['Aguardando publicação','Esta versão ainda não consta como a última versão estável.'],
    outdated:['Nova versão disponível','Atualize para a versão '+version+' para entrar na pista.','Atualizar'],
    downloading:['Baixando versão '+version,'Aguarde a verificação do instalador. '+percent+'%'],
    installing:['Instalador pronto','Conclua a instalação para reabrir o launcher.'],
    offline:['Não foi possível verificar a versão','Confira sua conexão e tente novamente para jogar.'],
    failed:['Atualização incompleta','Não foi possível baixar ou validar a versão '+version+'.','Tentar de novo'],
    launchError:['Falha ao abrir o jogo','Verifique os arquivos da instalação e tente novamente.']
  };
  const [title,subtitle,cta]=states[stage];
  document.body.dataset.stage=stage;
  find('#version').textContent='Versão instalada　'+current;
  find('h2').textContent=title;find('p').textContent=subtitle;
  bar.hidden=!['downloading','checking'].includes(stage);
  if(stage==='checking')bar.removeAttribute('value');
  else bar.value=percent||0;
  play.disabled=!['idle','ready','offline','pending','launchError'].includes(stage);
  play.hidden=!!cta;
  play.textContent=stage==='checking'?'Verificando…':stage==='game'?'Abrindo…':'Jogar';
  update.hidden=!cta;
  update.textContent=cta||'';
  update.dataset.action=['failed','outdated'].includes(stage)?'update':'check';
  find('[data-act=check]').disabled=['downloading','checking','installing','game'].includes(stage);
  if(!play.disabled)play.focus({preventScroll:true});
});

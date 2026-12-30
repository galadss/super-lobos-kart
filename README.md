# Super Lobos Kart

[Jogar no navegador](https://super-lobos-kart.vercel.app) · [Baixar instaladores](https://github.com/galadss/super-lobos-kart/releases/latest)

Jogo de corrida em Three.js com nove pilotos, oito Grand Prix e 32 circuitos fixos. Escolha **Editar nome** no canto superior direito. O nome é guardado no aparelho e aparece nas partidas online.

## Primeira corrida

Escolha **Teste rápido** ou entre em **Singleplayer**, escolha um campeonato e selecione a pista e o piloto. Clique em **Personalizar** para montar seu kart. O kart mantém o rumo ao soltar a direção. Freie antes das curvas. Segure o drift já na reta para preparar a curva. A primeira virada fixa o lado até você soltar o drift. O salto tem a mesma altura em reta ou em curva. Segure o pulo para saltar mais alto.

| Ação | Teclado | Controle com mapeamento padrão |
| --- | --- | --- |
| Direção | A, D ou setas | Analógico esquerdo |
| Acelerar e frear | W, S ou setas | Gatilhos direito e esquerdo |
| Drift | Segurar X | Segurar LB (Xbox), L1 (DualSense) ou L (Pro Controller) |
| Pulo | Espaço | Botão inferior |
| Voo | Espaço no ar | Botão inferior no ar |
| Manobra no ar | F | Botão esquerdo |
| Nitro | Shift | Botão de ombro direito |
| Olhar para trás | C | Botão superior |
| Poderes | Q, E | Pressionar os analógicos |
| Pausa ou menu online | Esc | Start |

No celular, arraste o analógico à esquerda. Quanto mais longe do centro, mais o kart vira. É possível acelerar, virar e usar o pulo ou um poder ao mesmo tempo. Toque em **Pulo** no chão. No ar, inclusive após uma rampa, o mesmo botão muda para **Voo**. Segure **Drift** separadamente para derrapar. O botão de som silencia a partida e mantém os volumes escolhidos em Opções.

O minimapa acompanha seu kart em tempo real. A seta vermelha indica sua direção. A linha dourada mostra o caminho à frente e o tracejado azul marca o atalho. Os pontos têm a cor dos adversários e aparecem apenas enquanto eles estiverem dentro da região visível. O campo de visão aumenta com a velocidade.

## Pilotos e edições especiais

Em **Escolha de piloto → Especiais**, consulte os sete desbloqueios. O mural de conquistas mostra cada recompensa. O progresso pertence ao perfil local do navegador ou aplicativo. As edições têm um kart 3D exclusivo e configuração fixa. Mantêm a habilidade e a vaga de corrida de um piloto clássico.

| Especial | Conquista | Kart | Vaga |
| --- | --- | --- | --- |
| Rod Pinga | Lobo dourado | Flecha 7 | Rod |
| Galinha Allen | Carga extra | Espiga Express | Clydes |
| Micas Buu | Ombro a ombro | Cacau Real | Micas |
| Mari Feiticeira | Fora do radar | Cometa Arcano | Luiz |
| Ale Natalina | Chegada | Trenó Polar | Ale |
| Gio Negro | Campeão | Orbe Sombrio | Gio |
| Zane Sabão | Asas abertas | Espuma Turbo | Zane |

Os 16 pilotos usam sprites de oito ângulos. Para reimportar os vídeos originais com FFmpeg, execute `node scripts/import-riders.mjs "caminho/Corredores"`. Os vídeos de corpo inteiro fornecem os sprites de corrida e de ejeção. Os vídeos dos veículos fornecem as prévias e as referências dos modelos 3D.

## Oficina e voo

Escolha rodas, carroceria, motor e turbina com asas. Há dez peças por categoria. Arraste a prévia para girar o kart. As setas horizontais mudam de categoria e as verticais trocam a peça. Confirme para salvar o conjunto deste piloto no aparelho. **Teste rápido** usa o último conjunto salvo.

Para voar, pule de novo antes de aterrissar. Um terceiro toque fecha as asas. Com as peças iniciais o voo dura 3,2 segundos. A recarga começa depois de um segundo no chão e leva 11 segundos para encher a barra. Voando alto, você passa por cima de caixas e obstáculos. Use W e S para acelerar e frear durante o voo. Vire com A e D e controle a altitude com I e K ou ↑ e ↓. No controle e no celular, use os dois eixos do analógico esquerdo. Sem comando vertical, o kart estabiliza a altitude no mundo. A saída de uma borda aberta também permite acionar o voo antes de atingir o terreno.

### Checkpoints e atalhos

Cada volta exige seis checkpoints em ordem e uma passagem pela chegada no sentido da corrida. É possível atravessar os checkpoints pelo ar. O minimapa indica o próximo ponto em azul e usa laranja se você passar sem validá-lo. Volte e atravesse o ponto na direção da corrida. Pousar mais adiante não concede os checkpoints saltados. As barreiras têm a altura da geometria visível e podem ser sobrevoadas.

Experimente **Além do Céu → Voo da Matilha** para três loops. Use as faixas amarelas e turquesa e segure o acelerador para subir. Para explorar o fundo do mar e o túnel sob o lago, procure **Mar de Safira**. Em **Picos do Trovão → Alto da Tempestade** há uma sequência de descidas íngremes.

As caixas levam 6,5 segundos para reaparecer. O número no local mostra o tempo restante. O primeiro kart que a cruza fica com o poder. Com os dois espaços ocupados, ela segue o kart fechada. Use um item para abrir a primeira da fila. Encoste em uma caixa de um rival com um espaço livre para roubá-la. O escudo do Lobinho impede o roubo.

## Pistas, som e conquistas

Em **Aurora Boreal**, Picos da Aurora tem um túnel diurno, Vale dos Lobos acontece ao entardecer e Geleira do Norte traz curvas fechadas à noite. Em 17 circuitos há precipícios. Os traços laranja nas bordas indicam trechos abertos, e as barreiras iluminadas seguram o kart. Após uma queda o resgate devolve o piloto à pista com proteção temporária.

O primeiro kart a completar três voltas encerra a prova solo. A posição de quem ainda corre é determinada pela distância percorrida. O pódio mostra os três primeiros e volta à seleção depois de 12 segundos. Nos GPs, confirme **Próxima etapa** até a classificação final. As 12 conquistas ficam no aparelho em que você joga.

As 32 faixas instrumentais foram preparadas a partir de oito suítes originais, uma por campeonato. Cada etapa usa um trecho diferente em repetição de 31,6 segundos. A música começa na largada. Mude os volumes em **Opções**. O botão de cada canal percorre os níveis de 0% a 100%. No navegador, se o áudio ainda estiver bloqueado pelo início automático, clique ou aperte uma tecla.

### Como funciona o drift

A direção do chassi e a velocidade de deslocamento são independentes durante a derrapagem. O ângulo entre ambas dá uma medida do deslizamento lateral, como descrito nos [estudos de dinâmica veicular de Stanford](https://ddl.stanford.edu/publications/thesis/dynamics-and-control-drifting-automobiles). A simulação usa um modelo arcade de curvatura e aderência limitada. A trajetória vem da direção do jogador, sem esterço automático para seguir a pista.

Com o drift ativo, o primeiro comando de direção define o lado da derrapagem. Solte a direção para manter o arco, vire para dentro para fechá-lo ou faça contraesterço para abri-lo. O indicador em graus mostra o ângulo entre o chassi e a trajetória. A velocidade máxima cai 6% na reta e até 18% no ângulo máximo. Você pode usar nitro durante a curva.

Soltar o drift realinha o kart à trajetória atual, sem impulso ou recarga de nitro. As faíscas azuis, prateadas e douradas continuam indicando os três níveis da derrapagem para a conquista **Lobo dourado**.

## Multiplayer

Abra **Multiplayer → Criar sala**. Escolha o circuito, um piloto e o limite de 2 a 9 pilotos. Outra pessoa pode entrar na sala enquanto ela estiver aguardando ou assistir inclusive durante uma corrida. Cada piloto humano precisa escolher um personagem livre. O anfitrião seleciona **Ir à oficina** depois que os pilotos entram. A largada espera todos confirmarem as peças. Espectadores não precisam confirmar. A IA completa o grid. As salas da versão 1.2 aparecem apenas para clientes com o mesmo protocolo. Quando o primeiro humano completa três voltas, a corrida termina.

O cliente que cria a sala executa a simulação. Cada piloto e espectador abre um canal WebRTC com esse anfitrião. Os comandos, as escolhas da oficina e o estado da corrida passam por esses canais. A central anuncia salas e encaminha as ofertas e respostas WebRTC. Se a central ficar indisponível após a conexão, o anfitrião local ainda pode iniciar a corrida com os participantes já conectados. Novas entradas dependem da central. Mantenha o jogo aberto em primeiro plano. Se o anfitrião sair, a sala encerra. Na lista, o ping mede a ida e volta entre o anfitrião e a central. Após entrar, o convidado mede a latência diretamente por WebRTC. Pode haver até oito espectadores em uma sala.

A central na Vercel guarda o diretório e a sinalização em um Blob privado. Nomes são públicos. Navegadores trocam dados de conexão entre pares, incluindo possíveis endereços de rede. Salas sem atividade expiram após 90 segundos. A ligação direta usa STUN e pode falhar em redes restritivas sem TURN. O protótipo não tem contas verificadas, migração de anfitrião ou proteção contra trapaças do anfitrião.

## Aplicativos

- [Windows x64](https://github.com/galadss/super-lobos-kart/releases/latest/download/Super-Lobos-Kart-Setup.exe) usa o Electron. O assistente inclui o jogo, o Chromium e o Node.js. Escolha a pasta e mantenha marcada a opção de executar ao concluir. O atalho abre o launcher. O pacote não tem certificado de assinatura de editor.
- O launcher precisa de internet para validar a versão estável publicada no GitHub. A consulta acontece ao clicar em **Jogar** ou em **Verificar atualizações**. Se o jogo estiver atualizado, **Jogar** abre a corrida no mesmo clique. Se a versão estiver atrasada, use **Atualizar** e conclua a instalação. Se a verificação falhar, clique outra vez em **Jogar**. Uma corrida em andamento não é interrompida.
- Quem instalou o antigo cliente WebView2 da versão 1.0 precisa executar uma vez o instalador Electron. A partir daí as atualizações ficam disponíveis no launcher.
- Linux usa um pacote Debian para Debian ou Ubuntu com Python 3 e Chromium ou Google Chrome. O aplicativo abre um servidor HTTP restrito ao loopback na porta 57134.
- Android 8 ou superior usa Android System WebView atualizado e OpenGL ES 3. O APK é assinado com uma chave própria do projeto.
- Os três pacotes incluem os arquivos do jogo para o modo solo. O lobby precisa de internet.

## Desenvolvimento

Use Node.js 22.12 ou mais recente e execute `npm ci`, depois `npm run dev`. Para desenvolvimento web em Windows, `Abrir Super Lobos Kart.cmd` inicia o Vite. Use o atalho instalado pelo assistente para abrir o launcher Electron. Por padrão o servidor Vite tem seu próprio diretório de salas em memória para teste local. Configure `VITE_LOBBY_URL` antes da compilação para apontar para outra central. Use `npm test` para verificar as pistas e a direção e `npm run build` para gerar a pasta dist.

Na Vercel, vincule um armazenamento Blob privado ao projeto com a variável BLOB_READ_WRITE_TOKEN. A página usa /api/lobby por padrão. A variável opcional VITE_RTC_ICE_SERVERS aceita uma lista JSON de servidores ICE. Variáveis VITE são públicas. Não inclua credenciais privadas permanentes nelas. Use `node scripts/verify-lobby.mjs` com a variável do Blob definida para criar e fechar uma sala temporária de verificação.

Para empacotar os clientes em Windows x64, defina `$env:VITE_LOBBY_URL = "https://super-lobos-kart.vercel.app"` no PowerShell, execute `npm run build` e depois `python packaging/build.py`. Use Python 3.11+ e JDK 17 ou mais recente. O script executa o electron-builder com NSIS e baixa os componentes de compilação do Android SDK para packaging/.cache. Guarde com segurança os arquivos de assinatura Android da pasta .super-lobos-kart do usuário. Não os inclua no Git. Para uma atualização Android, preserve a chave e incremente o versionCode.

## Publicar uma atualização de Windows

Mantenha a versão numérica alinhada em `package.json` e em `packaging/electron/package.json` e atualize os respectivos arquivos de bloqueio. Depois de compilar, publique uma Release estável no GitHub com a tag `vX.Y.Z` e os arquivos `Super-Lobos-Kart-Setup.exe`, `Super-Lobos-Kart-Setup.exe.blockmap` e `latest.yml` de `packaging/out`. Prepare os arquivos antes de tornar a Release pública. O launcher consulta a versão marcada como mais recente, baixa o instalador daquela tag e verifica o SHA-512 do manifesto. Commits e pré-lançamentos ficam fora do canal estável.

[Dados e regras dos circuitos](GRAND-PRIX.md)

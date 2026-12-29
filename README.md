# Super Lobos Kart

[Jogar no navegador](https://super-lobos-kart.vercel.app) · [Baixar instaladores](https://github.com/galadss/super-lobos-kart/releases/latest)

Jogo de corrida em Three.js com nove pilotos, oito Grand Prix e 32 circuitos fixos. Escolha **Editar nome** no canto superior direito. O nome é guardado no aparelho e aparece nas partidas online.

## Primeira corrida

Escolha **Teste rápido** ou entre em **Singleplayer**, escolha um campeonato e selecione a pista e o piloto. O kart mantém o rumo ao soltar a direção. Freie antes das curvas. Para entrar em drift, vire e segure o pulo. Mantenha o esterço ao aterrissar e solte o pulo quando o medidor encher. Pular sem virar produz um salto mais alto.

| Ação | Teclado | Controle com mapeamento padrão |
| --- | --- | --- |
| Direção | A, D ou setas | Analógico esquerdo |
| Acelerar e frear | W, S ou setas | Gatilhos direito e esquerdo |
| Pulo e drift | Espaço | Botão inferior |
| Manobra no ar | F | Botão esquerdo |
| Nitro | Shift | Botão de ombro direito |
| Olhar para trás | C | Botão superior |
| Poderes | Q, E | Pressionar os analógicos |
| Pausa ou menu online | Esc | Start |

No celular use os comandos por toque, de preferência na horizontal. Toque nos espaços de item para ativar os poderes.

## Multiplayer

Abra **Multiplayer → Criar sala**. Escolha o circuito, um piloto e o limite de 2 a 9 pilotos. Outra pessoa pode entrar na sala enquanto ela estiver aguardando ou assistir inclusive durante uma corrida. Cada piloto humano precisa escolher um personagem livre. A IA completa o grid. Quando o primeiro humano completa três voltas, a corrida termina.

O anfitrião executa a simulação. Mantenha o jogo aberto em primeiro plano. Se o anfitrião sair, a sala encerra. Na lista, o ping mede a ida e volta entre o anfitrião e a central. Após entrar, o convidado mede a latência diretamente por WebRTC. Pode haver até oito espectadores em uma sala.

A central na Vercel guarda o diretório e a sinalização em um Blob privado. Nomes são públicos. Navegadores trocam dados de conexão entre pares, incluindo possíveis endereços de rede. Salas sem atividade expiram após 90 segundos. A ligação direta usa STUN e pode falhar em redes restritivas sem TURN. O protótipo não tem contas verificadas, migração de anfitrião ou proteção contra trapaças do anfitrião.

## Aplicativos

- Windows x64 usa o Edge WebView2 Runtime. O instalador local cria atalhos no menu Iniciar e na área de trabalho. Não possui certificado de assinatura de editor.
- Linux usa um pacote Debian para Debian ou Ubuntu com Python 3 e Chromium ou Google Chrome. O aplicativo abre um servidor HTTP restrito ao loopback na porta 57134.
- Android 8 ou superior usa Android System WebView atualizado e OpenGL ES 3. O APK é assinado com uma chave própria do projeto.
- Os três pacotes incluem os arquivos do jogo para o modo solo. O lobby precisa de internet.

## Desenvolvimento

Use Node.js 22.12 ou mais recente e execute `npm ci`, depois `npm run dev`. Em Windows também é possível usar `Abrir Super Lobos Kart.cmd`. Por padrão o servidor Vite tem seu próprio diretório de salas em memória para teste local. Configure `VITE_LOBBY_URL` antes da compilação para apontar para outra central. Use `npm test` para verificar as pistas e a direção e `npm run build` para gerar a pasta dist.

Na Vercel, vincule um armazenamento Blob privado ao projeto com a variável BLOB_READ_WRITE_TOKEN. A página usa /api/lobby por padrão. A variável opcional VITE_RTC_ICE_SERVERS aceita uma lista JSON de servidores ICE. Variáveis VITE são públicas. Não inclua credenciais privadas permanentes nelas. Use `node scripts/verify-lobby.mjs` com a variável do Blob definida para criar e fechar uma sala temporária de verificação.

Para empacotar os clientes em Windows x64, defina `$env:VITE_LOBBY_URL = "https://super-lobos-kart.vercel.app"` no PowerShell, execute `npm run build` e depois `python packaging/build.py`. Use Python 3.11+, .NET Framework 4.8 e JDK 17 ou mais recente. O script baixa os componentes de compilação do Android SDK e WebView2 NuGet para packaging/.cache. Guarde com segurança os arquivos de assinatura Android da pasta .super-lobos-kart do usuário. Não os inclua no Git. Para uma atualização Android, preserve a chave e incremente o versionCode.

[Dados e regras dos circuitos](GRAND-PRIX.md)

!macro customWelcomePage
  !insertmacro skipPageIfUpdated
  !define MUI_WELCOMEPAGE_TITLE "Bem-vindo ao Super Lobos Kart"
  !define MUI_WELCOMEPAGE_TEXT "Este assistente instala o jogo, o launcher e o Electron. Não é necessário instalar o Node.js nem um navegador separado.$\r$\n$\r$\nO launcher precisa de internet para verificar as atualizações no GitHub antes de abrir o jogo.$\r$\n$\r$\nClique em Avançar para continuar."
  !insertmacro MUI_PAGE_WELCOME
!macroend

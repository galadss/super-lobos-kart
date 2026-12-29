# Grand Prix de Super Lobos Kart

O modo Singleplayer oferece oito campeonatos com quatro etapas cada. É possível disputar uma etapa avulsa ou iniciar o campeonato completo. No campeonato, os pontos são acumulados ao longo das quatro corridas.

## Circuitos

Os traçados usam sementes fixas. Cada polígono tem de 27 a 38 lados e cada aresta mede de 5 a 10 cm no plano de origem. A escala é de 60 m por cm. A pista segue uma curva fechada suavizada pelos vértices, com elevações e inclinação lateral. Por isso, o comprimento da pista suavizada pode diferir da soma das arestas do polígono.

O jogo usa três metros por unidade da cena. Para manter as corridas rápidas, o avanço na pista usa um fator de 5,25 em relação à velocidade indicada no painel. Cada etapa tem três voltas.

Os dados exportados estão em [public/models/circuits.json](public/models/circuits.json). O arquivo contém os vértices em centímetros, os comprimentos das arestas, as sementes e o comprimento de cada pista.

As duas primeiras pistas dos quatro Grand Prix originais mantêm seus formatos. Nas outras 24, o gerador usa um polígono côncavo com zero a oito ângulos internos obtusos e arredonda os vértices com arcos tangentes. Os ângulos são medidos no polígono original antes de suavizar as curvas. A contagem aparece no campo obtuse do catálogo.

## Disputas na pista

Os 32 circuitos e seus atalhos têm 16,8 unidades de largura. Cada kart ocupa 2,5 unidades. Com quatro pilotos centralizados nas faixas, sobram 1,3 unidade entre karts e 1,45 de cada lado até a borda. As faixas são referências visuais e a direção é livre. Os nove pilotos largam em três filas de 4, 4 e 1.

Todos os pilotos podem colidir entre si. Toques laterais afastam os karts. Uma batida traseira com diferença de velocidade pode fazer o adversário derrapar. Para empurrá-lo para a esquerda, acerte o lado direito da traseira. O nitro ajuda. Se o rival sair pela borda durante a derrapagem ou se o impacto for muito forte, você ganha 250 pontos de ação e 24 de nitro. O escudo do Lobinho impede o arremesso.

As marcas laranjas avisam sobre obstáculos, e as verdes indicam rampas. As caixas azuis com uma interrogação fornecem poderes. Use Q e E no teclado ou pressione os analógicos esquerdo e direito no controle. O míssil fica guardado se não houver alvo. A banana faz o rival rodar. Turbo e Lobinho mostram o tempo restante acima dos itens.

## Como escolher o piloto

O arranque define a saída até 40 km/h. A aceleração rege a retomada em velocidades maiores. A agilidade ajuda a mudar de faixa e a manter velocidade nas curvas. O atributo de drift acelera a carga do turbo ao segurar o pulo na aterrissagem.

| Piloto | Máxima sem turbo | Tempo aproximado até a máxima em reta | Especialidade |
| --- | ---: | ---: | --- |
| Rod | 180 km/h | 6,7 s | Drift em alta velocidade |
| Clydes | 156 km/h | 4,6 s | Melhor arranque |
| Micas | 174 km/h | 5,1 s | Arranque e reta |
| Luiz | 138 km/h | 3,9 s | Melhor agilidade |
| Jeff | 164 km/h | 4,6 s | Equilíbrio |
| Ale | 152 km/h | 4,4 s | Carga de drift mais rápida |
| Gio | 184 km/h | 6,3 s | Retomada depois dos 40 km/h |
| Zane | 196 km/h | 10,0 s | Maior velocidade final |
| Vodka | 146 km/h | 3,3 s | Menor tempo até a máxima |

## Modelos 3D

- [80 modelos de decoração](public/models/decoracoes)
- [24 modelos de obstáculos](public/models/obstaculos)
- [Catálogo dos modelos](public/models/manifest.json)

Os arquivos estão no formato GLB e podem ser importados em ferramentas compatíveis com glTF. Os modelos são construídos por [src/track-assets.js](src/track-assets.js). Para exportar novamente os modelos e os dados dos circuitos, execute node scripts/export-track-assets.mjs na pasta do jogo.

## Referências consultadas

- [Three.js, CatmullRomCurve3](https://threejs.org/docs/pages/CatmullRomCurve3.html), para a curva fechada e a amostragem por comprimento.
- [Three.js, Custom BufferGeometry](https://threejs.org/manual/pages/custom-buffergeometry.html), para as malhas da pista e do terreno.

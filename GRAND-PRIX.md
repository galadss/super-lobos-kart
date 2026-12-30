# Grand Prix de Super Lobos Kart

O modo Singleplayer oferece oito campeonatos com quatro etapas cada. É possível disputar uma etapa avulsa ou iniciar o campeonato completo. No campeonato, os pontos são acumulados ao longo das quatro corridas.

## Circuitos

Os traçados usam sementes fixas. Cada polígono tem de 27 a 38 lados e cada aresta mede de 5 a 10 cm no plano de origem. A escala é de 60 m por cm. A pista segue uma curva fechada suavizada pelos vértices, com elevações e inclinação lateral. Por isso, o comprimento da pista suavizada pode diferir da soma das arestas do polígono.

O jogo usa três metros por unidade da cena. Para manter as corridas rápidas, o avanço na pista usa um fator de 5,25 em relação à velocidade indicada no painel. Cada etapa tem três voltas.

Os dados exportados estão em [public/models/circuits.json](public/models/circuits.json). O arquivo contém os vértices em centímetros, os comprimentos das arestas, as sementes e o comprimento de cada pista.

As duas primeiras pistas dos quatro Grand Prix originais mantêm seus formatos. Nas outras 24, o gerador usa um polígono côncavo com zero a oito ângulos internos obtusos e arredonda os vértices com arcos tangentes. Os ângulos são medidos no polígono original antes de suavizar as curvas. A contagem aparece no campo obtuse do catálogo.

## Disputas na pista

Os 32 circuitos e seus atalhos têm 16,8 unidades de largura. Cada kart ocupa 2,5 unidades. Com quatro pilotos centralizados nas faixas, sobram 1,3 unidade entre karts e 1,45 de cada lado até a borda. As faixas são referências visuais e a direção é livre. O grid sorteia os nove pilotos em duas colunas e cinco filas de 2, 2, 2, 2 e 1. Os centros das colunas ficam a 7,4 unidades de distância, com 9 unidades entre filas e defasagem de 1,7 entre as colunas. No multiplayer o anfitrião envia um único sorteio aos pilotos e espectadores.

Todos os pilotos podem colidir entre si. Toques laterais afastam os karts. Uma batida traseira com diferença de velocidade pode fazer o adversário derrapar. Para empurrá-lo para a esquerda, acerte o lado direito da traseira. O nitro ajuda. Se o rival sair pela borda durante a derrapagem ou se o impacto for muito forte, você ganha 250 pontos de ação e 24 de nitro. O escudo do Lobinho impede o arremesso.

As marcas laranjas avisam sobre obstáculos, e as verdes indicam rampas. As caixas azuis com uma interrogação fornecem poderes. Use Q e E no teclado ou pressione os analógicos esquerdo e direito no controle. O míssil fica guardado se não houver alvo. A banana faz o rival rodar. Turbo e Lobinho mostram o tempo restante acima dos itens.

## Como escolher o piloto

O arranque define a saída até 40 km/h. A aceleração rege a retomada em velocidades maiores. A agilidade ajuda a mudar de faixa e a manter velocidade nas curvas. O atributo de drift melhora a resposta do kart ao ajustar o ângulo da derrapagem.

As velocidades abaixo são os valores básicos da seleção. O painel da oficina calcula o resultado com as quatro peças equipadas.

| Piloto | Base | Habilidade | Efeito |
| --- | ---: | --- | --- |
| Rod | 126 km/h | Faísca roxa | Evolui as faíscas do drift 35% mais rápido |
| Clydes | 110 km/h | Largada relâmpago | Larga com um Turbo |
| Micas | 122 km/h | Pós-combustão | Aumenta em 35% o bônus de velocidade do turbo |
| Luiz | 96 km/h | Traçado preciso | Vira 18% mais rápido fora do drift |
| Jeff | 114 km/h | Acrobata | Recupera 26 pontos de nitro por manobra |
| Ale | 106 km/h | Asa livre | Ganha 1,2 s de voo |
| Gio | 128 km/h | Blindagem | Sofre 45% menos empurrão nas colisões |
| Zane | 138 km/h | Reserva azul | Consome 30% menos nitro |
| Vodka | 102 km/h | Caça-caixas | Ganha 10 pontos de nitro a cada caixa |

## Trechos especiais

Doze circuitos têm 18 loops no total. Há duas faixas de aceleração antes de cada entrada. Uma tentativa com pouca velocidade na subida reposiciona o kart antes das faixas. Os percursos orbitais, submersos, em túneis e nas montanhas fazem parte dos mesmos oito Grand Prix. O catálogo identifica o ambiente, o número de loops e a quantidade de túneis de vidro em cada pista.

## Modelos 3D

- [80 modelos de decoração](public/models/decoracoes)
- [24 modelos de obstáculos](public/models/obstaculos)
- [Catálogo dos modelos](public/models/manifest.json)

Os arquivos estão no formato GLB e podem ser importados em ferramentas compatíveis com glTF. Os modelos são construídos por [src/track-assets.js](src/track-assets.js). Para exportar novamente os modelos e os dados dos circuitos, execute node scripts/export-track-assets.mjs na pasta do jogo.

## Referências consultadas

- [Three.js, CatmullRomCurve3](https://threejs.org/docs/pages/CatmullRomCurve3.html), para a curva fechada e a amostragem por comprimento.
- [Three.js, Custom BufferGeometry](https://threejs.org/manual/pages/custom-buffergeometry.html), para as malhas da pista e do terreno.

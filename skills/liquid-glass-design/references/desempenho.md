# Desempenho do motor Liquid Glass

## Arquitetura

Os componentes montam GlassSurface com forma e material. Observadores compartilhados decidem quando gerar. O resolvedor escolhe a grade. Um cache por dependências entrega, deduplica ou agenda os PNGs. O backend mantém o backdrop ao vivo e instala os resultados no SVG por frame. A semântica do host, o texto e os eventos permanecem no DOM.

| Camada | Decisão |
|---|---|
| Geometria e cálculo | A geometria analítica conserva a distância e a normal da etapa anterior. O Worker reutiliza o campo reconstruído de paths e elipses e as tabelas de perfil e Snell. A região comprovadamente neutra de retângulos arredondados pode pular cálculo. Lentes preservam o deslocamento central. |
| Cache e fila | Separe PNG RG e PNG especular. Combine as duas gerações quando ambas faltarem e compartilhe a amostragem. Quando só a luz mudar, faça apenas o PNG especular. Uma mudança de índice, espessura ou zoom mantém o reflexo. Chaves incluem o algoritmo, a grade e as dependências normalizadas. |
| Workers | Use até dois Workers da mesma origem, com capacidade menor para máquinas que reportam poucos núcleos ou pouca memória. Envie Blob PNG ao consumidor, limite o número de decodes em andamento e mantenha os slots ocupados durante o decode anterior. O caminho sem Worker cede o thread entre etapas e codifica com Canvas.toBlob. |
| Visibilidade | Dê prioridade ao que já está visível. Pré-aqueça até 192 CSS px da viewport, condicionado à memória. Fora da região, solte filtros e referências. Use o LRU para retornar rapidamente a uma superfície visitada. |
| Composição e ciclo de vida | Compartilhe filtros e clips equivalentes na mesma raiz. Atualize atributos só quando mudarem. Combine resize a cada 48 ms e abandone as respostas que perderam seu consumidor. Mantenha memória fixada enquanto houver leases ativas. Revogue Blob URLs ao descartar entradas sem consumidores. |

Os custos identificados na linha de base foram geração conjunta em mudanças de luz, trabalho para elementos distantes, decodes repetidos, um único worker e descarte de mapas úteis após 24 pares. A rasterização e a composição do backdrop têm custos próprios. A reutilização dos mapas não evita que o navegador refrate novamente um fundo em movimento.

## Protocolo

- Windows, Chrome 158.0.8127.108, Node 24, Chromium headless. O probe CDP reportou Radeon RX 7600 via ANGLE/D3D11, com composição e rasterização habilitadas. A linha de base foi preservada antes das alterações. Cada contagem teve três rodadas com documento novo. O remonte aquecido repetiu a mesma configuração no documento da montagem a frio. [CDP SystemInfo](https://chromedevtools.github.io/devtools-protocol/tot/SystemInfo/#method-getInfo)
- A carga de 1 a 100 usa círculos, cápsulas, retângulos de raios mistos, elipses e um path côncavo com cavidade. Alterna quatro perfis. Cada rodada testa ganho, luz, espessura, movimento individual e em lote, pintura do fundo, resize contínuo, desmontagem e remonte. O teste de viewport introduz mais 50 superfícies distantes e mede seu retorno durante scroll.
- A corrida traçada usa 50 superfícies por cerca de 12 s, com fases de aproximadamente 1,1 s. O teste de pressão mantém três superfícies ativas, circula seis lotes de dez e verifica se a URL do mapa de uma superfície fixa continua decodificável durante o descarte.
- A comparação visual usa 24 capturas reais. DPR 1, 1,5, 2 e 3, duas larguras de viewport, cinco geometrias pequenas e médias e seis fundos. Os fundos incluem listras, cor sólida, gradiente, ilustração, fotografia e um padrão em posição alterada. A fotografia AS17-148-22727 foi feita pela tripulação da Apollo 17 e creditada ao NASA Johnson Space Center. [NASA, The Blue Marble](https://science.nasa.gov/resource/the-blue-marble/)
- O cálculo de percentis usa as amostras coletadas pelo fixture. Geração é tempo decorrido no Worker, com codificação incluída. Latência de ativação inclui fila, montagem, decode, commit e disponibilidade observada após um frame. O total de tarefas do renderer tem código do fixture e do navegador. As amostras de rAF medem o intervalo de callbacks, e os tempos de trace podem se sobrepor entre threads. [HTML Canvas](https://html.spec.whatwg.org/multipage/canvas.html#the-offscreencanvas-interface) · [Long Tasks](https://www.w3.org/TR/longtasks-1/)

## Resultados

Medianas em ms, antes → depois. A tabela dá o tempo até o lote óptico estar pronto. Os gráficos de composição continuam dependentes do navegador e da área dos elementos.

| Superfícies | Montagem a frio | Remonte aquecido | Alterar luz | Alterar espessura |
|---:|---:|---:|---:|---:|
| 1 | 28,4 → 35,6 | 12,5 → 12,5 | 29,1 → 29,2 | 16,7 → 20,9 |
| 10 | 87,2 → 96,8 | 12,4 → 12,2 | 90,5 → 77,0 | 54,2 → 50,0 |
| 20 | 142,4 → 128,1 | 13,8 → 13,4 | 135,7 → 110,6 | 95,9 → 71,1 |
| 50 | 274,8 → 258,4 | 183,3 → 42,4 | 227,7 → 198,5 | 223,9 → 141,4 |
| 100 | 514,9 → 431,8 | 414,1 → 87,2 | 439,5 → 350,9 | 462,5 → 337,5 |

- **Invalidação.** Com 100 superfícies distintas, girar a luz passou de 100 RGs e 100 especulares gerados para 0 RGs e 100 especulares. Alterar a espessura conserva o especular. Movimento, fundo dinâmico e ganho geraram zero mapas em ambas as versões. No resize com retorno à medida original, a rodada de 100 listada na evidência passou de 16 faltas de pares a 16 reaproveitamentos de recursos sem novas gerações.
- **Viewport.** A versão anterior gerou mapas para 50 superfícies distantes. A atual gerou zero antes da aproximação. No cenário deliberadamente extremo de saltar para o lote quase frio, a ativação de todo o grupo levou 214 ms. O grupo anterior já estava pronto por causa do trabalho feito fora da viewport. Um primeiro acesso ainda pode exibir o fallback enquanto o mapa é preparado.
- **Memória.** O teste de pressão descartou 19 entradas, manteve o mapa ativo decodificável e encerrou com 16.773.332 bytes estimados no LRU, abaixo de 16 MiB. Depois de desmontar, o fixture confirmou zero hosts, filtros, clips, workers, jobs e recursos ativos. O LRU quente continua disponível. O orçamento atual inclui estimativa de RGBA decodificado. O contador anterior media strings Base64 e tem outra unidade de custo. Nenhum dos dois mede heap, memória gráfica ou cópias internas do browser por si só.
- **Geração.** 543 amostras por versão. Mediana, p95, p99 do tempo decorrido em ms: 4,3 / 9,3 / 13,0 antes e 4,4 / 15,9 / 25,3 depois. No novo motor, encode 0,9 / 1,9 / 4,6 e decode observado 4,7 / 13,1 / 16,6. O efeito da concorrência na cauda é real neste ensaio. Um Worker reduziu o p95 individual para 10,9 ms, mas a mediana a frio de 100 superfícies subiu de 432 para 617 ms. O limite de dois favoreceu a latência do lote.
- **Renderer.** Com 100 superfícies, a mediana de tempo agregado de tarefas do renderer foi cerca de 685 → 697 ms para a rodada inteira. O ensaio não mostrou redução geral da CPU do thread principal. Nos callbacks com movimento simultâneo, o p95 ficou em cerca de 29 ms nas duas versões. O trace com 50 superfícies registrou 54,0 → 45,6 ms somados de Layout, 99,8 → 94,0 de Paint e 41,2 → 38,9 de RasterTask. São observações locais e sem garantia de FPS. Nos trechos medidos da montagem a frio, nenhum Long Task foi observado. Na corrida traçada, houve um Long Animation Frame na versão anterior e zero na atual.
- **Qualidade.** Zero diferenças RGB em 30.591.000 pixels comparados. A suíte Chrome/Edge confirmou recorte com cavidade, refração no bisel, thumb de 24 px, foco, interação nativa por teclado, desvinculação dos recursos durante geração e fallback quando CSP bloqueia Worker ou Blob. A mudança do orçamento para bisel muito estreito ou raio analítico pequeno é coberta por testes de resolução e preserva a grade nas cenas desta comparação.
- **Software.** Uma rodada exploratória por versão com GPU desabilitada reportou Microsoft Basic Render Driver e estados de composição/rasterização em software. Para 100 superfícies, a montagem a frio foi 519 → 443 ms e o remonte 425 → 108 ms. A regressão de refração no bisel também passou nesse backend. Reporte este ensaio separadamente das três rodadas aceleradas.

## Evolução: cores, elástico, movimento, fusão e backends (Chrome 159)

Windows, Chrome 159.0.8154.58 headless, 3 rodadas, medianas. O navegador atualizou de 157 para 159 durante o trabalho: a linha de base foi **re-medida no 159** para a comparação (`baseline-bench-159.json`); as medições no 157 ficaram como histórico.

Mesma página `benchmark.html` nas duas versões (ms, linha de base → evolução):

| Superfícies | Montagem a frio | Remonte | Ganho | Luz | Espessura | Desmontagem | p95 movendo todas |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 378,0 → 99,4 | 49,8 → 50,0 | 33,3 → 33,3 | 83,3 → 83,2 | 66,5 → 66,6 | 16,7 → 16,5 | 16,8 → 16,8 |
| 10 | 210,9 → 156,5 | 50,1 → 50,0 | 32,9 → 33,1 | 149,9 → 149,8 | 100,0 → 99,8 | 16,6 → 16,5 | 16,8 → 16,8 |
| 20 | 239,5 → 211,1 | 50,0 → 50,1 | 33,3 → 33,1 | 199,8 → 183,2 | 133,1 → 116,6 | 16,4 → 16,6 | 16,8 → 16,8 |
| 50 | 439,0 → 389,6 | 67,7 → 68,3 | 37,8 → 37,3 | 291,3 → 245,7 | 269,1 → 199,7 | 16,5 → 16,5 | 33,3 → 16,8 |
| 100 | 873,9 → 552,2 | 133,1 → 109,3 | 55,5 → 42,9 | 574,2 → 438,2 | 524,7 → 421,7 | 15,0 → 33,0 | 50,0 → 33,4 |

Os tempos são quantizados por frame (o fixture espera um rAF). A desmontagem de 100 oscila em torno da fronteira de um frame nas duas versões (amostras 33,5/15/14,1 → 33/33,1/11,8); não é regressão. A montagem a frio de 1 na linha de base inclui um outlier.

**Pixels**: 23 de 24 capturas idênticas. `3-photo` difere em 377.348 px (delta máximo 21), mas duas execuções da **própria linha de base** diferem exatamente nisso (e em 271 px em `1-photo`); contra a segunda execução, `3-photo` é idêntica. O decode da fotografia em DPR 1 e 3 é bimodal entre execuções; toda captura da evolução coincide com alguma execução da linha de base.

Cenários novos (`bench-features.html`, só na evolução; builds = mapas gerados durante o cenário; p95 = intervalo entre frames em ms):

| Superfícies | Cor (ms) | Cor/tint builds | Tema p95 / builds | Elástico p95 / builds | Morph p95 / builds | Fusão p95 / builds | Tabs p95 / builds | Cena p95 | GPU p95 / draws | Perda GPU: queda / retorno (ms) |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 33,1 | 0 | 16,7 / 0 | 16,7 / 1 | 16,7 / 12 | 16,8 / 8 | 16,8 / 1 | 16,8 | 16,8 / 16 | 32 / 50 |
| 10 | 33,1 | 0 | 16,8 / 0 | 16,8 / 1 | 16,8 / 12 | 16,8 / 9 | 16,8 / 1 | 16,8 | 16,7 / 160 | 30 / 67 |
| 20 | 52,4 | 0 | 16,8 / 0 | 33,3 / 0 | 16,8 / 9 | 16,8 / 8 | 16,8 / 1 | 16,8 | 33,3 / 300 | 59 / 66 |
| 50 | 61,8 | 0 | 33,2 / 0 | 66,6 / 0 | 33,3 / 4 | 16,8 / 7 | 16,8 / 1 | 16,7 | 50,0 / 400 | 79 / 115 |
| 100 | 253,0 | 0 | 50,0 / 0 | 83,0 / 0 | 50,1 / 3 | 16,8 / 4 | 16,8 / 1 | 16,7 | 99,9 / 500 | 176 / 283 |

- **Cor, tint, tema**: zero mapas em todas as escalas. O tempo de troca de cor cresce com N porque cada superfície relê o rgb computado (um recálculo de estilo por superfície); 253 ms para 100 trocas simultâneas é custo de uma vez, não por frame.
- **Elástico**: redimensionar todas as superfícies a cada frame gera no máximo 1 mapa (o canônico). Até 10 superfícies fica em 16,7 ms; com 50–100 o p95 sobe para 67–83 ms: o custo é a atualização dos atributos de filtro e o layout de N elementos por frame, não a geração.
- **Fusão**: pares de cápsulas se aproximando a cada frame mantêm 16,8 ms até 50 grupos; o streaming (um pedido em voo, último vence) gera 4–9 mapas no cenário inteiro.
- **Morph**: um mapa canônico pequeno por passo de raio (3–12 no cenário); o tamanho não gera mapas.
- **GPU**: um draw por superfície por frame. Bom até ~10 superfícies vivas; 20 → 33 ms, 100 → 100 ms. Limite documentado em [Backends](backends.md).

**Peso** (`scripts/bundle-size.mjs`, esbuild minify, gzip -9 / brotli 11):

| Cenário | Imediato min / gzip / br (KiB) | Sob demanda |
|---|---:|---:|
| Linha de base: mountGlass | 22,2 / 9,8 / 8,8 | — |
| Evolução: mountGlass (cores, cena, elástico, união incluídos) | 37,5 / 15,6 / 14,2 | webgl.mjs 9,7 / 4,2 / 3,8 |
| Só motion.mjs | 3,6 / 1,7 / 1,6 | — |
| Tabs | 42,6 / 17,7 / 16,0 | webgl.mjs |
| Todos os componentes | 50,7 / 20,4 / 18,4 | webgl.mjs |

O núcleo cresceu 5,8 KiB gzip. Recursos não usados não criam DOM, filtros, observadores, workers nem mapas (custo de execução zero), mas o código do núcleo é baixado. A GPU fica fora do download até ser necessária. Separar cena/elástico/união em módulos lazy foi avaliado e adiado: economiza poucos KiB e acrescenta uma fronteira assíncrona no caminho de render.

## Decisões rejeitadas ou adiadas

- A primeira versão da fila mantinha os workers parados durante o decode. Em 100 superfícies, o lote mediu cerca de 647 ms a frio e 495 ms na troca de luz. O pipeline final desacopla cálculo e decode, com fila de decode limitada.
- Forçar um Worker baixou a cauda de geração individual, mas aumentou a espera do lote. O pool fica limitado e evita criar um Worker por componente.
- A geração em OffscreenCanvas já entrega Blob. Converter para Base64 no caso normal ou materializar um ArrayBuffer só para transferir o PNG adicionaria processamento JavaScript ao caminho. O ganho de transferência não foi demonstrado. Data URL permanece como alternativa de compatibilidade.
- Reduzir a grade no conjunto ativo para melhorar os números, aumentar blur, promover todas as camadas com will-change e congelar o fundo em snapshots foram descartados. A janela de pré-aquecimento e o descarte limitado absorvem pressão mantendo a renderização ao vivo. Buffers permanentes por superfície também foram descartados.
- A medição não comprova FPS apresentado, quadros perdidos, custo isolado de GPU ou estabilidade de horas de uso. Ela não cobre Safari/Firefox, dispositivos móveis físicos, CSP arbitrária ou todas as árvores com Shadow DOM. O buffer de campo por Worker e os recursos ativos elevam consumo em páginas com muitas superfícies grandes. Reproduza o caso real em DevTools e confirme o orçamento de renderização antes de promover o modo óptico.

## Reproduzir

Execute os comandos na raiz da skill. O segundo argumento do runner é o caminho da saída JSON. O terceiro é o número de rodadas, com padrão 3. O quarto é um diretório existente para as imagens. Use zero rodadas ao medir só imagens, trace ou memória. Os módulos de produção dispensam dependências de benchmark.

~~~powershell
New-Item -ItemType Directory -Force ".\capturas" | Out-Null
$env:LG_BENCH_SOAK_MS='12000'
$env:LG_BENCH_PRESSURE='1'
node scripts/benchmark.mjs "C:/Program Files/Google/Chrome/Application/chrome.exe" resultados.json 3 capturas
node scripts/browser-check.mjs "C:/Program Files/Google/Chrome/Application/chrome.exe"
node --test scripts/optics.test.mjs
~~~

O runner também executa `bench-features.html` (cores, tema, elástico, morph, fusão, tabs, cena, GPU e perda de contexto) e grava em `features`; LG_BENCH_FEATURES=0 desliga. Resumo: `node scripts/summarize-bench.mjs novo.json [linha-de-base.json]`. Peso: `node scripts/bundle-size.mjs [assets-da-linha-de-base] [saida.json]` (precisa de esbuild só para medir; LG_ESBUILD aponta para o pacote). Pixels sem Python: `node scripts/compare-pixels.mjs dirA dirB 0`.

LG_BENCH_FRAME_MS muda a duração em ms de cada fase curta. LG_BENCH_ONE_WORKER=1 simula menor concorrência reportada. LG_BENCH_SOFTWARE=1 desabilita a GPU. LG_BENCH_HEADED=1 abre o navegador para um teste com janela. O JSON registra o backend reportado pelo CDP. Para comparação limpa, copie os dois arquivos benchmark e photo.jpg para o diretório scripts da versão anterior, rode as versões em sequência e mantenha DPR, duração, dimensões e binário constantes. O runner de comparação usa Python e Pillow.

~~~text
python scripts/compare-pixels.py capturas-anteriores capturas-novas --max-changed-percent 0
~~~

Aceite a mudança quando as novas superfícies obedecerem aos limites, os mapas ativos sobreviverem ao descarte, mudanças apenas composicionais gerarem zero PNGs e a comparação óptica confirmar o mesmo resultado visual. Para publicar em um produto, acrescente perfil de GPU real, percentis de frame efetivamente apresentado, verificação em dispositivo e teste com a CSP de produção.


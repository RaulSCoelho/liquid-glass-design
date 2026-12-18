# Movimento, componentes, morphing e fusão

Tudo aqui é **composição** sobre `mountGlass`. Nenhum componente tem óptica própria: material, cor, geometria e backend passam pelo primitivo. `motion.mjs` e `components.mjs` são opcionais; quem não importa não paga (ver [Desempenho](desempenho.md)).

## Motor de movimento (motion.mjs, 1,7 KiB gzip)

- **Um único rAF compartilhado** (`tick`) para todas as animações; para sozinho quando nada se move (`motionStats().running === false`).
- **Mola amortecida em forma fechada** (`springStep`): sub, crítico e superamortecido, exata para qualquer `dt`. Independe de frame rate (30/60/120/144 Hz chegam ao mesmo estado; teste unitário). `dt` limitado a 64 ms após abas ocultas.
- `animate(initial, { spring, precision, onFrame, onRest })` → `{ to(next, { velocity, immediate }), jump, setSpring, stop, values, velocities }`. Presets: `springs.snappy | smooth | bouncy | gentle`.
- `stretch(vx, vy)`: alongamento por velocidade na direção do movimento, com saturação `tanh` (máximo 18%). Nenhum eixo fica abaixo de 1: o Chromium corta e espelha o backdrop de qualquer `backdrop-filter` com `scale` menor que 1, então superfícies ópticas nunca encolhem por transform.
- `onMotionFrame(callback)`: roda depois de cada frame em que uma animação escreveu estilos; components.mjs registra `syncScenes` nele para as cenas acompanharem hosts movidos ou escalados.
- `pressable(el)`: press, release e seguimento do ponteiro via propriedades individuais `scale`/`translate`, sem tocar no `transform` do autor.
- **Movimento reduzido**: `reducedMotion()`; componentes saltam ao estado final.

## Componentes de referência (components.mjs)

| Função | Host e semântica | Comportamento |
|---|---|---|
| `glassButton(host)` | `button` nativo | press/stretch; respeita `disabled`/`aria-disabled` |
| `glassTabs(list, { items, onChange, echo, echoStrength, follow, draggable })` | `role=tablist`/`tab`, `radiogroup`/`radio`, botões com `aria-pressed` ou `nav` com links (`aria-current`) | Active Indicator + Hover Echo; teclado com setas (RTL), Home/End; indicador arrastável (solto escolhe o mais próximo). `follow: true`: a biblioteca é dona da seleção, das teclas e do ARIA; o vidro só lê `aria-selected`/`aria-checked`/`aria-pressed`/`aria-current` e escolhe clicando no item |
| `glassSwitch(input)` | `label > input[type=checkbox][role=switch]` | estado no input nativo; thumb de vidro elástico e `dynamic`; thumb arrastável: soltar além do meio define o estado e o clique da soltura é descartado |
| `glassSlider(input)` | wrapper > `input[type=range]`; `aria-orientation=vertical` | thumb circular `clear` sem blur, maior que o trilho e contido no wrapper (passa as pontas do trilho em `--overhang`, 9 px, cerca de um terço do thumb; o preenchimento é linear e chega ao fim do trilho no máximo), segue o valor; bisel fino e raso deixa o trilho nítido no centro e curvado na borda; teclado e foco nativos |
| `glassDraggable(host, { bounds, onMove })` | qualquer host focável | inércia `exp(-4.5·dt)`, elástico nas bordas, mola de volta, setas movem; a velocidade decai com o ponteiro parado. Em movimento reduzido, o arraste respeita os limites sem deformação nem inércia. |
| `glassGroup(container, { members, smoothness })` | membros independentes (botões, links) | uma superfície de união suave sob os membros |
| `glassMorph(host)` | qualquer host | mola em x, y, largura, altura e raio; contorno e óptica coerentes |

Layout desses comportamentos fica em `components.css` (opcional; num projeto com sistema de estilos, reescreva-o nele, ver [Integração](integracao.md#adaptar-ao-projeto)). Toda receita dos 27 componentes pedidos está em `assets/vanilla/components.html`, cada uma em uma linha de montagem.

## Tabs e segmented control: dois estados visuais

- **Active Indicator**: vidro refrativo (pill elástica) que só se move quando a seleção muda de fato. Bordas em molas separadas: a borda que lidera usa `snappy`, a que segue `stiffness 240 / damping 26`, o que estica o indicador em proporção à distância.
- **Hover Echo**: projeção leve, **não refrativa** (uma camada translúcida composta), que nasce no indicador, segue o ponteiro e volta. Nunca muda valor, `aria-selected`, foco ou conteúdo. Só nasce de `pointerenter` com mouse ou caneta; toque não simula hover (`pointerType === 'touch'` é ignorado) e o teclado move a seleção, não o eco.
- Medidas só em montagem, resize e seleção; o hover não lê layout.
- `state()` → `{ selected, hovered, echoOpacity, indicator }` para testes.

## Elástico (nine-slice exato)

`elastic: true` em retângulos arredondados e cápsulas: além de `max(raio, bisel) + 2` px a óptica é invariante ao longo das bordas retas. Um mapa canônico `2·cap + 4` é montado no filtro (cantos por `feOffset`, bordas e centro por `feTile` de uma faixa de 4 px). **Qualquer largura/altura acima do mínimo usa o mesmo mapa**: redimensionar, esticar ou animar o tamanho não gera mapas. O reflexo usa `border-image … fill` com as mesmas fatias. Formas sem solução exata (path, elipse, zoom ≠ 1) recusam o plano e seguem o caminho normal.

## Morphing

`glassMorph(host).to({ x, y, width, height, radius })`. Tamanho muda pelo nine-slice (zero mapas). Raio muda em passos de 0,25 px por streaming de um mapa canônico pequeno (`dynamic: true`): no máximo um pedido em voo, o último vence, o mapa ativo continua exibido, um mapa que chega para um raio anterior é exibido em vez de descartado, rascunho de baixa resolução enquanto muda e convergência 140 ms depois. O contorno exibido sempre corresponde à óptica exibida.

## Fusão (union SDF)

~~~js
mountGlass(host, { geometry: { type: 'union', smoothness: 16, shapes: [{ x, y, width, height, radius }, …] }, dynamic: true });
// ou, com membros DOM independentes:
const group = glassGroup(container, { members: ':scope > button', smoothness: 18 });
~~~

- Distância: máximo suave polinomial das distâncias de caixas arredondadas (positivo dentro); gradiente analítico `(1−h/2)∇a + (h/2)∇b`. Até 32 formas.
- O contorno não tem forma fechada: o recorte vem de uma máscara de cobertura antialiasada gerada pelo mesmo campo (`mask-image`), então refração, reflexo e recorte compartilham um contorno.
- Sem máscara (fora da viewport, transparência reduzida, cores forçadas) o decorador recorta pela união simples das caixas (`clip-path: path()`), nunca o retângulo inteiro.
- Os membros mantêm DOM, eventos, foco e semântica próprios; só a apresentação é compartilhada.
- `group.refresh()` agenda no próximo frame; `refreshNow()` lê na hora. A geometria é quantizada a 0,25 px e comparada por assinatura antes de qualquer trabalho.
- Sobre imagens/canvas com cena, união e morph contínuos vão para o backend GPU, que avalia o SDF por pixel e não gera mapas (ver [Backends](backends.md)).

## Regras para novos componentes

1. Semântica nativa primeiro; o vidro é um decorador (`aria-hidden`).
2. Estado no elemento nativo; o visual lê o estado, nunca o contrário.
3. Animação pela biblioteca do projeto ou pelo `motion.mjs` (um rAF), nunca um rAF por componente; movimento por JS fora do motion.mjs chama `syncScenes()` no frame.
4. Mudança de tamanho → `elastic`; abaixo de 2 cantos + faixa (thumbs e indicadores pequenos) o nine-slice não se aplica, então some `dynamic` para não piscar em blur; mudança de forma contínua → `dynamic` ou grupo; mudança de cor → `color`.
5. Teste teclado, foco visível, toque sem hover, RTL, movimento e transparência reduzidos.

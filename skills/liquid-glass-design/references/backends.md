# Backends gráficos

A seleção é automática e centralizada em `selectBackend`. O consumidor descreve **de onde vêm os pixels** (`scene`) e, se quiser, uma preferência (`backend`); nunca escolhe implementação por navegador. O DOM nunca é rasterizado.

| Backend | Pixels | Quando | Custo |
|---|---|---|---|
| SVG Backdrop (`optical`) | backdrop ao vivo do compositor | `backdropVerified: true` e `backdrop-filter: url()` comprovado no contexto alvo | mapas PNG por geometria; filtro compartilhado |
| SVG Scene (`scene`) | cópia de uma fonte conhecida (`<img>` ou elemento pintado por CSS) | `scene` informado, geometria estática | mesmos mapas; um filtro CSS na cópia |
| WebGL2 (`webgl`) | textura da fonte (`<img>`, `<canvas>`, `<video>`) | fonte viva (canvas/vídeo), ou imagem com `dynamic`/união, ou `backend: 'webgl'` | um contexto compartilhado; 1 upload por fonte por frame, 1 draw por superfície |
| Fallback (`blur`/`solid`) | backdrop desfocado / sólido | demais casos, transparência reduzida, cores forçadas, falha | CSS apenas |

~~~js
mountGlass(host, { scene: imgOuCanvasOuVideo });                 // automático
mountGlass(host, { scene: video, backend: 'svg' });              // recusa GPU (fallback se a fonte for viva)
mountGlass(host, { scene: img, backend: 'webgl', live: false }); // força GPU; sem redesenho por frame
~~~

## SVG Scene

- Uma camada `.lg-scene` quadrada (lado `max(w, h) + 2·pad`) pinta a fonte **como seu próprio background**: `<img>` com `object-fit`/`object-position` resolvidos; elementos CSS com camadas de background reposicionadas. A cor de fundo vira uma camada limitada à caixa da fonte.
- Por que quadrada e sem filho: com `filterUnits=objectBoundingBox` o WebKit escala por eixo e calcula a caixa incluindo descendentes que transbordam; o Blink usa a caixa do elemento. Quadrado + nenhum descendente torna a escala idêntica nos dois (medido: paridade SVG×GPU 2,18% Blink, 2,46% WebKit; antes da correção 9,45% no WebKit).
- Mudanças na fonte, no `picture`, no carregamento de imagens e nos atributos de tema observados dos ancestrais invalidam a pintura. Após mudanças programáticas na folha de estilos, chame `update({ scene })` para invalidar a pintura manualmente.
- Alinhamento em lote no scroll/resize: todas as leituras, depois todas as escritas (`syncScenes`); deriva de 0 px no teste de scroll.
- Limite: reproduz a pintura da fonte, não DOM arbitrário (texto, filhos). Para DOM real use o backdrop (Blink) ou o fallback. shortcut documentado: bordas, `background-origin/clip` e `cover/contain` de camadas `url()` CSS são aproximados.

## WebGL2

- Módulo separado `webgl.mjs` (4,2 KiB gzip), importado por `import()` só quando uma superfície precisa. Sem uso, custo zero.
- Um contexto WebGL2 compartilhado; cada superfície recebe um `<canvas>` 2D e copia o resultado por `drawImage`.
- Shader: campo analítico de caixa/cápsula/círculo e união suave (até 32 formas) por pixel; a tabela óptica (offsets de Snell e normais de `optics.mjs`) é enviada como textura R32F, garantindo a mesma curva do SVG. Blur por LOD de mipmap (aproximação do gaussiano). Saturação, contraste/brilho, transmissão, glaze e reflexo no mesmo passe.
- Fontes: uma textura por elemento, enviada no máximo uma vez por frame; vídeo por `requestVideoFrameCallback`, canvas por rAF; `live: false` desliga o redesenho contínuo.
- Perda de contexto: as superfícies caem para cena/fallback imediatamente; na restauração voltam sozinhas (medido: queda 30–176 ms, retorno 50–283 ms de 1 a 100 superfícies).
- Escala: projetado para poucas superfícies sobre mídia viva. p95 de frame 16,7 ms com 10 superfícies, 33 ms com 20, 100 ms com 100 (cada superfície tem seu próprio draw + cópia). Acima de ~10 superfícies vivas prefira o backdrop SVG ou uma única superfície maior.

## WebGPU

Não adotado. Benefício não demonstrado para este caso: o WebGL2 já avalia o SDF por pixel em um passe, o gargalo medido é a cópia por superfície (não o shader) e WebGPU não removeria essa cópia sem trocar o modelo de composição (um canvas por superfície). Suporte ainda desigual em navegadores e mais código. Reavalie se um caminho de canvas único for necessário.

## Política de seleção (ordem)

1. Sem tamanho, fora da viewport + 192 px, página oculta, `mode: blur|solid`, transparência reduzida ou cores forçadas → fallback.
2. Com `scene`: fonte viva, ou imagem com geometria contínua, ou `backend: 'webgl'` → WebGL2 (se disponível, não perdido e a forma tiver campo analítico). Senão, fonte estática → SVG Scene. Fonte viva sem GPU → fallback.
3. Sem `scene`: `backdropVerified` + suporte de parser + cadeia até a raiz do documento sem uma barreira intermediária → SVG Backdrop. Senão → fallback.

`backdropVerified` declara que o app comprovou por pixels que o contexto alvo renderiza `backdrop-filter: url()`. Os ensaios históricos demonstraram o efeito em configurações Blink. No WebKit testado, a sintaxe foi aceita sem refração, mesmo com indicação de modo `optical`. Centralize a política e use fallback nos contextos sem prova. Veja [Validação](validacao.md) e [Contrato de qualidade](contrato-qualidade.md).

A referência Vanilla verifica o host e seus ancestrais compostos a cada renderização do motor. Se detectar um [Backdrop Root](https://drafts.csswg.org/filter-effects-2/#BackdropRoot) intermediário, usa fallback para a captura do documento. O agendador lê esse contexto de todas as superfícies prontas antes de qualquer escrita do quadro. Assim, a verificação força um recálculo de estilo por quadro, e não um por superfície. Se o app mudar a cadeia de pintura por estilo, animação, portal ou reparenting, invalide a prova com `update({ backdropVerified: false })` e volte a habilitar depois de medir o novo contexto. Para refração deliberada de uma fonte dentro de um Backdrop Root, declare `scene` ou valide e adapte a política do consumidor aos pixels daquele contexto.

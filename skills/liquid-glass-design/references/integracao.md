# Integração

## HTML mínimo

Só para HTML sem infraestrutura (sem bundler, linguagem tipada ou sistema de estilos); nos demais casos, siga [Adaptar ao projeto](#adaptar-ao-projeto). Copie liquid-glass.css, liquid-glass.mjs, optics.mjs, geometry.mjs, maps.mjs, resources.mjs, source-position.mjs **e webgl.mjs** do diretório assets/vanilla (webgl.mjs só é baixado por import() quando uma superfície usa a GPU, mas precisa existir ao lado). Opcionais: motion.mjs para movimento e components.mjs + components.css para os comportamentos de referência. Sirva por HTTP (por exemplo, node scripts/serve.mjs). Preserve maps.mjs como ponto de entrada de Worker no bundler. O modo blur fica disponível sem confirmar capacidade óptica. Para o modo completo passe a capacidade verificada em um ponto central depois de validar pixels no alvo.

~~~html
<link rel="stylesheet" href="./glass/liquid-glass.css">
<style>
.glass-button { border: 0; border-radius: 999px; padding: .75rem 1.2rem; font: inherit; }
</style>
<button class="glass-button" id="save" type="button">Salvar</button>
<script type="module">
  import { mountGlass } from './glass/liquid-glass.mjs';
  const button = document.querySelector('#save');
  const glass = mountGlass(button, { geometry: 'pill', material: 'clear' });
  // Em um alvo de implantação testado: glass.update({ backdropVerified: true })
  // Ao remover o host: glass.destroy()
</script>
~~~

Em apps, disponibilize uma função única que injete a configuração de backend em mountGlass e devolva o controlador. Cada consumidor escolhe só forma/material e fornece conteúdo. Em React, use ref + efeito com cleanup, em Vue onMounted/onBeforeUnmount e em Svelte uma action ou onMount com teardown. O motor insere a camada `.lg-layer` como primeiro filho do host; texto que muda fica num elemento próprio (`<button><span>{label}</span></button>`), porque React, Vue e Svelte atualizam o único nó de texto de um elemento reescrevendo `textContent`, o que apaga as camadas do vidro. Atualize com update; remonte apenas se o host mudar. Em SSR, importe com o bundle e monte no cliente depois que o host estiver conectado. Renderize o conteúdo e sua cor de base no HTML/CSS antes da hidratação. Em Web Components, teste resolução dos fragmentos dentro do shadow root no navegador alvo.

Para um protótipo local de refração, reaproveite a opção de prévia da galeria ou configure backdropVerified no ponto de entrada do protótipo depois de checar o Chromium alvo com o runner. Deixe o fallback disponível para comparar os dois modos. O snippet mínimo acima prioriza a montagem segura em navegadores desconhecidos.

Controles, listas e painéis devem usar o mesmo adaptador de montagem. O motor observa o layout, pré-aquece perto da viewport, compartilha mapas e libera referências quando a superfície fica distante. Ao reciclar ou remover um host, chame destroy pelo ciclo de vida do framework. Para mover a superfície, mantenha o mesmo host e permita que o backdrop ao vivo acompanhe a posição. Use onRender e inspect para medir a galeria, sem copiar a inspeção para cada componente.

## Adaptar ao projeto

Leia primeiro [Contrato de adaptação e qualidade](contrato-qualidade.md). assets/vanilla é a referência, não dependência obrigatória. Inventarie o projeto e reutilize um motor/primitivo existente se cumprir o contrato; caso contrário adapte a referência na árvore local, sem impor a stack de outro produto.

- **Linguagem e módulos**: adapte os módulos necessários para a linguagem, organização, bundler, tipos, lint e SSR do projeto. Preserve física, qualidade, API e contrato de fallback, não necessariamente a estrutura literal de arquivos. Mantenha worker/lazy GPU compatíveis com o bundler (por exemplo `new Worker(new URL('./maps…', import.meta.url), { type: 'module' })` e `import()` dinâmico); adapte testes ópticos e de features ao runner do projeto.
- **Estilos**: mantenha a camada óptica tecnicamente necessária (decoradores, modos, fallback, temas, transparência reduzida, cores forçadas), CSS global ou `@layer` quando apropriado. Preserve o contrato `lg-*`/`--lg-*` se usar a referência. Layout, tamanho, variantes e estados de componentes seguem o sistema de estilos do projeto (utilitários, CVA, CSS Modules, etc.); CSS próprio só quando necessário. Não imponha componentes.css ou uma biblioteca de estilos onde não for adequada.
- **Tokens**: mapeie `--lg-color-*`, `--lg-ink` e `--lg-solid` para os tokens do tema do projeto num único lugar (ver [Cores](cores.md)).
- **Ponto de entrada**: um primitivo (`GlassSurface`, `useGlass`, action) com configuração, readiness, fallback, mount/update/destroy pelo lifecycle real; adaptadores/componentes reutilizáveis por família encapsulam integração, estados visuais e variantes. Consumidores declaram intenção, sem duplicar lógica. `configureGlass` fica no ponto central da aplicação. Preserve ref, portal, SSR, atualização de props e cleanup; trate erros async e não monte duas vezes.

## Bibliotecas de componentes, movimento e arraste

Quando o projeto já usa uma biblioteca, consulte seus componentes, partes e composição e adapte o vidro a ela em vez de recriar o controle:

- **Componentes** (shadcn/ui, Base UI, Radix, React Aria, MUI): monte o vidro na parte visual que a biblioteca renderiza, por meio de um adaptador reutilizável. Exemplos com shadcn/ui (Base UI): `mountGlass` no `data-slot="switch-thumb"`/`slider-thumb`, `glassTabs(tabsList, { follow: true })` no `TabsList`/`ToggleGroup`, vidro no Card ou popup. Confirme a API da versão em uso; estado, ARIA, teclado e foco continuam da biblioteca. No modo seguido, preview não é seleção: ao soltar confirme uma vez pelo dono, leia o estado efetivo e alinhe o indicador; cancelamento não seleciona. Preserve semântica e atualizações externas.
- **Popups**: inspecione a cadeia real de Backdrop Roots, incluindo opacidade abaixo de 1, filtros, máscaras, `clip-path`, `backdrop-filter` e `will-change` relativo a essas propriedades. Valide a composição por pixels no navegador e no portal reais. Preserve foco, dismiss e o tempo de animação da biblioteca, mas troque keyframes de opacidade, filtro ou escala menor que 1 no popup pelo padrão do [contrato](contrato-qualidade.md#3-estado-gestos-geometria-e-lifecycle): translate no popup, fade nos filhos e animação de saída no próprio popup. Prepare recursos e mostre uma superfície coerente desde o início: popups montam só quando abertos, então use geometria elástica e mantenha, por raio, uma superfície oculta (`visibility: hidden`) do tamanho mínimo do nine-slice desde o carregamento; popups desse raio reutilizam o mapa e abrem refratando. O fundo de reserva do popup também entra a partir de transparente, para nenhum quadro antes do vidro mostrar uma caixa opaca. Use readiness do recurso e do contexto para promover o backend. Em falha, mantenha o fallback legível. Teste abertura e fechamento repetidos, cache frio e CPU lenta. [CSSWG Filter Effects, rascunho](https://drafts.csswg.org/filter-effects-2/#BackdropRoot).
- **Movimento**: coordene transformações CSS/JS, geometria, fonte e renderização por frame; Motion, GSAP ou outra animação JS integra `syncScenes()` ou mecanismo equivalente no ciclo adequado. motion.mjs é opção quando não houver solução adequada. Não anime a mesma propriedade por dois motores e respeite reduced motion.
- **Arraste**: avalie a biblioteca existente (dnd-kit, use-gesture, Motion ou similar) por comportamento; free drag, reorder, seleção, slider e switch são distintos. Sincronize `syncScenes()`/`group.refresh()` com o estado visual; se não houver biblioteca adequada, `glassDraggable` é opção. Trate cancelamento, captura, multitoque, teardown e limites em geometria transformada.
- Tamanhos animados abaixo do nine-slice (thumbs pequenos) podem usar `elastic: true, dynamic: true`; teste prontidão, recorte e sincronismo, não presumir ausência de flash. Alinhe thumb/track/range e extremos em coordenadas medidas e simétricas em ambas as orientações. Posicione a lente que corre num trilho por `left`/`top`/`inset`, e remova `translate` e `scale` em repouso (mesmo `scale: 1`): em 125% e 150%, o navegador arredonda o elemento transformado separadamente do trilho, e a lente pode ficar até 1 px fora. Em união, o envelope óptico acompanha os membros e a elasticidade permitida.

## Receitas

Cada host abaixo recebe o mesmo mountGlass. Para reduzir o custo dos exemplos, o HTML da galeria reúne receitas sem bundler. Interação nunca pertence ao motor.

| Consumidor | Host e composição |
|---|---|
| Botão | button type=button, pill. Aplique disabled e loading à ação real. |
| Botão de ícone | button com nome acessível, circle e caixa quadrada. |
| Card | article rounded ou squircle com heading próprio. |
| Badge | span pill com texto de estado. |
| Input | label/wrapper rounded em torno do input nativo, com nome explícito. |
| Searchbox | form role=search com input type=search e botão, wrapper pill. |
| Switch | label com checkbox role=switch. lip no wrapper visual; estado no input. |
| Slider | label e input type=range. Use um host circular em GlassSurface para o thumb visual. Sincronize sua posição com o valor nativo e preserve teclado, foco e área de toque. O thumb fica dentro do componente (espessura do componente = thumb, extremos alinhados à borda) e passa cerca de um terço do diâmetro além das pontas do trilho; o preenchimento é linear no trilho e chega ao fim dele no máximo. Bibliotecas com alinhamento de borda podem terminar o indicador no centro do thumb: derive o preenchimento do valor. A galeria demonstra um thumb de 28 CSS px com `--overhang` de 9 px. |
| Dropdown | select dentro de wrapper rounded, ou button popovertarget e popover com links. |
| Popover | região popover ativada por botão nativo. Preserve light-dismiss e ordem de foco. |
| Tooltip | wrapper rounded com role=tooltip, mostra ao focar/hover. Ligue o gatilho por aria-describedby; Escape fecha. |
| Modal | dialog nativo com título e botão de fechar. Escureça o ::backdrop ou o overlay da biblioteca, sem `backdrop-filter` de tela cheia: esse blur sob o vidro dobra o custo de cada quadro da animação, entra de uma vez e faz o frost refratar uma página já borrada (aparência opaca). |
| Navbar | nav com links e nome acessível. |
| Sidebar | aside + nav interno, largura responsiva. |
| Dock | nav ou lista de ações com botões nativos. |
| Toolbar | grupo nomeado de controles. Use role=toolbar só se implementar teclado esperado. |
| Painel | section com título, material frost quando a densidade de texto for maior. |
| Superfície flutuante | host decorativo position:fixed ou popover de ação. Separe sombra, interação e semântica. |
| Lente de aumento | material lens no host geométrico, atrás de uma legenda separada. |
| Forma personalizada | geometry {type:'path', d, fillRule:'evenodd'}. A máscara pertence ao decorador; reserve conteúdo onde tenha contraste e visibilidade. |
| Dimensões dinâmicas | host em layout fluido ou redimensionável, observado pelo primitivo. |

A lente na galeria passa a posição pelo layout do host. Não anime d/radius/width a cada frame sem medir custo. Para mover o vidro sem mudança de forma, mova o host inteiro e confira o espaço de coordenadas e a região de captura. Para simular blur progressivo do painel do artigo, componha um único backend central de duas camadas, com máscara de opacidade graduada sobre o resultado desfocado. Mantenha o conteúdo em outra camada. Valide o Backdrop Root e contraste, pois máscaras ou opacidade em ancestrais podem mudar a captura.

## Receitas completas, cores, movimento e cena

- assets/vanilla/components.html: os 27 componentes (botão, icon button, card, panel, sliders horizontal e vertical, switch, tabs, segmented control, navbar, sidebar, toolbar, menubar, dropdown, popover, tooltip, modal, toast, dock, input, searchbox, badge, lente, arrastável, morphing, fusão, forma personalizada), cada um com semântica e teclado, montado em uma linha. Use como modelo de composição.
- Cor por token: `mountGlass(host, { color: 'primary' })`, ver [Cores](cores.md).
- Movimento e componentes: [Movimento e componentes](movimento-componentes.md).
- Vidro sobre imagem, canvas ou vídeo, inclusive WebKit: `mountGlass(host, { scene: elemento })`, ver [Backends](backends.md).
- Ajuste visual e exportação de configuração: [Playground](playground.md).

~~~js
import { configureGlass, mountGlass } from './glass/liquid-glass.mjs';
import { glassTabs } from './glass/components.mjs';
configureGlass({ backdropVerified: alvoValidadoPorPixels }); // um ponto central
glassTabs(document.querySelector('[role=tablist]'), { color: 'primary', onChange: mostrarPainel });
~~~

## Galeria

Abra assets/vanilla/index.html via HTTP. Compare vidro óptico e fallback, altere o fundo, luz, largura e ganho. O inspetor exibe mapas PNG, estado do elemento, dimensões, material, custo da primeira geração e contadores do cache. A prévia óptica é explicitamente um teste no navegador aberto. Linhas contrastantes tornam a refração fácil de distinguir.


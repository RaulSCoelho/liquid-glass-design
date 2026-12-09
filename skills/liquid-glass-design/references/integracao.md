# Integração

## HTML mínimo

Copie liquid-glass.css, liquid-glass.mjs, optics.mjs, geometry.mjs, maps.mjs, resources.mjs **e webgl.mjs** do diretório assets/vanilla (webgl.mjs só é baixado por import() quando uma superfície usa a GPU, mas precisa existir ao lado). Opcionais: motion.mjs para movimento e components.mjs + components.css para os comportamentos de referência. Sirva por HTTP (por exemplo, node scripts/serve.mjs). Preserve maps.mjs como ponto de entrada de Worker no bundler. O modo blur fica disponível sem confirmar capacidade óptica. Para o modo completo passe a capacidade verificada em um ponto central depois de validar pixels no alvo.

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

Em apps, disponibilize uma função única que injete a configuração de backend em mountGlass e devolva o controlador. Cada consumidor escolhe só forma/material e fornece conteúdo. Em React, use ref + efeito com cleanup, em Vue onMounted/onBeforeUnmount e em Svelte uma action ou onMount com teardown. Atualize com update; remonte apenas se o host mudar. Em SSR, importe com o bundle e monte no cliente depois que o host estiver conectado. Renderize o conteúdo e sua cor de base no HTML/CSS antes da hidratação. Em Web Components, teste resolução dos fragmentos dentro do shadow root no navegador alvo.

Para um protótipo local de refração, reaproveite a opção de prévia da galeria ou configure backdropVerified no ponto de entrada do protótipo depois de checar o Chromium alvo com o runner. Deixe o fallback disponível para comparar os dois modos. O snippet mínimo acima prioriza a montagem segura em navegadores desconhecidos.

Controles, listas e painéis devem usar o mesmo adaptador de montagem. O motor observa o layout, pré-aquece perto da viewport, compartilha mapas e libera referências quando a superfície fica distante. Ao reciclar ou remover um host, chame destroy pelo ciclo de vida do framework. Para mover a superfície, mantenha o mesmo host e permita que o backdrop ao vivo acompanhe a posição. Use onRender e inspect para medir a galeria, sem copiar a inspeção para cada componente.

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
| Slider | label e input type=range. Use um host circular em GlassSurface para o thumb visual. Sincronize sua posição com o valor nativo e preserve teclado, foco e área de toque. A galeria demonstra um thumb de 24 CSS px. |
| Dropdown | select dentro de wrapper rounded, ou button popovertarget e popover com links. |
| Popover | região popover ativada por botão nativo. Preserve light-dismiss e ordem de foco. |
| Tooltip | wrapper rounded com role=tooltip, mostra ao focar/hover. Ligue o gatilho por aria-describedby; Escape fecha. |
| Modal | dialog nativo com título e botão de fechar. Escureça ou separe o ::backdrop no app. |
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


# Arquitetura e contrato público

| Camada | Responsabilidade | Implementação |
|---|---|---|
| Material e óptica | Perfis, limites, inclinação, Snell, interpolação e codificação | optics.mjs |
| Geometria | Forma, fill rule e distância euclidiana na grade física | geometry.mjs |
| Mapas | Rasterizar a forma, resolver gradientes, combinar lente/bisel, gerar dois PNGs | maps.mjs |
| Primitivo | Observação, agendamento de atualizações, SVG e ciclo de vida | liquid-glass.mjs |
| Recursos | Deduplicação, prioridades, workers, PNGs, decodificação, LRU e referências | resources.mjs |
| Apresentação | Tokens, cores, foco, camadas, seleção de visual por modo e preferências | liquid-glass.css |
| GPU (lazy) | Contexto WebGL2 compartilhado, SDF e tabela óptica no shader, perda/restauração | webgl.mjs (carregado por import() só quando usado) |
| Movimento (opcional) | rAF compartilhado, molas exatas, stretch, press | motion.mjs |
| Comportamentos (opcional) | Botão, tabs + Hover Echo, switch, slider, arrastável, grupo de fusão, morph | components.mjs + components.css |
| Consumidores | Layout, semântica, conteúdo, estados e controles | Integração, receitas e galeria |
| Ferramenta (fora do runtime) | Playground/editor, exportação JSON | playground/ |

## API

~~~ts
type MaterialName = 'clear' | 'frost' | 'lip' | 'lens';
type Profile = 'circle' | 'squircle' | 'concave' | 'lip';
type Geometry = 'rect' | 'circle' | 'ellipse' | 'pill' | 'squircle' | 'rounded'
  | { type: 'rounded'; radius?: number | [number,number,number,number] }
  | { type: 'path'; d: string; fillRule?: 'nonzero' | 'evenodd' }
  | { type: 'union'; smoothness?: number; shapes: { x: number; y: number; width: number; height: number; radius?: number }[] };
type Options = {
  material?: MaterialName | {
    preset?: MaterialName; profile?: Profile;
    index?: number; relief?: number; thickness?: number; bezel?: number;
    refraction?: number; zoom?: number; specular?: number; lightAngle?: number;
    saturation?: number; blur?: number; tintOpacity?: number;
    dispersion?: number; fresnel?: number; brightness?: number; contrast?: number; // opcionais, neutros por padrão
  };
  geometry?: Geometry;
  color?: string; tint?: number; transmit?: number; ink?: 'auto' | string;      // ver cores.md
  elastic?: boolean;            // nine-slice exato: tamanho muda sem gerar mapas
  dynamic?: boolean;            // geometria contínua: streaming com rascunho e convergência
  scene?: Element | { source: Element };  // fonte de pixels conhecida (img, canvas, video, CSS)
  backend?: 'svg' | 'webgl';    // preferência; a seleção continua central (backends.md)
  live?: boolean;               // GPU: redesenho por frame da fonte (padrão true)
  progressive?: { direction?: string; blur?: number; start?: number; end?: number };
  quality?: 'low' | 'standard' | 'high';
  mode?: 'auto' | 'blur' | 'solid';
  backdropVerified?: boolean;
  onRender?: () => void;
};
~~~

Também exportados: configureGlass(defaults) para padrões de toda a aplicação (por exemplo backdropVerified), syncScenes() para realinhar cenas após mover fontes por script, resolveGlassColor(color), glassStats(), gpuStats() e materials.

mountGlass(host, options) retorna update(partial), inspect() e destroy(). inspect() inclui backend, color (com rgb) e elastic (plano nine-slice) além dos campos anteriores. update troca chaves de primeiro nível, inclusive o objeto material por inteiro quando fornecido. inspect retorna snapshots de diagnóstico, incluindo URIs de mapas com validade gerenciada pelo motor. onRender é opcional para inspeção da galeria. glassStats() descreve cache, fila e recursos compartilhados. Monte um controlador por host conectado e desmonte antes de descartá-lo. Configure medidas pelo layout CSS. Use host transparente, sem borda no caminho óptico, e mantenha o elemento decorativo como irmão do conteúdo. Se o host requer border/transform/máscara própria, prefira um wrapper e valide de novo por pixels. Radius usa CSS px na ordem TL/TR/BR/BL. Para o fallback sem JS, defina um estilo de base no app. A implementação usa APIs de navegadores modernos e o nível opaco continua adequado ao SSR.

| Campo | Padrão clear | Limites / uso |
|---|---:|---|
| profile | squircle | Quatro perfis. Descreve a seção, independente da forma. |
| index | 1,5 | 1–2,5, sem unidades. |
| relief | 10 | 0–48 CSS px, altura de relevo. |
| thickness | 22 | 0–64 CSS px, percurso vertical efetivo. |
| bezel | 18 | 1–96 CSS px e limitado pela caixa. |
| refraction | 1 | 0–2, ganho do campo total. |
| zoom | 1 | 0,5–1,5: acima de 1 amplia a cena; abaixo de 1 mostra um campo mais largo (bola de vidro). |
| specular | 0,5 | 0–1, opacidade do reflexo. |
| lightAngle | −65° | Normalizado módulo 360, sentido horário a partir de +x. |
| saturation | 1,22 | 0–3, multiplica a saturação do backdrop. |
| blur | 0,7 | 0–24 CSS px, desvio padrão do SVG. |
| tintOpacity | 0,14 | 0–1, composição sobre a óptica. |
| dispersion | 0 | 0–1. Separa R/G/B com ganhos `1 ± 0,25·dispersion` (três warps + recomposição screen). Custo só quando > 0; não gera mapas. |
| fresnel | 0 | 0–1. Reforço do reflexo na borda `0,9·(1−u)²`; entra na chave do mapa especular. |
| brightness | 1 | 0,5–1,5. Transferência linear após a saturação; não gera mapas. |
| contrast | 1 | 0,5–1,5. Idem, em torno de 0,5. |

Com todos os opcionais neutros, o filtro gerado é idêntico ao da versão anterior (validado por pixels: 23/24 capturas idênticas e a restante igual a uma execução do baseline, ver desempenho.md). Magnificação é `zoom`. Blur progressivo é a opção `progressive` (uma camada de backdrop-filter com máscara graduada, sem mapas).

A fonte de verdade dos valores é optics.mjs. Valores numéricos não finitos voltam ao perfil, valores finitos fora da faixa são limitados, perfis desconhecidos voltam ao padrão. Geometria inválida degrada visualmente e aparece no diagnóstico quando detectada; a referência atribui ao consumidor a validação sintática e o enquadramento de paths importados. Um path aceito pelo navegador pode ser parcialmente truncado ou desaparecer quando subamostrado. Valide o SVG no pipeline da aplicação quando receber arquivos externos.

## Backends e camadas

- Óptico live: captura do backdrop → blur → saturação → feDisplacementMap → recorte antialiasado → tint e reflexo → conteúdo DOM. Use border-radius quando ele coincide com a geometria e clipPath vetorial nos demais casos. O recorte é aplicado ao decorador. Clips equivalentes compartilham defs na mesma raiz. Filtros compartilham defs quando URL, dimensões, escala, blur e saturação coincidem. Atualize um filtro no lugar apenas quando seu único consumidor o possui. Os mapas e primitivas usam userSpaceOnUse, com padding interno para blur e deslocamento. Só a captura do compositor fornece os pixels da cena. Se houver amostragem fora da captura, use redução de ganho ou um backend de cena controlada com folga real.
- Cena controlada (implementada): `scene` aponta para a fonte de pixels; SVG Scene para imagens/CSS estáticos, WebGL2 para mídia viva e geometria contínua. Política, limites e medições em [Backends](backends.md). Não captura DOM arbitrário.
- Fallback: blur CSS com fundo mais denso quando disponível; superfície sólida quando blur não está disponível, foi pedido ou há transparência reduzida/cores forçadas. A falha de geração ou decode volta para fallback. A seleção é centralizada. CSS.supports verifica o parser. Um flag de implantação com resultado de comparação por pixels, ou um ambiente Chromium fixado e testado, autoriza o modo óptico. Em ambiente aberto sem evidência, mantenha auto em fallback. O algoritmo de Backdrop Root restringe a região de captura em ancestrais com opacidade, mask, filtro e certas outras propriedades. Teste a árvore real, inclusive portais, nested glass, transformações e diferenças entre browsers. [Filter Effects Level 2](https://drafts.csswg.org/filter-effects-2/#BackdropFilterProperty)

O Worker carrega o módulo maps.mjs da mesma origem. CSP pode bloquear worker-src, img-src blob: e data:, ou estilos inline. O motor usa Canvas cooperativo se o Worker falhar, e tenta data URL se o decode de blob falhar. Teste com a política real, pois validação de imagens JavaScript e filtros SVG pode variar. CSP, Shadow DOM, documentos com base href e SVG externo precisam de teste de resolução dos fragmentos. Se necessário, adapte a origem das imagens ou a estratégia de estilos num ponto central. Não rasterize sites nem copie mídia protegida para contornar a falta de pixels de fundo.

## Custo, acessibilidade e aparência

O campo geométrico depende da versão do algoritmo, medidas CSS, grade efetiva, contorno e fill rule. Chaves de mapas acrescentam perfil, relevo e bezel efetivo. Só RG depende de índice, espessura e zoom. Só especular depende do ângulo de luz. Ganho, opacidade especular, tint, blur e saturação só alteram a composição. DPR e qualidade produzem nova chave quando a grade muda. Tabelas e campos raster podem ser reutilizados no Worker. A geração conjunta compartilha gradiente e normal por texel. A geração parcial pula mapas válidos. Um centro comprovadamente neutro pode pular amostras em retângulos arredondados sem ampliação.

O LRU mantém até 256 recursos e 16 MiB estimados para o conjunto reutilizável. A estimativa soma PNG e 4 bytes por texel decodificado. Recursos ativos ficam fixados até perderem todos os consumidores. Só eles podem levar o total temporariamente acima do limite. A fila adia pré-aquecimento na pressão de recursos ativos. O motor revoga Blob URLs ao remover um recurso sem consumidores. Buffers do compositor/GPU ficam fora da estimativa. Cada Worker limita o cache de campo raster a 4 MiB. O cache de tabelas mantém até 32 perfis e 8 combinações de índice/espessura por perfil.

ResizeObserver reduz eventos a uma medida local e espera 48 ms após a última mudança. Um conjunto de observadores e listeners compartilhados controla DPR, preferências, viewport e visibilidade da página. Pré-aqueça até 192 px da viewport e dê prioridade às superfícies visíveis. Fora desse alcance ou em página oculta, libere filtros e referências ativas. Alterações de dimensões usam fallback até obter mapa alinhado. Alterações ópticas de mesma geometria mantêm o filtro anterior até a troca de recursos. O conteúdo DOM segue disponível.

A fila deduplica pedidos por recurso e limita a geração a um ou dois Workers conforme capacidade observada pelas APIs da plataforma. Descarte pedidos sem consumidores e não instale respostas antigas. Um trabalho em execução pode terminar e ter o resultado descartado dentro do limite de concorrência. OffscreenCanvas codifica PNG de forma assíncrona e envia Blob sem conversão em Base64 no caminho normal. Limite decodes concomitantes. Sem Worker, use Canvas.toBlob, teto de 80 mil texels e checkpoints cooperativos. A desmontagem da última superfície encerra workers e observadores. O LRU pode manter recursos reutilizáveis.

Em low/standard/high, a base segue em 2/2,25/3 amostras por CSS px, com orçamento de 80/160/230 mil texels. Uma caixa com lado menor de até 48 px tem alvo mínimo de 2,5×. Considere também 1,35×DPR, oito texels ao longo do bisel e cinco texels no menor raio positivo de canto. Use o maior alvo, limitado a 3×, 1600 por eixo e orçamento total. Pressão de memória afeta pré-aquecimento e descarte, preservando a grade dos mapas ativos. Detalhes arbitrários menores que a grade continuam limitados pela rasterização e exigem inspeção. Para fundos em movimento, mantenha backdrop ao vivo e evite promover camadas ou forçar aceleração sem medir GPU, pintura e composição no contexto real. [HTML Canvas e OffscreenCanvas](https://html.spec.whatwg.org/multipage/canvas.html#the-offscreencanvas-interface) · [Intersection Observer](https://www.w3.org/TR/intersection-observer/) · [File API](https://w3c.github.io/FileAPI/#url)

Tokens CSS centralizam tint, sólido, texto e foco em claro/escuro. Teste fundos claros, escuros, planos e de alto contraste. Em fundo sólido o reflexo fica visível e a refração pode ter poucos indícios perceptíveis. Use tinta mais densa, fundo de texto independente ou o modo sólido em conteúdo crítico. Evite vidro sobre vidro em áreas extensas, pois o topo pode refratar um resultado já composto. Verifique relação WCAG 4,5:1 para texto comum e 3:1 para texto grande e indicadores de interface aplicáveis. Preferências de transparência e cores forçadas têm prioridade sobre o perfil visual. Nenhuma animação é exigida; em apps com animação, reduza movimento quando solicitado. Preserve teclado, labels e foco, e teste estados hover, focado, desativado e carregando. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)


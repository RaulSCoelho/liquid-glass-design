---
name: liquid-glass-design
description: Implement, extend, or review refractive Liquid Glass for web UI using one shared glass surface with optical displacement, directional rim lighting, semantic glass colors, spring motion, tabs/segmented controls with a hover echo, morphing and fusion, and SVG or WebGL scene backends. Use for Apple-inspired Liquid Glass, CSS/SVG glass lenses, refractive or colored glass controls, glass over images/video/canvas, or custom glass shapes. Ordinary blur-only glassmorphism is outside this workflow.
license: MIT
metadata:
  author: Raul Semicek Coelho
  version: "1.0.0"
---

# Liquid Glass para web

## Contrato obrigatório

- Antes de editar, procure tokens, superfícies, refração SVG e efeitos de backdrop existentes. Escolha, reutilize ou estabeleça **um único primitivo universal** (por exemplo, GlassSurface), com um único motor, conjunto de materiais e política de fallback. Faça isso já no primeiro botão. Em projetos fragmentados, conecte o trabalho autorizado ao primitivo escolhido e delimite a migração restante.
- Separe material (óptica e apresentação), cor (composição), geometria (contorno, dimensões, distância e direção local) e componente (semântica, conteúdo, estado e interação). Novas formas só acrescentam um adaptador de geometria. Novos materiais e novas cores só acrescentam configuração ou tokens. Mantenha a API pública estável e siga as convenções do repositório.
- No modo completo, distorça **o fundo** com um campo de amostragem derivado de Snell e do contorno real. Pinte um reflexo direcional derivado da normal local. Mantenha texto, mídia do componente, ícones, foco e controles em camada independente e nítida. Nunca aplique o filtro óptico ao host que contém o conteúdo.
- Gere mapas para as dimensões medidas. Use CSS px no modelo e converta separadamente a resolução da rasterização. Use a inversão de amostragem do SVG e quantize com escala correta. Nunca reutilize mapas estáticos desalinhados, deforme o mapa de outra geometria, duplique filtros por componente ou use blur como substituto para refração no modo completo. Exceção exata: o nine-slice elástico (`elastic`) de retângulos arredondados, cuja óptica é invariante ao longo das bordas retas.
- Antialiasing é obrigatório no primitivo. Dê preferência à distância e à normal analíticas sempre que houver uma solução exata utilizável, inclusive para círculos, cápsulas, retângulos com raios por canto e uniões suaves. Em contornos arbitrários, use cobertura subpixel, campo de distância supersamplado e derivadas filtradas no espaço geométrico. Trabalhe com 2×–3× amostras por CSS px quando o orçamento permitir, adaptando ao DPR e priorizando controles pequenos. Controle grade, cache e processamento no motor.
- Use o mesmo contorno para amostragem e recorte antialiasado (em uniões, a máscara de cobertura do mesmo campo). Preserve normais contínuas nas curvas suaves, regularize degenerações e estenda o campo um pouco além do recorte. Derive o reflexo dessas normais. Preserve a nitidez da cena e do conteúdo, sem aumentar o blur para ocultar serrilhado.
- Comece no fallback compartilhado. Promova o modo SVG no backdrop apenas em ambientes validados com **pixels reais** no contexto de uso (`configureGlass({ backdropVerified })` num ponto central); CSS.supports e estilo computado verificam sintaxe. Para pixels de fonte conhecida (imagem, canvas, vídeo), passe `scene` e deixe o motor escolher SVG Scene ou WebGL2. Nunca rasterize o DOM. Registre qual modo foi demonstrado.
- **Cor** é token, não material: `color: 'primary'` (ou qualquer token/cor CSS), `tint`, `transmit`, `ink: 'auto'`. Trocar cor ou tema não gera mapas. Nunca tinja com blend mode nem copie o material para obter outra cor.
- **Movimento** passa por um único rAF compartilhado com molas exatas e independentes de frame rate (motion.mjs); nada de rAF por componente. Tamanho animado usa `elastic`; forma contínua usa `dynamic` ou grupo de fusão; respeite movimento reduzido.
- **Tabs e segmented controls** têm dois estados: indicador ativo (vidro refrativo, só move na seleção) e Hover Echo (projeção não refrativa que nunca seleciona; sem hover em toque; teclado e RTL preservados).
- Preserve semântica nativa, teclado, foco visível, contraste sobre o fundo efetivo e preferências de movimento/transparência. Garanta fallback opaco para transparência reduzida e cores forçadas. Limite mapa/cache, faça resize em lote e desmonte observadores, defs, contextos e animações com o componente.
- O primitivo gerencia visibilidade, pré-aquecimento perto da viewport, cancelamento de pedidos obsoletos, fila de workers e memória. Compartilhe recursos equivalentes por chave de dependências. Luz só regenera o reflexo. Ganho, opacidade especular, tint, cor, blur, saturação, brilho, contraste e dispersão só alteram a composição. Recursos não usados não criam DOM, filtros nem trabalho; a GPU é carregada sob demanda.
- Use as mesmas cenas nas comparações de desempenho e qualidade. Capture pixels reais, mantenha o blur e o orçamento óptico constantes e separe CPU, codificação, decodificação, latência e composição. Trate rAF como cadência dos callbacks. Reporte FPS apresentado e taxa de quadros descartados apenas com instrumentação apropriada.
- Não replique a lógica, parâmetros ou fallback do material em consumidores. Evite números ópticos arbitrários, filtros independentes, implementações descartáveis e alegações de suporte ou validação sem evidência. Mantenha limitações, performance e acessibilidade explícitas. O playground é ferramenta de desenvolvimento: não o importe no produto nem exija abri-lo quando os padrões bastam.

## Fluxo de implementação

1. Identifique a stack e o caminho de composição normal. Em HTML sem infraestrutura, copie de [assets/vanilla](assets/vanilla/) **liquid-glass.css e os módulos liquid-glass, optics, geometry, maps, resources e webgl (.mjs)**; acrescente motion.mjs e components.mjs/.css só se usar movimento ou os comportamentos prontos. Use o consumo mínimo em [Integração](references/integracao.md). Galeria, receitas e playground são dispensáveis no produto.
2. Monte o primitivo no host semântico via mountGlass(host, options), ou um comportamento de components.mjs que o usa. Para elementos vazios como input, aplique no wrapper. Se o host já existir, preserve a assinatura e troque a implementação interna. Use material nomeado, cor por token e forma declarativa. Componentes novos seguem as receitas de [assets/vanilla/components.html](assets/vanilla/components.html).
3. Valide o fallback e faça uma prévia local do modo óptico quando o pedido exigir uma demonstração de refração. Sobre listras contrastantes, compare o ganho 0 e o ganho normal com tint, blur e iluminação constantes. Verifique o bisel, o recorte e a nitidez de texto e foco. Promova o backend no ponto central da aplicação após a comparação. Use os runners em scripts/ para validar no navegador local.
4. Valide o primeiro caso e uma segunda superfície de outra geometria consumindo o mesmo motor. Inspecione card curvo e controle pequeno em pelo menos dois DPRs e larguras de viewport. Compare modo óptico e fallback e confira a nitidez de texto e foco. Para revisão, use os cenários e critérios em [Validação](references/validacao.md). Registre navegador, tamanhos dos mapas, DPRs, modos, resultados e lacunas.

## Referências sob demanda

- [Óptica e geometria](references/optica-geometria.md) para derivação, adaptação de formas, mapas, reflexo e lente.
- [Arquitetura e parâmetros](references/arquitetura.md) para API completa, pipelines, tokens, cache, CSP, temas e compatibilidade.
- [Cores](references/cores.md) para tokens semânticos, tint, transmissão, tinta automática e temas.
- [Movimento e componentes](references/movimento-componentes.md) para molas, stretch, tabs com Hover Echo, switch, slider, arrastável, elástico, morphing e fusão.
- [Backends](references/backends.md) para SVG Backdrop, SVG Scene, WebGL2, a decisão sobre WebGPU e a política de seleção.
- [Integração](references/integracao.md) para HTML mínimo, frameworks, receitas e galeria.
- [Playground](references/playground.md) para o editor visual e o formato JSON exportado.
- [Validação e rastreabilidade](references/validacao.md) para testes, diagnóstico e limites da validação.
- [Benchmarks e resultados](references/desempenho.md) para reproduzir medições, comparações e peso.
- [Origem e licenças](references/licencas.md) para referências externas, assets e dependências.

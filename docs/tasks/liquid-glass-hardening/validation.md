# Validação e gates — LGD-HARDENING-01

Aplicar após cada etapa afetada e integralmente ao final. Esta matriz complementa `docs/quality.md` e `skills/liquid-glass-design/references/validacao.md`, não substitui seus testes existentes. Nenhuma caixa está aprovada na proposta. Registre SHA/working tree, comandos reais, versões, dispositivo/browser, modo, resultado, evidências e limitações; não inventar dados. A revisão de código sozinha não comprova rendering.

## V0 — ferramentas, baseline e isolamento

- [ ] Registrar HEAD, alterações locais, Node/pnpm, dependências e navegadores reais. Usar Node 24 para reproduzir o ambiente de CI do website. Consultar o [preflight local de 11/12/2026](../../setup.md#local-browser-preflight-2026-12-11) e as [instruções de ativação](../../onboarding.md#optional-browser-tools) do Playwright externo via `LG_PLAYWRIGHT`. Na execução, confirmar o ambiente dos runners, o preflight de `next-dev-loop` (Next, Turbopack, CLI e endpoints), a descoberta e o uso real das skills. Uma ferramenta equivalente pode executar o mesmo teste.
- [ ] Registrar comandos e resultados da baseline. Se o acoplamento atual impedir um check sem `skills/`, guardar a falha como evidência de baseline e exigir sucesso no candidato. Em diretório temporário, instalar e servir apenas os arquivos da skill candidata e rodar suas suites sem o site. Identificar o checkout ou pacote pelo commit e diff, ou por manifesto e digest, incluindo conteúdo da instalação. Em checkout temporário sem `skills/`, desenvolver, rodar `pnpm check` e navegar no export do website. Conferir os destinos do playground no dev, no export independente e na distribuição Pages conforme [B1](README.md#b1--fronteiras-arquitetura-e-contratos).
- [ ] Inspecionar imports estáticos/dinâmicos, CSS, alias, configuração, scripts, assets e build output; ausência de referências de execução da skill no website e vice-versa. Adicionar guard automatizado de fronteira; não permitir import indireto, symlink ou cópia de motor para o site. Runners e fixtures independentes; comparar comportamento por contrato e resultados.
- [ ] Inventário completo de componentes/ocorrências, registry shadcn consultado (candidato, partes, justificativa), organização primitives/composites, APIs, variantes CVA, Tailwind, tokens e CSS excepcional, dono do estado, integração e lifecycle. Reauditar ao final. Incluir arquivos de shell, todas as páginas Docs e playground; não apenas galeria.

## V1 — comandos e CI da skill (a partir da raiz da skill)

```sh
node --test scripts/optics.test.mjs scripts/features.test.mjs
node scripts/browser-check.mjs <caminho-do-chromium>
node scripts/feature-check.mjs
node scripts/gpu-check.mjs
node scripts/pages-check.mjs
node scripts/lifecycle-check.mjs
```

Os argumentos opcionais, ambiente Playwright/Chromium, relatórios e runners de benchmark (`benchmark.mjs`, `summarize-bench.mjs`, `bundle-size.mjs` e outros) devem ser conferidos nos scripts e em `references/{validacao,desempenho}.md` atuais antes da execução. Os comandos acima são a baseline conhecida, não presumem browsers/deps instalados. Usar Node compatível, configurar browsers de teste sem adicionar dependências runtime à skill, não usar download ou deploy sem autorização quando implicar custo/serviço externo. Registrar argumentos e código de saída reais. Rodar todos os testes adicionados para os IDs.

- [ ] Testes unitários: física Snell, derivadas, quantização, normal/EDT, contorno/antialiasing, materiais e tokens, cache/chaves, molas/stretch e limites; adicionar casos negativos e regressões.
- [ ] Runners de navegador/feature/GPU/pages: pixels, backend, paridade, fusão, geometria, fallback, contexto perdido/restaurado, worker/CSP, lifecycle e teardown, controles e galeria, import/export e stress do playground.
- [ ] Executar Chromium, Firefox e WebKit para os modos suportados e o fallback. Os runners históricos não cobrem toda essa combinação e podem registrar navegador ausente com exit 0. Completar os testes necessários e inspecionar os resultados por browser e caso, inclusive skips. Safari físico macOS/iOS e mobile real seguem a regra de disponibilidade de V3/V6. Validar a instalação/discovery do pacote candidato em ambiente isolado por trilha local ou CI sem publicação. Discovery remoto ou reindexação não substitui essa evidência.
- [ ] Executar os três ensaios independentes de B2. Para cada stack, registrar insumos, dependências, reuso de APIs e componentes, estilos, lifecycle, testes, pixels/fallback em browser, limitações e evidência de contexto limpo. Um legado na mesma stack pode complementar os três ensaios.

## V2 — comandos e CI do website (raiz do repo)

```sh
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm lint:typed
pnpm lint:rules
pnpm test
pnpm check
PAGES_BASE_PATH= pnpm build && PAGES_BASE_PATH= node scripts/verify-export.mjs out
PAGES_BASE_PATH=/liquid-glass-design pnpm build && PAGES_BASE_PATH=/liquid-glass-design node scripts/verify-export.mjs out
pnpm audit --prod
pnpm audit
```

Em PowerShell, definir `$env:PAGES_BASE_PATH` antes de cada par build/verificação e limpar ou restaurar a variável depois. Servir e testar cada resultado antes de recompilar se o mesmo `out/` for reutilizado. Use saída limpa e só valide o artefato gerado por um build bem-sucedido. O par com base vazia valida a raiz. O par com base Pages valida o prefixo real. Após a separação em B1, testar também a montagem Pages com o artefato B2, digest conferido, e o mesmo base path usado no build. Usar validação local ou CI sem etapa de publicação para aceitar o candidato. O workflow atual de Pages inclui deploy. Registrar as suites E2E, smoke com servidor estático e auditorias de dependências. Resolver riscos relevantes e documentar a disposição dos demais.

- [ ] Next.js static export: no servidor estático, abrir e recarregar rotas diretamente. Verificar 404, rotas internas, links nos três modos de B1, assets, imagens, chunks e workers, sem 404 ou erros de hidratação. Em Pages montado, abrir a URL direta do playground Vanilla, exercitar o grafo transitivo e confirmar a opção Photo com resposta bem-sucedida, imagem decodificada e modo/fallback esperado. O verificador estrutural complementa o smoke de rede e referências dinâmicas. O cliente funciona sem credenciais ou APIs de servidor em runtime. ARCH-07/16 e BUG-26.
- [ ] `LazyMotion strict` + `m` em todo Motion React, menor feature bundle; build stats por rota, gzip/transfer inicial e chunks diferidos antes/depois com mesmas condições. Verificar ausência de full motion em source e bundle (incluindo dependências/entradas acidentais), sem prometer exatamente 5 KB no aplicativo. Avaliar drag/layout features, cold interaction, no-JS e reduzido.
- [ ] Dnd-kit: registrar por gesto a comparação de B1/B4, incluindo versão e maturidade da API React atual e legada, compatibilidade, sensores, colisão, acessibilidade, custo e comportamento. Justificar o dono e a decisão de adotar ou manter alternativa. Repetir regressões após cada mudança.

## V3 — matriz funcional e visual

Executar nos dois projetos conforme o comportamento de cada um. B0 mapeia cada BUG/ARCH e contexto crítico a cenários concretos. B1 registra antes de implementar o projeto, rota/receita, browser, viewport/DPR, input, tema, modo esperado, métrica ou invariante, limiar, evidência exigida e responsável. Revisar essa matriz com a implementação e acrescentar cenários para riscos novos. Usar as disposições de V6 para cada cenário.

Cobertura obrigatória mínima:

1. Inventariar todas as rotas, componentes, exemplos e receitas dos dois projetos. Em Chromium, passar por todos em desktop e mobile emulado, nos temas claro e escuro, com smoke do shell, Docs, navegação, menu mobile e cada playground. Incluir tablet, landscape e resize para shell, navegação, inputs, overlays, demos e playgrounds que mudam nesses layouts.
2. Em Chromium, Firefox e WebKit, executar os fluxos críticos de cada família aplicável (incluindo BUG-01–08), ambos os playgrounds, carregamento inicial e falha/fallback em contexto real. Cobrir pelo menos desktop e mobile emulado nas famílias sensíveis a viewport ou toque. Registrar as combinações efetivamente testadas. Quando o contexto suportar um caminho óptico, prová-lo por pixels. Quando não suportar, provar o fallback e registrar a evidência da limitação. Exercitar fontes controladas onde previstas.
3. Por família, cobrir os inputs e estados aplicáveis abaixo. Usar eventos reais do browser com temporização e captura para press, drag, release-click e foco. Cobrir mouse, toque, teclado, RTL e DPR conforme a tabela. Vincular pelo menos uma regressão determinística ou evidência diagnóstica a cada ID, com ambiente e casos de borda. Executar os casos de carga fria/aquecida, rede/CPU e falha nos fluxos sensíveis a recursos e movimento.

Safari físico, dispositivos Android/iOS, leitor de tela e 120 Hz são complementos condicionados à disponibilidade. Registrar as lacunas e limitar alegações de suporte quando indisponíveis. Emulação e WebKit automatizado cumprem a cobertura automatizada definida acima.

| Dimensão | Cobertura mínima proposta |
|---|---|
| Browser | Chromium/Blink, Firefox/Gecko, WebKit Playwright; Safari físico e iOS/Android reais quando disponíveis; registrar versões e suporte óptico comprovado por contexto. |
| Viewport | Desktop 1440×900 e 1920×1080, tablet 768×1024, mobile 360×800 e 390×844, breakpoint de navegação e viewport estreita; landscape e resize. Ajustar à disponibilidade sem omitir justificativa. |
| DPR/zoom | DPR 1 e 2 em todas as famílias críticas; 1,5 e 3 para pequenos controles/antialiasing; zoom do navegador e texto ampliado. |
| Tema | Claro, escuro, sistema e troca em runtime (incluindo escopo local de placa). Contraste em fundo sólido, claro/escuro, imagem e padrão de alto contraste. |
| Acessibilidade | Teclado completo, foco visível, semântica/ARIA, leitor de tela quando disponível, contraste WCAG aplicável, reduced motion, reduced transparency, forced colors, disabled, touch/RTL, zoom e hit target. Não afirmar auditoria WCAG completa sem escopo e prova. |
| Backends | Backdrop DOM ao vivo validado; SVG Scene e WebGL2 para fontes controladas; blur e solid; força indisponibilidade, contexto perdido, fonte inválida, CSP e falha de recurso. |
| Carga | Cold/warm cache, CPU/rede limitadas (registrar preset), hidratação, scroll/resize, navegação, primeiro gesto, mudança de tema, 1/20/60/100 superfícies conforme runners. |
| Eventos | Mouse, touch, keyboard, pointercancel, lostpointercapture, blur, multi-touch, unmount durante gesto/async, repetição e interação rápida, scroll e resize simultâneos. |

### Casos obrigatórios por família

- [ ] Shell/Home: marca/links/indicador/lente completos desde estado inicial utilizável; ausência de flash e CLS evitável; rotas, menu responsivo, tema, deep links, teclado, navegação cliente e histórico. BUG-01/02/04/13.
- [ ] Actions: cada variante de botão/link, press rápido/longo/repetido, foco, disabled, cancel e saída, texto estável e óptica durante transformação. BUG-03.
- [ ] Navigation: navbar/sitebar/family sidebar, tabs/segmented, menu, seleção externa, drag de cada origem ativa a todos os destinos válidos, segundo drag sem reload, cancel e clique comum. Cobrir scroll spy/hash/back/forward, seções curtas, teclado, toque, RTL rolável com itens de larguras diferentes, segundo ponteiro durante captura, resize e mudança de itens. Valor/ARIA/rota/painel e posição visual devem coincidir. Exercitar `follow` e fluxos síncronos separadamente. BUG-04, BUG-10–12, BUG-14–15 e BUG-22.
- [ ] Inputs: switches e sliders, extremos e intermediários, controlled/uncontrolled, disabled, ponteiro errado, multi-touch, cancel, teclado e forms. Em sliders, validar geometria e iluminação do thumb/track/range para simples e range, RTL, horizontal e vertical, com resize e transições no mesmo host. Distinguir número de elementos, thumbs visíveis, valor e ARIA. Conferir input/search e texto dinâmico sem apagar a camada óptica. BUG-05–06, BUG-09, BUG-18–19 e BUG-21.
- [ ] Surfaces: cards/rounded/pill/circle/ellipse/path, conteúdo longo, resize/elastic abaixo e acima de nine-slice, tema/tint/reflexo/zoom, foco e recorte. Checar herança de ink e tokens no escopo local de tema e manter conteúdo fora do filtro.
- [ ] Overlays: dropdown/menubar/popover/tooltip/modal/sheet/toast/select/menu mobile conforme existência, cold/warm, abrir/fechar rápido e repetido, hover/escape/click fora, portais e foco devolvido, animação em frames reais, sem flash nem overlay stale. BUG-07/17.
- [ ] Motion/shape: lente livre, draggable, morph, fusion e dock, custom path, todos os membros/bordas/overshoot e resize, troca de backend e modo reduced motion; nenhuma superfície cortada enquanto conteúdo fica visível. BUG-02/08/20.
- [ ] Playground do website: exercitar todos os controles, materiais, formas, extremos, mudança rápida, mobile, geração e cópia do JSON e snippet. Validar que cada opção emitida representa o estado aplicado e corresponde à API local. Testar a importação apenas onde existir, inclusive no Vanilla para os campos de configuração compartilhados que o export promete.
- [ ] Playground Vanilla: exercitar todos os controles, presets/fundos, comparação de backends, tema, diagnóstico e stress. Checar modo ou fallback esperado, fontes e pixels onde aplicável, com Photo também na montagem Pages. Validar reset e round-trip de toda a configuração suportada (superfície, componentes, cena e visualização). Cobrir JSON inválido, formato/versão incompatíveis, shape, valores extremos ou não finitos, erro legível e estado anterior preservado. Medir encerramento de tracks de vídeo e callbacks ao trocar fontes e desmontar. BUG-24–26 e ARCH-13.
- [ ] Docs/Performance: todas as rotas e navegação/toc, código/snippets e comandos válidos, copy, tabelas responsivas, leitura sem JS, sticky/TOC em seções finais curtas, scroll fades e fallback sem suporte, navegação mobile com safe areas e resultados com origem e data. Não reapresentar números antigos como atuais. Validar páginas de docs e não apenas exemplos glass.

## V4 — prova óptica, sincronismo e desempenho

Em B1, fixar os limites com a baseline, as metas publicadas e as condições de teste. Registrar tolerância de medição, mecanismo de captura, unidades e regra de reprovação para posição/lag, flashes, estabilidade inicial, p50/p95 e bundle inicial/diferido por rota. É falha observar frame que viole o estado aceitável de readiness, corte ou salto fora da tolerância, seleção em cancelamento, erro de foco, modo óptico sem prova ou regressão acima do limite declarado. Tratar desvios tecnicamente e revalidar com o mesmo critério. Revisar explicitamente qualquer alteração de limiar e repetir a comparação na baseline e no candidato se ela for justificada por metodologia.

- [ ] Mesma cena, ganho 0 vs normal, tint/blur/saturação/reflexo e geometria constantes; screenshots com recursos prontos e ≥2 frames para comparação estática, mudança verificável no bisel e centro estável no material sem zoom. Repetir em fundo de DOM com elemento/linha em movimento independente, não apenas imagem clonada. Prova do alvo e contexto (portal, ancestral, nested glass, DPR). Registrar modo real; CSS.supports/UA/dataset não provam pixels.
- [ ] Capturar sequências de frames, timestamps e geometria em cold start, press, drag, resize, scroll, popup e fusion. Verificar continuidade, alinhamento do centro/recorte, ausência de flashes (inclusive fallback transitório), atraso espacial/temporal e clipping. Medir deriva com referência fixa em movimento; definir tolerância numérica antes de comparar (meta de repouso ≤1 CSS px para centros, limiar por antialiasing/DPR explicitado; lag em movimento medir por frames, não inferir de screenshot). Separar limitações de compositor e bug do motor; sem esconder falhas reduzindo qualidade ou elevando blur.
- [ ] Refração e contraste: fundos planos/extremos, scene CSS/image/object-fit/position/currentSrc e pintura alterada sem resize, vídeo/canvas com contexto perdido/restaurado; mudar cor/tint sem builds ópticos; material/forma/DPR invalidam somente o necessário; fallback legível em falha e preferências.
- [ ] Medir baseline e candidato com mesmas cenas, browser, dispositivo, DPR, qualidade, número de superfícies e perfil CPU; ≥30 transições reais cold/warm conforme `references/validacao.md`; 1/20 superfícies e stress 60/100 onde suportado. Reportar primeira montagem/latência óptica, p50/p95, geração/encode/decode, composição, long tasks, cache hits, memória, recursos e bundle gzip/transfer; separar rAF cadence de FPS apresentado (não alegar FPS/drop sem instrumentação adequada). Reusar budgets existentes (p95 geração típica <16 ms, long tasks <50 ms como metas, não falsificar se não atingidas), justificar qualquer regressão e propor correção. Testar GPU em poucas/muitas superfícies sem alterar qualidade para ganhar número.
- [ ] Teardown: desmontar durante import, mapa, imagem, worker, animação e drag. Medir listeners, timers, observers, rAF, leases, defs, filtros e texturas/contextos antes/depois. Diferenciar cache reutilizável dentro do orçamento de recursos da instância. Em React Strict Mode, verificar montagens repetidas e um cleanup por setup de callback ref, inclusive como trigger Base UI (BUG-23). Para ARCH-15, controlar a ordem das conclusões, trocar backend/shape, induzir falha de instalação e desmontar antes da microtask. Assertar geração consistente, fallback utilizável, leases liberados e ausência de callbacks tardios, unhandled rejections e erros de console não explicados.

## V5 — skills de revisão, segurança e documentação

| Momento | Recurso e evidência a registrar |
|---|---|
| Antes/durante implementação HTML/CSS/JS | `modern-web-guidance` (orientação relevante e decisão aplicada); `shadcn` (consulta registry/candidato por componente); `vercel-react-best-practices` e `vercel-composition-patterns` (React/Next e composição). |
| Direção e acabamento visual | `impeccable`, leitura PRODUCT/DESIGN; crítica e comparação visual de cada família/página desktop/mobile, claro/escuro. Corrigir recomendações pertinentes e revalidar. |
| Browser e performance | `next-dev-loop` com preflight ou alternativa real; `next-bundle-optimizer` com números antes/depois, sem mudanças fora do escopo; `vercel-react-view-transitions` apenas se transições compatíveis e necessárias, sem forçá-las. |
| Revisão final de UI | `web-design-guidelines`, `modern-web-guidance` para checar soluções web, inspeção de teclado/foco/contraste/responsividade/reduced motion; registrar findings e disposição. |
| Documentação | `writing-guidelines`; atualizar instruções, refs, exemplos, API e docs públicos conforme código; `docs/setup.md` com fontes/data/medidas; smoke de contexto limpo conforme `docs/quality.md`. |
| Segurança | Revisão read-only proporcional conforme prompt/processo em `docs/quality.md`; dependências e permissões CI, import JSON, URLs/CORS/CSP, recursos e logs; redigir evidências sensíveis. |
| Independência | Revisor distinto do implementador, com contexto limpo e acesso ao SHA, diff ou digest do candidato, baseline, contratos, inventário, testes e evidências. Revisar skill, site e integração. Verificar casos críticos e resultados diretamente. |

- [ ] Registrar quais skills foram de fato descobertas e usadas, versões/fontes, achados e ações. Se a skill local estiver indisponível, usar fonte oficial equivalente para o tópico e registrar o bloqueio do recurso; não simular execução. Sem revisão independente, marcar gate correspondente bloqueado.
- [ ] Resolver achados relevantes e rodar novamente os checks afetados. Vincular o parecer ao candidato final. Se uma correção mudar código, contrato, resultado ou evidência do escopo já revisado, obter novo parecer sobre a parte afetada e registrar o vínculo com o candidato atualizado. Revalidar independência, inventário shadcn/CVA e qualidade óptica.

## V6 — relatório final e condição de encerramento

Criar `result.md` ao executar, com seções: (1) revisão/ambiente; (2) escopo e mudanças por projeto; (3) inventário por componente, registry e exceções; (4) decisões Motion/dnd-kit/backend/publicação e fontes; (5) tabela de todos os BUG/ARCH com reprodução, causa, arquivo, teste, evidência e status; (6) testes e comandos com exit codes, browsers, matriz e lacunas; (7) comparação de métricas/bundle e capturas antes/depois; (8) revisão independente e segurança, findings/resoluções; (9) docs/CI e isolamento; (10) riscos residuais/bloqueios/próximos passos; (11) conclusão `aprovado tecnicamente` ou `incompleto/bloqueado` com motivo. Guardar logs/capturas em caminho apropriado e referenciá-los (sem segredos e sem grandes arquivos desnecessários). Não escrever resultados antes de executar.

Use as disposições abaixo para cada check, cenário, BUG e ARCH.

| Resultado | Condição |
|---|---|
| Passou | Cenário executado no candidato, com métrica/invariante atingida e evidência vinculada. Um bug corrigido exige regressão passando. |
| Falhou | O comportamento divergiu, o limiar foi excedido ou ficou defeito conhecido no escopo. |
| Bloqueado | Check aplicável sem execução ou evidência suficiente. Registrar causa, efeito na cobertura e ação necessária. |
| N/A justificado | Requisito objetivamente inaplicável ou hipótese refutada, com evidência e motivo. Falta de reprodução ou ferramenta não basta. |

**Encerramento.** Todos os gates obrigatórios passam no candidato final ou são N/A com evidência. Os cenários mínimos de Chromium, Firefox e WebKit, a validação dos projetos isolados e da montagem Pages, os ensaios e a revisão independente são obrigatórios. Um gate obrigatório falho ou bloqueado mantém a tarefa aberta. Para hardware ou ferramentas explicitamente condicionados à disponibilidade em V3/V5, registrar a lacuna e a limitação de suporte. Uma exceção de escopo relevante exige decisão explícita do proprietário e permanece fora das alegações de cobertura aprovada. Nenhum bug conhecido no escopo pode ficar aberto. Após a aprovação técnica, atualizar status, índice de evidências e próxima entrega e arquivar conforme [B5](README.md#b5--auditoria-validação-integrada-e-revisão-independente). A autorização de execução não inclui push, deploy ou publicação.

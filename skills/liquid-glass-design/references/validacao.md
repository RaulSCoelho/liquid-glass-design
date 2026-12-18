# Validação, diagnóstico e rastreabilidade

## Revisão de antialiasing e desempenho

O relatório de desempenho registra a versão atual, com comparações de pixels, carga, concorrência, memória e custos de composição. Os números abaixo conservam a linha de base visual estabelecida na etapa de antialiasing. [Benchmarks e resultados](desempenho.md)

- Validador do Codex aprovado. Sete testes de núcleo cobrem Snell, derivadas, quantização, EDT anisotrópica, geometria e parâmetros, continuidade entre arco e aresta, supersampling e limites de tamanho.
- Chrome 158.0.8127.108 e Edge 158.0.4370.61 em headless Windows. DPR 1/1,5/2/3 e viewports de 880/920 CSS px. O thumb de 24 px gerou mapas de 60/60/64/72 texels por lado. Em 72 amostras igualmente espaçadas num círculo a 3 px da borda, o maior salto de alfa entre vizinhas caiu de 15,49 na referência inicial para 7,45–7,97 na atual, numa escala de 0 a 255. A amplitude total do reflexo mudou de 60,25 para 41,22–41,54, então essa métrica descreve a variação local no perfil atualizado. A galeria foi capturada com card e thumb nas quatro densidades.
- Nos dois navegadores, mudar só o ganho alterou 448 pixels no bisel amostrado e zero na região central, com alfa zero no centro da cavidade no reflexo. Passaram foco por Tab, slider por seta, resize, ganho sem nova geração, fallback blur, transparência reduzida, desmontagem e Canvas com worker-src bloqueado por CSP. O lote passou com 24 IDs únicos e cache limitado a 24 entradas e 4 MiB.
- Nas execuções finais, o mapa analítico do thumb custou cerca de 4–7 ms em Worker. Um mapa arbitrário de 240 × 100 CSS px variou de 58 a 145 ms no Worker. São observações pontuais, sensíveis à concorrência e fora da meta de 16 ms para a forma arbitrária. A geração pesada roda fora do thread da interface. Latência até o primeiro mapa, perceptível como tempo no fallback, ainda depende da máquina, do orçamento e da fila.
- O agente independente da versão inicial criou um botão HTML com contador. Usou os cinco arquivos do primitivo e confirmou foco por Tab e acionamento por Espaço e mouse, no fallback blur. O ensaio foi limitado a um projeto a pedido do usuário. A revisão de antialiasing foi coberta pelo fixture principal.
- A implementação dos exemplos de Kube foi inspecionada pelo SVG publicado no HTML. A lente encadeia dois deslocamentos; busca, switch, slider e painéis compartilham uma sequência de desfoque, mapa, cor e realce. A referência empacota uma única diferença de amostra composta por lente e bisel e desenha o realce em camada irmã. A fonte autoral não foi reutilizada como código.
- Permanecem sem ensaio aqui: Safari/Firefox e dispositivos reais, Shadow DOM e CSP específicos de aplicativos, auditoria WCAG completa e migração de cinco motores em repositório legado. A estratégia de cena controlada exige um app com fonte visual e overscan próprios.

## Evolução: validação de cores, movimento, componentes e backends

Os resultados desta tabela são históricos e descrevem o ambiente da execução original.

| Verificação | Comando | Resultado registrado |
|---|---|---|
| Unidades (14) | `node --test scripts/optics.test.mjs scripts/features.test.mjs` | 14/14: molas exatas contra RK4 nos três regimes, independência de frame rate 30–144 Hz, stretch com área preservada, gradiente da união contra diferenças finitas, plano elástico, resolução de cor, decoder PNG |
| Recursos (Chromium + WebKit) | `node scripts/feature-check.mjs [chrome] [dir]` | cor/elástico/dispersão com 0 builds; fusão; cena com refração e deriva 0 no scroll (Blink e WebKit); tabs: eco não seleciona, toque sem hover, teclado; switch, slider, morph; loop de movimento para; teardown limpo |
| GPU (Chromium + WebKit) | `node scripts/gpu-check.mjs [chrome] [dir]` | paridade SVG×GPU 2,18% (Blink) e 2,46% (WebKit); refração 1114/1108 px; fusão viva com 0 builds; perda e restauração de contexto; teardown sem superfícies/texturas |
| Páginas (Chromium + WebKit) | `node scripts/pages-check.mjs [chrome] [dir]` | 36 superfícies nas receitas sem erro; cor 0 builds; tabs, menubar e dropdown por teclado; toast; round-trip dos campos de `surface`, exercício de fundos/backends e 60 superfícies |
| Linha de base preservada | `scripts/benchmark.mjs` + `compare-pixels.mjs` | ver [Desempenho](desempenho.md): 23/24 idênticas, a restante igual a uma execução da própria linha de base |

Correção encontrada pela validação: no WebKit a camada de cena tinha um filho maior que ela, e `objectBoundingBox` considerava esse transbordamento (refração deslocada; paridade 9,45%). A cena agora pinta a fonte como background próprio (paridade 2,46%). O teste de páginas também expôs que uma união sem máscara pintava o retângulo inteiro; agora recorta pela união simples das caixas.

Limites desta validação, explícitos:
- Na execução histórica em Windows, o Firefox do Playwright não iniciou sem permissões administrativas.
- **WebKit do Playwright não é Safari físico** (macOS/iOS). Sem `canvas.captureStream` no WebKit Windows: o caso de vídeo é pulado e registrado (`video: false`).
- Sem dispositivos móveis reais, leitores de tela reais ou auditoria WCAG completa; teclado e ARIA foram verificados por script.
- Blur da GPU é aproximação por mipmap; a paridade mede o conjunto com blur 0.
- O compositor por software do Chromium (SwiftShader, padrão do Playwright sem GPU) corta e espelha a borda inferior/direita de qualquer `backdrop-filter`, inclusive `blur()` CSS, quando o elemento tem `scale` menor que 1 em algum eixo (press, stretch de drag). Com composição por GPU (`--ignore-gpu-blocklist`, até llvmpipe) o mesmo caso renderiza correto. Prova visual de superfície escalada ou em drag exige composição por GPU.

Ensaio de comportamento do agente: ver o relatório técnico (agentes independentes com pedidos simples, sem orientação adicional).

## Executar

- `feature-check.mjs`, `gpu-check.mjs`, `pages-check.mjs` e `lifecycle-check.mjs` exigem Chromium, Firefox e WebKit. Confira o resultado de cada navegador e os campos `video` e `lossSupported` no runner de GPU para identificar casos condicionais. Uma falha de inicialização ou execução do navegador falha o comando.
- O runner de features compara pixels de backdrop com ganho 0 e 1 no Firefox e WebKit, verifica blur com o opt-in desligado e mede refração da cena SVG. A execução local com Playwright 1.66.0 comprovou SVG Scene e WebGL nos três navegadores. Firefox e WebKit não produziram deslocamento na sonda de backdrop DOM.
- Rode `node scripts/lifecycle-check.mjs` com Playwright para seleção em RTL, drag consecutivo, cancelamento, troca de itens, envelope da fusão e desmontagem sem notificações tardias.
- Siga o [contrato de qualidade](contrato-qualidade.md). Os resultados históricos se aplicam às revisões registradas. Na manutenção da skill, teste a instalação da revisão candidata isolada, núcleo, browsers/pixels, feature, GPU, pages, playground e adaptação em projetos representativos. Confira resultados e skips por navegador e cenário. Valide regressões no consumidor com sua própria suíte.
- Núcleo: `node --test scripts/optics.test.mjs scripts/features.test.mjs`.
- Navegador Chromium local: node scripts/browser-check.mjs "caminho/para/chrome". O script cria um servidor de loopback, usa perfil temporário e comanda o navegador via CDP. Requer Node 22+ e Chromium instalado. Informe um segundo argumento com caminho de PNG para guardar a captura da galeria em DPR 2. Um terceiro argumento opcional aceita diretório existente para salvar as quatro densidades.
- Antialiasing: verifique cantos do card e o thumb de 24 px em DPRs 1, 1,5, 2 e 3. Compare os contornos, a continuidade do anel especular, detalhes da refração, estabilidade de texto e foco. Em fundos sólidos, desligue só o reflexo para distinguir bordas do highlight de bordas do recorte. Em fundos com listras, confirme que a resolução do mapa cresce para controles pequenos e que os ganhos ópticos preservam a aparência nítida do padrão quando o blur é fixo.
- Galeria: compare linhas, gradiente, ilustração, sólido e escuro. Teste ganho 0 e 1 com os demais controles constantes, mova o azimute e altere a largura. Verifique também entrada por teclado, foco e navegação no dialog, tema escuro e legibilidade em fundos extremos.
- Em produção, rode o teste de pixels no mesmo browser, CSP, contexto de DOM e DPR do app. Com uma superfície sem conteúdo, capture A=ganho 0 e B=ganho normal, mantendo tint, blur e specular constantes. Exija mudança no bisel e centro aproximadamente estável para material sem zoom. Agende screenshots após mapas decodificados e depois de ao menos dois frames. Capturas com CSS computado ou datasets são complementares à prova de pixels.
- Meta inicial no dispositivo-alvo: p95 da geração menor que 16 ms para regiões típicas e tarefas longas menores que 50 ms em primeira montagem/resize. Meça pelo menos 30 transições reais com e sem cache, em DPR 1/2, usando 1/20 superfícies, viewport de mesa e celular. Observe medianas, p95, tarefas longas, recursos após desmontagem e memória no DevTools. Se ultrapassar a meta, reduza qualidade ou área; depois avalie Worker. O fixture mede custos locais e contadores, sem presumir p95 ou orçamento de GPU de produção.

## Aceitação da centralização

| Caso | Evidência exigida |
|---|---|
| 1. Criar um botão | Pedido sem detalhes chega ao primitivo compartilhado; botão nativo continua operável. |
| 2. Adicionar card | Mesmo módulo e única definição de material; dimensões e semântica independentes. |
| 3. Forma SVG | Mesmo núcleo; path irregular, cavidade, fill rule e recorte visíveis. |
| 4. Alterar padrão global | Mude uma entrada central e demonstre consumidores atualizados; ganho de instância não regenera mapa. |
| 5. Novo material | Combine com duas formas sem novo filtro ou fórmula. |
| 6. Vinte superfícies | IDs únicos, limites de cache, reutilização de chaves, resize e limpeza de defs. |
| 7. Alvo incompatível | Capacidade desligada, falha real ou preferência ativa conserva conteúdo e fallback. |
| 8. Cinco implementações antigas | Conceitual: inventarie as cinco, escolha o primitivo, conecte consumidores autorizados, migre de forma incremental e preserve contratos. Exige exercício adicional em código legado para validação prática. |

## Matriz

| Fonte ou extensão | Regra / decisão | Implementação | Prova |
|---|---|---|---|
| Refração de Kube | Snell, incidência ortogonal, quatro seções | optics.mjs | Núcleo: raios neutros, sinais, fórmula e derivadas |
| Simuladores de perfil e campo radial | Achatamento, interpolação, sinal da amostra | optics.mjs / maps.mjs | Núcleo e comparação de ganho no bisel |
| Deslocamento e playground | Quantização RG; semântica corrigida pelo W3C | optics.mjs, filtro SVG | Núcleo e comparação de pixels sem mudar tint |
| Realce e composição | Normal local, luz direcional, conteúdo separado | maps.mjs, camada de highlight | Teste de mapas, galeria e foco |
| Magnifier, search, switch, slider | Lente, blur, lip e composição de controles | Perfis, recipes e galeria | Núcleo para lip; controles nativos e galeria |
| Painel do music player | Blur, transparência, painel com múltiplos elementos | frost e integração | Galeria; blur progressivo fica como estratégia opcional, catálogo de músicas fora do efeito |
| Conclusão: compatibilidade e resize custoso | Backdrop verificado, fallback, LRU e resize | Motor e CSS | Teste CDP de fallback, resize, churn e preferências |
| Generalização do círculo | EDT anisotrópica, path e recortes | geometry.mjs e maps.mjs | Núcleo EDT e amostras de mapa com cavidade |
| Antialiasing | SDF analítico, cobertura subpixel, reconstrução do campo, recorte e supersampling adaptativo | geometry.mjs, maps.mjs, motor e CSS | Normais no encontro de curva/aresta, teste do reflexo e galeria em quatro DPRs |
| Escalabilidade | Cache parcial, filas, prioridade visual e descarte | resources.mjs, maps.mjs e motor | Benchmark de 1 a 100 superfícies, pressão de memória, remonte e cancelamento |
| Produção | Temas, semântica, foco, custos, teardown | CSS, motor e consumidores | Fixture e roteiro em dispositivos |
| Ativação da skill | Um primitivo mesmo com pedido pequeno | SKILL.md e integração | Ensaio independente curto; cenários mais amplos são critérios de avaliação |

## Diagnóstico

| Sintoma | Onde verificar |
|---|---|
| Sem refração com ganho positivo | Backend verificado, mapa decodificado, escala, ancestral que cria Backdrop Root, captura de pixels. |
| Linhas se deslocam na direção errada | Confirme amostragem inversa; confira eixo y e gradiente positivo para dentro. |
| Deslocamento pela metade ou centro deslocado | Confira S=2A, sRGB e tolerância para quantização de 128. |
| Faixas vazias perto do contorno | Reduza concavidade, ganho e blur, ou forneça fonte controlada com overscan. |
| Pontas e buracos não coincidem | Fill rule, domínio, resolução depois do orçamento e largura física mínima da passagem. |
| Reflexo serrilhado | Confirme geometria analítica ou cobertura subpixel, grade efetiva, recorte, extensão além da borda e DPR. Meça o perfil especular mantendo o blur fixo. |
| Gerando mapa em todo hover | Compare a chave; ajuste ganho ou specular sem animar forma, relevo ou dimensão. |
| Contorno corta o foco ou texto | Mantenha clip no decorador e foco no elemento semântico. |
| Vidro some e volta durante o fade de um popup | Verifique cadeia de Backdrop Roots, prontidão e composição por frames. Preserve foco e fallback legível. Consulte [Integração](integracao.md#bibliotecas-de-componentes-movimento-e-arraste). |
| Camadas do vidro somem depois de um re-render | O framework reescreveu o único texto do host; ponha o texto num elemento. |
| Cena desalinha com host animado ou escalado por JS | Chame `syncScenes()` no frame da animação; transições CSS realinham sozinhas. |
| Thumb ou indicador pequeno pisca em blur ao redimensionar | Abaixo do mínimo do nine-slice: `elastic: true, dynamic: true`. |
| Blur aparece mas o modo completo falha | CSS.supports mede sintaxe. Execute comparação do contexto real, examine CSP e mantenha fallback. |

Fontes primárias: [Kube, Liquid Glass in the Browser](https://kube.io/blog/liquid-glass-css-svg/), [W3C Filter Effects 1](https://www.w3.org/TR/filter-effects-1/), [CSSWG Filter Effects 2](https://drafts.csswg.org/filter-effects-2/), [HTML Canvas Path2D](https://html.spec.whatwg.org/multipage/canvas.html#path2d), [CSS Masking](https://www.w3.org/TR/css-masking-1/#ClippingPaths), [Felzenszwalb e Huttenlocher, Distance Transforms of Sampled Functions](https://theoryofcomputing.org/articles/v008a019/) e [WCAG 2.2](https://www.w3.org/TR/WCAG22/).


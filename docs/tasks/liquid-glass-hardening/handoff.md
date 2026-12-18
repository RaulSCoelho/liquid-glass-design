# LGD-HARDENING-01 — handoff para continuação

**Objetivo:** concluir a tarefa sem alterar requisitos, atividades ou critérios. Esta página só divide o trabalho restante em pedaços para caber em janelas de uso limitado.

**Fontes autoritativas (não copiar regras para cá):** [README](README.md), [findings](findings.md), [validation](validation.md), [result](result.md).

**Estado registrado em 18/12/2026:** encerrada, `aprovado tecnicamente` no candidato `5bb37d9`. Ver a [conclusão](result.md#conclusão). Não há continuação pendente.

## Como retomar

1. Ler a seção "Pendências e continuidade" de [result.md](result.md) e o pedaço a executar.
2. Verificar HEAD, `git status` e processos antes de qualquer ação. Não há escritor concorrente registrado; confirmar.
3. Não repetir gate que já tem resultado em [result.md](result.md). Se houver dúvida, ler a linha da matriz.
4. Ao fechar um pedaço, registrar em [result.md](result.md): comandos, resultados, evidências e pendências. Atualizar o marcador do pedaço abaixo.
5. Não editar `skills/` durante pedidos de website, nem o website durante pedidos de skill (regra do projeto).
6. Não publicar, fazer push ou alterar serviços externos sem autorização explícita.

## Pedaços

Marcadores: `[ ]` pendente · `[~]` em andamento · `[x]` concluído com evidência registrada.

- [x] **P1 — Ambiente e fronteira** (V0/V2, `validation.md` linhas 7–10): HEAD e ambiente, baseline, guarda automatizada de fronteira skill/site e inventário de componentes. Evidências em [result.md](result.md#retomada-p1--ambiente-baseline-fronteira-e-inventário).
- [x] **P2 — Testes e runners da skill** (V1, linhas 25–27): unitários, runners de browser/GPU/pages e Chromium, Firefox e WebKit. Evidências em [result.md](result.md#retomada-p2--testes-e-runners-da-skill).
- [x] **P3 — Ensaios independentes de B2** (V1, linha 28): HTML, React/TypeScript com Base UI e Vue em contexto limpo. Evidências em [result.md](result.md#retomada-p3--ensaios-independentes-de-b2).
- [x] **P4 — Export, bundle e dnd-kit** (V2, linhas 48–50): export, bundle, primeira ativação do morph e comparação por gesto comprovados em [result.md](result.md#retomada-p4--export-bundle-e-dnd-kit).
- [x] **P5 — Shell, Home, Actions, Navigation** (V3, linhas 77–79): BUG-01, 02, 03 e 04; drag de cada origem a todos os destinos válidos. Evidências em [result.md](result.md#retomada-p5--shell-home-actions-e-navigation).
- [x] **P6 — Inputs, Surfaces, Overlays** (V3, linhas 80–82): sliders, surfaces, portais e foco. Evidências em [result.md](result.md#retomada-p6--inputs-surfaces-e-overlays).
- [x] **P7 — Motion, playgrounds e docs** (V3, linhas 83–86): motion/shape, playground do site, playground Vanilla, docs/performance. Evidências em [result.md](result.md#retomada-p7--motion-playgrounds-e-docs).
- [x] **P8 — Prova óptica** (V4, linhas 92–94): cenas constantes, sequências de frames, refração e contraste. Evidências em [result.md](result.md#retomada-p8--prova-óptica) e no [complemento](result.md#complemento-de-p8--export-de-produção-e-contraste).
- [x] **P9 — Desempenho e teardown** (V4, linhas 95–96): ≥30 transições cold/warm, stress e recursos no teardown. Evidências em [result.md](result.md#retomada-p9--desempenho-e-teardown).
- [x] **P10 — Fechamento** (V5/V6, linhas 110–111 e relatório final): skills de revisão, achados resolvidos, novo parecer para partes alteradas, relatório final. Gates e pareceres do candidato final em [result.md](result.md#retomada-p10--fechamento); itens locais finais (BUG-01, BUG-11, ARCH-04/05/14) em [result.md](result.md#itens-locais-finais); conclusão bloqueada por ARCH-01/02.

Nota: `README.md` tem 34 itens não marcados e `validation.md` tem 28. Usar `validation.md` como referência de aceite.

## Registro de sessões

| Data | Pedaço | Resultado | Pendências deixadas |
|---|---|---|---|
| 14/12/2026 | P1 — Ambiente e fronteira | Concluído. Manifesto do site e pacote da skill conferidos, falha de isolamento da baseline registrada, fronteira e inventário por ocorrência documentados. Evidência local em `p1.80435F/`. | P2 começa pela conferência dos seis resultados de `retirement.BgYIKC/skill-verified/status.log` contra V1. Reauditoria do inventário em P10. |
| 14/12/2026 | P2 — Testes e runners da skill | Concluído. Seis resultados históricos conferidos, 17/17 unitários, features e GPU nos três navegadores e instalação/discovery local do pacote final. Evidência local em `p2.Dm7VfU/`. | P3 começa pela conferência dos ensaios B2 existentes contra V1, linha 28. |
| 14/12/2026 | P3 — Ensaios independentes de B2 | Concluído. Três ensaios com código 0, contexto e artefatos conferidos. Manifesto local em `p3.R2RZdC/`. | P4 começa pela conferência dos resultados de export, bundle e dnd-kit contra V2, linhas 48–50. |
| 14/12/2026 | P4 — Export, bundle e dnd-kit | Parcial. Export aprovado nas três variantes. Grafos e transfer pareados em 15 rotas, comparação dnd-kit 0.5.4/6.3.1 e controles do site exercitados em Chromium. Evidência em `p4.moNuC3/`. | Retomar com `cold-diagnosis.cjs`, resolver a primeira ação do morph antes da hidratação e completar a comparação de movimento e óptica com o mesmo motor e geometria. |
| 14/12/2026 | P4 — Primeira ativação do morph | Corrigida. Regressão em Chromium, Firefox e WebKit, exports raiz e Pages e nova medição de bundle em `p4-morph.bLSW5n/`. | Linha 50 segue parcial. Completar a comparação de movimento e óptica com o mesmo motor e geometria. |
| 14/12/2026 | P4 — Comparação final por gesto | Concluído. Movimento, refração, cancelamento e custo comparados com motor e cena comuns. Evidência em `p4-optical.n7EPf8/`. | P5 começa por BUG-01–04 e os caminhos de navegação da matriz V3. Conferir a mudança de direção após montagem no site. |
| 14/12/2026 | P5 — Shell, Home, Actions e Navigation | Concluído. 25 cenários de Shell/Home, 36 de press e 456 pares de arraste. Provas complementares de falha, teclado, toque RTL, histórico, casos síncrono e `follow` e pixels em `p5.XAwTbq/`. | P6 começa por V3, linhas 80–82. Comparação nas placas originais e séries completas de latência e deriva ficam em V4. |
| 14/12/2026 | P6 — Inputs, Surfaces e Overlays | Concluído. Correções de captura, multitouch, tint e contraste. 144 verificações geométricas, 48 provas de iluminação e séries de foco, portais e compositor em `p6.Hnljsc/`. | P7 começa em V3, linhas 83–86. Prova óptica por portal e medições contínuas ficam em V4. |
| 14–15/12/2026 | P7 — Motion, playgrounds e docs | Concluído. Gestos, dock, morph e fusão nos três navegadores, ambos os playgrounds, Photo em Pages com prova de pixels e 12 rotas de Docs/Performance. Evidências em `p7.uPDGyA/`. | P8 começa por V4, linhas 92–94. Hardware físico, safe areas reais e leitor de tela ficaram sem medição. |
| 15/12/2026 | P8 — Prova óptica | Parcial. Provas de pixels, sete sequências por motor em Chromium, geometria do site em Firefox/WebKit e recuperação de WebGL em canvas e vídeo. Evidências em `p8.nX1ksO/`. | Reproduzir o fallback da lente no resize em produção local e verificar o contraste do texto em vidro clear sobre preto/extremos. Rays original fica abaixo do limiar. Revalidar backdrop da skill após introduzir raiz filtrada. |
| 15–17/12/2026 | P8 — Prova óptica (complemento) | Concluído. Resize da lente sem fallback em produção, Share com placa Target nos três browsers, rótulo opaco para contraste e revalidação de backdrop na skill. Evidências em `close.ZIAX3h/` e `p8-skill.recheck/`. | Nenhuma no escopo de P8. |
| 15–17/12/2026 | P9 — Desempenho e teardown | Concluído. 30 pares por cenário, stress GPU, primeiro pixel equivalente, teardown em B/G/W e Strict Mode. BUG-38 e BUG-39 corrigidos nos dois motores. Evidências em `p9.Zc3ewo/final2/`, `teardown-final2/` e `strict-final2.log`. | Frio +2,1% com 100 superfícies, justificado, com correção proposta. |
| 17/12/2026 | P10 — Fechamento | Parcial. BUG-37 corrigido no patch da Base UI. Gates finais com saída 0 em `close.ZIAX3h/final-fix/`, auditorias sem advisories e dois pareceres independentes sem achados críticos ou importantes. | BUG-01 (CLS), BUG-11 (teardown do site), ARCH-04/05/14 executáveis; ARCH-01/02/03 bloqueados. Próximo passo em `result.md`. |
| 17/12/2026 | P10 — Itens locais finais | Concluído. CLS pareado em 180 carregamentos (máx. 0,0005), teardown do site 30/30 em B/G/W com controles negativos, toque dnd-kit, matriz de paridade e três testes Vitest. `pnpm check` 26/26. Revisão read-only incorporada. Evidência em `p10-cls/` e `p10-teardown-site/`. | ARCH-02 (push) e ARCH-01 (publicação) aguardam autorização. ARCH-03 sem hardware. |
| 18/12/2026 | P10 — Execução hospedada e encerramento | Concluído. Pushes autorizados. Três falhas do ambiente hospedado foram corrigidas: sandbox, diagnóstico de WebGL e Xvfb. Deploy e publish-skill passaram em `5bb37d9`, e o `website-check` passou no site publicado. Tarefa encerrada. | Nenhuma. ARCH-03 é lacuna de suporte registrada. |

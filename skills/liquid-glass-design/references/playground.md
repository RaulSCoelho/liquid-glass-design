# Playground e editor

Ferramenta de desenvolvimento opcional em `playground/`. Usa só a API pública (`mountGlass`, componentes, `glassStats`, `gpuStats`, `motionStats`); não existe motor de demonstração. Nada nesse diretório é importado pelo runtime, então o peso de produção não muda.

~~~sh
node scripts/serve.mjs 4173   # http://127.0.0.1:4173/playground/index.html
~~~

Em uma distribuição estática do playground, preserve todos os recursos que ele carrega. A opção Photo usa `scripts/photo.jpg`, além dos módulos e CSS em `assets/vanilla/`. Sirva o pacote final, abra a URL direta e confirme que a imagem carrega e é decodificada.

## O que permite

- **Material**: preset, perfil, refração, índice, espessura, relevo, bisel, magnificação, reflexo, luz, saturação, blur, transparência, dispersão, fresnel, brilho, contraste ("Valores do preset" restaura).
- **Cor**: tokens semânticos, cor personalizada, tinta (`auto` ou do tema), tint, transmissão.
- **Geometria**: pill, círculo, rounded (raio), elipse, squircle, path personalizado; largura/altura; elástico; dinâmico; stretch ao vivo (liga `dynamic`, pois a largura passa abaixo do nine-slice).
- **Componentes**: tabs com Hover Echo (intensidade), indicador arrastável e modo `follow` (o playground simula uma biblioteca dona da seleção, do ARIA e das teclas), switch com thumb arrastável, fusão (suavidade), morph (spring). O movimento por JS do playground (estresse, stretch) chama `syncScenes()` a cada frame.
- **Fundos**: sólido, gradiente, fotografia, ilustração, alto contraste, interface DOM real, texto, vídeo, canvas, dinâmico.
- **Backends e comparações** lado a lado em telas largas e empilhados no celular: backdrop × WebGL2, backdrop × SVG Scene, refração ligada × desligada.
- **Tema**: "pelo fundo" (padrão) dá a cada painel o escopo claro ou escuro da placa sob o vidro; claro/escuro forçam um escopo para comparar contraste. **Backdrop verificado** (o mesmo `configureGlass` de um app).
- **Estresse**: 1–100 superfícies, animação de posição.
- **Diagnóstico**: capacidades (backdrop url, blur, color-mix, cor relativa, WebGL2, WebGPU, DPR, preferências), frame times (p50/p95/máx), mapas gerados, hits/misses, deduplicação, máscaras, filtros, cenas, GPU (draws, uploads, texturas, perda), motion; inspeção da superfície principal (modo, backend, tamanho dos mapas, tempo de geração, thread).

## Formato exportado

~~~json
{
  "format": "liquid-glass/config", "version": 1,
  "surface": { "geometry": { "type": "rounded", "radius": 22 }, "material": { "preset": "clear", "thickness": 40 },
               "color": "success", "tint": 0.5, "transmit": 0.5, "ink": "auto", "elastic": true, "size": { "width": 220, "height": 96 } },
  "components": { "tabs": { "echoStrength": 0.42, "draggable": true, "follow": false }, "group": { "smoothness": 18 }, "motion": { "spring": "smooth" } },
  "scene": { "background": "gradient", "backend": "auto", "verified": true },
  "view": { "theme": "auto", "count": 1 },
  "usage": "mountGlass(element, {\"geometry\":{…},\"material\":{\"preset\":\"clear\",\"thickness\":40},…});"
}
~~~

- `surface` (sem `size`) é literalmente o objeto de opções de `mountGlass`; `material` contém só o que difere do preset.
- `components` mapeia para as opções de `glassTabs`, `glassGroup` e `springs[...]`.
- O formato é `liquid-glass/config` e a versão atual é `1`. A importação valida formato, versão e valores representáveis pelos controles antes de modificar o formulário. Ela aceita configurações parciais de superfície e usa os valores iniciais para campos ausentes. A forma personalizada corresponde ao path de demonstração do editor.

Para o agente: copie `surface` para a montagem central do app (ou para tokens de material), nunca reimplemente a óptica a partir dos números.

## Validação do playground

Exercite presets, fontes, comparação de backends, mudança rápida, reset e stress. Cheque o backend ou fallback efetivo e a fonte de pixels por preset. Para manutenção da skill, compare o round-trip de todos os campos suportados e verifique se JSON inválido ou com versão incompatível preserva o estado anterior. Ao trocar um fundo de vídeo ou desmontar o playground, verifique o encerramento das tracks e dos callbacks. Consulte [Validação](validacao.md) para os runners e limites da cobertura histórica.

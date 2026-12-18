# Cores do vidro

Cor é uma propriedade de composição, independente do material e da geometria. Trocar cor, tint, transmissão ou tema **nunca** regenera mapas (medido: 0 builds de 1 a 100 superfícies, ver [Desempenho](desempenho.md)).

## API

~~~js
mountGlass(host, {
  color: 'primary',   // token semântico, '--minha-var', ou qualquer cor CSS ('#0a84ff', 'oklch(...)')
  tint: 0.5,          // 0–1, densidade do glaze sobre a óptica (padrão 0.5)
  transmit: 0.5,      // 0–1, quanto a luz refratada é filtrada pela cor (padrão 0.5; 0 desliga)
  ink: 'auto'         // texto preto/branco por luminância OKLCH da cor; outro valor: o app decide
});
glass.update({ color: 'danger' });   // troca só CSS e, se houver, a matriz de transmissão
~~~

| Valor de `color` | Resolve para |
|---|---|
| `primary`, `success`, … ou qualquer nome que não seja cor CSS | `var(--lg-color-NOME)`. Nomes novos não exigem código: defina o token. |
| `--minha-var` | `var(--minha-var)` |
| cor CSS válida | o próprio valor |
| ausente, `''`, `none`, `default` | sem cor (tint neutro do material) |

Tokens padrão ficam em `:where(:root)` (especificidade zero): `--lg-color-primary`, `secondary`, `success`, `warning`, `danger`, `info`, `accent`. O app sobrescreve no seu tema, em qualquer escopo (`.dark`, `[data-theme]`, um card). A cor efetiva é a computada no host, então escopos diferentes dão cores diferentes com o mesmo nome.

## Como funciona

- **Glaze**: `color-mix(in oklab, var(--lg-color) calc(var(--lg-glaze) * 100%), transparent)` no decorador. Em blur e sólido a mistura é mais densa para manter contraste.
- **Transmissão** (opcional, só no modo óptico/cena): uma `feColorMatrix` multiplica a luz refratada por `lerp(1, rgb, transmit)`. O rgb é lido do estilo computado uma vez por troca de cor.
- **Tema do app**: por padrão o vidro segue `prefers-color-scheme`. Um seletor de tema próprio usa `<html data-theme="dark">` ou `"light"`, que prevalece sobre a preferência do sistema (cores forçadas continuam prevalecendo). Não duplique os tokens do vidro no CSS do app.
- **Tema sem polling**: o decorador tem `color: var(--lg-color); transition: color 1ms step-end`. Uma mudança de token ou de tema dispara `transitionrun`, e só então o rgb é relido. Nenhum observer de estilo, nenhum timer.
- **Escopo pela placa**: o tema do vidro segue o que está sob ele, não a página. Conteúdo sobre uma placa clara (imagem, card, seção clara) recebe o escopo claro (`data-theme="light"` no contêiner) mesmo num app escuro, e vice-versa; senão tinta e tint do tema escuro ficam sem contraste.
- **Ação primária**: botão de vidro na cor primária precisa de tint alto (≈ 0,85) para ler como ação; a tinta vem do tema: com `ink` diferente de `'auto'`, defina `--lg-ink` no host com o token de primeiro plano (por exemplo `var(--primary-foreground)`); use `ink: 'auto'` só quando o preto/branco calculado bastar. Meça o contraste nos dois temas.
- **Tinta automática**: `oklch(from var(--lg-color) clamp(0, (0.72 - l) * 1000, 1) 0 0)` → preto sobre cores claras, branco sobre escuras. Sem suporte a cor relativa, `--lg-ink` do tema continua valendo.
- **Modos de blend não tingem o backdrop** (o grupo isolado do decorador impede, medido). Por isso a cor entra como glaze + matriz no filtro, não como `mix-blend-mode`.

## Acessibilidade

- Transparência reduzida e cores forçadas: superfície sólida `color-mix(var(--lg-color) 74%, var(--lg-solid))`; em cores forçadas o sistema prevalece.
- Verifique contraste do texto sobre o fundo efetivo (glaze + cena), não sobre o token puro. `ink: 'auto'` resolve preto/branco, mas não substitui medir em fundos reais.
- Em cenas de luminância desconhecida ou extrema, use um par opaco de primeiro plano e fundo atrás do texto, na camada de conteúdo. Na referência, `<span class="lg-contrast-label">Rótulo</span>` usa `--lg-theme-ink` e `--lg-theme-solid` desde o HTML inicial, com cores do sistema em cores forçadas. Adapte ao par acessível do projeto e preserve a refração no restante da superfície. [WCAG 2.2, contraste mínimo](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)
- Não codifique estado só por cor: badges e toasts levam texto.

## Exemplos

~~~css
:root { --lg-color-brand: #6d4aff; }
[data-theme="dark"] { --lg-color-primary: #4f8cff; }
~~~
~~~js
mountGlass(badge, { geometry: 'pill', color: 'success', tint: 0.7 });
mountGlass(card, { color: 'brand', tint: 0.25, transmit: 0 }); // só glaze, sem filtrar a luz
~~~

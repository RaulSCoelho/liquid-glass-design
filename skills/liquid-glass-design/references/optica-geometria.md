# Óptica, geometria e mapas

## Base e convenções

O artigo de Kube constrói o efeito em quatro etapas: perfil de altura, Snell em um corte radial, mapa de deslocamento e reflexo no bisel. As premissas são raios ortogonais apontando para o fundo, ar com índice 1, material com índice igual ou maior que 1, uma interface refrativa, superfície 2D paralela à cena e ausência de perspectiva. É uma aproximação de lente de interface única. A segunda interface, oclusão física, dispersão cromática, reflexos do ambiente e reflexão interna total ficam fora desse modelo. [Artigo-base](https://kube.io/blog/liquid-glass-css-svg/)

Use x para a direita, y para baixo, z positivo da cena para o observador e comprimentos em CSS px. A distância assinada d é positiva dentro. g = ∇d aponta para dentro, quando bem definido. B é a largura efetiva do bisel. u = clamp(d/B, 0, 1). A altura que determina a inclinação é H f(u), com H sendo o relevo vertical em CSS px. A distância até o plano em que amostramos é D, a espessura óptica efetiva em px. Separar H e D é uma extensão de engenharia para ajustar curvatura e percurso independentemente. Um modelo que precise de percurso variável pode definir D(u) uma vez no material e recalcular a tabela correspondente.

## Perfis e derivadas

Para p = 2 ou 4, base Fₚ(u) = [1 − (1 − u)ᵖ]^(1/p). Sua derivada é (1 − u)^(p−1) [1 − (1 − u)ᵖ]^(1/p−1).

| Perfil | f(u) | Derivada | Efeito |
|---|---|---|---|
| circle | F₂ | F₂′ | Arco convexo, transição mais pronunciada |
| squircle | F₄ | F₄′ | Convexo com transição mais suave para a zona plana |
| concave | 1 − F₄ | −F₄′ | Amostra para fora do contorno |
| lip | F₄ + s(1−2F₄) | (1−2s)F₄′ + s′(1−2F₄) | Mistura de inclinações positiva e negativa |

s(u) = 6u⁵ − 15u⁴ + 10u³ e s′(u) = 30u²(u−1)². Avalie a derivada somente no domínio e limite u a pelo menos 0,001 perto da singularidade. Na zona plana u = 1, a inclinação é zero. O perfil de seção transversal e a silhueta squircle são independentes. A silhueta da referência é uma aproximação por Bézier normalizada, distinta da superelipse exata.

## Raio e direção de amostragem

A inclinação m = H f′(u)/B não tem unidade. A normal de superfície é normalize(−m ĝx, −m ĝy, 1), com ĝ = g/|g|. No corte da normal, use ângulos assinados em radianos: incidência i = atan(m) e transmissão t = asin(clamp((n₁/n₂) sin(i), −1, 1)). A equação é n₁ sin(i) = n₂ sin(t). O raio visto do destino aponta para −z, e sua direção lateral no sentido de ĝ é proporcional a sin(i−t). No plano a profundidade D, o **offset da fonte** é ĝ D tan(i−t). No flanco esquerdo convexo, a amostra se move para a direita e uma linha ao fundo aparenta mover-se no sentido oposto. Com n₂=n₁, D=0, inclinação zero ou gradiente degenerado, use deslocamento nulo para o termo refrativo. Índice menor que o ambiente exige tratamento de transmissão impossível e está fora da referência.

As tabelas escalares têm 513 entradas e interpolação linear em u. Calcule o offset de Snell e a projeção da normal uma vez por entrada. Os texels representam centros. O motor acumula a lente de centro c como Δzoom = (p−c)(1/Z−1) min(1,2u) para Z>1, que magnifica. Para Z<1, com t = d/(d+distância à borda) a posição no raio do centro até a borda, Δzoom = (p−c)(1/(Z+(1−Z)t)−1): o centro mostra um campo mais largo, como uma bola de vidro, e a amostra chega à borda em t=1 sem sair da forma, porque o backdrop não tem pixels além do elemento. Essa lente é uma extensão artística reutilizável e compartilha o mapa com a refração do bisel. Limite cada componente final a ±64 CSS px antes do ganho artístico. Atenue refração e reflexo onde |g| cai, mas mantenha o Δzoom: ele não depende da normal, e descartar o texel inteiro onde |g|≈0 deixa uma costura sem zoom na linha medial de formas alongadas. Nas linhas mediais e pontas, a normal pode não ser única, por isso a regularização local aproxima a transição.

## Distância de contorno

A geometria retorna um caminho SVG normalizado, fill rule e dados analíticos quando a forma os admite. Normalize um viewBox de origem primeiro, incluindo translação. Calcule distância em CSS px. No círculo, d = r − |p−c| e o gradiente unitário aponta para c. A cápsula e o retângulo de raio uniforme usam o campo de uma caixa central expandida por raio r. Com q = |p−c|−(meias dimensões−r), d = r − |max(q,0)| − min(max(qx,qy),0). Para raios mistos, encontre o ponto mais próximo entre as quatro arestas e as projeções admissíveis nos arcos. A direção do ponto mais próximo dá o gradiente, com sinal para dentro. Os raios são reduzidos proporcionalmente quando as somas excedem os lados. Use a curva nativa do browser para o recorte quando ela coincide com a forma. Elipses usam esse recorte nativo e um campo reconstruído.

Para elipses gerais, Béziers, polígonos e formas com cavidades, Path2D e clipPath compartilham o SVG e a fill rule. O raster supersamplado usa um halo de três texels. Duas transformadas euclidianas separáveis de custo O(W·H) medem até as sementes internas e externas, com passos CSS distintos nos eixos. Corrija a distância em meio texel nas células cheias e vazias e use a cobertura alfa nas células parcialmente preenchidas. Aplique o kernel separável [1, 4, 6, 4, 1]/16 ao campo antes de derivar com diferenças centrais. A filtragem atua na geometria. O recorte vetorial permanece na silhueta original e a cena só recebe o blur configurado no material. O campo é estendido cerca de dois texels no exterior para evitar amostras neutras nas bordas visíveis.

Em pontas e pescoços, o vizinho mais próximo pode trocar abruptamente. A mistura local ou a redução pelo gradiente controla a instabilidade nas zonas de coincidência. Uma região estreita pode permanecer toda curva e sem platô. A referência limita B à metade do menor lado. Cantos agudos e eixos mediais têm singularidades reais, mesmo com maior resolução.

O domínio é um caminho preenchível na caixa normalizada. Auto-interseções seguem a fill rule. Detalhes abaixo de cerca de dois texels podem sumir no campo mesmo quando o clip vetorial os desenha. Teste buracos, concavidades, raios mistos, proporções extremas e detalhes finos separadamente. Suba a qualidade ou desative o modo óptico se a silhueta ficar subamostrada. Para adaptadores próprios, preserve a convenção de distância positiva dentro e defina identidade estável para cache.

## Codificação e composição

A especificação define uma leitura inversa: dst(x,y)=src(x + S(R−0,5), y + S(G−0,5)). Para deslocamentos assinados em px, defina A=max(|Δx|,|Δy|) nos texels, S=2A e byte=round(255 clamp(0,5+Δ/S,0,1)). RGB opaco, sem perfil de cor customizado e com color-interpolation-filters=sRGB. A fórmula aceita interpolação da imagem entre texels. Os extremos valem ±S/2; byte 128 tem viés +S/510. Para A=10, o byte 255 amostra +10 px, byte 0 amostra −10 px, e 128 amostra aproximadamente +0,039 px. O erro máximo teórico de quantização por eixo é S/510. No campo nulo use S=0. A saturação da composição não deve tocar o mapa de deslocamento. Ajuste o ganho pelo atributo scale, inclusive para zero, sem reconstruir o PNG. Essa semântica corrige a explicação de escala e faixa de 8 bits do artigo. [Filter Effects, feDisplacementMap](https://www.w3.org/TR/filter-effects-1/#feDisplacementMapElement)

O reflexo usa a projeção xy da normal, um azimute em graus no plano da tela, magnitude lateral e queda até o centro do bisel. O realce aplica potência 0,65 à parte positiva do produto escalar e multiplica o resultado por smoothstep entre 0 e 0,15 para manter a derivada contínua na transição de luz. A iluminação ambiente responde por 12% do bisel. A camada compõe RGB branco com alfa variável acima da refração e do tint, sob o mesmo recorte antialiasado. Para um modelo volumétrico mais realista, avalie Fresnel e uma direção de meia-reflexão no mesmo motor. Opacidade especular, direção da luz, escala e tint são controles independentes.

## Extensões analíticas

- **União suave** (`type: 'union'`): máximo suave polinomial de caixas arredondadas, gradiente analítico e máscara de cobertura do mesmo campo para o recorte. Detalhes e limites em [Movimento e componentes](movimento-componentes.md#fusão-union-sdf).
- **Nine-slice elástico** (`elastic: true`): além de `max(raio, bisel) + 2` px a amostragem é invariante ao longo das bordas retas; um mapa canônico `2·cap + 4` cobre qualquer tamanho maior. Ver [Movimento e componentes](movimento-componentes.md#elástico-nine-slice-exato).
- **Dispersão, fresnel, brilho e contraste**: termos opcionais neutros por padrão, descritos em [Arquitetura](arquitetura.md).

# Evidências iniciais — prints fornecidos pelo proprietário

19 imagens do website, na ordem do relato. São evidência visual de estados observados, não prova isolada de causalidade, duração de animação, backend ou latência. Reproduzir e medir em browser. A imagem 07 foi recortada para retirar barra do navegador e favoritos pessoais; a URL mostrava `/liquid-glass-design/components/#surfaces` enquanto o indicador visual continuava em Actions. As demais foram preservadas como recebidas. Nenhum vídeo foi fornecido.

| Imagens | Caso |
|---|---|
| [01](01.webp), [02](02.webp), [03](03.webp) | BUG-01: componentes ausentes → fallback → óptica. |
| [04](04.webp) | BUG-02: lente/hero aparenta fundo próprio ou atraso. |
| [05](05.webp), [06](06.webp) | BUG-03: press em botão Continue. |
| [07](07.webp), [08](08.webp) | BUG-04: 07 mostra o item Actions destacado enquanto a seção Surfaces está visível. 08 mostra a demo Navbar em Components. Valide separadamente indicador, hash e navegação global. |
| [09](09.webp), [10](10.webp) | BUG-05: slider horizontal extremos. |
| [11](11.webp) | BUG-06: slider vertical em um estado. Meça o centro e os dois extremos na reprodução. |
| [12](12.webp), [13](13.webp) | BUG-07: dropdown Sort by, estados de transparência. |
| [14](14.webp), [15](15.webp) | BUG-07: popover Details. |
| [16](16.webp), [17](17.webp) | BUG-07: tooltip Help. |
| [18](18.webp) | BUG-02: lente circular. |
| [19](19.webp) | BUG-08: demonstração de fusão com recorte visível no círculo B. O frame não identifica qual camada causou o recorte. |

Relato, hipóteses e critérios por ID: [findings.md](../findings.md). Na execução, vincular capturas e logs ao ID, à revisão, ao ambiente, aos passos e à comparação antes/depois em `result.md`. Redigir dados pessoais e segredos.

## Evidências de execução

O [registro de execução](../result.md) identifica os manifestos, pacotes, logs e capturas locais para a baseline e os candidatos, com o vínculo aos IDs, às variantes de export e aos browsers. O registro também indica os cenários com cobertura parcial. As evidências da sessão foram preservadas em `~/.local/share/liquid-glass-design/hardening-7417bc5/`.

## Resultado

A tarefa foi encerrada em 18/12/2026. O [registro de execução](../result.md) indexa as evidências de execução: logs locais em `~/.local/share/liquid-glass-design/hardening-7417bc5/`, runs hospedados por ID e a [conclusão](../result.md#conclusão).

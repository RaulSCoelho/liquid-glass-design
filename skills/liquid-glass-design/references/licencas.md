# Origem, referências e licenças

## Referências usadas como resultado, não como código

| Referência | Licença observada | O que foi usado | O que não foi usado |
|---|---|---|---|
| Gentpan | MIT | Resultado visual de stretch e indicador líquido como meta | Código, imagens (sem licença de redistribuição clara), regeneração de mapas por frame, rAF por mola, detecção por user agent |
| Asimov Academy (inclui aviso MIT do Glass HQ sobre constantes calibradas) | MIT | Ideia de bordas em molas distintas no indicador; fusão como meta visual | Código, constantes calibradas, SDF em CPU com 3 PNGs por frame, morph por scale CSS |
| EVEDensity | MIT (código); papéis de parede sem licença | Escopo de um editor visual com exportação JSON e diagnóstico | Código, shaders, papéis de parede, canvas global único, limite de 12 formas |

Nenhum arquivo, shader, constante calibrada ou asset dessas referências está no pacote. As implementações (molas em forma fechada, nine-slice elástico, SDF de união com gradiente analítico, backend de cena, WebGL2 com tabela óptica compartilhada, Hover Echo) foram escritas para este motor e medidas aqui.

## Assets do pacote

- `scripts/photo.jpg`: NASA, Apollo 17, AS17-148-22727 (domínio público). [NASA, The Blue Marble](https://science.nasa.gov/resource/the-blue-marble/)
- `assets/vanilla/test-scene.svg`: ilustração que já fazia parte do pacote original da skill.
- Fundos dos testes e do playground: gradientes CSS, canvas gerado por código e vídeo derivado desse canvas (`captureStream`). Nenhuma mídia externa.

## Dependências

Runtime: nenhuma. Ferramentas opcionais de medição, fora do pacote: Playwright (testes em navegador), esbuild (só para medir peso minificado). Os scripts as recebem por `LG_PLAYWRIGHT` / `LG_ESBUILD` ou por instalação local.

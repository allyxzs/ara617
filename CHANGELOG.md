# Changelog

## 1.0.0 — 2026-12-15

- Lançamento do ARA 617 Sincronizador de Notas: notas Markdown iguais
  entre duas pastas locais indicadas pelo usuário, em TypeScript
  (Node 22+, só stdlib, zero dependências, nada sai da máquina).
- Núcleo real: frontmatter `id/titulo/tags/atualizado/base`, hash
  SHA-256 do conteúdo, plano igual/copiar/atualizar/conflito (o
  hash-base da última sincronização separa atualização de conflito;
  sem base, divergência é conflito), diff de linhas por LCS e
  resolução mais-recente / manter-ambas / ignorar-conflitos.
- CLI com `demo` determinística offline (simulação local rotulada:
  5 notas, 1 igual, 2 cópias, 1 atualização, 1 conflito), `plano`,
  `diff`, `aplicar` (ensaio sem `--confirmar`; grava só nas pastas
  indicadas), `status` (token só mascarado), `grafico`, `serve`,
  `--help`/`--version`.
- Interface-objeto: dois cadernos abertos sobre mesa de madeira,
  ligados por barbante tracejado, com pauta, margem vermelha,
  espiral, fitas marcadoras, abas adesivas de contagem e carimbos de
  estado; clicar numa nota destaca o barbante e abre o bilhete com
  motivo, hashes e diff. Servidor só em `127.0.0.1:6170`.
- API JSON com `GET /api/health`, `GET /api/demo`, `POST /api/plano`
  e `POST /api/diff` (notas em memória; o servidor não toca pastas),
  com erros 400/404/405.

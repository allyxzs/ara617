# ARA 617 · Sincronizador de Notas

![Demonstração do ARA 617: dois cadernos abertos ligados por barbante](assets/demo.gif)

<img src="assets/logo.svg" alt="Logo do ARA 617: dois cadernos ligados por barbante" width="96">

**As mesmas notas em todos os apps.**

O ARA 617 mantém notas Markdown iguais entre duas **pastas locais que
você indica** — por exemplo, a pasta que o seu app de notas já mantém
sincronizada num aparelho e a pasta do outro app no computador. Ele
compara as réplicas por hash SHA-256, monta um plano claro
(**igual / copiar / atualizar / conflito**), mostra o diff de linhas
quando os dois lados divergem e só grava alguma coisa quando você
manda, com `--confirmar`.

É uma ferramenta **local e privada**: TypeScript no Node 22+, só a
biblioteca padrão, zero dependências, zero rede. Nenhuma nota sai da
sua máquina, nenhum serviço é contatado e nenhuma conexão viva é
fingida — a demonstração é uma **simulação local rotulada**, com notas
fictícias.

## Como funciona

Cada nota é um arquivo Markdown com frontmatter:

```markdown
---
id: plano-estudos
titulo: Plano de estudos
tags: [estudos]
atualizado: 2026-12-14T20:00:00-03:00
base: 3fe2d537d46f827eff5030c279dbadadd284e3483aa70fe3aedd59d1e62ad6f3
---

# Plano de estudos

- Revisar álgebra linear
- Ler o capítulo 4
```

- `id` — identidade da nota entre as réplicas (a-z, 0-9 e hífen).
- `titulo`, `tags`, `atualizado` (data ISO) — metadados da nota.
- `base` — hash SHA-256 do conteúdo (título + tags + corpo) na
  **última sincronização**. É ele que separa "atualizar" de
  "conflito": se só um lado mudou desde a base, o outro recebe a
  atualização; se os dois mudaram e divergem, é conflito e nada é
  sobrescrito em silêncio. Sem `base` e com conteúdos diferentes,
  também é conflito — não há como provar quem mudou.

Ao aplicar, a versão vencedora é gravada nos dois lados com
`base` atualizado para o hash atual, então a próxima comparação vira
"igual".

## A demonstração (simulação local)

```sh
./bin/ara617 demo
```

Duas réplicas fictícias ("app A" e "app B", os mesmos arquivos de
[`exemplo/app-a`](exemplo/app-a) e [`exemplo/app-b`](exemplo/app-b)),
4 notas em cada uma, 5 ids no total. Saída real, conferida:

```text
  [ATUALIZAR] A→B diario-projeto — Diário do projeto
      só o app A mudou desde a última sincronização
  [COPIAR   ] A→B ideias-viagem — Ideias de viagem
      só existe no app A
  [COPIAR   ] B→A lista-compras — Lista de compras
      só existe no app B
  [CONFLITO ] plano-estudos — Plano de estudos
      os dois lados mudaram desde a última sincronização e divergem
  [IGUAL    ] receita-bolo — Receita de bolo de cenoura
      hashes idênticos nos dois lados

Plano: 5 nota(s) · 1 igual(is) · 2 cópia(s) · 1 atualização(ões) · 1 conflito(s)
```

O conflito vem com diff de linhas (`-` só no A, `+` só no B) —
**3 linhas iguais, 3 só no A, 2 só no B**:

```text
    # Plano de estudos
    - Revisar álgebra linear
  - - Ler o capítulo 4
  - - Fazer 10 exercícios
  - - Sábado: simulado completo
  + - Ler o capítulo 4 e o 5
  + - Fazer 20 exercícios
```

A versão do app B foi atualizada depois (21:30 contra 20:00), então a
estratégia `mais-recente` escolheria o B; `manter-ambas` preserva as
duas (a do B vira a nota nova `plano-estudos-conflito-b` nos dois
lados, e o plano seguinte fica com **6 notas, 6 iguais**).

![Print da interface: cadernos abertos ligados por barbante e marcadores](assets/print.png)

![Gráfico do plano da demo, gerado pelo próprio código](assets/grafico.svg)

## Como rodar

Requer Node 22+ (o TypeScript roda com o *type stripping* nativo, sem
build e sem `npm install`).

```sh
./bin/ara617 demo                                   # simulação local
./bin/ara617 demo --json                            # a mesma demo em JSON
./bin/ara617 plano exemplo/app-a exemplo/app-b      # plano entre duas pastas suas
./bin/ara617 plano pasta-a pasta-b --json
./bin/ara617 diff exemplo/app-a exemplo/app-b plano-estudos
./bin/ara617 aplicar pasta-a pasta-b                # só mostra o que faria
./bin/ara617 aplicar pasta-a pasta-b --estrategia manter-ambas --confirmar
./bin/ara617 status                                 # integração externa configurada?
./bin/ara617 grafico                                # imprime assets/grafico.svg
./bin/ara617 grafico meu-grafico.svg                # grava o gráfico
./bin/ara617 serve                                  # interface web local
./bin/ara617 --help
./bin/ara617 --version
```

Estratégias de conflito do `aplicar`:

| Estratégia | O que faz |
| --- | --- |
| `mais-recente` (padrão) | vence o `atualizado` maior; empate mantém as duas |
| `manter-ambas` | a versão do A fica com o id; a do B vira `<id>-conflito-b` nos dois lados |
| `ignorar-conflitos` | copia/atualiza o resto e não toca nos conflitantes |

Sem `--confirmar`, o `aplicar` é um ensaio: mostra o plano e não grava
nada. Com `--confirmar`, grava **somente** nas duas pastas passadas na
linha de comando — nenhuma outra pasta é lida ou escrita.

## Interface web

```sh
./bin/ara617 serve        # http://127.0.0.1:6170/
```

Dois cadernos abertos sobre a mesa de madeira — app A de capa azul,
app B de capa vinho — com pauta, margem vermelha, espiral, fitas
marcadoras e abas adesivas com as contagens do plano. Um barbante
tracejado liga cada nota nos dois cadernos (vermelho quando há
conflito); clicar numa nota destaca o barbante dela e abre o bilhete
de detalhe com motivo, hashes e diff. Os botões de estratégia mostram
como o conflito seria resolvido. A tela mostra a simulação local da
demo, rotulada como tal; aplicar de verdade é pelo terminal, nas
pastas que você indicar. O servidor escuta **só em 127.0.0.1:6170**,
sem CDN nem fonte externa.

## API JSON

| Rota | Descrição |
| --- | --- |
| `GET /` | interface dos cadernos (HTML inline) |
| `GET /api/health` | `{ ok, agente, porta: 6170, local: true }` |
| `GET /api/demo` | simulação local: notas A/B, plano e diff do conflito |
| `POST /api/plano` | corpo `{ a: [{nome, conteudo}], b: [...] }` → plano |
| `POST /api/diff` | corpo `{ a: "texto", b: "texto" }` → diff de linhas |

Erros respondem JSON com `ok: false` e status 400 (entrada inválida),
404 (rota inexistente) ou 405 (método não permitido). A API trabalha
com notas **em memória**: o servidor nunca lê nem grava pastas do
usuário.

## Integração externa (opcional, sua)

O 617 não precisa de conta, nuvem nem token: ele sincroniza pastas
locais. Se o seu app de notas já sincroniza uma pasta (pelo serviço
dele), basta apontar o 617 para essa pasta e para a do outro app.

Se um dia você quiser registrar um serviço seu, defina `ARA617_URL` e
`ARA617_TOKEN` no ambiente e confira com `./bin/ara617 status` — o
token só aparece **mascarado** (ex.: `••••1234`), nunca inteiro, e o
comando não abre conexão nenhuma. Segredos nunca vão para arquivos de
exemplo, README ou logs.

## Testes

```sh
node --test tests/*.test.ts   # ou: make test
make check                    # testes + gráfico byte a byte + demo
```

A suíte cobre o núcleo (frontmatter, hash, plano nos quatro estados,
diff, as três estratégias de aplicar em pastas temporárias), a demo
determinística (inclusive que `exemplo/` é byte a byte a demo), a CLI
pelo lançador (incluindo ensaio sem gravar e token mascarado) e o
servidor (health, demo, plano, diff, 404/405). Demo, testes e CI são
100% offline.

## Privacidade

- Tudo roda na sua máquina; o servidor escuta só em `127.0.0.1`.
- Nenhuma dependência externa, nenhuma chamada de rede, nenhum CDN.
- Gravação só nas duas pastas indicadas explicitamente, e só com
  `--confirmar`.
- Conflito nunca é resolvido em silêncio: ou você escolhe a
  estratégia, ou ele fica como está.
- Segredos (se você configurar algum) só aparecem mascarados.

## Estrutura

```text
bin/ara617            lançador (sh → node src/main.ts)
src/notas.ts          núcleo: frontmatter, hash, plano, diff, aplicar
src/demo.ts           simulação local determinística (app A × app B)
src/pagina.ts         UI-objeto: cadernos abertos, barbante, marcadores
src/servidor.ts       HTTP local em 127.0.0.1:6170 + API JSON
src/grafico.ts        assets/grafico.svg determinístico
src/main.ts           CLI
exemplo/app-a|app-b   as notas da demo, para experimentar o plano
tests/                núcleo, demo, CLI e servidor
tools/make_assets.py  gera print.png e demo.gif (PIL)
assets/               logo.svg, print.png, demo.gif, grafico.svg
```

## Licença

MIT — veja [LICENSE](LICENSE). Copyright (c) 2026 allyxzs.

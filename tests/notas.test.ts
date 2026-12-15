// notas.test.ts — núcleo: frontmatter, hash, plano, diff, aplicar.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  analisarNota, aplicarPlano, diffLinhas, hashConteudo, lerReplica,
  mascararSegredo, montarPlano, resumirDiff, serializarNota, ErroNotas,
} from "../src/notas.ts";
import { ARQUIVOS_DEMO, executarDemo } from "../src/demo.ts";

function notaTexto(id: string, corpo: string, atualizado = "2026-12-14T10:00:00-03:00", base?: string): string {
  return [
    "---", `id: ${id}`, `titulo: Nota ${id}`, "tags: [teste]",
    `atualizado: ${atualizado}`, ...(base ? [`base: ${base}`] : []),
    "---", "", corpo, "",
  ].join("\n");
}

test("analisa frontmatter completo e calcula hash SHA-256", () => {
  const nota = analisarNota(notaTexto("minha-nota", "# Oi\n\nTexto."), "minha-nota.md");
  assert.equal(nota.id, "minha-nota");
  assert.equal(nota.titulo, "Nota minha-nota");
  assert.deepEqual(nota.tags, ["teste"]);
  assert.equal(nota.base, null);
  assert.match(nota.hash, /^[0-9a-f]{64}$/);
  assert.equal(nota.hash, hashConteudo(nota.titulo, nota.tags, nota.corpo));
});

test("rejeita nota sem frontmatter, sem id ou com data inválida", () => {
  assert.throws(() => analisarNota("# sem frontmatter"), ErroNotas);
  assert.throws(() => analisarNota(notaTexto("ID Inválido!", "x")), ErroNotas);
  assert.throws(() => analisarNota(notaTexto("ok", "x", "ontem")), ErroNotas);
});

test("serializar e reler preserva id, corpo e hash", () => {
  const original = analisarNota(notaTexto("ida-volta", "linha 1\nlinha 2"), "ida-volta.md");
  const relida = analisarNota(serializarNota(original, original.hash), "ida-volta.md");
  assert.equal(relida.hash, original.hash);
  assert.equal(relida.base, original.hash);
  assert.equal(relida.corpo, original.corpo);
});

test("plano da demo: 1 igual, 2 cópias, 1 atualização, 1 conflito", () => {
  const { plano } = executarDemo();
  assert.deepEqual(plano.resumo, { total: 5, iguais: 1, copias: 2, atualizacoes: 1, conflitos: 1 });
  const porId = Object.fromEntries(plano.itens.map((i) => [i.id, i]));
  assert.equal(porId["receita-bolo"].estado, "igual");
  assert.deepEqual([porId["ideias-viagem"].estado, porId["ideias-viagem"].de], ["copiar", "a"]);
  assert.deepEqual([porId["lista-compras"].estado, porId["lista-compras"].de], ["copiar", "b"]);
  assert.deepEqual([porId["diario-projeto"].estado, porId["diario-projeto"].de], ["atualizar", "a"]);
  assert.equal(porId["plano-estudos"].estado, "conflito");
});

test("sem hash-base, conteúdos diferentes viram conflito (nunca sobrescreve)", () => {
  const a = [analisarNota(notaTexto("x", "versão A"), "x.md")];
  const b = [analisarNota(notaTexto("x", "versão B", "2026-12-14T12:00:00-03:00"), "x.md")];
  const plano = montarPlano(a, b);
  assert.equal(plano.itens[0].estado, "conflito");
  assert.match(plano.itens[0].motivo, /sem hash-base/);
});

test("diff de linhas do conflito da demo: 3 iguais, 3 só no A, 2 só no B", () => {
  const { conflito } = executarDemo();
  assert.deepEqual(conflito.resumoDiff, { iguais: 3, soA: 3, soB: 2 });
  assert.equal(conflito.maisRecente, "b");
  const diff = diffLinhas("a\nb\nc", "a\nx\nc");
  assert.deepEqual(resumirDiff(diff), { iguais: 2, soA: 1, soB: 1 });
});

test("mascararSegredo nunca mostra o segredo inteiro", () => {
  assert.equal(mascararSegredo("segredo-muito-longo-1234"), "••••1234");
  assert.equal(mascararSegredo("abc"), "••••");
  assert.equal(mascararSegredo(undefined), "(nenhum)");
});

function pastasDemo() {
  const raiz = mkdtempSync(join(tmpdir(), "ara617-notas-"));
  const pastaA = join(raiz, "app-a");
  const pastaB = join(raiz, "app-b");
  mkdirSync(pastaA); mkdirSync(pastaB);
  for (const [nome, texto] of Object.entries(ARQUIVOS_DEMO.a)) writeFileSync(join(pastaA, nome), texto);
  for (const [nome, texto] of Object.entries(ARQUIVOS_DEMO.b)) writeFileSync(join(pastaB, nome), texto);
  return { raiz, pastaA, pastaB };
}

test("aplicar manter-ambas: réplicas ficam iguais e nada se perde", () => {
  const { raiz, pastaA, pastaB } = pastasDemo();
  try {
    const acoes = aplicarPlano(pastaA, pastaB, "manter-ambas");
    assert.equal(acoes.length, 4); // 2 cópias + 1 atualização + 1 conflito
    const plano = montarPlano(lerReplica(pastaA), lerReplica(pastaB));
    assert.deepEqual(plano.resumo, { total: 6, iguais: 6, copias: 0, atualizacoes: 0, conflitos: 0 });
    assert.ok(readdirSync(pastaA).includes("plano-estudos-conflito-b.md"));
    const copiaB = readFileSync(join(pastaB, "plano-estudos-conflito-b.md"), "utf8");
    assert.match(copiaB, /capítulo 4 e o 5/);
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
});

test("aplicar mais-recente: vence o app B no conflito da demo", () => {
  const { raiz, pastaA, pastaB } = pastasDemo();
  try {
    aplicarPlano(pastaA, pastaB, "mais-recente");
    const plano = montarPlano(lerReplica(pastaA), lerReplica(pastaB));
    assert.deepEqual(plano.resumo, { total: 5, iguais: 5, copias: 0, atualizacoes: 0, conflitos: 0 });
    assert.match(readFileSync(join(pastaA, "plano-estudos.md"), "utf8"), /20 exercícios/);
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
});

test("aplicar ignorar-conflitos não toca no conflitante", () => {
  const { raiz, pastaA, pastaB } = pastasDemo();
  try {
    aplicarPlano(pastaA, pastaB, "ignorar-conflitos");
    const plano = montarPlano(lerReplica(pastaA), lerReplica(pastaB));
    assert.equal(plano.resumo.conflitos, 1);
    assert.equal(plano.resumo.iguais, 4);
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
});

test("lerReplica rejeita pasta inexistente e id duplicado", () => {
  assert.throws(() => lerReplica("/tmp/ara617-pasta-que-nao-existe"), ErroNotas);
  const raiz = mkdtempSync(join(tmpdir(), "ara617-dup-"));
  try {
    writeFileSync(join(raiz, "um.md"), notaTexto("mesmo", "1"));
    writeFileSync(join(raiz, "dois.md"), notaTexto("mesmo", "2"));
    assert.throws(() => lerReplica(raiz), /duplicado/);
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
});

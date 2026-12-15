// servidor.test.ts — API JSON em 127.0.0.1, porta efêmera.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { criarServidor } from "../src/servidor.ts";
import { ARQUIVOS_DEMO } from "../src/demo.ts";

let servidor: Server;
let base: string;

async function chamar(caminho: string, metodo = "GET", corpo?: unknown) {
  const r = await fetch(`${base}${caminho}`, {
    method: metodo,
    headers: { "content-type": "application/json" },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  return { status: r.status, dados: (await r.json().catch(() => ({}))) as Record<string, any> };
}

before(async () => {
  servidor = criarServidor();
  await new Promise<void>((resolve) => servidor.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
});

after(async () => {
  await new Promise<void>((resolve) => servidor.close(() => resolve()));
});

test("GET / serve os cadernos abertos com barbante, sem CDN", async () => {
  const r = await fetch(`${base}/`);
  assert.equal(r.status, 200);
  const html = await r.text();
  assert.match(html, /cadernos abertos, barbante e marcadores/);
  assert.match(html, /id="barbantes"/);
  assert.match(html, /marcador/);
  assert.doesNotMatch(html, /https?:\/\/(?!127\.0\.0\.1)/);
});

test("GET /api/health e /api/demo (simulação rotulada)", async () => {
  const saude = await chamar("/api/health");
  assert.equal(saude.status, 200);
  assert.equal(saude.dados.agente, "ara617-sincronizador-de-notas");
  assert.equal(saude.dados.porta, 6170);

  const demo = await chamar("/api/demo");
  assert.equal(demo.status, 200);
  assert.equal(demo.dados.simulacao, true);
  assert.deepEqual(demo.dados.plano.resumo, { total: 5, iguais: 1, copias: 2, atualizacoes: 1, conflitos: 1 });
  assert.equal(demo.dados.notasA.length, 4);
  assert.equal(demo.dados.conflito.maisRecente, "b");
});

test("POST /api/plano calcula com notas em memória", async () => {
  const paraLista = (arquivos: Record<string, string>) =>
    Object.entries(arquivos).map(([nome, conteudo]) => ({ nome, conteudo }));
  const r = await chamar("/api/plano", "POST", { a: paraLista(ARQUIVOS_DEMO.a), b: paraLista(ARQUIVOS_DEMO.b) });
  assert.equal(r.status, 200);
  assert.equal(r.dados.plano.resumo.conflitos, 1);

  const invalido = await chamar("/api/plano", "POST", { a: [{ nome: "x.md", conteudo: "sem frontmatter" }], b: [] });
  assert.equal(invalido.status, 400);
});

test("POST /api/diff e erros 404/405", async () => {
  const r = await chamar("/api/diff", "POST", { a: "um\ndois", b: "um\ntrês" });
  assert.equal(r.status, 200);
  assert.deepEqual(r.dados.resumo, { iguais: 1, soA: 1, soB: 1 });

  assert.equal((await chamar("/api/nao-existe")).status, 404);
  assert.equal((await chamar("/api/health", "POST", {})).status, 405);
  assert.equal((await chamar("/api/diff", "POST", { a: 1 })).status, 400);
});

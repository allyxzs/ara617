// demo.test.ts — demo determinística e arquivos de exemplo idênticos.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ARQUIVOS_DEMO, executarDemo, relatorioDemo } from "../src/demo.ts";
import { gerarGrafico } from "../src/grafico.ts";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");

test("demo é determinística e rotulada como simulação", () => {
  const um = executarDemo();
  const dois = executarDemo();
  assert.equal(um.simulacao, true);
  assert.deepEqual(um.plano, dois.plano);
  assert.equal(relatorioDemo(um), relatorioDemo(dois));
  assert.match(relatorioDemo(um), /simulação local, offline/);
  assert.match(relatorioDemo(um), /Plano: 5 nota\(s\) · 1 igual\(is\) · 2 cópia\(s\) · 1 atualização\(ões\) · 1 conflito\(s\)/);
});

test("exemplo/app-a e exemplo/app-b são os arquivos da demo, byte a byte", () => {
  for (const [lado, pasta] of [["a", "app-a"], ["b", "app-b"]] as const) {
    for (const [nome, texto] of Object.entries(ARQUIVOS_DEMO[lado])) {
      assert.equal(readFileSync(join(RAIZ, "exemplo", pasta, nome), "utf8"), texto, `${pasta}/${nome}`);
    }
  }
});

test("grafico é determinístico e bate com assets/grafico.svg", () => {
  const svg = gerarGrafico();
  assert.equal(svg, gerarGrafico());
  assert.equal(svg, readFileSync(join(RAIZ, "assets", "grafico.svg"), "utf8"));
  assert.match(svg, /plano de sincronização da demo/);
});

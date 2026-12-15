// cli.test.ts — comandos reais pelo lançador bin/ara617.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const BIN = join(RAIZ, "bin", "ara617");

function rodar(args: string[], env: Record<string, string> = {}) {
  return spawnSync(BIN, args, { cwd: RAIZ, encoding: "utf8", env: { ...process.env, ...env } });
}

test("--version e --help", () => {
  assert.match(execFileSync(BIN, ["--version"], { encoding: "utf8" }), /ara617-sincronizador-de-notas 1\.0\.0/);
  const ajuda = rodar(["--help"]);
  assert.equal(ajuda.status, 0);
  assert.match(ajuda.stdout, /aplicar pasta-a pasta-b/);
  assert.match(ajuda.stdout, /127\.0\.0\.1:6170/);
});

test("demo pelo CLI traz os valores do plano", () => {
  const r = rodar(["demo"]);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /\[CONFLITO \] plano-estudos/);
  assert.match(r.stdout, /Diff: 3 linha\(s\) iguais · 3 só no A · 2 só no B/);
  const json = JSON.parse(rodar(["demo", "--json"]).stdout);
  assert.equal(json.simulacao, true);
  assert.equal(json.plano.resumo.total, 5);
});

test("plano e diff nas pastas de exemplo", () => {
  const plano = rodar(["plano", "exemplo/app-a", "exemplo/app-b"]);
  assert.equal(plano.status, 0);
  assert.match(plano.stdout, /1 igual\(is\) · 2 cópia\(s\) · 1 atualização\(ões\) · 1 conflito\(s\)/);
  const diff = rodar(["diff", "exemplo/app-a", "exemplo/app-b", "plano-estudos"]);
  assert.equal(diff.status, 0);
  assert.match(diff.stdout, /- - Sábado: simulado completo/);
  assert.match(diff.stdout, /\+ - Fazer 20 exercícios/);
});

test("aplicar sem --confirmar não grava; com --confirmar sincroniza a cópia", () => {
  const raiz = mkdtempSync(join(tmpdir(), "ara617-cli-"));
  try {
    const pastaA = join(raiz, "app-a");
    const pastaB = join(raiz, "app-b");
    cpSync(join(RAIZ, "exemplo", "app-a"), pastaA, { recursive: true });
    cpSync(join(RAIZ, "exemplo", "app-b"), pastaB, { recursive: true });

    const ensaio = rodar(["aplicar", pastaA, pastaB, "--estrategia", "manter-ambas"]);
    assert.equal(ensaio.status, 0);
    assert.match(ensaio.stdout, /Nada foi gravado/);
    assert.match(rodar(["plano", pastaA, pastaB]).stdout, /1 conflito\(s\)/);

    const aplicado = rodar(["aplicar", pastaA, pastaB, "--estrategia", "manter-ambas", "--confirmar"]);
    assert.equal(aplicado.status, 0);
    assert.match(aplicado.stdout, /plano-estudos-conflito-b\.md/);
    assert.match(rodar(["plano", pastaA, pastaB]).stdout, /6 nota\(s\) · 6 igual\(is\)/);
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
});

test("status mascara o token e comando desconhecido falha", () => {
  const r = rodar(["status"], { ARA617_URL: "https://exemplo.invalid", ARA617_TOKEN: "token-secreto-9876" });
  assert.equal(r.status, 0);
  assert.match(r.stdout, /••••9876/);
  assert.doesNotMatch(r.stdout, /token-secreto/);
  assert.equal(rodar(["comando-que-nao-existe"]).status, 2);
  assert.equal(rodar(["plano", "exemplo/app-a"]).status, 1);
});

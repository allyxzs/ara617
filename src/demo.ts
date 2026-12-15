// demo.ts — demonstração determinística e 100% offline do ARA 617.
//
// Simulação local rotulada: duas réplicas fictícias ("app A" e
// "app B") com 5 notas Markdown embutidas — os mesmos arquivos de
// exemplo/app-a e exemplo/app-b. Nenhuma conexão com app/nuvem é
// feita ou fingida. Cenário: 1 igual, 2 para copiar (uma de cada
// lado), 1 para atualizar (só o A mudou desde a base) e 1 conflito
// (os dois mudaram e divergiram).

import { analisarNota, diffLinhas, montarPlano, resumirDiff } from "./notas.ts";
import type { Nota, Plano } from "./notas.ts";

const RECEITA = `---
id: receita-bolo
titulo: Receita de bolo de cenoura
tags: [cozinha, familia]
atualizado: 2026-12-10T18:30:00-03:00
base: 9f6767b72a6d0bb4d20f9b257b3bc659883a370d8bce8ffcdc03b00246d06d7a
---

# Bolo de cenoura

- 3 cenouras médias
- 4 ovos
- 2 xícaras de açúcar
- 2 e 1/2 xícaras de farinha

Bater, assar a 180 °C por 40 minutos e cobrir com chocolate.
`;

const IDEIAS = `---
id: ideias-viagem
titulo: Ideias de viagem
tags: [viagem]
atualizado: 2026-12-12T09:15:00-03:00
---

# Ideias de viagem

- Ouro Preto no feriado
- Trilha da Pedra do Baú
- Feira de artesanato no sábado
`;

const LISTA = `---
id: lista-compras
titulo: Lista de compras
tags: [casa]
atualizado: 2026-12-13T11:00:00-03:00
---

# Lista de compras

- Café
- Leite
- Pão de queijo
- Barbante (para amarrar os cadernos)
`;

const DIARIO_A = `---
id: diario-projeto
titulo: Diário do projeto
tags: [trabalho]
atualizado: 2026-12-14T17:45:00-03:00
base: 345890ad782c67cafaf6a8444abe1035b5ae8b7cfa50c015be42b78752ab7cdd
---

# Diário do projeto

Segunda: levantei os requisitos com a equipe.
Terça: protótipo da tela inicial pronto.
Quarta: testes com 5 usuários, fila de ajustes anotada.
`;

const DIARIO_B = `---
id: diario-projeto
titulo: Diário do projeto
tags: [trabalho]
atualizado: 2026-12-11T10:00:00-03:00
base: 345890ad782c67cafaf6a8444abe1035b5ae8b7cfa50c015be42b78752ab7cdd
---

# Diário do projeto

Segunda: levantei os requisitos com a equipe.
Terça: protótipo da tela inicial pronto.
`;

const PLANO_A = `---
id: plano-estudos
titulo: Plano de estudos
tags: [estudos]
atualizado: 2026-12-14T20:00:00-03:00
base: 3fe2d537d46f827eff5030c279dbadadd284e3483aa70fe3aedd59d1e62ad6f3
---

# Plano de estudos

- Revisar álgebra linear
- Ler o capítulo 4
- Fazer 10 exercícios
- Sábado: simulado completo
`;

const PLANO_B = `---
id: plano-estudos
titulo: Plano de estudos
tags: [estudos]
atualizado: 2026-12-14T21:30:00-03:00
base: 3fe2d537d46f827eff5030c279dbadadd284e3483aa70fe3aedd59d1e62ad6f3
---

# Plano de estudos

- Revisar álgebra linear
- Ler o capítulo 4 e o 5
- Fazer 20 exercícios
`;

/** Arquivos da simulação, idênticos aos de exemplo/app-a e exemplo/app-b. */
export const ARQUIVOS_DEMO: { a: Record<string, string>; b: Record<string, string> } = {
  a: {
    "receita-bolo.md": RECEITA,
    "ideias-viagem.md": IDEIAS,
    "diario-projeto.md": DIARIO_A,
    "plano-estudos.md": PLANO_A,
  },
  b: {
    "receita-bolo.md": RECEITA,
    "lista-compras.md": LISTA,
    "diario-projeto.md": DIARIO_B,
    "plano-estudos.md": PLANO_B,
  },
};

export interface ResultadoDemo {
  simulacao: true;
  notasA: Nota[];
  notasB: Nota[];
  plano: Plano;
  conflito: {
    id: string;
    diff: ReturnType<typeof diffLinhas>;
    resumoDiff: ReturnType<typeof resumirDiff>;
    maisRecente: "a" | "b";
  };
}

export function executarDemo(): ResultadoDemo {
  const notasA = Object.entries(ARQUIVOS_DEMO.a).map(([nome, texto]) => analisarNota(texto, nome));
  const notasB = Object.entries(ARQUIVOS_DEMO.b).map(([nome, texto]) => analisarNota(texto, nome));
  const plano = montarPlano(notasA, notasB);
  const conflitoA = notasA.find((n) => n.id === "plano-estudos")!;
  const conflitoB = notasB.find((n) => n.id === "plano-estudos")!;
  const diff = diffLinhas(conflitoA.corpo, conflitoB.corpo);
  return {
    simulacao: true,
    notasA, notasB, plano,
    conflito: {
      id: "plano-estudos",
      diff,
      resumoDiff: resumirDiff(diff),
      maisRecente: conflitoA.atualizado > conflitoB.atualizado ? "a" : "b",
    },
  };
}

const ROTULO: Record<string, string> = {
  igual: "IGUAL    ",
  copiar: "COPIAR   ",
  atualizar: "ATUALIZAR",
  conflito: "CONFLITO ",
};

export function relatorioDemo(r: ResultadoDemo): string {
  const linhas: string[] = [];
  linhas.push("ARA 617 · Sincronizador de Notas — demonstração (simulação local, offline)");
  linhas.push("Duas réplicas fictícias: app A e app B, 4 notas em cada uma, 5 ids no total.");
  linhas.push("");
  for (const item of r.plano.itens) {
    const seta = item.de ? ` ${item.de.toUpperCase()}→${item.para?.toUpperCase()}` : "";
    linhas.push(`  [${ROTULO[item.estado]}]${seta} ${item.id} — ${item.titulo}`);
    linhas.push(`      ${item.motivo}`);
    linhas.push(`      hash A: ${item.hashA ? item.hashA.slice(0, 12) + "…" : "(ausente)"}  hash B: ${item.hashB ? item.hashB.slice(0, 12) + "…" : "(ausente)"}`);
  }
  const s = r.plano.resumo;
  linhas.push("");
  linhas.push(`Plano: ${s.total} nota(s) · ${s.iguais} igual(is) · ${s.copias} cópia(s) · ${s.atualizacoes} atualização(ões) · ${s.conflitos} conflito(s)`);
  linhas.push("");
  linhas.push(`Conflito em ${r.conflito.id} — diff de linhas (- só no A, + só no B):`);
  for (const linha of r.conflito.diff) {
    const sinal = linha.tipo === "igual" ? " " : linha.tipo === "so-a" ? "-" : "+";
    linhas.push(`  ${sinal} ${linha.texto}`);
  }
  const d = r.conflito.resumoDiff;
  linhas.push(`Diff: ${d.iguais} linha(s) iguais · ${d.soA} só no A · ${d.soB} só no B`);
  linhas.push(`Resolução "mais-recente" escolheria o app ${r.conflito.maisRecente.toUpperCase()} (atualizado depois); "manter-ambas" preserva as duas versões.`);
  linhas.push("Nada foi gravado: a demo só calcula o plano. Para aplicar nas suas pastas:");
  linhas.push("  ./bin/ara617 aplicar exemplo/app-a exemplo/app-b --estrategia manter-ambas --confirmar");
  return linhas.join("\n") + "\n";
}

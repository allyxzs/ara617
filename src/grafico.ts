// grafico.ts — SVG determinístico do ARA 617: o plano da demo como
// marcadores de página coloridos saindo de dois cadernos ligados por
// barbante. Gerado pelo próprio código; o CI confere byte a byte
// contra assets/grafico.svg.

import { executarDemo } from "./demo.ts";

const CORES: Record<string, string> = {
  igual: "#4a7c59",
  copiar: "#2f5d8a",
  atualizar: "#c98a2d",
  conflito: "#b03a3a",
};
const ROTULOS: Record<string, string> = {
  igual: "iguais",
  copiar: "cópias",
  atualizar: "atualizações",
  conflito: "conflitos",
};

export function gerarGrafico(): string {
  const { plano } = executarDemo();
  const contagens: [string, number][] = [
    ["igual", plano.resumo.iguais],
    ["copiar", plano.resumo.copias],
    ["atualizar", plano.resumo.atualizacoes],
    ["conflito", plano.resumo.conflitos],
  ];
  const maximo = Math.max(...contagens.map(([, n]) => n), 1);
  const largura = 820, altura = 380, base = 310, topo = 110;
  const larguraBarra = 110, passo = 170, x0 = 95;

  const barras = contagens.map(([estado, n], i) => {
    const h = Math.round(((base - topo) * n) / maximo);
    const x = x0 + i * passo;
    const y = base - h;
    return [
      `  <g>`,
      `    <path d="M ${x} ${base} L ${x} ${y} L ${x + larguraBarra / 2} ${y + 22} L ${x + larguraBarra} ${y} L ${x + larguraBarra} ${base} Z" fill="${CORES[estado]}"/>`,
      `    <text x="${x + larguraBarra / 2}" y="${y - 12}" text-anchor="middle" font-family="Georgia, serif" font-size="26" font-weight="bold" fill="#3a2c1c">${n}</text>`,
      `    <text x="${x + larguraBarra / 2}" y="${base + 28}" text-anchor="middle" font-family="Georgia, serif" font-size="17" fill="#3a2c1c">${ROTULOS[estado]}</text>`,
      `  </g>`,
    ].join("\n");
  }).join("\n");

  // Barbante ligando os marcadores, com nós nas pontas.
  const pontos = contagens.map(([, n], i) => {
    const h = Math.round(((base - topo) * n) / maximo);
    return [x0 + i * passo + larguraBarra / 2, base - h + 34];
  });
  const barbante = pontos
    .map(([x, y], i) => (i === 0 ? `M ${x} ${y}` : `Q ${(pontos[i - 1][0] + x) / 2} ${Math.max(pontos[i - 1][1], y) + 46} ${x} ${y}`))
    .join(" ");
  const nos = pontos.map(([x, y]) => `  <circle cx="${x}" cy="${y}" r="6" fill="#8a6d3b" stroke="#5d4722" stroke-width="2"/>`).join("\n");

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${largura}" height="${altura}" viewBox="0 0 ${largura} ${altura}">`,
    `  <rect width="${largura}" height="${altura}" fill="#f7efdc"/>`,
    `  <text x="${largura / 2}" y="48" text-anchor="middle" font-family="Georgia, serif" font-size="27" font-weight="bold" fill="#3a2c1c">ARA 617 · plano de sincronização da demo</text>`,
    `  <text x="${largura / 2}" y="76" text-anchor="middle" font-family="Georgia, serif" font-size="16" fill="#6b5636">${plano.resumo.total} notas entre app A e app B (simulação local) — marcadores ligados por barbante</text>`,
    barras,
    `  <path d="${barbante}" fill="none" stroke="#8a6d3b" stroke-width="3" stroke-dasharray="7 5" stroke-linecap="round"/>`,
    nos,
    `  <line x1="60" y1="${base}" x2="${largura - 60}" y2="${base}" stroke="#8a6d3b" stroke-width="3"/>`,
    `</svg>`,
    ``,
  ].join("\n");
}

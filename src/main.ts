// main.ts — CLI do ARA 617 Sincronizador de Notas.
//
//   bin/ara617 demo [--json]                 simulação local determinística
//   bin/ara617 plano <pastaA> <pastaB> [--json]
//   bin/ara617 diff <pastaA> <pastaB> <id>
//   bin/ara617 aplicar <pastaA> <pastaB> [--estrategia X] [--confirmar]
//   bin/ara617 status                        integração configurada (segredo mascarado)
//   bin/ara617 grafico [arquivo]             SVG determinístico
//   bin/ara617 serve [--porta 6170]
//   bin/ara617 help | --version
//
// As pastas são sempre indicadas explicitamente pelo usuário (ex.:
// a pasta local que o seu app de notas já sincroniza). Sem
// --confirmar, `aplicar` só mostra o que faria. Nada sai da máquina.

import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import {
  aplicarPlano, diffLinhas, lerReplica, mascararSegredo, montarPlano,
  resumirDiff, ErroNotas,
} from "./notas.ts";
import type { Estrategia } from "./notas.ts";
import { executarDemo, relatorioDemo } from "./demo.ts";
import { gerarGrafico } from "./grafico.ts";
import { servir, PORTA_PADRAO } from "./servidor.ts";

export const VERSAO = "1.0.0";

const AJUDA = `ARA 617 · Sincronizador de Notas ${VERSAO}
As mesmas notas em todos os apps.

Notas Markdown com frontmatter (id/titulo/tags/atualizado/base) em
duas pastas locais que VOCÊ indica — por exemplo a pasta que o seu
app de notas já mantém sincronizada. O 617 compara por hash SHA-256,
monta o plano (igual/copiar/atualizar/conflito), mostra o diff e só
grava com --confirmar. TypeScript no Node 22+, zero dependências,
nada sai desta máquina.

Uso:
  ./bin/ara617 demo                    simulação local (app A × app B fictícios)
  ./bin/ara617 demo --json             a mesma demo em JSON
  ./bin/ara617 plano pasta-a pasta-b   plano entre duas pastas suas
  ./bin/ara617 plano pasta-a pasta-b --json
  ./bin/ara617 diff pasta-a pasta-b <id>   diff de linhas de uma nota
  ./bin/ara617 aplicar pasta-a pasta-b     mostra o que faria (não grava)
  ./bin/ara617 aplicar pasta-a pasta-b --estrategia manter-ambas --confirmar
  ./bin/ara617 status                  integração externa configurada?
  ./bin/ara617 serve                   cadernos web em http://127.0.0.1:${PORTA_PADRAO}/
  ./bin/ara617 grafico [arq.svg]       imprime (ou grava) assets/grafico.svg
  ./bin/ara617 help                    esta ajuda

Estratégias de conflito: mais-recente (padrão), manter-ambas,
ignorar-conflitos. Experimente com as pastas de exemplo:
  ./bin/ara617 plano exemplo/app-a exemplo/app-b
`;

function opcao(args: string[], nome: string): string | undefined {
  const i = args.indexOf(nome);
  return i >= 0 ? args[i + 1] : undefined;
}

function posicionais(args: string[]): string[] {
  const saida: string[] = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--estrategia" || args[i] === "--porta") { i++; continue; }
    if (!args[i].startsWith("--")) saida.push(args[i]);
  }
  return saida;
}

function estrategiaDe(args: string[]): Estrategia {
  const valor = opcao(args, "--estrategia") ?? "mais-recente";
  if (valor !== "mais-recente" && valor !== "manter-ambas" && valor !== "ignorar-conflitos") {
    throw new ErroNotas(`estratégia inválida: ${valor} (use mais-recente, manter-ambas ou ignorar-conflitos)`);
  }
  return valor;
}

function imprimirPlano(pastaA: string, pastaB: string): ReturnType<typeof montarPlano> {
  const plano = montarPlano(lerReplica(pastaA), lerReplica(pastaB));
  for (const item of plano.itens) {
    const seta = item.de ? ` ${item.de.toUpperCase()}→${item.para?.toUpperCase()}` : "";
    console.log(`  [${item.estado.toUpperCase()}]${seta} ${item.id} — ${item.titulo}`);
    console.log(`      ${item.motivo}`);
  }
  const s = plano.resumo;
  console.log(`Plano: ${s.total} nota(s) · ${s.iguais} igual(is) · ${s.copias} cópia(s) · ${s.atualizacoes} atualização(ões) · ${s.conflitos} conflito(s)`);
  return plano;
}

export function executar(argv: string[]): number {
  const [comando, ...args] = argv;
  try {
    switch (comando) {
      case undefined:
      case "help":
      case "--help":
      case "-h":
        console.log(AJUDA);
        return 0;
      case "--version":
      case "versao":
        console.log(`ara617-sincronizador-de-notas ${VERSAO}`);
        return 0;
      case "demo": {
        const resultado = executarDemo();
        if (args.includes("--json")) {
          console.log(JSON.stringify({
            simulacao: true,
            plano: resultado.plano,
            conflito: resultado.conflito,
          }, null, 2));
        } else {
          process.stdout.write(relatorioDemo(resultado));
        }
        const s = resultado.plano.resumo;
        return s.total === 5 && s.iguais === 1 && s.copias === 2 && s.atualizacoes === 1 && s.conflitos === 1 ? 0 : 1;
      }
      case "grafico": {
        const svg = gerarGrafico();
        const destino = posicionais(args)[0];
        if (destino) {
          writeFileSync(destino, svg);
          console.log(`Gráfico gravado em ${destino}`);
        } else {
          process.stdout.write(svg);
        }
        return 0;
      }
      case "serve": {
        const porta = Number(opcao(args, "--porta") ?? PORTA_PADRAO);
        if (!Number.isInteger(porta) || porta < 1 || porta > 65535) {
          throw new ErroNotas(`porta inválida: ${opcao(args, "--porta")}`);
        }
        servir(porta);
        return 0;
      }
      case "plano": {
        const [pastaA, pastaB] = posicionais(args);
        if (!pastaA || !pastaB) throw new ErroNotas("uso: plano <pastaA> <pastaB> [--json]");
        if (args.includes("--json")) {
          console.log(JSON.stringify(montarPlano(lerReplica(pastaA), lerReplica(pastaB)), null, 2));
        } else {
          console.log(`Plano entre ${pastaA} (A) e ${pastaB} (B):`);
          imprimirPlano(pastaA, pastaB);
        }
        return 0;
      }
      case "diff": {
        const [pastaA, pastaB, id] = posicionais(args);
        if (!pastaA || !pastaB || !id) throw new ErroNotas("uso: diff <pastaA> <pastaB> <id>");
        const na = lerReplica(pastaA).find((n) => n.id === id);
        const nb = lerReplica(pastaB).find((n) => n.id === id);
        if (!na && !nb) throw new ErroNotas(`nota "${id}" não existe em nenhuma das pastas`);
        if (!na || !nb) {
          console.log(`"${id}" só existe no app ${na ? "A" : "B"} — o plano manda copiar, não há diff.`);
          return 0;
        }
        const diff = diffLinhas(na.corpo, nb.corpo);
        for (const linha of diff) {
          const sinal = linha.tipo === "igual" ? " " : linha.tipo === "so-a" ? "-" : "+";
          console.log(`${sinal} ${linha.texto}`);
        }
        const d = resumirDiff(diff);
        console.log(`Diff: ${d.iguais} linha(s) iguais · ${d.soA} só no A · ${d.soB} só no B`);
        return 0;
      }
      case "aplicar": {
        const [pastaA, pastaB] = posicionais(args);
        if (!pastaA || !pastaB) throw new ErroNotas("uso: aplicar <pastaA> <pastaB> [--estrategia X] [--confirmar]");
        const estrategia = estrategiaDe(args);
        console.log(`Plano entre ${pastaA} (A) e ${pastaB} (B), estratégia ${estrategia}:`);
        imprimirPlano(pastaA, pastaB);
        if (!args.includes("--confirmar")) {
          console.log("\nNada foi gravado. Repita com --confirmar para aplicar nestas duas pastas.");
          return 0;
        }
        const acoes = aplicarPlano(pastaA, pastaB, estrategia);
        if (acoes.length === 0) console.log("\nNada a fazer: as réplicas já estão iguais.");
        for (const acao of acoes) console.log(`  ✓ ${acao.id}: ${acao.acao} (${acao.destino})`);
        console.log("\nDepois de aplicar:");
        imprimirPlano(pastaA, pastaB);
        return 0;
      }
      case "status": {
        // Integração externa só existe se o usuário configurar; o
        // segredo nunca é impresso, só mascarado (••••1234).
        const url = process.env.ARA617_URL;
        const token = process.env.ARA617_TOKEN;
        if (!url && !token) {
          console.log("Nenhuma integração externa configurada — e nenhuma é necessária:");
          console.log("o 617 trabalha com as pastas locais que você indicar (plano/aplicar).");
          console.log("Se um dia quiser apontar para um serviço seu, defina ARA617_URL e");
          console.log("ARA617_TOKEN no ambiente; o token só aparece mascarado aqui.");
        } else {
          console.log(`ARA617_URL: ${url ?? "(não definida)"}`);
          console.log(`ARA617_TOKEN: ${mascararSegredo(token)}`);
          console.log("Nenhuma conexão é aberta por este comando.");
        }
        return 0;
      }
      default:
        console.error(`Comando desconhecido: ${comando}\n`);
        console.error(AJUDA);
        return 2;
    }
  } catch (erro) {
    console.error(`Erro: ${erro instanceof Error ? erro.message : String(erro)}`);
    return 1;
  }
}

const executadoDireto =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (executadoDireto) {
  process.exitCode = executar(process.argv.slice(2));
}

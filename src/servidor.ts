// servidor.ts — HTTP local do ARA 617, só em 127.0.0.1:6170.
//
// Rotas: GET / (cadernos abertos), GET /api/health, GET /api/demo
// (simulação local rotulada), POST /api/plano e POST /api/diff com
// notas em memória no corpo JSON. O servidor nunca lê nem grava
// pastas do usuário e nunca fala com a rede externa — aplicar de
// verdade é pelo CLI, nas pastas indicadas explicitamente.

import { createServer } from "node:http";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import { analisarNota, diffLinhas, montarPlano, resumirDiff, ErroNotas } from "./notas.ts";
import type { Nota } from "./notas.ts";
import { executarDemo } from "./demo.ts";
import { paginaHtml } from "./pagina.ts";

export const PORTA_PADRAO = 6170;
const LIMITE_CORPO = 512 * 1024;

function responderJson(res: ServerResponse, status: number, dados: unknown): void {
  const corpo = JSON.stringify(dados);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(corpo),
    "cache-control": "no-store",
  });
  res.end(corpo);
}

function erroJson(res: ServerResponse, status: number, mensagem: string): void {
  responderJson(res, status, { ok: false, erro: mensagem });
}

async function lerJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  const pedacos: Buffer[] = [];
  let total = 0;
  for await (const pedaco of req) {
    const buffer = pedaco as Buffer;
    total += buffer.length;
    if (total > LIMITE_CORPO) throw new ErroNotas("corpo da requisição grande demais");
    pedacos.push(buffer);
  }
  const texto = Buffer.concat(pedacos).toString("utf8").trim();
  if (!texto) return {};
  try {
    const dados = JSON.parse(texto) as unknown;
    if (!dados || typeof dados !== "object" || Array.isArray(dados)) {
      throw new ErroNotas("o corpo precisa ser um objeto JSON");
    }
    return dados as Record<string, unknown>;
  } catch (erro) {
    if (erro instanceof ErroNotas) throw erro;
    throw new ErroNotas("JSON inválido no corpo da requisição");
  }
}

function notasDoCorpo(valor: unknown, campo: string): Nota[] {
  if (!Array.isArray(valor)) {
    throw new ErroNotas(`campo "${campo}" precisa ser uma lista de {nome, conteudo}`);
  }
  return valor.map((item, i) => {
    const obj = item as Record<string, unknown>;
    if (!obj || typeof obj.conteudo !== "string") {
      throw new ErroNotas(`${campo}[${i}]: falta "conteudo" (texto Markdown da nota)`);
    }
    const nome = typeof obj.nome === "string" ? obj.nome : `nota-${i}.md`;
    return analisarNota(obj.conteudo, nome);
  });
}

function resumoNota(nota: Nota) {
  return {
    id: nota.id, titulo: nota.titulo, tags: nota.tags,
    atualizado: nota.atualizado, arquivo: nota.arquivo, hash: nota.hash,
  };
}

const ROTAS: Record<string, string[]> = {
  "/": ["GET"],
  "/api/health": ["GET"],
  "/api/saude": ["GET"],
  "/api/demo": ["GET"],
  "/api/plano": ["POST"],
  "/api/diff": ["POST"],
};

export function criarServidor(): Server {
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://127.0.0.1");
      const caminho = url.pathname;
      const metodo = req.method ?? "GET";
      const metodos = ROTAS[caminho];
      if (!metodos) return erroJson(res, 404, `rota não encontrada: ${caminho}`);
      if (!metodos.includes(metodo)) {
        res.setHeader("allow", metodos.join(", "));
        return erroJson(res, 405, `método ${metodo} não permitido em ${caminho}`);
      }

      if (caminho === "/") {
        const html = paginaHtml();
        res.writeHead(200, {
          "content-type": "text/html; charset=utf-8",
          "content-length": Buffer.byteLength(html),
          "cache-control": "no-store",
        });
        return res.end(html);
      }
      if (caminho === "/api/health" || caminho === "/api/saude") {
        return responderJson(res, 200, {
          ok: true, agente: "ara617-sincronizador-de-notas", porta: PORTA_PADRAO, local: true,
        });
      }
      if (caminho === "/api/demo") {
        const demo = executarDemo();
        return responderJson(res, 200, {
          ok: true,
          simulacao: true,
          notasA: demo.notasA.map(resumoNota),
          notasB: demo.notasB.map(resumoNota),
          plano: demo.plano,
          conflito: demo.conflito,
        });
      }
      if (caminho === "/api/plano") {
        const corpo = await lerJson(req);
        const a = notasDoCorpo(corpo.a, "a");
        const b = notasDoCorpo(corpo.b, "b");
        return responderJson(res, 200, { ok: true, plano: montarPlano(a, b) });
      }
      if (caminho === "/api/diff") {
        const corpo = await lerJson(req);
        if (typeof corpo.a !== "string" || typeof corpo.b !== "string") {
          throw new ErroNotas('campos "a" e "b" precisam ser textos');
        }
        const diff = diffLinhas(corpo.a, corpo.b);
        return responderJson(res, 200, { ok: true, diff, resumo: resumirDiff(diff) });
      }
      return erroJson(res, 404, `rota não encontrada: ${caminho}`);
    } catch (erro) {
      if (erro instanceof ErroNotas) return erroJson(res, 400, erro.message);
      return erroJson(res, 400, erro instanceof Error ? erro.message : "erro inesperado");
    }
  });
}

export function servir(porta = PORTA_PADRAO): Server {
  const servidor = criarServidor();
  servidor.listen(porta, "127.0.0.1", () => {
    console.log(`ARA 617 · Sincronizador de Notas — cadernos em http://127.0.0.1:${porta}/`);
    console.log("Simulação local na tela; aplicar de verdade só pelo CLI, nas pastas que você indicar.");
    console.log("Ctrl+C encerra.");
  });
  return servidor;
}

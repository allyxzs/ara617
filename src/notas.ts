// notas.ts — núcleo do ARA 617 Sincronizador de Notas.
//
// Notas Markdown com frontmatter (id/titulo/tags/atualizado/base),
// réplicas locais (pastas indicadas explicitamente pelo usuário),
// hash SHA-256 do conteúdo, plano de sincronização
// (igual/copiar/atualizar/conflito), diff de linhas e resolução.
//
// O campo `base` guarda o hash do conteúdo na última sincronização.
// É ele que separa "atualizar" de "conflito": se só um lado mudou
// desde a base, o outro lado recebe a atualização; se os dois
// mudaram e divergem, é conflito — nunca sobrescrevemos em silêncio.
// Sem `base` e com conteúdos diferentes, também é conflito (não há
// como provar quem mudou). Tudo local, só stdlib, zero rede.

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";

export class ErroNotas extends Error {}

export interface Nota {
  id: string;
  titulo: string;
  tags: string[];
  atualizado: string; // ISO 8601
  base: string | null; // hash na última sincronização
  corpo: string;
  arquivo: string; // nome do arquivo na réplica (ex.: receita-bolo.md)
  hash: string; // SHA-256 do conteúdo (titulo+tags+corpo)
}

export type EstadoNota = "igual" | "copiar" | "atualizar" | "conflito";

export interface ItemPlano {
  id: string;
  titulo: string;
  estado: EstadoNota;
  de: "a" | "b" | null; // origem quando copiar/atualizar
  para: "a" | "b" | null;
  hashA: string | null;
  hashB: string | null;
  atualizadoA: string | null;
  atualizadoB: string | null;
  motivo: string;
}

export interface Plano {
  itens: ItemPlano[];
  resumo: { total: number; iguais: number; copias: number; atualizacoes: number; conflitos: number };
}

export type Estrategia = "mais-recente" | "manter-ambas" | "ignorar-conflitos";

const ID_RE = /^[a-z0-9][a-z0-9-]*$/;

export function hashConteudo(titulo: string, tags: string[], corpo: string): string {
  const normalizado = `${titulo.trim()}\n${[...tags].sort().join(",")}\n${corpo.replace(/\r\n/g, "\n").trim()}`;
  return createHash("sha256").update(normalizado, "utf8").digest("hex");
}

export function mascararSegredo(segredo: string | undefined | null): string {
  if (!segredo) return "(nenhum)";
  if (segredo.length <= 4) return "••••";
  return `••••${segredo.slice(-4)}`;
}

function parseTags(valor: string): string[] {
  const limpo = valor.trim().replace(/^\[/, "").replace(/\]$/, "");
  if (!limpo) return [];
  return limpo.split(",").map((t) => t.trim().replace(/^["']|["']$/g, "")).filter(Boolean);
}

/** Analisa uma nota Markdown com frontmatter. Lança ErroNotas se inválida. */
export function analisarNota(texto: string, arquivo = "nota.md"): Nota {
  const normalizado = texto.replace(/\r\n/g, "\n");
  if (!normalizado.startsWith("---\n")) {
    throw new ErroNotas(`${arquivo}: falta o frontmatter (--- id/titulo/tags/atualizado ---)`);
  }
  const fim = normalizado.indexOf("\n---\n", 4);
  if (fim < 0) throw new ErroNotas(`${arquivo}: frontmatter não fechado com ---`);
  const campos = new Map<string, string>();
  for (const linha of normalizado.slice(4, fim).split("\n")) {
    const m = linha.match(/^([A-Za-z_-]+):\s*(.*)$/);
    if (m) campos.set(m[1].toLowerCase(), m[2].trim());
  }
  const id = campos.get("id") ?? "";
  if (!ID_RE.test(id)) throw new ErroNotas(`${arquivo}: id inválido ou ausente: "${id}" (use a-z, 0-9 e hífen)`);
  const titulo = campos.get("titulo") ?? campos.get("título") ?? "";
  if (!titulo) throw new ErroNotas(`${arquivo}: titulo ausente no frontmatter`);
  const atualizado = campos.get("atualizado") ?? "";
  if (!atualizado || Number.isNaN(Date.parse(atualizado))) {
    throw new ErroNotas(`${arquivo}: atualizado ausente ou não é data ISO: "${atualizado}"`);
  }
  const tags = parseTags(campos.get("tags") ?? "");
  const baseBruta = (campos.get("base") ?? "").trim();
  const base = /^[0-9a-f]{64}$/.test(baseBruta) ? baseBruta : null;
  const corpo = normalizado.slice(fim + 5).replace(/^\n+/, "").replace(/\s+$/, "");
  return {
    id, titulo, tags, atualizado, base, corpo,
    arquivo: basename(arquivo),
    hash: hashConteudo(titulo, tags, corpo),
  };
}

/** Serializa a nota de forma canônica (determinística). */
export function serializarNota(nota: Nota, base: string | null = nota.base): string {
  const linhas = [
    "---",
    `id: ${nota.id}`,
    `titulo: ${nota.titulo}`,
    `tags: [${nota.tags.join(", ")}]`,
    `atualizado: ${nota.atualizado}`,
  ];
  if (base) linhas.push(`base: ${base}`);
  linhas.push("---", "", nota.corpo, "");
  return linhas.join("\n");
}

/** Lê todas as notas .md de uma pasta local indicada pelo usuário. */
export function lerReplica(pasta: string): Nota[] {
  if (!existsSync(pasta)) throw new ErroNotas(`pasta não encontrada: ${pasta}`);
  const notas: Nota[] = [];
  const vistos = new Set<string>();
  for (const nome of readdirSync(pasta).sort()) {
    if (!nome.endsWith(".md")) continue;
    const nota = analisarNota(readFileSync(join(pasta, nome), "utf8"), nome);
    if (vistos.has(nota.id)) throw new ErroNotas(`${pasta}: id duplicado "${nota.id}"`);
    vistos.add(nota.id);
    notas.push(nota);
  }
  return notas.sort((x, y) => x.id.localeCompare(y.id));
}

function itemDe(nota: Nota, estado: EstadoNota, de: "a" | "b" | null, motivo: string): ItemPlano {
  return {
    id: nota.id, titulo: nota.titulo, estado, de,
    para: de === "a" ? "b" : de === "b" ? "a" : null,
    hashA: null, hashB: null, atualizadoA: null, atualizadoB: null, motivo,
  };
}

/** Monta o plano de sincronização entre duas réplicas (listas de notas). */
export function montarPlano(a: Nota[], b: Nota[]): Plano {
  const mapaA = new Map(a.map((n) => [n.id, n]));
  const mapaB = new Map(b.map((n) => [n.id, n]));
  const ids = [...new Set([...mapaA.keys(), ...mapaB.keys()])].sort();
  const itens: ItemPlano[] = [];
  for (const id of ids) {
    const na = mapaA.get(id);
    const nb = mapaB.get(id);
    let item: ItemPlano;
    if (na && !nb) {
      item = itemDe(na, "copiar", "a", "só existe no app A");
    } else if (nb && !na) {
      item = itemDe(nb, "copiar", "b", "só existe no app B");
    } else if (na && nb && na.hash === nb.hash) {
      item = itemDe(na, "igual", null, "hashes idênticos nos dois lados");
    } else if (na && nb) {
      const base = na.base ?? nb.base;
      const mudouA = base !== null && na.hash !== base;
      const mudouB = base !== null && nb.hash !== base;
      if (base !== null && mudouA && !mudouB) {
        item = itemDe(na, "atualizar", "a", "só o app A mudou desde a última sincronização");
      } else if (base !== null && mudouB && !mudouA) {
        item = itemDe(nb, "atualizar", "b", "só o app B mudou desde a última sincronização");
      } else if (base !== null) {
        item = itemDe(na, "conflito", null, "os dois lados mudaram desde a última sincronização e divergem");
      } else {
        item = itemDe(na, "conflito", null, "conteúdos diferentes e sem hash-base para provar quem mudou");
      }
    } else {
      continue;
    }
    item.hashA = na?.hash ?? null;
    item.hashB = nb?.hash ?? null;
    item.atualizadoA = na?.atualizado ?? null;
    item.atualizadoB = nb?.atualizado ?? null;
    itens.push(item);
  }
  const contar = (e: EstadoNota) => itens.filter((i) => i.estado === e).length;
  return {
    itens,
    resumo: {
      total: itens.length,
      iguais: contar("igual"),
      copias: contar("copiar"),
      atualizacoes: contar("atualizar"),
      conflitos: contar("conflito"),
    },
  };
}

export interface LinhaDiff {
  tipo: "igual" | "so-a" | "so-b";
  texto: string;
}

/** Diff de linhas por LCS (programação dinâmica), determinístico. */
export function diffLinhas(textoA: string, textoB: string): LinhaDiff[] {
  const a = textoA.replace(/\r\n/g, "\n").split("\n");
  const b = textoB.replace(/\r\n/g, "\n").split("\n");
  const dp: number[][] = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const saida: LinhaDiff[] = [];
  let i = 0, j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { saida.push({ tipo: "igual", texto: a[i] }); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { saida.push({ tipo: "so-a", texto: a[i] }); i++; }
    else { saida.push({ tipo: "so-b", texto: b[j] }); j++; }
  }
  while (i < a.length) saida.push({ tipo: "so-a", texto: a[i++] });
  while (j < b.length) saida.push({ tipo: "so-b", texto: b[j++] });
  return saida;
}

export function resumirDiff(diff: LinhaDiff[]): { iguais: number; soA: number; soB: number } {
  return {
    iguais: diff.filter((l) => l.tipo === "igual").length,
    soA: diff.filter((l) => l.tipo === "so-a").length,
    soB: diff.filter((l) => l.tipo === "so-b").length,
  };
}

export interface AcaoAplicada {
  id: string;
  acao: string;
  destino: string;
}

/**
 * Aplica o plano SOMENTE nas duas pastas locais passadas explicitamente.
 * Copiar/atualizar grava a nota vencedora nos dois lados com
 * `base` = hash atual (a próxima comparação vira "igual").
 * Conflito segue a estratégia: mais-recente (vence o `atualizado`
 * maior; empate vira manter-ambas), manter-ambas (a versão do B é
 * preservada como `<id>-conflito-b` nos dois lados) ou
 * ignorar-conflitos (não toca nos conflitantes).
 */
export function aplicarPlano(pastaA: string, pastaB: string, estrategia: Estrategia): AcaoAplicada[] {
  const a = lerReplica(pastaA);
  const b = lerReplica(pastaB);
  const plano = montarPlano(a, b);
  const mapaA = new Map(a.map((n) => [n.id, n]));
  const mapaB = new Map(b.map((n) => [n.id, n]));
  mkdirSync(pastaA, { recursive: true });
  mkdirSync(pastaB, { recursive: true });
  const acoes: AcaoAplicada[] = [];

  const gravarAmbos = (nota: Nota) => {
    const texto = serializarNota(nota, nota.hash);
    writeFileSync(join(pastaA, nota.arquivo), texto);
    writeFileSync(join(pastaB, nota.arquivo), texto);
  };

  for (const item of plano.itens) {
    if (item.estado === "igual") continue;
    if (item.estado === "copiar" || item.estado === "atualizar") {
      const vencedora = (item.de === "a" ? mapaA : mapaB).get(item.id)!;
      gravarAmbos(vencedora);
      acoes.push({
        id: item.id,
        acao: `${item.estado} ${item.de?.toUpperCase()}→${item.para?.toUpperCase()}`,
        destino: vencedora.arquivo,
      });
      continue;
    }
    // conflito
    const na = mapaA.get(item.id)!;
    const nb = mapaB.get(item.id)!;
    if (estrategia === "ignorar-conflitos") {
      acoes.push({ id: item.id, acao: "conflito ignorado (nada gravado)", destino: na.arquivo });
      continue;
    }
    const empate = na.atualizado === nb.atualizado;
    if (estrategia === "mais-recente" && !empate) {
      const vencedora = na.atualizado > nb.atualizado ? na : nb;
      gravarAmbos(vencedora);
      acoes.push({
        id: item.id,
        acao: `conflito resolvido: venceu a mais recente (${vencedora === na ? "A" : "B"}, ${vencedora.atualizado})`,
        destino: vencedora.arquivo,
      });
      continue;
    }
    // manter-ambas (ou empate no mais-recente): A fica com o id,
    // a versão do B vira nota própria nos dois lados.
    gravarAmbos(na);
    const copiaB: Nota = {
      ...nb,
      id: `${nb.id}-conflito-b`,
      titulo: `${nb.titulo} (versão do app B)`,
      arquivo: `${nb.id}-conflito-b.md`,
    };
    copiaB.hash = hashConteudo(copiaB.titulo, copiaB.tags, copiaB.corpo);
    gravarAmbos(copiaB);
    acoes.push({
      id: item.id,
      acao: empate && estrategia === "mais-recente"
        ? "conflito com empate de data: mantidas as duas versões"
        : "conflito resolvido mantendo as duas versões",
      destino: copiaB.arquivo,
    });
  }
  return acoes;
}

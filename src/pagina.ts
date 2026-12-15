// pagina.ts — UI-objeto do ARA 617: dois cadernos abertos sobre a
// mesa de madeira, ligados por barbante, com marcadores de página
// coloridos nas bordas. HTML/CSS/JS inline, sem CDN nem fonte
// externa. Os dados vêm de GET /api/demo (simulação local rotulada);
// clicar numa nota destaca o barbante dela e abre o bilhete de
// detalhe; os botões de estratégia mostram como o conflito seria
// resolvido. Nada aqui grava arquivo nem fala com a rede externa.

export function paginaHtml(): string {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ARA 617 · Sincronizador de Notas</title>
<style>
  * { box-sizing: border-box; margin: 0; }
  body {
    font-family: Georgia, "Times New Roman", serif; color: #3a2c1c; min-height: 100vh;
    background:
      repeating-linear-gradient(90deg, rgba(0,0,0,.14) 0 2px, transparent 2px 148px),
      repeating-linear-gradient(0deg, rgba(255,220,170,.05) 0 3px, transparent 3px 9px),
      linear-gradient(160deg, #7a5230, #5d3d22 55%, #4c3119);
    padding: 26px 18px 40px;
  }
  .placa {
    max-width: 1080px; margin: 0 auto 20px; text-align: center; color: #f3e3bd;
    background: linear-gradient(180deg, #8a6d3b, #6e5628); border: 2px solid #4c3a17;
    border-radius: 8px; padding: 12px 18px; box-shadow: 0 4px 14px rgba(0,0,0,.45), inset 0 1px 0 rgba(255,240,200,.5);
  }
  .placa h1 { font-size: 27px; letter-spacing: .5px; }
  .placa p { font-style: italic; font-size: 15px; margin-top: 3px; }
  .mesa { position: relative; max-width: 1080px; margin: 0 auto; display: flex; gap: 92px; justify-content: center; }
  #barbantes { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 3; }
  #barbantes path { fill: none; stroke: #c9a45c; stroke-width: 3; stroke-dasharray: 7 5; stroke-linecap: round; opacity: .85; transition: opacity .2s; }
  #barbantes path.conflito { stroke: #d96a5a; }
  #barbantes path.ativo { stroke-width: 5.5; opacity: 1; }
  #barbantes path.apagado { opacity: .18; }
  .caderno {
    position: relative; flex: 1 1 0; max-width: 470px; border-radius: 6px 14px 14px 6px;
    background: linear-gradient(90deg, #274b63 0 14px, #fdf6e0 14px);
    box-shadow: 0 14px 30px rgba(0,0,0,.5), inset -6px 0 14px rgba(120,90,40,.18);
    padding: 20px 22px 30px 44px;
  }
  .caderno.direito {
    border-radius: 14px 6px 6px 14px;
    background: linear-gradient(270deg, #6e2f35 0 14px, #fdf6e0 14px);
    padding: 20px 44px 30px 22px;
    box-shadow: 0 14px 30px rgba(0,0,0,.5), inset 6px 0 14px rgba(120,90,40,.18);
  }
  .caderno::before { /* pauta + margem vermelha */
    content: ""; position: absolute; inset: 64px 0 18px 0; pointer-events: none;
    background:
      linear-gradient(90deg, transparent 0 58px, rgba(200,80,80,.45) 58px 60px, transparent 60px),
      repeating-linear-gradient(0deg, transparent 0 63px, rgba(90,120,160,.35) 63px 64px);
  }
  .caderno.direito::before {
    background:
      linear-gradient(270deg, transparent 0 58px, rgba(200,80,80,.45) 58px 60px, transparent 60px),
      repeating-linear-gradient(0deg, transparent 0 63px, rgba(90,120,160,.35) 63px 64px);
  }
  .espiral { position: absolute; top: 74px; bottom: 26px; width: 18px; display: flex; flex-direction: column; justify-content: space-between; z-index: 2; }
  .caderno .espiral { left: 20px; }
  .caderno.direito .espiral { right: 20px; left: auto; }
  .espiral i { width: 16px; height: 9px; border: 3px solid #9aa3ab; border-radius: 50%; background: transparent; box-shadow: 0 1px 2px rgba(0,0,0,.35); }
  .caderno h2 { font-family: "Segoe Print", "Bradley Hand", "Comic Sans MS", cursive; font-size: 22px; text-align: center; }
  .caderno .sub { text-align: center; font-size: 13px; font-style: italic; color: #7a6547; margin-bottom: 14px; }
  .nota {
    position: relative; z-index: 2; height: 64px; display: flex; flex-direction: column; justify-content: center;
    padding: 4px 92px 4px 26px; cursor: pointer; border-radius: 4px;
  }
  .caderno.direito .nota { padding: 4px 26px 4px 92px; text-align: right; }
  .nota:hover, .nota.selecionada { background: rgba(255, 214, 120, .35); }
  .nota .titulo { font-family: "Segoe Print", "Bradley Hand", "Comic Sans MS", cursive; font-size: 17px; line-height: 1.15; }
  .nota .meta { font-size: 12px; color: #7a6547; }
  .nota.ausente { cursor: default; color: #b3a284; }
  .nota.ausente .titulo { font-size: 15px; font-style: italic; }
  .carimbo {
    position: absolute; top: 50%; transform: translateY(-50%) rotate(-8deg);
    font-family: "Courier New", monospace; font-weight: bold; font-size: 11px; letter-spacing: 1px;
    border: 2px solid currentColor; border-radius: 3px; padding: 2px 6px; background: rgba(253,246,224,.75);
  }
  .caderno .carimbo { right: 6px; }
  .caderno.direito .carimbo { left: 6px; right: auto; transform: translateY(-50%) rotate(8deg); }
  .carimbo.igual { color: #4a7c59; } .carimbo.copiar { color: #2f5d8a; }
  .carimbo.atualizar { color: #b07a1e; } .carimbo.conflito { color: #b03a3a; }
  .marcador { /* fita marcadora pendurada */
    position: absolute; bottom: -34px; width: 22px; height: 58px; z-index: 1;
    clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 82%, 0 100%);
    box-shadow: 0 4px 8px rgba(0,0,0,.4);
  }
  .aba { /* marcador adesivo na borda externa */
    position: absolute; width: 34px; height: 20px; border-radius: 3px; z-index: 1;
    font-size: 11px; font-weight: bold; color: #fff; display: flex; align-items: center; justify-content: center;
    box-shadow: 0 2px 5px rgba(0,0,0,.35);
  }
  .caderno .aba { left: -16px; }
  .caderno.direito .aba { right: -16px; }
  .controles { max-width: 1080px; margin: 56px auto 0; display: flex; flex-wrap: wrap; gap: 10px; align-items: center; justify-content: center; }
  .controles span { color: #f3e3bd; font-style: italic; }
  button {
    font-family: inherit; font-size: 15px; cursor: pointer; color: #3a2c1c;
    background: linear-gradient(180deg, #fdf6e0, #ead9ae); border: 2px solid #8a6d3b;
    border-radius: 20px; padding: 7px 18px; box-shadow: 0 3px 8px rgba(0,0,0,.4);
  }
  button.ativo { background: linear-gradient(180deg, #c98a2d, #a96f1c); color: #fff8e6; border-color: #6e4a10; }
  .bilhete {
    max-width: 760px; margin: 22px auto 0; background: #fffbe9; border-radius: 3px;
    padding: 20px 26px 22px; box-shadow: 0 10px 24px rgba(0,0,0,.45); transform: rotate(-.6deg);
    background-image: repeating-linear-gradient(0deg, transparent 0 27px, rgba(90,120,160,.22) 27px 28px);
  }
  .bilhete h3 { font-family: "Segoe Print", "Bradley Hand", "Comic Sans MS", cursive; font-size: 19px; margin-bottom: 6px; }
  .bilhete p, .bilhete li { font-size: 15px; line-height: 28px; }
  .bilhete code { font-family: "Courier New", monospace; font-size: 13px; }
  .bilhete pre { font-family: "Courier New", monospace; font-size: 13.5px; line-height: 1.55; background: rgba(240,228,196,.6); padding: 10px 14px; border-radius: 4px; overflow-x: auto; margin: 8px 0; }
  .bilhete .so-a { color: #b03a3a; } .bilhete .so-b { color: #2f7a4a; }
  footer { text-align: center; color: #d9c49a; font-size: 13.5px; margin-top: 30px; font-style: italic; }
  @media (max-width: 820px) { .mesa { flex-direction: column; gap: 44px; align-items: center; } #barbantes { display: none; } .caderno { width: 100%; } }
</style>
</head>
<body>
  <div class="placa">
    <h1>ARA 617 · Sincronizador de Notas</h1>
    <p>as mesmas notas em todos os apps — cadernos abertos, barbante e marcadores</p>
  </div>

  <div class="mesa" id="mesa">
    <svg id="barbantes" aria-hidden="true"></svg>
    <section class="caderno" id="caderno-a" aria-label="Caderno do app A">
      <div class="espiral"></div>
      <h2>App A</h2><p class="sub">réplica local · pasta indicada por você</p>
      <div class="notas"></div>
    </section>
    <section class="caderno direito" id="caderno-b" aria-label="Caderno do app B">
      <div class="espiral"></div>
      <h2>App B</h2><p class="sub">réplica local · pasta indicada por você</p>
      <div class="notas"></div>
    </section>
  </div>

  <div class="controles">
    <span>se houver conflito:</span>
    <button data-estrategia="mais-recente" class="ativo">vence a mais recente</button>
    <button data-estrategia="manter-ambas">manter as duas</button>
    <button data-estrategia="ignorar-conflitos">não tocar</button>
    <button id="recalcular">↻ recalcular plano</button>
  </div>

  <article class="bilhete" id="bilhete"><h3>Amarrando o barbante…</h3><p>Carregando o plano da simulação local.</p></article>

  <footer>simulação local com notas fictícias · nada sai desta máquina (127.0.0.1:6170) · aplicar de verdade só nas pastas que você indicar no terminal</footer>

<script>
"use strict";
const ROTULO = { igual: "IGUAL", copiar: "COPIAR", atualizar: "ATUALIZAR", conflito: "CONFLITO" };
const CORES = { igual: "#4a7c59", copiar: "#2f5d8a", atualizar: "#c98a2d", conflito: "#b03a3a" };
let dados = null, estrategia = "mais-recente", selecionada = null;

document.querySelectorAll(".espiral").forEach(e => { e.innerHTML = "<i></i>".repeat(9); });

function esc(s) { return String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c])); }

function desenharCaderno(lado) {
  const caixa = document.querySelector("#caderno-" + lado + " .notas");
  const notas = lado === "a" ? dados.notasA : dados.notasB;
  const porId = Object.fromEntries(notas.map(n => [n.id, n]));
  caixa.innerHTML = dados.plano.itens.map(item => {
    const nota = porId[item.id];
    const seta = item.de ? (item.de === lado ? " →" : " ←") : "";
    if (!nota) return '<div class="nota ausente" data-id="' + item.id + '"><span class="titulo">— ausente aqui —</span>' +
      '<span class="meta">' + esc(item.id) + '</span>' +
      '<span class="carimbo ' + item.estado + '">' + ROTULO[item.estado] + seta + '</span></div>';
    return '<div class="nota' + (selecionada === item.id ? " selecionada" : "") + '" data-id="' + item.id + '" tabindex="0">' +
      '<span class="titulo">' + esc(nota.titulo) + '</span>' +
      '<span class="meta">' + esc(nota.arquivo) + " · " + esc(nota.atualizado.slice(0, 10)) + " · #" + nota.hash.slice(0, 8) + '</span>' +
      '<span class="carimbo ' + item.estado + '">' + ROTULO[item.estado] + seta + '</span></div>';
  }).join("");
  const caderno = document.querySelector("#caderno-" + lado);
  caderno.querySelectorAll(".marcador,.aba").forEach(e => e.remove());
  const fita = document.createElement("div");
  fita.className = "marcador";
  fita.style.background = lado === "a" ? "#b03a3a" : "#2f5d8a";
  fita.style[lado === "a" ? "right" : "left"] = "54px";
  caderno.appendChild(fita);
  ["igual", "copiar", "atualizar", "conflito"].forEach((estado, i) => {
    const n = dados.plano.itens.filter(x => x.estado === estado).length;
    const aba = document.createElement("div");
    aba.className = "aba"; aba.style.background = CORES[estado];
    aba.style.top = (96 + i * 52) + "px"; aba.textContent = n;
    aba.title = ROTULO[estado] + ": " + n;
    caderno.appendChild(aba);
  });
  caixa.querySelectorAll(".nota").forEach(el => {
    el.addEventListener("click", () => selecionar(el.dataset.id));
    el.addEventListener("keydown", e => { if (e.key === "Enter") selecionar(el.dataset.id); });
  });
}

function desenharBarbantes() {
  const mesa = document.getElementById("mesa");
  const svg = document.getElementById("barbantes");
  const caixaMesa = mesa.getBoundingClientRect();
  svg.setAttribute("viewBox", "0 0 " + caixaMesa.width + " " + caixaMesa.height);
  svg.innerHTML = dados.plano.itens.map(item => {
    const ea = document.querySelector('#caderno-a .nota[data-id="' + item.id + '"]');
    const eb = document.querySelector('#caderno-b .nota[data-id="' + item.id + '"]');
    if (!ea || !eb) return "";
    const ra = ea.getBoundingClientRect(), rb = eb.getBoundingClientRect();
    const x1 = ra.right - caixaMesa.left - 4, y1 = ra.top - caixaMesa.top + ra.height / 2;
    const x2 = rb.left - caixaMesa.left + 4, y2 = rb.top - caixaMesa.top + rb.height / 2;
    const meio = (x1 + x2) / 2, barriga = 26 + Math.abs(y2 - y1) / 3;
    const classe = (item.estado === "conflito" ? "conflito " : "") +
      (selecionada ? (selecionada === item.id ? "ativo" : "apagado") : "");
    return '<path class="' + classe + '" d="M ' + x1 + " " + y1 + " Q " + meio + " " + (Math.max(y1, y2) + barriga) + " " + x2 + " " + y2 + '"/>' +
      '<circle cx="' + x1 + '" cy="' + y1 + '" r="4.5" fill="#8a6d3b"/><circle cx="' + x2 + '" cy="' + y2 + '" r="4.5" fill="#8a6d3b"/>';
  }).join("");
}

function resolucao(item) {
  if (item.estado === "igual") return "Nada a fazer: os dois cadernos já dizem a mesma coisa.";
  if (item.estado === "copiar" || item.estado === "atualizar")
    return "Ao aplicar, a versão do app " + item.de.toUpperCase() + " é gravada no app " + item.para.toUpperCase() +
      " e o hash-base é atualizado nos dois lados — na próxima comparação, vira IGUAL.";
  if (estrategia === "mais-recente")
    return "Estratégia “mais recente”: vence a versão do app " + dados.conflito.maisRecente.toUpperCase() +
      " (atualizada depois) e ela é gravada nos dois lados.";
  if (estrategia === "manter-ambas")
    return "Estratégia “manter as duas”: a versão do app A fica com o id e a do app B vira a nota nova <code>" +
      item.id + "-conflito-b</code> nos dois lados. Nada se perde.";
  return "Estratégia “não tocar”: o conflito fica como está até você decidir à mão.";
}

function selecionar(id) {
  selecionada = id;
  desenharCaderno("a"); desenharCaderno("b"); desenharBarbantes();
  const item = dados.plano.itens.find(i => i.id === id);
  let html = "<h3>" + esc(item.titulo) + " — " + ROTULO[item.estado] + "</h3>" +
    "<p>" + esc(item.motivo) + ".</p>" +
    "<p>hash A: <code>" + (item.hashA ? item.hashA.slice(0, 16) + "…" : "(ausente)") + "</code> · hash B: <code>" +
    (item.hashB ? item.hashB.slice(0, 16) + "…" : "(ausente)") + "</code></p>";
  if (item.estado === "conflito" && dados.conflito.id === id) {
    html += "<pre>" + dados.conflito.diff.map(l =>
      '<span class="' + (l.tipo === "igual" ? "" : l.tipo) + '">' +
      (l.tipo === "igual" ? "  " : l.tipo === "so-a" ? "- " : "+ ") + esc(l.texto) + "</span>").join("\\n") + "</pre>" +
      "<p>Diff: " + dados.conflito.resumoDiff.iguais + " linha(s) iguais · " +
      dados.conflito.resumoDiff.soA + " só no A · " + dados.conflito.resumoDiff.soB + " só no B.</p>";
  }
  html += "<p>" + resolucao(item) + "</p>";
  document.getElementById("bilhete").innerHTML = html;
}

function resumoBilhete() {
  const r = dados.plano.resumo;
  document.getElementById("bilhete").innerHTML =
    "<h3>O plano amarrado no barbante</h3><p>" + r.total + " notas entre os dois cadernos: " +
    r.iguais + " igual(is), " + r.copias + " para copiar, " + r.atualizacoes +
    " para atualizar e " + r.conflitos + " em conflito. Clique numa nota para ver o detalhe dela.</p>" +
    "<p>Para aplicar nas suas pastas: <code>./bin/ara617 aplicar pasta-a pasta-b --estrategia " + estrategia + " --confirmar</code></p>";
}

async function carregar() {
  const r = await fetch("/api/demo");
  dados = await r.json();
  desenharCaderno("a"); desenharCaderno("b");
  requestAnimationFrame(desenharBarbantes);
  if (selecionada) selecionar(selecionada); else resumoBilhete();
}

document.querySelectorAll("[data-estrategia]").forEach(botao => {
  botao.addEventListener("click", () => {
    estrategia = botao.dataset.estrategia;
    document.querySelectorAll("[data-estrategia]").forEach(b => b.classList.toggle("ativo", b === botao));
    if (selecionada) selecionar(selecionada); else resumoBilhete();
  });
});
document.getElementById("recalcular").addEventListener("click", carregar);
window.addEventListener("resize", () => { if (dados) desenharBarbantes(); });
carregar();
</script>
</body>
</html>
`;
}

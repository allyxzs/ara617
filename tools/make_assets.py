#!/usr/bin/env python3
"""Gera assets/print.png e assets/demo.gif (820x460) do ARA 617.

Cena do objeto da UI com os dados reais da demo: dois cadernos
abertos sobre a mesa de madeira, ligados por barbante, marcadores
coloridos e carimbos de estado (1 igual, 2 cópias, 1 atualização,
1 conflito). O GIF anima uma conta percorrendo o barbante da nota
em conflito. Só PIL, sem rede.
"""
import math
import os

from PIL import Image, ImageDraw, ImageFont

RAIZ = os.path.join(os.path.dirname(__file__), "..")
LARGURA, ALTURA = 820, 460

# (titulo, estado, rotulo) na ordem do plano da demo
NOTAS = [
    ("Diário do projeto", "atualizar", "ATUALIZAR →"),
    ("Ideias de viagem", "copiar", "COPIAR →"),
    ("Lista de compras", "copiar", "← COPIAR"),
    ("Plano de estudos", "conflito", "CONFLITO"),
    ("Receita de bolo de cenoura", "igual", "IGUAL"),
]
PRESENTE_A = [True, True, False, True, True]
PRESENTE_B = [True, False, True, True, True]
CORES = {
    "igual": (74, 124, 89),
    "copiar": (47, 93, 138),
    "atualizar": (176, 122, 30),
    "conflito": (176, 58, 58),
}


def fonte(tamanho, negrito=False):
    candidatos = [
        "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf" if negrito
        else "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if negrito
        else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    ]
    for caminho in candidatos:
        if os.path.exists(caminho):
            return ImageFont.truetype(caminho, tamanho)
    return ImageFont.load_default()


def curva(p1, controle, p2, passos=60):
    pontos = []
    for i in range(passos + 1):
        t = i / passos
        x = (1 - t) ** 2 * p1[0] + 2 * (1 - t) * t * controle[0] + t ** 2 * p2[0]
        y = (1 - t) ** 2 * p1[1] + 2 * (1 - t) * t * controle[1] + t ** 2 * p2[1]
        pontos.append((x, y))
    return pontos


def desenhar_caderno(d, x, capa, titulo, presente, direito=False):
    y, w, h = 92, 330, 322
    d.rounded_rectangle([x, y, x + w, y + h], 10, fill=(253, 246, 224),
                        outline=(90, 65, 35), width=2)
    if direito:
        d.rectangle([x + w - 14, y, x + w, y + h], fill=capa)
        margem = x + w - 46
    else:
        d.rectangle([x, y, x + 14, y + h], fill=capa)
        margem = x + 46
    # pauta e margem vermelha
    for i in range(5):
        ly = y + 78 + i * 48
        d.line([x + 8, ly + 22, x + w - 8, ly + 22], fill=(150, 170, 195), width=1)
    d.line([margem, y + 56, margem, y + h - 12], fill=(205, 110, 110), width=2)
    # espiral
    ex = x + w - 24 if direito else x + 17
    for i in range(8):
        ey = y + 66 + i * 34
        d.ellipse([ex, ey, ex + 13, ey + 8], outline=(150, 158, 166), width=3)
    d.text((x + w / 2, y + 26), titulo, font=fonte(21, True),
           fill=(58, 44, 28), anchor="mm")
    d.text((x + w / 2, y + 48), "réplica local", font=fonte(12),
           fill=(122, 101, 71), anchor="mm")
    # notas
    centros = []
    for i, (nome, estado, rotulo) in enumerate(NOTAS):
        cy = y + 100 + i * 48
        centros.append(cy)
        if presente[i]:
            tx = x + w - 58 if direito else x + 58
            ancora = "rm" if direito else "lm"
            d.text((tx, cy - 8), nome, font=fonte(15, True),
                   fill=(58, 44, 28), anchor=ancora)
        else:
            tx = x + w - 58 if direito else x + 58
            ancora = "rm" if direito else "lm"
            d.text((tx, cy - 8), "— ausente aqui —", font=fonte(13),
                   fill=(179, 162, 132), anchor=ancora)
        # carimbo
        cor = CORES[estado]
        rotulo_curto = rotulo.replace(" →", "").replace("← ", "")
        largura_rotulo = d.textlength(rotulo_curto, font=fonte(10, True)) + 12
        sx = x + 58 if direito else x + w - 58 - largura_rotulo
        d.rounded_rectangle([sx, cy + 6, sx + largura_rotulo, cy + 22], 3,
                            outline=cor, width=2)
        d.text((sx + largura_rotulo / 2, cy + 14), rotulo_curto,
               font=fonte(10, True), fill=cor, anchor="mm")
    # abas adesivas com contagens reais do plano
    for i, estado in enumerate(["igual", "copiar", "atualizar", "conflito"]):
        n = sum(1 for _, e, _ in NOTAS if e == estado)
        ax = x + w - 4 if direito else x - 22
        ay = y + 74 + i * 42
        d.rounded_rectangle([ax, ay, ax + 26, ay + 17], 3, fill=CORES[estado])
        d.text((ax + 13, ay + 9), str(n), font=fonte(11, True),
               fill=(255, 255, 255), anchor="mm")
    # fita marcadora
    fx = x + 44 if direito else x + w - 66
    cor_fita = (47, 93, 138) if direito else (176, 58, 58)
    d.polygon([(fx, y + h - 6), (fx + 20, y + h - 6), (fx + 20, y + h + 30),
               (fx + 10, y + h + 18), (fx, y + h + 30)], fill=cor_fita)
    return centros


def cena(conta_t=None):
    img = Image.new("RGB", (LARGURA, ALTURA), (93, 61, 34))
    d = ImageDraw.Draw(img)
    # tábuas da mesa
    for x in range(0, LARGURA, 148):
        d.line([x, 0, x, ALTURA], fill=(70, 44, 22), width=3)
    for y in range(0, ALTURA, 9):
        d.line([0, y, LARGURA, y], fill=(100, 68, 40), width=1)
    # placa de latão
    d.rounded_rectangle([190, 14, 630, 66], 8, fill=(138, 109, 59),
                        outline=(76, 58, 23), width=2)
    d.text((410, 32), "ARA 617 · Sincronizador de Notas", font=fonte(20, True),
           fill=(243, 227, 189), anchor="mm")
    d.text((410, 54), "as mesmas notas em todos os apps", font=fonte(13),
           fill=(243, 227, 189), anchor="mm")

    centros_a = desenhar_caderno(d, 36, (39, 75, 99), "App A", PRESENTE_A)
    centros_b = desenhar_caderno(d, 454, (110, 47, 53), "App B", PRESENTE_B,
                                 direito=True)

    # barbantes ligando os cadernos
    for i, (_, estado, _) in enumerate(NOTAS):
        p1 = (362, centros_a[i])
        p2 = (458, centros_b[i])
        controle = (410, max(p1[1], p2[1]) + 44)
        pontos = curva(p1, controle, p2)
        cor = (217, 106, 90) if estado == "conflito" else (201, 164, 92)
        for j in range(0, len(pontos) - 1, 4):
            d.line([pontos[j], pontos[min(j + 2, len(pontos) - 1)]],
                   fill=cor, width=3)
        for p in (p1, p2):
            d.ellipse([p[0] - 5, p[1] - 5, p[0] + 5, p[1] + 5],
                      fill=(138, 109, 59), outline=(93, 71, 34), width=2)
        if conta_t is not None and estado == "conflito":
            idx = int(conta_t * (len(pontos) - 1))
            cx, cy = pontos[idx]
            d.ellipse([cx - 9, cy - 9, cx + 9, cy + 9], fill=(176, 58, 58),
                      outline=(255, 248, 230), width=3)
            d.text((410, 448), "conflito em plano-estudos: os dois lados mudaram",
                   font=fonte(14, True), fill=(255, 224, 200), anchor="mm")
    if conta_t is None:
        d.text((410, 448), "5 notas · 1 igual · 2 cópias · 1 atualização · 1 conflito (simulação local)",
               font=fonte(14, True), fill=(243, 227, 189), anchor="mm")
    return img


def main():
    assets = os.path.join(RAIZ, "assets")
    os.makedirs(assets, exist_ok=True)
    cena().save(os.path.join(assets, "print.png"))
    quadros = []
    for i in range(12):
        t = i / 11
        # vai e volta suavemente pelo barbante do conflito
        quadros.append(cena(conta_t=0.5 - 0.5 * math.cos(t * math.pi)))
    quadros[0].save(
        os.path.join(assets, "demo.gif"),
        save_all=True,
        append_images=quadros[1:],
        duration=160,
        loop=0,
    )
    print("assets/print.png e assets/demo.gif gerados (820x460, 12 quadros)")


if __name__ == "__main__":
    main()

"""Gera o icone.ico e o icone.png do Download Tool (só precisa do Pillow)."""
import os

from PIL import Image, ImageDraw


def gerar(pasta):
    S = 1024
    pequeno = Image.new("RGB", (256, 256))
    px = pequeno.load()
    c0, c1 = (164, 141, 255), (98, 66, 240)
    for y in range(256):
        for x in range(256):
            t = (x + y) / 510
            px[x, y] = tuple(int(c0[i] * (1 - t) + c1[i] * t) for i in range(3))
    grad = pequeno.resize((S, S), Image.BICUBIC).convert("RGBA")
    mask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(mask).rounded_rectangle((24, 24, S - 25, S - 25), radius=230, fill=255)
    base = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    base.paste(grad, (0, 0), mask)
    d = ImageDraw.Draw(base)
    branco = (255, 255, 255, 255)
    d.line((512, 224, 512, 600), fill=branco, width=112)
    d.ellipse((456, 168, 568, 280), fill=branco)
    d.polygon([(280, 520), (744, 520), (512, 792)], fill=branco)
    d.line((272, 872, 752, 872), fill=branco, width=84)
    d.ellipse((230, 830, 314, 914), fill=branco)
    d.ellipse((710, 830, 794, 914), fill=branco)
    base.resize((256, 256), Image.LANCZOS).save(os.path.join(pasta, "icone.png"))
    base.save(os.path.join(pasta, "icone.ico"),
              sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])


if __name__ == "__main__":
    gerar(os.path.dirname(os.path.abspath(__file__)))

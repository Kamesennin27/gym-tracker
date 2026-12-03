"""Icônes et écrans de démarrage du thème Kawaii : l'icône verte passée en rose
+ deux petits nœuds dessinés dans les cheveux. Lancer depuis la racine du dépôt."""
import glob, re
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SHIFT = 190 / 360  # vert (~140°) → rose (~330°)


def pinkify(im):
    hsv = np.array(im.convert('RGB').convert('HSV')).astype(np.int32)
    hsv[..., 0] = (hsv[..., 0] + int(SHIFT * 255)) % 256
    hsv[..., 1] = np.minimum(255, hsv[..., 1] * 0.9).astype(np.int32)
    return Image.fromarray(hsv.astype(np.uint8), 'HSV').convert('RGB')


def bow(size, angle):
    """Nœud original : deux boucles, un nœud central, deux rubans."""
    S = size * 4
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    c, dk, hl = (255, 105, 170, 255), (196, 38, 112, 255), (255, 200, 225, 255)
    cx, cy = S / 2, S * 0.45
    # rubans
    d.polygon([(cx - S * .05, cy), (cx - S * .22, cy + S * .42), (cx - S * .08, cy + S * .36)], fill=dk)
    d.polygon([(cx + S * .05, cy), (cx + S * .22, cy + S * .42), (cx + S * .08, cy + S * .36)], fill=dk)
    # boucles
    for sgn in (-1, 1):
        pts = [(cx, cy - S * .06), (cx + sgn * S * .42, cy - S * .3), (cx + sgn * S * .47, cy + S * .02),
               (cx + sgn * S * .40, cy + S * .26), (cx, cy + S * .06)]
        d.polygon(pts, fill=c)
        d.ellipse([cx + sgn * S * .30 - S * .05, cy - S * .14 - S * .05, cx + sgn * S * .30 + S * .05, cy - S * .14 + S * .05], fill=hl)
        d.line([(cx + sgn * S * .08, cy), (cx + sgn * S * .34, cy - S * .05)], fill=dk, width=max(2, S // 40))
    d.ellipse([cx - S * .1, cy - S * .1, cx + S * .1, cy + S * .1], fill=dk)
    d.ellipse([cx - S * .07, cy - S * .07, cx + S * .07, cy + S * .07], fill=c)
    im = im.resize((size, size), Image.LANCZOS).rotate(angle, resample=Image.BICUBIC)
    return im


def decorate(base):
    W = base.width
    out = base.convert('RGBA')
    glow = Image.new('RGBA', out.size, (0, 0, 0, 0))
    for (x, y, s, a) in [(0.43, 0.245, 0.17, -20), (0.665, 0.125, 0.15, 15)]:
        b = bow(int(W * s), a)
        pos = (int(W * x - b.width / 2), int(W * y - b.height / 2))
        g = b.copy().filter(ImageFilter.GaussianBlur(W / 90))
        glow.alpha_composite(g, pos)
        out.alpha_composite(glow)
        out.alpha_composite(b, pos)
        glow = Image.new('RGBA', out.size, (0, 0, 0, 0))
    return out.convert('RGB')


icon = decorate(pinkify(Image.open('icons/icon-1024.png')))
icon.resize((180, 180), Image.LANCZOS).save('icons/apple-touch-icon-kawaii.png', optimize=True)
icon.resize((192, 192), Image.LANCZOS).save('icons/icon-192-kawaii.png', optimize=True)
icon.resize((512, 512), Image.LANCZOS).save('icons/icon-512-kawaii.png', optimize=True)

for f in glob.glob('icons/splash-*.png'):
    if not re.search(r'splash-\d+x\d+\.png$', f):
        continue
    pinkify(Image.open(f)).save(f.replace('.png', '-kawaii.png'), optimize=True)
print('ok')

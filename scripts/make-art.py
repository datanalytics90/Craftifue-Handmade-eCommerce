"""Generates the placeholder artwork in public/art. Replaced by real photography later."""
import math, pathlib
C, I, T, S, O, K = '#FAF4EA', '#2A2D43', '#E07856', '#8FA376', '#D4A04C', '#F2B6A0'
out = pathlib.Path(__file__).resolve().parent.parent / 'public' / 'art'

def mandala(cx, cy, r, cols):
    s = []
    for ring, (col, n) in enumerate(zip(cols, (48, 36, 30, 22, 16, 10))):
        rr = r * (1 - ring * .15)
        s.append(f'<circle cx="{cx}" cy="{cy}" r="{rr*.93:.1f}" fill="none" stroke="{col}" stroke-width="{r*.008:.1f}" opacity=".7"/>')
        for i in range(n):
            a = 2 * math.pi * i / n
            s.append(f'<circle cx="{cx+rr*math.cos(a):.1f}" cy="{cy+rr*math.sin(a):.1f}" r="{rr*math.pi/n*.62:.1f}" fill="{col}"/>')
    s.append(f'<circle cx="{cx}" cy="{cy}" r="{r*.09:.1f}" fill="{cols[0]}"/>')
    return ''.join(s)

def diya(x, y, w, col):
    h = w * .42
    return (f'<path d="M{x-w/2} {y}Q{x} {y+h*2} {x+w/2} {y}Z" fill="{col}"/><ellipse cx="{x}" cy="{y}" rx="{w/2}" ry="{h*.24}" fill="{I}"/>'
            f'<path d="M{x} {y-h*1.5}C{x+w*.16} {y-h*.6} {x+w*.12} {y} {x} {y}C{x-w*.12} {y} {x-w*.16} {y-h*.6} {x} {y-h*1.5}Z" fill="{O}"/>'
            + ''.join(f'<circle cx="{x+dx*w}" cy="{y+h*.5}" r="{w*.025}" fill="{C}"/>' for dx in (-.24, -.08, .08, .24)))

def brush(x, y, l, ang, col):
    return (f'<g transform="translate({x} {y}) rotate({ang})"><rect x="-9" y="0" width="18" height="{l}" rx="9" fill="{I}"/>'
            f'<rect x="-11" y="-34" width="22" height="38" fill="{O}"/><path d="M-11-34Q-14-86 0-104Q14-86 11-34Z" fill="{col}"/></g>')

def save(name, w, h, bg, body):
    (out / f'{name}.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" preserveAspectRatio="xMidYMid slice"><rect width="{w}" height="{h}" fill="{bg}"/>{body}</svg>')

save('hero', 1600, 900, I, mandala(1230, 900, 500, [T, C, O, S, K, T]) + mandala(90, 420, 190, [S, K, T, C, O, S]) + brush(640, 790, 300, 38, T) + brush(740, 820, 300, 22, S))
save('feature', 1600, 800, T, mandala(1050, 400, 390, [I, C, O, I, K, C]) + mandala(180, 120, 200, [C, O, I, C, K, O]) + diya(1450, 640, 200, I) + diya(430, 300, 150, C))
save('hero-card', 400, 400, K, diya(200, 220, 260, T))
save('tile-a', 400, 400, O, mandala(200, 200, 165, [I, C, T, I, C, T]))
save('tile-b', 400, 400, S, brush(140, 190, 180, -14, T) + brush(200, 170, 190, 0, K) + brush(262, 190, 180, 14, O))
save('intro', 700, 900, K, mandala(350, 340, 290, [I, T, S, I, O, T]))
save('side-a', 400, 400, C, mandala(200, 200, 150, [S, I, T, O, S, I]))
save('side-b', 400, 400, I, diya(200, 220, 240, T))
save('custom-a', 500, 500, S, f'<path d="M250 70L120 210M250 70l130 140" stroke="{I}" stroke-width="5" fill="none"/><circle cx="250" cy="70" r="12" fill="{I}"/><rect x="55" y="200" width="390" height="190" rx="95" fill="{C}" stroke="{I}" stroke-width="8"/>' + mandala(150, 295, 62, [T, I, O, T, I, O]) + ''.join(f'<rect x="240" y="{y}" width="{w}" height="18" rx="9" fill="{I}"/>' for y, w in ((268, 150), (306, 105))))
save('custom-b', 1000, 500, O, mandala(260, 210, 190, [I, C, T, I, C, T]) + brush(640, 250, 220, -26, T) + brush(730, 220, 240, -8, S) + diya(880, 250, 170, I))

kit = mandala(200, 200, 135, [I, T, S, I, O, T]) + brush(330, 250, 130, 18, T)
products = {
    'diy-kits': (K, kit),
    'diy-bases': (O, ''.join(f'<circle cx="{170+i*30}" cy="{240-i*40}" r="105" fill="{c}" stroke="{I}" stroke-width="5"/>' for i, c in enumerate((T, K, C))) + mandala(230, 160, 70, [I, I, I, I, I, I])),
    'colours-and-tools': (S, brush(140, 200, 170, -16, T) + brush(200, 180, 180, 0, O) + brush(262, 200, 170, 16, K)),
    'canvas': (T, f'<rect x="85" y="70" width="230" height="260" fill="{C}" stroke="{I}" stroke-width="12"/>' + mandala(200, 200, 70, [S, T, O, S, T, O])),
    'resin-art': (I, ''.join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}" opacity=".9"/>' for x, y, r, c in ((170, 180, 110, S), (245, 235, 90, T), (150, 265, 55, O), (260, 130, 40, K)))),
    'festive': (T, diya(140, 190, 170, I) + diya(280, 240, 150, C) + diya(150, 300, 130, K)),
    'home-decor': (C, f'<path d="M200 20L110 90M200 20l90 70" stroke="{I}" stroke-width="4" fill="none"/>' + mandala(200, 200, 135, [T, I, S, O, T, I])),
}
for name, (bg, body) in products.items():
    save(f'product-{name}', 400, 400, bg, body)

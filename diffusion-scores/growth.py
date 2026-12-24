"""What grows where on the continent, solved from equations and written to src/flora.js.

    python growth.py <world folder> [--write ../src/flora.js] [--picture out.png]

  moisture     0 = D lap m - lambda m + S            seeping from open water, plus the rain on high ground
  woods        dp/dt = D lap p - w.grad p + r p (K - p) - g p     seeds, wind, room to grow, grazing round the herds' haunts
  clumps       du/dt = Du lap u - u v^2 + F (1 - u),  dv/dt = Dv lap v + u v^2 - (F + k) v     plants and the water they share; F follows the moisture
  kinds        dn_i/dt = D lap n_i + n_i (K_i - n_i - c sum of the others)     four trees, each with its own favourite ground
"""
import argparse
import pathlib
import re
import numpy as np
from scipy import ndimage
from equations import blur, fisher, lap, steady
from landscape import CODE as code
from score import World, N
from tensor import along, exact

M = N // 2  # cells of 9 m, the grid that is written out
LEVELS, SHADES = 8, 10  # steps of woods and undergrowth packed into one character
KINDS = ("araucaria", "ginkgo", "cheirolepid", "treefern")
HERE = pathlib.Path(__file__).resolve().parent
up = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
half = lambda a: a.reshape(a.shape[0] // 2, 2, a.shape[1] // 2, 2).mean((1, 3))


def haunts():
    """Where the plant eaters live, with their numbers, as herds.js has them."""
    text = (HERE / "../src/herds.js").read_text()
    row = re.search(r"const HERDS = \[(.*?)\];", text, re.S).group(1)
    out = []
    for q in re.findall(r"\[ '(\w+)', (.*?) \]", row):
        a = [float(x.replace(" ", "")) for x in q[1].split(",")]
        if q[0] != "allosaurus":
            out.append((a[2], a[3], a[0] + a[1], 190))  # they graze some 190 m around
    return out


def moisture(w):
    water = np.maximum(w.fresh, w.bog)
    far = steady(water, 60 / w.dx)
    rain = .30 * up(8, 45, w.h) * up(100, 60, w.h)  # clouds rain out over the mountains
    return np.clip(far / far[w.plantable].max() * 1.3 + rain, 0, 1)


def woods(w, wet):
    """The scorer's equation for the spread of plants, with one term more: what the herds eat."""
    room = np.where(w.plantable, np.clip((.95 - w.slope) / .45, 0, 1) * np.clip((88 - w.h) / 38, 0, 1) * up(.6, 1.8, w.h) * (.35 + .65 * np.sqrt(wet)), 0)
    eaten = np.zeros((N, N))
    for u, v, many, reach in haunts():
        r, c = w.cell(u, v)
        q = np.zeros((N, N)); q[r, c] = 1
        eaten += many * blur(q, reach * .30 / w.dx) * (reach * .30 / w.dx) ** 2
    eaten = np.where(w.plantable, eaten / eaten.max(), 0)
    return np.where(w.plantable, fisher(np.clip(room - .42 * eaten, 0, 1), .22, np.array(w.info["wind"]) * .35), 0), eaten


def clumps(n, feed, kill, seed, steps=6000, grain=None):
    """grain: the wind; both spread four times as fast along it as across it, so that the pattern comes out twice as long that way. Plants and the water they share. feed may differ from place to place: spots where it is dry, bands, then gaps where it is wet."""
    rng = np.random.default_rng(seed)
    u, v = np.ones((n, n), np.float32), np.zeros((n, n), np.float32)
    for i, j in rng.integers(0, n - 3, (n * n // 60, 2)):
        u[i:i + 3, j:j + 3], v[i:i + 3, j:j + 3] = .5, .25 + .1 * rng.random()
    feed = np.asarray(feed, np.float32)
    spread = lap
    if grain is not None:
        gx, gz = grain
        a, b, c = .4 + 1.2 * gx * gx, 1.2 * gx * gz, .4 + 1.2 * gz * gz  # D_ij: 1.6 along, .4 across

        def spread(q):
            p = np.pad(q, 1, mode="edge")
            return np.float32(a) * (p[1:-1, 2:] + p[1:-1, :-2] - 2 * q) + np.float32(c) * (p[2:, 1:-1] + p[:-2, 1:-1] - 2 * q) + np.float32(b / 2) * (p[2:, 2:] + p[:-2, :-2] - p[2:, :-2] - p[:-2, 2:])
    for _ in range(steps):
        z = u * v * v
        u, v = u + .16 * spread(u) - z + feed * (1 - u), v + .08 * spread(v) + z - (feed + kill) * v
    v = np.clip(v, 0, None)
    top = ndimage.maximum_filter(blur(v, 2), 25)
    return np.clip(v / np.maximum(blur(top, 12), .05), 0, 1)


def rough(n, length, seed, wind=(1., 0.)):
    """Smooth noise of spread 1: soil, rock and luck, which no equation here knows. What was blown together lies twice as long down the wind."""
    q = exact(np.random.default_rng(seed).normal(size=(n, n)), along(*wind, 1.6, .4), length ** 2 / 2)
    return q / q.std()


def bend(a, seed, far, length, wind):
    """The pattern on uneven soil: pulled about by up to some `far` cells, over distances of `length`."""
    n = a.shape[0]
    z, x = np.mgrid[0:n, 0:n].astype(float)
    return ndimage.map_coordinates(a, [z + far * rough(n, length, seed, wind) + .4 * far * rough(n, length / 3, seed + 1, wind), x + far * rough(n, length, seed + 2, wind) + .4 * far * rough(n, length / 3, seed + 3, wind)], order=1, mode="nearest")


def lay(rho, low, high, wet, eaten, wind, pull=(1.3, .8), odd=(.15, .08, .02)):
    """Woods and undergrowth from the solutions and the unevenness of the ground. pull: how far the patterns are bent; odd: differences in age, single trees, single ferns."""
    age = np.clip(.78 + odd[0] * rough(N, 4, 31, wind), .15, 1)  # not every stand is as old and as dense as the next
    stand = np.clip(np.clip(1.65 * rho, 0, 1) * (.06 + 1.30 * up(.0, .42, bend(high, 41, pull[0], 7, wind)) * age + odd[1] * rough(N, 2, 33, wind)), .03, 1)
    gaps = 1 - up(-.02, .30, bend(low, 51, pull[1], 5, wind) + odd[2] * rough(N, 2, 34, wind))
    return stand, (1 - gaps * (.85 - .30 * up(.2, .7, wet))) * (1 - .15 * eaten)


def rivals(w, wet, steps=150):
    """Which of the four trees holds the ground."""
    h, m = half(w.h), half(wet)
    wetter = np.quantile(wet[w.plantable], (.72, .92))
    # None is better everywhere: conifers bear height and drought, ginkgos like the middle ground, tree ferns want it wet, the coast belongs to the salt-hardy.
    K = .70 + np.stack([.09 * up(9, 26, h) + .03 * up(.35, .15, m), .060 * up(4, 8, h) * up(34, 18, h), .11 * up(4.2, 2.0, h) - .08 * up(5, 12, h), .12 * up(wetter[0], wetter[1], m) * up(34, 16, h) - .05 * up(.3, .1, m)])
    rng = np.random.default_rng(9)
    seeds = np.stack([blur(rng.normal(size=h.shape), 3.2) for _ in K])  # who came first differs from place to place
    a = K * np.clip(.35 + .16 * seeds / seeds.std(), .02, 1)
    for _ in range(steps):
        total = a.sum(0)
        a = np.maximum(0, a + np.stack([.12 * lap(x) + .15 * x * (k - x - 1.5 * (total - x)) for x, k in zip(a, K)]))
    return a.argmax(0)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("world"); p.add_argument("--write"); p.add_argument("--picture")
    o = p.parse_args()
    w = World(o.world)
    wet = moisture(w)
    rho, eaten = woods(w, wet)
    # Undergrowth in groups some 50 m broad and 100 m long down the wind, stands of trees twice as large
    wind = np.array(w.info["wind"]) / np.hypot(*w.info["wind"])
    def groups(q, a, b, seed):
        return np.clip(ndimage.zoom(clumps(q, a + b * ndimage.zoom(wet, q / N, order=1), .0615, seed, grain=wind), N / q, order=1), 0, 1)
    low, high = groups(256, .030, .012, 1), groups(128, .030, .010, 2)
    top = np.quantile(rho[w.plantable], .97)
    stand, under = lay(rho / top, low, high, wet, eaten, wind)
    kind = rivals(w, wet)
    ok = w.plantable
    print(f"plantable {ok.mean():.2f} of the grid; woods {stand[ok].mean():.2f}, undergrowth {under[ok].mean():.2f} on the average")
    share = np.bincount(kind[half(stand) > .3], minlength=4)
    print("kinds where the woods are dense:", ", ".join(f"{k} {s / share.sum():.0%}" for k, s in zip(KINDS, share)))
    if o.write:
        assert "\\" not in code and len(code) >= LEVELS * SHADES, len(code)
        # Outside the ground on which anything grows the nearest value goes on, so that nothing thins out along the edge of a coarse cell
        near = ndimage.distance_transform_edt(~ok, return_distances=False, return_indices=True)
        fill = lambda a: half(a[tuple(near)])
        a = np.rint(fill(stand) * (LEVELS - 1)).astype(int) * SHADES + np.rint(fill(under) * (SHADES - 1)).astype(int)
        land = half((w.h > -1).astype(float)) > 0
        a[~land] = 0
        text = "".join(code[x] for x in a.ravel())
        kinds = "".join(str(x) for x in np.where(land, kind, 0).ravel())
        rows = re.sub(r"(.)\1{8,}", lambda m: m.group(0), text)
        pathlib.Path(o.write).write_text(
            "// What grows on the continent, solved by diffusion-scores/growth.py: do not edit by hand.\n"
            f"// {M} x {M} cells. GREEN: woods ( {LEVELS} steps ) and undergrowth ( {SHADES} steps ) in one character of CODE; KIND: which tree holds the ground, in the order of TREES.\n"
            f"export const FM = {M}, LEVELS = {LEVELS}, SHADES = {SHADES}, TREES = {list(KINDS)!r};\n"
            f"export const GREEN = {code_quote(rows)};\n"
            f"export const KIND = '{runs(kinds)}';\n")
        print(o.write, pathlib.Path(o.write).stat().st_size // 1024, "KB")
    if o.picture:
        from PIL import Image
        rgb = lambda f: np.uint8(255 * np.clip(f, 0, 1))
        sea = ~(w.h > 0)
        show = lambda f: np.where(sea[..., None], (.05, .2, .35), np.stack([f * .2 + .12, f * .8 + .12, f * .25 + .08], -1))
        tint = np.array([(.10, .42, .22), (.85, .68, .15), (.45, .55, .62), (.75, .30, .15)])[kind].repeat(2, 0).repeat(2, 1)
        Image.fromarray(rgb(np.concatenate([show(stand), show(under), np.where(sea[..., None], (.05, .2, .35), tint * (.25 + .75 * stand[..., None])), show(wet)], 1))).resize((N * 8 // 2, N * 2 // 2)).save(o.picture)


def code_quote(s):
    q = "'" if "'" not in s else "`" if "`" not in s and "${" not in s else '"'
    assert q not in s
    return q + s + q


def runs(s):
    """Run lengths: a digit for the kind, then how often in base 36 behind it, one or two places, closed by a comma."""
    out = []
    for m in re.finditer(r"(.)\1*", s):
        n, t = len(m.group(0)), ""
        while n:
            t = "0123456789abcdefghijklmnopqrstuvwxyz"[n % 36] + t; n //= 36
        out.append(m.group(1) + t)
    return ",".join(out)


if __name__ == "__main__":
    main()

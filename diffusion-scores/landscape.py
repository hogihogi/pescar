"""Grows the relief of the continent out of the equation of running water and creeping soil, and lays the rivers and lakes into it.

    python landscape.py --shape <folder made by export_shape.mjs> [--write ../src/relief.js] [--map map.png]

    dh/dt = U - K A^1/2 S + D lap h          U: the ground rises, A: the area that drains through a place, S: slope along the water's way
1. Coast, courses of the main rivers, wetlands and volcanoes are given. U is set so that the ground stands about as high in the large as planned.
2. The sea, the lowland lakes and the tidal reaches of the rivers lie at 0. Further up a river has the slope at which it carries off what rises: S = U / (K A^1/2),
   gentle where much water runs and steep at the head. Half its breadth goes with the square root of its water.
3. Hard beds that running water cannot cut stand round the heads of some rivers: there the brook from above falls into a pool.
4. Lakes lie in the lines of drainage, each at its own height, and spill over into a stream that runs down to the next river.
Coarse grid first, then two finer ones. Everything is solved here; the game only reads the result."""
import argparse, base64, heapq, json, pathlib, time
import numpy as np
from PIL import Image
from scipy import ndimage

K, D, STEEP = .09, 2.2, .95  # per step: K in 1/step for A in m2, D in m2/step; earth slides off slopes steeper than this
# The fall line: where the tide ends a hard bed crosses the river. Height of the bed over the pool, radius of the pool; for the main river also where the brook above comes from.
FALLS = {0: (34., 7.5, [(-262, -222), (-290, -238), (-322, -236), (-348, -214)]), 1: (5.5, 5., []), 3: (13., 6.5, []), 5: (10., 6., [])}
FOOT = 6.  # height at which the volcanoes stand
BREADTH, LEAST = .030, 1.2  # half width of a river in metres per square root of the square metres it drains; the narrowest that is cut
TIDAL = {0: 1., 1: .60, 2: .30, 3: .34, 4: 1., 5: .34, 6: .55, 7: .42}  # share of each course that lies at the level of the sea; the main river has cut its gorge down to it all the way
PONDS = [25, 19, 18, 16, 15, 14, 14, 13, 12]  # radii of the small lakes, put where the low ground is
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
AROUND = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]


class Shape:
    def __init__(self, folder):
        at = pathlib.Path(folder)
        self.info = json.loads((at / "shape.json").read_text())
        self.full, self.width = self.info["size"], self.info["width"]
        raw = {k: np.fromfile(at / f"{k}.bin", np.float32).reshape(self.full, self.full).astype(float) for k in ("inland", "crag", "plan")}
        self.raw = raw

    def grid(self, name, n):
        q = self.full // n
        return self.raw[name].reshape(n, q, n, q).mean((1, 3))


def places(n, width):
    c = (np.arange(n) + .5) * width / n - width / 2
    return np.meshgrid(c, c)  # east, south


def chain(points, n, width):
    """The cells a line runs through, each touching the next."""
    p = np.asarray(points, float)
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    fine = np.arange(0, s[-1], width / n * .35)
    i, k = (np.clip(((np.interp(fine, s, p[:, a]) + width / 2) / width * n).astype(int), 0, n - 1) for a in (0, 1))
    o = k * n + i
    keep = np.r_[True, np.diff(o) != 0]
    out, where, seen = [], [], {}
    for c, t in zip(o[keep].tolist(), fine[keep]):
        if c in seen:  # a loop is cut off
            del out[seen[c] + 1:], where[seen[c] + 1:]
            seen = {q: j for j, q in enumerate(out)}
            continue
        seen[c] = len(out)
        out.append(c); where.append(t)
    return np.array(out), np.array(where)


def route(h, base, chains, n, pools=None, rng=None, fixed=None):
    """Fills hollows from the base level inwards; every cell gets the neighbour its water goes to. Rivers keep to their course."""
    height, still = h.ravel().tolist(), base.ravel()
    filled, heap, rec = [None] * (n * n), [], np.arange(n * n)
    level = np.zeros(n * n) - 1.  # the sea; tidal reaches and lakes a little higher, so that the order of the water's way is right
    level[still] = 0
    for c, end in chains:
        m = still[c]
        level[c[m]] = (len(c) - np.flatnonzero(m)) * 1e-6
    if fixed is not None:  # the lips of the falls
        level = np.where(fixed.ravel() > 0, fixed.ravel(), level)
    shore = ndimage.binary_dilation(~base).ravel()
    for o in np.flatnonzero(still).tolist():
        filled[o] = float(level[o])
        if shore[o]:
            heap.append((filled[o], o))
    heapq.heapify(heap)
    pop, push, steps = heapq.heappop, heapq.heappush, [k * n + i for k, i in AROUND]
    while heap:
        y, o = pop(heap)
        for d in steps:
            q = o + d
            if filled[q] is None:
                filled[q] = max(height[q], y + 1e-5)
                push(heap, (filled[q], q))
    f = np.array(filled, float).reshape(n, n)
    best, to, far = np.zeros((n, n)), np.arange(n * n).reshape(n, n), np.ones((n, n))
    p = np.pad(f, 1, constant_values=np.inf)
    for k, i in AROUND:
        l = 2 ** .5 if k and i else 1.
        s = (f - p[1 + k:n + 1 + k, 1 + i:n + 1 + i]) / l
        w = s if rng is None else s * rng.uniform(.55, 1, (n, n))  # on a slope between two directions of the grid the water takes now the one, now the other
        m = w > best
        best[m], far[m] = w[m], l
        to[m] = np.flatnonzero(m) + k * n + i
    to[base] = np.flatnonzero(base)
    to, far = to.ravel(), far.ravel()
    cells = np.concatenate([c for c, _ in chains])
    from_lake = np.setdiff1d(np.flatnonzero(still & (np.array(pools).ravel() if pools is not None else False)), cells)
    if len(from_lake):
        d = np.hypot(from_lake[:, None] % n - cells % n, from_lake[:, None] // n - cells // n)
        to[from_lake] = cells[d.argmin(1)]
    for c, end in chains:
        a, b = c, np.r_[c[1:], end]
        m = a != b
        to[a[m]] = b[m]
        far[a[m]] = np.where((a[m] % n != b[m] % n) & (a[m] // n != b[m] // n), 2 ** .5, 1.)
    return f, to, far


def drained(f, to, rain):
    order, t, a = np.argsort(-f, axis=None, kind="stable").tolist(), to.tolist(), rain.ravel().tolist()
    for o in order:
        if t[o] != o:
            a[t[o]] += a[o]
    return np.array(a).reshape(f.shape)


def lower(h, G):
    """A river never runs uphill, nor does it reach the next one below its water."""
    z, base, fixed = h.ravel(), G["base"].ravel(), G["fixed"].ravel()
    for c, end in G["chains"]:
        still = np.flatnonzero(base[c])
        up = c[:still[0]] if len(still) else c
        foot = fixed[c[still[0]]] if len(still) else z[end] if end >= 0 else 0
        if len(up):
            back = (len(up) - np.arange(len(up))) * 2e-4
            z[up] = np.maximum(np.minimum.accumulate(z[up]) + back - back[0], foot + back)
    h[G["base"]] = G["fixed"][G["base"]]


def step(h, G, rise, rng=None):
    base, chains, creep, dx, n = G["base"], G["chains"], G["creep"], G["dx"], h.shape[0]
    lower(h, G)
    f, to, far = route(h, base, chains, n, G["pools"], rng, G["fixed"])
    area = drained(f, to, np.full((n, n), dx * dx))
    y = np.where(base, h, np.maximum(h, f - 1e-4) + rise).ravel().tolist()  # hollows fill with sediment
    c = (G["cut"] * np.sqrt(area) / (far.reshape(n, n) * dx)).ravel().tolist()
    most = (G["slope"] * far.reshape(n, n) * dx).ravel().tolist()
    t = to.tolist()
    order = np.argsort(f, axis=None, kind="stable")
    for o in order[~base.ravel()[order]].tolist():
        r = t[o]
        if r != o:
            y[o] = min((y[o] + c[o] * y[r]) / (1 + c[o]), y[r] + most[o])
    h = np.array(y).reshape(n, n)
    turns = max(1, int(np.ceil(creep.max() / dx ** 2 / .2)))
    for _ in range(turns):
        p = np.pad(h, 1, mode="edge")
        h = np.where(base, h, h + creep / turns / dx ** 2 * (p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:] - 4 * h))
    return G["hold"](h), area, to


def setting(S, n, rivers, small=()):
    """What is given on a grid of n cells: base level, courses, resistance of the ground."""
    u, v = places(n, S.width)
    dx, s, crag = S.width / n, S.grid("inland", n), S.grid("crag", n)
    base = s < 5
    for a, b, r, _ in S.info["bogs"]:
        base |= np.hypot(u - a, v - b) < r * .80
    lake = S.info["ponds"][0]
    pools = np.hypot((u - lake[0]) * .86, v - lake[1]) < lake[2] * 1.05
    for a, b, r, _ in S.info["bogs"]:
        pools |= np.hypot(u - a, v - b) < r * .80
    for a, b, r in small:
        pools |= np.hypot((u - a) * .86, v - b) < r * .95
    base |= pools
    chains, cells = [], []
    for k, V in enumerate(rivers):
        above = FALLS[k][2] if k in FALLS else []
        c, at = chain([*above[::-1], *V["C"]], n, S.width)
        inland = s.ravel()[c] > 5
        c, at = c[:inland.argmin()] if not inland.all() else c, at
        long = at[len(c) - 1]
        t = V.get("tidal", 0)
        start = at[np.argmin(np.hypot(u.ravel()[c] - V["C"][0][0], v.ravel()[c] - V["C"][0][1]))]  # the brook above comes on top
        tide = at[:len(c)] >= start + (long - start) * (1 - t)
        base.ravel()[c[tide]] = True
        cells.append(c)
    for k, c in enumerate(cells):
        end = -1
        if V_into := rivers[k].get("into") is not None:
            other = cells[rivers[k]["into"]]
            i, j = c[-1] % n, c[-1] // n
            end = int(other[np.argmin(np.hypot(other % n - i, other // n - j))])
        chains.append((c, end if end >= 0 else int(c[-1])))
    cut, creep = np.full((n, n), K), np.full((n, n), D)
    rng = np.random.default_rng(12)
    for size, much in ((70, .45), (24, .35)):  # no rock is the same everywhere
        q = ndimage.zoom(ndimage.gaussian_filter(rng.normal(size=(192, 192)), size / 9), n // 192, order=1, mode="nearest", grid_mode=True)
        cut *= np.exp(much * q / q.std())
    cliff = crag * smooth(75, 45, s) * (s > 5)
    cut *= 1 - .85 * cliff
    creep = creep * (1 - .9 * cliff)
    canyon = np.maximum(smooth(150, 70, np.hypot(u + 205, v + 165)), smooth(95, 45, np.hypot(u - 290, v + 415)))  # thick beds of hard sandstone: narrow gorges
    cut *= 1 - .62 * canyon
    creep *= 1 - .5 * canyon
    run = np.array(rivers[0]["C"])
    run = run[run[:, 0] < 60]
    near = np.min([np.hypot(u - a, v - b) for a, b in run], 0) + 2.5 * ndimage.gaussian_filter(rng.normal(size=(n, n)), 14 / dx) * 14 / dx * 3.5
    wall = canyon * smooth(4, 8, near) * smooth(22, 14, near)  # one hard bed along the gorge: what comes from the side falls over it
    cut *= 1 - .72 * wall
    creep *= 1 + .8 * wall
    for c, _ in chains:
        cut.ravel()[c] = K * 1.6
    shoulders, fixed, slope = [], np.zeros((n, n)), np.full((n, n), STEEP)
    slope = slope + np.maximum(5 * cliff, 1.3 * wall)
    for k, (drop, r, _) in FALLS.items():
        c, end = chains[k]
        head = np.flatnonzero(base.ravel()[c])[0]
        at, back = (np.array([u.ravel()[o], v.ravel()[o]]) for o in (c[head], c[max(0, head - max(4, int(30 / dx)))]))
        up = (back - at) / max(np.hypot(*(back - at)), .01)
        d = np.hypot(u - at[0], v - at[1])
        across = ((u - at[0]) * up[0] + (v - at[1]) * up[1]) / np.maximum(d, .01)
        near = d.ravel()[c] < r * .8
        pool = c[near]
        base.ravel()[pool] = True
        wall = (d > r * .8) & (d < r + max(20, 2.4 * dx)) & (across > -.1) & ~base
        cut[wall] *= .25
        creep[d < r + 26] *= .4
        slope[wall] = 2.4
        lip = np.flatnonzero(near)[0]
        if lip > 0:
            fixed.ravel()[c[lip - 1]] = drop
            base.ravel()[c[lip - 1]] = True
            sill = np.zeros((n, n), bool)
            sill.ravel()[c[max(0, lip - int(60 / dx)):lip]] = True
            sill = ndimage.binary_dilation(sill, np.ones((3, 3)))
            shoulders.append((wall & ~sill, drop + 2 + .28 * np.minimum(np.hypot(u - u.ravel()[c[lip - 1]], v - v.ravel()[c[lip - 1]]), 14)))
        cut.ravel()[c[:lip]] = K
    cones = np.zeros((n, n))
    for V in S.info["volcanoes"]:  # young cones, higher than running water has had time to cut them
        d = np.hypot(u - V["u"], v - V["v"])
        cones = np.maximum(cones, np.where(d < V["R"], FOOT + V["H"] * np.clip(1 - d / V["R"], 0, 1) ** 1.62, 0))

    def hold(h):
        h = np.where(cones > 0, np.maximum(h, cones), h)
        for wall, least in shoulders:  # the hard bed is lowest where the brook goes over it
            h[wall] = np.maximum(h, least)[wall]
        return h
    return dict(u=u, v=v, dx=dx, base=base, chains=chains, cells=cells, cut=cut, creep=creep, hold=hold, fixed=fixed, slope=slope, pools=pools)


def target(S, n):
    """The height the ground is meant to have in the large."""
    u, v = places(n, S.width)
    s, crag, dx = S.grid("inland", n), S.grid("crag", n), S.width / n
    p = S.grid("plan", n) + crag * 11 * smooth(190, 70, s) * (s > 5)
    p = ndimage.gaussian_filter(p, 26 / dx)
    for V in S.info["volcanoes"]:
        p += (6 - p) * smooth(1.25, .7, np.hypot(u - V["u"], v - V["v"]) / V["R"])
    for a, b, r, _ in S.info["bogs"]:
        p *= smooth(.7, 1.9, np.hypot(u - a, v - b) / r) * .95 + .05
    a, b, r = S.info["ponds"][0]
    p *= smooth(.8, 1.9, np.hypot(u - a, v - b) / r) * .95 + .05
    return np.maximum(p, .6) * smooth(-5, 40, s)


def enlarge(a, q):
    return ndimage.zoom(a, q, order=1, mode="nearest", grid_mode=True)


def low_ground(S, h, G, rivers):
    """Places for the small lakes: hollows of the lowland, clear of rivers, wetlands, volcanoes and of one another."""
    n, u, v, s = h.shape[0], G["u"], G["v"], S.grid("inland", h.shape[0])
    free = np.minimum(s - 34, 99)
    for V in rivers:
        for a, b in V["C"][::2]:
            free = np.minimum(free, np.hypot(u - a, v - b) - 38)
    for a, b, r, *_ in [*S.info["bogs"], S.info["ponds"][0]]:
        free = np.minimum(free, np.hypot(u - a, v - b) - r)
    for V in S.info["volcanoes"]:
        free = np.minimum(free, np.hypot(u - V["u"], v - V["v"]) - V["R"] * 1.1)
    out = []
    for r in PONDS:
        rough = ndimage.uniform_filter(h, max(3, int(r * 2.2 / G["dx"]) | 1)) + ndimage.maximum_filter(h, max(3, int(r * 1.6 / G["dx"]) | 1)) * .35
        o = int(np.where(free > r * 1.5 + 8, rough, 1e9).argmin())
        a, b = float(u.ravel()[o]), float(v.ravel()[o])
        out.append((a, b, r))
        free = np.minimum(free, np.hypot(u - a, v - b) - r - 60)
    return out


def grow(S, rivers, plan=((192, 130), (384, 60), (768, 9)), start=None, seed=4):
    """Runs the equation on finer and finer grids. The rise is steered on the coarse one only and then left alone, so that the end is a true solution."""
    rng, h, rise, small = np.random.default_rng(seed), start, None, []
    for n, steps in plan:
        G, want, t = setting(S, n, rivers, small), target(S, n), time.time()
        wide = lambda a: ndimage.gaussian_filter(a, 34 / G["dx"])
        if h is None:
            h = want * (1 + .25 * ndimage.gaussian_filter(rng.normal(size=(n, n)), 1.5)) * .8
            rise = want * .035 + .01
        else:
            h, rise = enlarge(h, n // h.shape[0]), enlarge(rise, n // rise.shape[0])
            h += rng.normal(size=(n, n)) * .02
        h[G["base"]] = G["fixed"][G["base"]]
        for i in range(steps):
            h, area, to = step(h, G, rise, rng)
            if n < plan[-1][0] and i < steps * .75 and i % 4 == 3:
                rise = np.clip(rise * np.clip((wide(want) + 1) / (wide(h) + 1), .75, 1.33) ** .6, .002, 4.2)
        lower(h, G)
        if not small:
            small = low_ground(S, h, G, rivers)
            print("small lakes", [(round(a), round(b), r, round(float(h[int((b + S.width / 2) / G["dx"]), int((a + S.width / 2) / G["dx"])]), 1)) for a, b, r in small])
        land = ~G["base"]
        print(f"{n}: {steps} steps in {time.time() - t:.0f} s, highest {h.max():.0f} m, mean {h[land].mean():.1f} m, planned {want[land].mean():.1f} m")
    return h, area, to, G, small


def picture(h, water, name, dx):
    gz, gx = np.gradient(h, dx)
    light = np.clip(.62 - .55 * (gx * .7 + gz * .7) / np.sqrt(1 + gx ** 2 + gz ** 2), 0, 1)[..., None]
    t = np.clip(h / 90, 0, 1)[..., None]
    rgb = (np.array([96, 140, 78]) * (1 - t) + np.array([225, 215, 200]) * t) * light * 1.5
    rgb[h <= .01] = (40, 85, 150)
    rgb[water] = (80, 180, 235)
    q = max(1, 1536 // h.shape[0])
    Image.fromarray(np.uint8(np.clip(rgb, 0, 255)).repeat(q, 0).repeat(q, 1)[230:1300, 200:1330]).save(name)


CODE = [chr(c) for c in range(35, 127) if chr(c) not in "\\'`<$"]  # one letter per step up or down; the middle one is 0, the last one announces a big step


def pack(h, inside, unit=.05):
    """Heights as text: what each cell differs from the plane through its neighbours, row by row."""
    z = np.where(inside, np.round(h / unit), 0).astype(int)
    p = np.pad(z, ((1, 0), (1, 0)))
    d = z - (p[1:, :-1] + p[:-1, 1:] - p[:-1, :-1])
    half, many = (len(CODE) - 1) // 2, len(CODE)
    out = []
    for row, on in zip(d, inside):
        for x in row[on].tolist():
            if -half <= x < many - 1 - half:
                out.append(CODE[x + half])
            else:
                x += many * many // 2
                out.append(CODE[-1] + CODE[x // many] + CODE[x % many])
    return "".join(out)


def tidal_courses(S, h, area, G, rivers):
    """The reaches that lie at the level of the sea, with half widths from the water they carry."""
    out = []
    for V, c in zip(rivers, G["cells"]):
        base, C = G["base"].ravel()[c], np.array(V["C"])
        first = c[np.flatnonzero(base)[0]]
        n = h.shape[0]
        at = np.array([(first % n + .5) * G["dx"] - S.width / 2, (first // n + .5) * G["dx"] - S.width / 2])
        C = C[np.argmin(np.hypot(*(C - at).T)):]
        cells = c[base]
        xy = np.stack([(cells % n + .5) * G["dx"] - S.width / 2, (cells // n + .5) * G["dx"] - S.width / 2], 1)
        carry = np.maximum.accumulate(area.ravel()[cells])
        near = [int(np.argmin(np.hypot(*(xy - q).T))) for q in C]
        w = np.maximum(LEAST, BREADTH * np.sqrt(np.maximum.accumulate(carry[near])))
        w = ndimage.gaussian_filter1d(w, 2.5, mode="nearest")
        out.append(np.c_[C, w])
    return out


def upper_courses(S, area, G):
    """What the rivers are above the reach of the tide: brooks, from where enough water has gathered down to the river's head. headwaters.py takes them as they are."""
    out, n = [], area.shape[0]
    for k, (c, _) in enumerate(G["chains"]):
        flat = np.flatnonzero(G["base"].ravel()[c] & (G["fixed"].ravel()[c] == 0))
        up = c[:flat[0]] if len(flat) else c
        up = up[area.ravel()[up] > 900]
        if len(up) * G["dx"] > 25:
            path = np.stack([(up % n + .5) * G["dx"] - S.width / 2, (up // n + .5) * G["dx"] - S.width / 2], 1)
            out.append(dict(river=k, path=path.round(1).tolist()))
    return out


def write(path, S, h, area, G, small, rivers):
    inside = S.grid("inland", h.shape[0]) > 0
    row = lambda a, k=1: "[ " + ", ".join(f"{x:.{k}f}" for x in a) + " ]"
    text = "// Written by diffusion-scores/landscape.py: the equation of uplift, running water and creeping soil, solved. Do not edit by hand.\n"
    text += "// Rivers as far as they lie at the level of the sea: place and half width, from the head of the tide down.\nexport const COURSES = [\n\t" + ",\n\t".join("[ " + ", ".join(row(p) for p in C) + " ]" for C in tidal_courses(S, h, area, G, rivers)) + ",\n];\n"
    lake = S.info["ponds"][0]
    text += "// Lakes: place, radius.\nexport const LAKES = [ " + ", ".join(row(p, 0) for p in [lake, *small]) + " ];\n"
    text += f"export const UNIT = .05, FOOT = {FOOT:g}, CODE = '{''.join(CODE)}';\n// Heights of the {inside.sum()} cells inland, each against the plane through its neighbours.\nexport const RELIEF = '{pack(h, inside)}';\n"
    pathlib.Path(path).write_text(text)
    print(f"{path}: {len(text) // 1024} KB")


def main():
    ask = argparse.ArgumentParser()
    ask.add_argument("--shape", required=True)
    ask.add_argument("--write")
    ask.add_argument("--map")
    ask.add_argument("--quick", action="store_true")
    opt = ask.parse_args()
    S = Shape(opt.shape)
    rivers = [dict(C=V["C"], tidal=TIDAL[k], into=0 if k == 6 else None) for k, V in enumerate(S.info["rivers"])]
    h, area, to, G, small = grow(S, rivers, ((192, 130), (384, 40)) if opt.quick else ((192, 130), (384, 60), (768, 9)))
    for k, c in enumerate(G["cells"]):
        y = h.ravel()[c]
        print(k, "length", round(len(c) * G["dx"]), "head", round(y[0], 1), "at quarters", [round(float(y[int(q * (len(c) - 1))]), 1) for q in (.25, .5, .75)], "area km2", round(area.ravel()[c[-1]] / 1e6, 3))
    np.save(pathlib.Path(opt.shape) / "land.npy", h)
    (pathlib.Path(opt.shape) / "upper.json").write_text(json.dumps(upper_courses(S, area, G)))
    if opt.write:
        write(opt.write, S, h, area, G, small, rivers)
    if opt.map:
        water = np.zeros(h.shape, bool)
        for c in G["cells"]:
            water.ravel()[c] = True
        picture(h, water | (area > 9000) & ~G["base"], opt.map, G["dx"])


if __name__ == "__main__":
    main()

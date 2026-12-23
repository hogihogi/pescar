"""Finds where the springs of the continent rise and how their brooks run down to the rivers.

    python headwaters.py --world <folder made by export_world.mjs> [--write ../src/headwaters.js] [--map map.png]

1. Rain.          w.grad q = D lap q + E(sea) - q/T - R(slope):  vapour leaves the sea, drifts with the wind and rains out where the ground lifts it.
2. Ground water.  0 = div(K h grad h) + I(rain),  bed <= h <= ground:  rain and melting snow seep in and flow underground (Boussinesq).
3. Springs.       Where h would rise above the ground, water comes out. A spring stands at the upper end of such ground, in a hollow.
4. Brooks.        They take the steepest way down; two that meet go on as one, with the water of both.
                  Flowing water never keeps a straight line: it swings from side to side, one swing to some eleven breadths (Langbein and Leopold),
                  wide on level ground, hardly at all where it is steep or hemmed in. This also takes out the eight directions of the grid.
5. Waterfalls.    Where a brook comes to the wall of a gorge it falls; the pool below lies clear of the wall and joins the river.
The numbers it prints are the balance of the cycle: what leaves the sea has to come back to it."""
import argparse, json, pathlib
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
from scipy.sparse import csr_matrix, diags
from scipy.sparse.linalg import spsolve
from equations import blur, drain

WIND = np.array([.8, .6])  # the way the chief waves run (gfx.js)


def load(folder):
    at = pathlib.Path(folder)
    info = json.loads((at / "world.json").read_text())
    n = info["size"]
    grid = lambda name, kind: np.fromfile(at / f"{name}.bin", kind).reshape(n, n).astype(float)
    return info, grid


def shrink(a, q):
    n = a.shape[0] // q
    return a[:n * q, :n * q].reshape(n, q, n, q).mean((1, 3))


def flux_matrix(kx, kz, n):
    """div(k grad .) on an n by n grid with the conductance of every cell face; closed at the rim."""
    o = np.arange(n * n).reshape(n, n)
    a, b, w = np.r_[o[:, :-1].ravel(), o[:-1].ravel()], np.r_[o[:, 1:].ravel(), o[1:].ravel()], np.r_[kx.ravel(), kz.ravel()]
    m = csr_matrix((np.r_[w, w], (np.r_[a, b], np.r_[b, a])), (n * n, n * n))
    return m - diags(np.asarray(m.sum(1)).ravel())


def rainfall(h, sea, dx):
    """Vapour in the air column and the rain it leaves, per year, in units of the evaporation over open sea."""
    n = h.shape[0]
    speed, spread, life = 1., 40., 900.
    lifted = np.maximum(blur(np.maximum(h, 0), 24 / dx), 0)
    gz, gx = np.gradient(lifted, dx)
    rise = np.maximum(gx * WIND[0] + gz * WIND[1], 0)
    out = 1 / life + .012 * rise / (.10 + rise) + lifted / 12000.  # share of the vapour lost to rain per metre of way
    rows = flux_matrix(np.full((n, n - 1), spread / dx ** 2), np.full((n - 1, n), spread / dx ** 2), n)
    o = np.arange(n * n).reshape(n, n)
    entry = []
    for axis, w in ((1, WIND[0] * speed), (0, WIND[1] * speed)):  # upwind
        up = np.roll(o, 1, axis)
        entry.append(csr_matrix((np.full(n * n, w / dx), (o.ravel(), up.ravel())), (n * n, n * n)) - diags(np.full(n * n, w / dx)))
    evaporation = np.where(sea, 1., .28) / life
    q = spsolve((rows + sum(entry) - diags(out.ravel())).tocsc(), -evaporation.ravel()).reshape(n, n)
    return q, q * out * life, evaporation * life


def water_table(h, wet, rain, dx):
    """Steady Boussinesq flow under the ground, held below the surface: what cannot stay under comes out as a spring."""
    n = h.shape[0]
    bed = np.minimum(blur(h, 16 / dx) - 3.2, h - 1.2)  # beds of mudstone hold the water up; the cover of sandstone and soil is thin
    k, soak = 1., .0022 * rain
    y = np.where(wet, h, np.minimum(h, bed + .6 * (h - bed)))
    fixed = wet.copy()
    for turn in range(14):
        thick = np.maximum(y - bed, .3)
        kx, kz = k * (thick[:, 1:] + thick[:, :-1]) / 2 / dx ** 2, k * (thick[1:] + thick[:-1]) / 2 / dx ** 2
        m = flux_matrix(kx, kz, n)
        free = ~fixed.ravel()
        known = np.where(fixed, h, 0).ravel()
        y = known.copy()
        y[free] = spsolve(m[free][:, free].tocsc(), -(soak.ravel() + m @ known)[free])
        y = y.reshape(n, n)
        inflow = (m @ y.ravel()).reshape(n, n) + soak  # what a cell held at the surface has to give away
        now = wet | (y >= h - 1e-3) & (inflow > 0) | (y > h)
        y = np.minimum(np.maximum(y, bed), h)
        if (now == fixed).all():
            break
        fixed = now
    return y, np.where(fixed & ~wet, np.maximum(inflow, 0), 0), soak


def even(p, step):
    """The same line with its points at equal distances."""
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    m = max(3, int(round(s[-1] / step)))
    return np.stack([np.interp(np.linspace(0, s[-1], m + 1), s, p[:, k]) for k in (0, 1)], 1), s[-1] / m


def meander(brooks, z, fine):
    """Lets every brook swing. Ends stay where they are; a brook that joins another is led to where that one now runs."""
    n = z.shape[0]
    height = lambda p: ndimage.map_coordinates(z, [(p[:, 1] + n * fine / 2) / fine - .5, (p[:, 0] + n * fine / 2) / fine - .5], order=1, mode="nearest")
    ramp = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1))
    for i, b in enumerate(brooks):
        rng = np.random.default_rng(700 + i)
        q, step = even(b["path"], 1.)
        ends = q[0].copy(), q[-1].copy()
        k = min(6., len(q) / 6)
        smooth = ndimage.gaussian_filter1d(q, k, axis=0, mode="nearest")
        s = np.arange(len(q)) * step
        left = s[-1] - s
        free = np.minimum(ramp(s, 0, 2.5 * k), ramp(left, 0, 2.5 * k))[:, None]
        q = q * (1 - free) + smooth * free
        wobble = lambda size: ndimage.gaussian_filter1d(rng.normal(size=len(q) + 80), 10)[40:-40] * size * 6
        wave = np.clip(11 * 2 * b["w"], 13, 26) * np.exp(np.clip(wobble(.22), -.45, .45))
        phase = np.cumsum(2 * np.pi * step / wave) + rng.uniform(0, 2 * np.pi)
        t = np.gradient(q, axis=0)
        t /= np.hypot(*t.T)[:, None] + 1e-9
        side = np.stack([-t[:, 1], t[:, 0]], 1)
        down = ndimage.gaussian_filter1d(np.maximum(-np.gradient(height(q), step), 0), 5)
        swing = .17 * wave * np.exp(np.clip(wobble(.25), -.5, .5)) * np.clip(1.1 - down / .45, .3, 1) * np.sin(phase)
        climb = height(q + side * swing[:, None]) - height(q)  # it does not cut far into a bank
        swing *= ndimage.gaussian_filter1d(np.clip(1.15 - np.maximum(climb, 0) / 1.3, .15, 1), 2)
        held = 13 if b["to"] == "river" and height(q[left < 13]).max() > 4.2 else 0  # the last steps before a waterfall
        swing *= ramp(left, held, held + 7) * ramp(s, -3, 3)
        q = q + side * swing[:, None]
        q[0], q[-1] = ends
        b["path"] = q
    for b in brooks:
        if b.get("into") is not None:
            q, there = b["path"], brooks[b["into"]]["path"]
            away = there[np.argmin(np.hypot(*(there - q[-1]).T))] - q[-1]
            left = np.r_[np.cumsum(np.hypot(*np.diff(q, axis=0).T)[::-1])[::-1], 0]
            b["path"] = q + away * (1 - ramp(left, 0, 9))[:, None]
    for b in brooks:
        b["path"] = even(b["path"], 1.9)[0]


def network(z, water, hot, flow, rec, fine, upper, order, least=.010, sea_brooks=4):
    """Channels are where enough spring water has gathered; their upper ends are the springs."""
    n = z.shape[0]
    sea = (z < 0) & ~water
    # Above the head of a river even little water makes a brook: that is what the river rises from.
    place = np.stack([(np.arange(n) + .5) * fine - n * fine / 2] * 2)
    head = np.zeros((n, n), bool)
    for _, (u, v) in upper:
        head |= np.hypot(place[0][None, :] - u, place[1][:, None] - v) < 13
    theirs = (head & water).ravel()
    for o in order[::-1].tolist():
        theirs[o] |= theirs[rec[o]]
    on = ((flow > np.where(theirs.reshape(n, n), least * .3, least)) & ~water & ~sea & ~hot).ravel()
    at = lambda o: np.array([(o % n + .5) * fine - n * fine / 2, (o // n + .5) * fine - n * fine / 2])
    fed = np.zeros(n * n, bool)
    cells = np.flatnonzero(on)
    fed[rec[cells][rec[cells] != cells]] = True
    ways = []
    for o in cells[~fed[cells]].tolist():
        way = [o]
        while on[way[-1]] and rec[way[-1]] != way[-1]:
            way.append(int(rec[way[-1]]))
        if len(way) > 1:
            ways.append(way)
    trees = {}
    for way in ways:
        if water.ravel()[way[-1]] or sea.ravel()[way[-1]]:
            trees.setdefault(way[-1], []).append(way)
    size = lambda end: max(flow.ravel()[w[-2]] for w in trees[end])
    ends = [e for e in trees if water.ravel()[e]] + sorted((e for e in trees if sea.ravel()[e]), key=lambda e: -size(e))[:sea_brooks]
    brooks, pools, used, apart = [], [], {}, []
    for p, end in upper:  # the rivers above the tide come first; what else runs down joins them
        cell = lambda q: int((q[1] + n * fine / 2) / fine) * n + int((q[0] + n * fine / 2) / fine)
        p = np.array(p + [end])
        round_ = [cell(q) for q in p]
        near = {o + d for o in round_ for d in (-n - 1, -n, -n + 1, -1, 0, 1, n - 1, n, n + 1)}
        q = max(flow.ravel()[o] for o in near)
        ends2 = p[0].copy(), p[-1].copy()
        p = ndimage.gaussian_filter1d(p, 1.6, axis=0, mode="nearest")
        p[0], p[-1] = ends2
        brooks.append(dict(path=even(p, 2.4)[0], w=float(np.clip(.6 + 1.1 * np.sqrt(q), .9, 2.4)), to="river", pool=-1, into=None))
        used.update((o, len(brooks) - 1) for o in near)
        apart.append(np.array(end))
    for end in sorted(ends, key=lambda e: -size(e)):
        if any(np.hypot(*(at(end) - q)) < 26 for q in apart):
            continue
        apart.append(at(end))
        first = len(brooks)
        for way in sorted(trees[end], key=len, reverse=True):
            cut = next((i for i, o in enumerate(way) if o in used), None)
            own = way if cut is None else way[:cut + 1]
            if len(own) < (9 if len(brooks) == first else 8) or len(brooks) - first >= 4:
                continue
            p = np.array([at(o) for o in own])
            ends2 = p[0].copy(), p[-1].copy()
            p = ndimage.gaussian_filter1d(p, 1.3, axis=0, mode="nearest")
            p[0], p[-1] = ends2
            s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
            m = max(3, int(s[-1] / 2.4))
            p = np.stack([np.interp(np.linspace(0, s[-1], m + 1), s, p[:, k]) for k in (0, 1)], 1)
            q = flow.ravel()[own[-2]]
            brooks.append(dict(path=p, w=min(2.4, .5 + 1.1 * np.sqrt(q)), to="brook" if cut is not None else "sea" if sea.ravel()[end] else "river", pool=-1, into=None if cut is None else used[way[cut]]))
            used.update((o, len(brooks) - 1) for o in own)
    meander(brooks, z, fine)
    # A pool where the last steps of a brook drop far enough.
    height = lambda p: ndimage.map_coordinates(z, [[(p[1] + n * fine / 2) / fine - .5], [(p[0] + n * fine / 2) / fine - .5]], order=1)[0]
    for b in brooks:
        if b["to"] != "river":
            continue
        p = b["path"]
        far = np.hypot(*(p - p[-1]).T)
        drop = max((height(q) for q, d in zip(p, far) if d < 13), default=0)
        if drop < 4.2:
            continue
        r = float(np.round(np.clip(3.4 + drop * .22, 4.6, 9.5), 1))
        a = p[np.argmin(abs(far - 11))] - p[-1]
        a = a / np.hypot(*a)
        c = p[-1] - a * r * .35
        b["pool"] = len(pools)
        pools.append(dict(u=c[0], v=c[1], r=r, a=a))
    return brooks, pools


def main():
    ask = argparse.ArgumentParser()
    ask.add_argument("--world", required=True)
    ask.add_argument("--write")
    ask.add_argument("--map")
    ask.add_argument("--upper", help="upper.json of landscape.py: the rivers above the reach of the tide")
    opt = ask.parse_args()
    info, grid = load(opt.world)
    width, full = info["width"], grid("H", np.float32)
    fresh = np.maximum(grid("FRESH", np.uint8), np.maximum(grid("SWAMP", np.uint8), grid("MARSH", np.uint8))) / 255
    cone, lava = grid("CONE", np.float32), grid("LAVA", np.uint8) / 255

    # 1, 2: fields on cells of 9 m
    q = 8
    dx = width / full.shape[0] * q
    h, wet, sea = shrink(full, q), shrink(fresh, q) > .3, (shrink(full, q) < 0) & (shrink(fresh, q) < .2)
    vapour, rain, evaporation = rainfall(h, sea, dx)
    table, seep, soak = water_table(h, wet | sea, rain, dx)
    dry = ~(wet | sea)
    print(f"rain on the land {rain[dry].mean():.2f}, on high ground {rain[dry & (h > 25)].mean():.2f}, over the sea {rain[sea].mean():.2f} (1 = evaporation of open sea)")
    print(f"evaporation {evaporation.sum():.0f}, rain {rain.sum():.0f}, blown out over the rim {evaporation.sum() - rain.sum():.0f}")
    print(f"springs give back {seep.sum() / soak[dry].sum():.0%} of what seeps in; the rest reaches rivers and sea underground; ground giving water {(seep > 0).sum() / dry.sum():.0%}")

    # 4: ways of the water on cells of 2.25 m
    p = 2
    fine = width / full.shape[0] * p
    z, open_water = shrink(full, p), shrink(fresh, p) > .35
    filled, rec, step, area = drain(ndimage.gaussian_filter(z, 1.0), open_water | (z < 0))
    n = z.shape[0]
    big = lambda a: ndimage.zoom(a, n / a.shape[0], order=1)
    water = big(seep) / (q / p) ** 2
    hot = shrink(np.maximum(cone * 4, lava), p) > .05
    order = np.argsort(-filled, axis=None, kind="stable")
    to, flow = rec.ravel(), water.ravel().copy()
    for o in order.tolist():
        if to[o] != o:
            flow[to[o]] += flow[o]
    flow = flow.reshape(n, n)
    upper = [(b["path"], info["rivers"][b["river"]][0][:2]) for b in json.loads(pathlib.Path(opt.upper).read_text())] if opt.upper else []
    brooks, pools = network(z, open_water, hot, flow, rec.ravel(), fine, upper, order)
    print(f"{len(brooks)} springs, {sum(b['to'] == 'brook' for b in brooks)} of them in brooks that join another, {sum(b['to'] == 'sea' for b in brooks)} brooks run straight into the sea, {len(pools)} waterfalls with a pool, {sum(np.hypot(*np.diff(b['path'], axis=0).T).sum() for b in brooks):.0f} m of brook")
    for f in pools:
        print(f"  waterfall at ({f['u']:.0f}, {f['v']:.0f}), pool {2 * f['r']:.0f} m wide")
    if opt.write:
        row = lambda b: "[ " + ", ".join([str(round(b["w"], 2)), f"'{b['to']}'", str(b["pool"])] + [f"[ {u:.1f}, {v:.1f} ]" for u, v in b["path"]]) + " ]"
        text = "// Written by diffusion-scores/headwaters.py from the equations of rain and ground water. Do not edit by hand.\n// Brooks from spring to end: half width at the end, where it runs to, number of its waterfall or -1, course. Pools: place, radius, the way to the lip of the fall.\n"
        text += "export const BROOKS = [\n\t" + ",\n\t".join(map(row, brooks)) + ",\n];\n"
        text += "export const FALLS = [\n\t" + ",\n\t".join(f"{{ u: {f['u']:.1f}, v: {f['v']:.1f}, r: {f['r']}, a: [ {f['a'][0]:.3f}, {f['a'][1]:.3f} ] }}" for f in pools) + ",\n];\n"
        rainy = shrink(rain, rain.shape[0] // 32)
        text += f"// Rain of a year over squares of {width / 32:.0f} m, 1 = what evaporates from open sea.\nexport const RAIN = [ " + ", ".join(f"{x:.2f}" for x in rainy.ravel()) + " ];\n"
        pathlib.Path(opt.write).write_text(text)
    if opt.map:
        gz, gx = np.gradient(z, fine)
        light = np.clip(.62 - .5 * (gx * .7 + gz * .7) / np.sqrt(1 + gx ** 2 + gz ** 2), 0, 1)[..., None]
        base = np.stack([90 + z * 1.4, 140 + z * .7, 70 + z * 1.5], -1) * light * 1.4
        base[z <= 0], base[open_water] = (30, 70, 140), (60, 170, 220)
        wetness = np.clip(np.log10(np.maximum(flow, 1e-9) / np.quantile(flow[flow > 0], .93)), 0, 1)[..., None] * ~(open_water | (z < 0))[..., None]
        base = base * (1 - wetness) + np.array([255, 60, 30]) * wetness
        r = big(rain)
        rainy = np.stack([255 - 120 * r / r.max(), 255 - 70 * r / r.max(), np.full_like(r, 255)], -1) * light * 1.2
        s = np.clip(big(seep) / np.quantile(seep[seep > 0], .9), 0, 1)[..., None]
        springs = np.stack([light[..., 0] * 230] * 3, -1) * (1 - s) + np.array([20, 90, 220]) * s
        Image.fromarray(np.uint8(np.clip(np.concatenate([rainy, springs, base], 1), 0, 255))).save(opt.map)


if __name__ == "__main__":
    main()

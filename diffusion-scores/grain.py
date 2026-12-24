"""Scores the grain of the world against the diffusion tensor: du/dt = sum_ij d/dx_i ( D_ij du/dx_j ).

Where nature has a grain (a slope, a coast, a current, a wind), things spread further along it than across it. Each layout is compared
with two solutions on the same ground, with as many things: D_ij = D delta_ij, the same in all directions (0 points), and D four times
as great along the grain as across it (100 points), which makes shapes twice as long. For land and mountains the 100 points are the tensor whose
grain is that of eroded ground. Two readings: how many times longer things are along
the grain, and whether their long side, found without knowing the grain, lies along it."""
import numpy as np
from scipy.spatial import cKDTree
from equations import blur
from score import N, World, draw, eroded, measure, shuffled
from tensor import along, exact, longer, march

TENSOR = "C"
BIG, SMALL = 4., 1.
SAME = (BIG + SMALL) / 2  # as much spreading in all, but without a grain
EQUATION = "∂u/∂t = Σ ∂/∂xᵢ(Dᵢⱼ ∂u/∂xⱼ)"


def unit(x, z):
    r = np.hypot(x, z)
    return x / np.maximum(r, 1e-12), z / np.maximum(r, 1e-12)


def pair(group, what, seen, zero, full, ratio=f"{BIG:.0f}"):
    """The two scores of one group. Every argument is a list of readings (length, its error, axis, its error)."""
    mean = lambda q, i: float(np.mean([r[i] for r in q]))
    out = []
    for i, key, note in ((0, "length", f"{what}は、筋に沿って何倍長いか(100点は D が {ratio}:1)"), (2, "axis", f"{what}の長い向きが、筋とそろうか(1 = 平行、−1 = 直角)")):
        lots = float(np.std([r[i] for r in zero]))
        out.append(measure(group, TENSOR, key, EQUATION, note, mean(seen, i), mean(zero, i), mean(full, i), lots, error=float(np.hypot(mean(seen, i + 1), lots))))
    return out


def read(sums):
    """sums: for each patch of ground the summed products of slopes along and across the grain (aa, ac, cc)."""
    rng = np.random.default_rng(3)
    s = sums / np.maximum(sums[:, [0]] + sums[:, [2]], 1e-30)  # each patch weighs the same, however rough it is
    lots = [longer(*s[rng.integers(0, len(s), len(s))].mean(0)) for _ in range(200)]
    lie = (s[:, 2] - s[:, 0]) / np.sqrt((s[:, 2] - s[:, 0]) ** 2 + 4 * s[:, 1] ** 2 + 1e-30)  # cosine of twice the angle between the grain and the long axis of D
    return longer(*s.mean(0)), float(np.std(lots)), float(lie.mean()), float(lie.std() / np.sqrt(len(lie)))


def slopes(u, ok, ax, az, block=12):
    """Reads a field, patch by patch, against the grain (ax, az)."""
    gz, gx = np.gradient(u)
    a, c, m = gx * ax + gz * az, gz * ax - gx * az, ok.astype(float)
    tile = lambda q: (q * m).reshape(N // block, block, N // block, block).sum((1, 3)).ravel()
    full = tile(np.ones((N, N))) > .5 * block * block
    return read(np.stack([tile(a * a), tile(a * c), tile(c * c)], 1)[full])


def steps(ds, dn, who):
    """Reads displacements along (ds) and across (dn) the grain, grouped by who made them: their mean products are 2 D t."""
    k = int(who.max()) + 1
    sums = np.stack([np.bincount(who, q, k) for q in (dn * dn, -ds * dn, ds * ds)], 1)  # in the order of the slopes: the inverse matrix
    return read(sums[np.bincount(who, minlength=k) >= 5])


# ---------- Land and mountains: ridges and valleys run down the slope
def relief(folder):
    w = World(folder)
    ground = np.maximum(w.h, -3)
    base = blur(ground, 26)
    gz, gx = np.gradient(base, w.dx)
    ax, az = unit(gx, gz)
    fine = lambda z: z - blur(z, 12)  # valleys up to some 50 m wide: there the eroded and the shuffled terrain differ most
    still = (w.fresh > .08) | (w.bog > .08) | (w.lava > .25) | w.sea | (np.hypot(gx, gz) < .01)
    high = (w.h > 24) | (w.cone > .02)
    noise = lambda s: np.random.default_rng(s).normal(size=(N, N))
    ratios, worn, out = (1., 1.5, 2., 3., 4.), eroded(w, shuffled(w, 11)), []
    model = {q: [march(noise(s), along(ax, az, 2 * SAME * q / (1 + q), 2 * SAME / (1 + q)), 3.) for s in (11, 12, 13)] for q in ratios}
    for group, zone, what in (("land", (w.h > .9) & ~high & ~still, "陸の谷と尾根"), ("mountains", high & ~still, "山ひだ")):
        look = lambda u: slopes(fine(u), zone, ax, az)
        grid = np.array([[look(u) for u in model[q]] for q in ratios]).mean(1)
        # 100 points: the tensor that gives as much grain as the solution of the equation of erosion has
        q = float(np.interp(look(worn)[0], grid[:, 0], ratios))
        full = [[np.interp(q, ratios, g) for g in grid.T]]
        out += pair(group, what, [look(ground)], [look(u) for u in model[1.]], full, f"{q:.1f}")
    return out


# ---------- Plants: seeds go further down the wind than across it
def stands(folder):
    w = World(folder)
    upland = w.trees[w.trees[:, 3] < 6]
    wind = np.array(w.info["wind"]) / np.hypot(*w.info["wind"])
    field, count = w.count(upland[:, 0], upland[:, 1]), len(upland)

    def grown(seed, D):
        rng = np.random.default_rng(seed)
        q = exact(rng.normal(size=(N, N)), D, 6.)
        return np.bincount(np.ravel_multi_index(draw(np.where(w.plantable, np.exp(1.2 * q / q.std()), 0), count, rng), (N, N)), minlength=N * N).reshape(N, N).astype(float)
    inner = w.plantable & (blur(w.plantable, 6) > .97)  # the edge of the woods is the ground's doing, not the wind's
    look = lambda u: slopes(blur(u, 3), inner, *wind, block=16)
    return pair("plants", "木の群れ", [look(field)], [look(grown(s, (SAME, 0., SAME))) for s in range(40, 46)], [look(grown(s, along(*wind, BIG, SMALL))) for s in (40, 41, 42)])


# ---------- Rocks: waves carry the pieces along the shore
def shore(folder):
    w, rng = World(folder), np.random.default_rng(8)
    can = (w.h > -5.5) & (w.h < .55) & (w.fresh < .01)
    gz, gx = np.gradient(blur(w.h > 0, 8))
    nx, nz = unit(gx, gz)
    p, size = w.rocks[:, :2], w.rocks[:, 2]
    big = size >= np.sort(size)[-max(6, len(size) // 12)]
    home, piece = p[big], p[~big]
    off, who = cKDTree(home).query(piece, distance_upper_bound=60)
    near = np.isfinite(off)
    piece, who = piece[near], who[near]
    at = w.cell(home[:, 0], home[:, 1])
    tx, tz = -nz[at], nx[at]  # along the shore
    frame = lambda d: (d[:, 0] * tx[who] + d[:, 1] * tz[who], d[:, 1] * tx[who] - d[:, 0] * tz[who])
    d = piece - home[who]
    size2 = (d ** 2).sum(1).mean() / 2

    def lies(q, mine):
        d = q - home[mine]
        return steps(d[:, 0] * tx[mine] + d[:, 1] * tz[mine], d[:, 1] * tx[mine] - d[:, 0] * tz[mine], mine)

    def spread(a, c):
        s = np.zeros((len(who), 2))
        left = np.arange(len(who))
        for _ in range(400):  # those that would lie on dry land or in the deep are thrown again
            g = rng.normal(size=(len(left), 2)) * np.sqrt(size2) * np.sqrt(np.array([a, c]) / SAME)
            t, n = tx[who[left]], tz[who[left]]
            s[left] = np.stack([g[:, 0] * t - g[:, 1] * n, g[:, 0] * n + g[:, 1] * t], 1)
            q = home[who[left]] + s[left]
            left = left[~can[w.cell(q[:, 0], q[:, 1])]]
            if not len(left):
                break
        q = home[who] + s
        off, mine = cKDTree(home).query(q, distance_upper_bound=60)  # a stone is counted with the giant it lies nearest to, here as in the world
        o = np.isfinite(off)
        return lies(q[o], mine[o])
    return pair("rocks", "巨岩から散った石", [steps(*frame(d), who)], [spread(SAME, SAME) for _ in range(8)], [spread(BIG, SMALL) for _ in range(8)])


# ---------- River stones: sorted into streaks along the current
def streaks(folder):
    w = World(folder)
    b = w.points("stones", 7)
    if len(b) < 50:
        return []
    s, n, river = np.zeros(len(b)), np.zeros(len(b)), b[:, 4].astype(int)
    for k in np.unique(river):  # places along and across the course
        mine = np.flatnonzero(river == k)
        c = np.array(w.info["rivers"][k])[:, :2]
        d = np.diff(c, axis=0)
        r = np.hypot(*d.T)
        d, start = d / r[:, None], np.concatenate([[0], np.cumsum(r)])[:-1]
        q = b[mine, None, :2] - c[None, :-1]
        t = np.clip((q * d).sum(2), 0, r)
        gap = np.hypot(*(q - t[:, :, None] * d).transpose(2, 0, 1))
        j = gap.argmin(1)
        o = np.arange(len(mine))
        s[mine], n[mine] = start[j] + t[o, j] + 1e4 * k, q[o, j, 1] * d[j, 0] - q[o, j, 0] * d[j, 1]
    size = np.log(b[:, 2])
    for k in np.unique(river):  # without the trend down the river
        m = river == k
        size[m] -= np.poly1d(np.polyfit(s[m], size[m], 1))(s[m]) if m.sum() > 9 else size[m].mean()
    i, j = cKDTree(np.stack([s, n], 1)).query_pairs(5., output_type="ndarray").T
    ds, dn, block = s[i] - s[j], n[i] - n[j], np.unique((s[i] // 60).astype(int), return_inverse=True)[1]
    a, c = abs(ds) > 1.7 * abs(dn), abs(dn) > 1.7 * abs(ds)
    rng = np.random.default_rng(9)

    def alike(z):
        """How much less two stones differ when they lie along the current, not side by side: 0 no grain, 1 all of it."""
        z = z / z.std()
        half = (z[i] - z[j]) ** 2 / 2
        ga, gc = (np.stack([np.bincount(block, half * m, block.max() + 1), np.bincount(block, m, block.max() + 1)], 1) for m in (a, c))
        f = lambda o: (lambda p, q: (q - p) / (q + p))(*(g[o].sum(0)[0] / max(g[o].sum(0)[1], 1) for g in (ga, gc)))
        lots = [f(rng.integers(0, len(ga), len(ga))) for _ in range(200)]
        return f(np.arange(len(ga))), float(np.std(lots))

    def sorted_by(D, seed):
        q = np.random.default_rng(seed)
        z = exact(q.normal(size=(512, 512)), D, 4.)  # cells of half a metre, in the frame of the course
        z = z[((n / .5).astype(int) + 256) % 512, (s / .5).astype(int) % 512]
        return z / z.std() + q.normal(size=len(z)) * .7
    zero, full = [alike(sorted_by((SAME, 0., SAME), e))[0] for e in range(12)], [alike(sorted_by((BIG, 0., SMALL), e))[0] for e in range(12)]
    seen, err = alike(size)
    return [measure("rivers", TENSOR, "length", EQUATION, f"川底の石の大きさは、横に並ぶ石より流れに沿って並ぶ石どうしのほうが似ているか({len(i)}組)", seen, np.mean(zero), np.mean(full), np.std(zero), error=float(np.hypot(err, np.std(zero))))]


# ---------- Animals: easier along the slope than up it
def paths(folder):
    w, rng = World(folder), np.random.default_rng(10)
    info = w.info["animals"]
    walk = w.raw("walk", np.float32).reshape(-1, info["count"], 2).astype(float)
    gz, gx = np.gradient(blur(np.maximum(w.h, 0), 6), w.dx)
    nx, nz = unit(gx, gz)
    herd = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(walk[0], axis=0).T) > 60)])
    p = walk[::12]  # a minute apart
    start, d, who = p[:-1].reshape(-1, 2), np.diff(p, axis=0).reshape(-1, 2), np.tile(herd, len(p) - 1)
    at = w.cell(start[:, 0], start[:, 1])
    ok = (np.hypot(gx, gz)[at] > .04) & (np.hypot(*d.T) > 1)
    start, d, who, at = start[ok], d[ok], who[ok], tuple(q[ok] for q in at)
    tx, tz = -nz[at], nx[at]  # along the contour
    frame = lambda q: (q[:, 0] * tx + q[:, 1] * tz, q[:, 1] * tx - q[:, 0] * tz)
    can = np.zeros((N, N), bool)
    can[w.cell(walk[..., 0].ravel(), walk[..., 1].ravel())] = True
    can = blur(can, 3) > .1  # where they do go
    far = np.sqrt((d ** 2).sum(1).mean() / 2)

    def drift(a, c):
        s, left = np.zeros_like(d), np.arange(len(d))
        for _ in range(60):
            g = rng.normal(size=(len(left), 2)) * far * np.sqrt(np.array([a, c]) / SAME)
            s[left] = np.stack([g[:, 0] * tx[left] - g[:, 1] * tz[left], g[:, 0] * tz[left] + g[:, 1] * tx[left]], 1)
            q = start[left] + s[left]
            left = left[~can[w.cell(q[:, 0], q[:, 1])]]
            if not len(left):
                break
        return steps(*frame(s), who)
    return pair("animals", "恐竜の1分ごとの移動", [steps(*frame(d), who)], [drift(SAME, SAME) for _ in range(6)], [drift(BIG, SMALL) for _ in range(6)])


JOBS = (relief, stands, shore, streaks, paths)

if __name__ == "__main__":
    import sys
    for job in JOBS:
        for q in job(sys.argv[1]):
            print(f"{q['group']:10}{q['key']:8} seen {q['seen']:7.3f}  zero {q['zero']:7.3f}  full {q['full']:7.3f}  score {q['score']} ± {q['error']}")

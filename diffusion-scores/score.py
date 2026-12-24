"""Scores how far the layout of the world agrees with the differential equations of nature.

    python score.py [--label page115] [--world folder made by export_world.mjs]

Every measure is read three times: in the world itself, in a control without the process (0 points), and in a layout
made by solving the equation (100 points). Where control and model cannot be told apart, no points are given.
Needs numpy, scipy and pillow (requirements.txt), and node to hand over the world."""
import argparse, json, pathlib, subprocess, sys, tempfile, time
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
from scipy.spatial import cKDTree
from scipy.stats import rankdata, spearmanr
from equations import blur, compete, drain, evolve, fisher, gray_scott, lap, steady

HERE = pathlib.Path(__file__).resolve().parent
N = 384  # working grid; each cell is the mean of 4 by 4 of the world's
SPREAD, REACT, TENSOR, CARRY = "A", "B", "C", "D"  # diffusion with drift, reaction and diffusion, the diffusion tensor (grain.py), transport of heat and matter (transport.py)
GROUPS = {"land": "陸", "mountains": "山", "rocks": "岩", "rivers": "川", "plants": "植物", "animals": "動物"}
KINDS, TERMS = {"heat": "熱", "matter": "物質"}, {"move": "移動 −v·∇u", "spread": "広がり Σ∂ᵢ(Dᵢⱼ∂ⱼu)", "decay": "減衰 −λu"}


class World:
    def __init__(self, folder):
        self.at = pathlib.Path(folder)
        self.info = json.loads((self.at / "world.json").read_text())
        self.big, self.width = self.info["size"], self.info["width"]
        self.dx = self.width / N
        self.h = self.grid("H", np.float32)
        self.cone = self.grid("CONE", np.float32)
        for name in ("FRESH", "WET", "COVER", "SWAMP", "MARSH", "SHORE", "LAVA", "MURK"):
            setattr(self, name.lower(), self.grid(name, np.uint8) / 255)
        self.bog = np.maximum(self.swamp, self.marsh)
        self.sea = (self.h <= 0) & ((self.fresh < .25) | self.beyond()) & (self.bog < .25)
        gz, gx = np.gradient(self.h, self.dx)
        self.slope = np.hypot(gx, gz)
        self.dry = (self.h > .9) & (self.fresh < .12) & (self.bog < .25)
        self.plantable = self.dry & (self.slope < .95) & (self.h < 88) & (self.cone < .06)
        self.trees = self.points("trees", 4)
        self.rocks = self.points("rocks", 4)

    def beyond(self):
        """Off the mouths of the rivers their water floats on the sea and thins out: sea all the same."""
        z, x = np.indices((N, N)) * self.dx + (self.dx - self.width) / 2
        off = np.zeros((N, N), bool)
        for u, v, a, b in self.info.get("mouths", []):
            l = np.hypot(a - u, b - v)
            off |= (((x - u) * (a - u) + (z - v) * (b - v)) / l > 0) & (np.hypot(x - u, z - v) < 330)
        return off & (self.fresh < .97)

    def raw(self, name, kind):
        return np.fromfile(self.at / f"{name}.bin", kind)

    def grid(self, name, kind):
        q = self.big // N
        return self.raw(name, kind).reshape(self.big, self.big).astype(np.float64).reshape(N, q, N, q).mean((1, 3))

    def points(self, name, k):
        return self.raw(name, np.float32).reshape(-1, k).astype(float)

    def cell(self, u, v):
        return tuple(np.clip(((np.asarray(a) + self.width / 2) / self.dx).astype(int), 0, N - 1) for a in (v, u))

    def count(self, u, v):
        c = np.zeros((N, N))
        np.add.at(c, self.cell(u, v), 1)
        return c


# ---------- Statistics
def corr(a, b):
    a, b = np.ravel(a) - np.mean(a), np.ravel(b) - np.mean(b)
    s = np.sqrt((a * a).sum() * (b * b).sum())
    return float((a * b).sum() / s) if s else 0.


def auc(p, q):
    """Chance that the field is higher at a point of p than at a point of q: .5 no relation, 1 perfect."""
    r = rankdata(np.concatenate([p, q]))
    return float((r[:len(p)].sum() - len(p) * (len(p) + 1) / 2) / (len(p) * len(q)))


def draw(field, count, rng):
    p = np.maximum(field, 0).ravel()
    return np.unravel_index(rng.choice(p.size, count, p=p / p.sum()), field.shape)


def among(mask, count, rng):
    o = np.flatnonzero(mask)
    return np.unravel_index(o[rng.integers(0, len(o), count)], mask.shape)


def measure(group, model, key, equation, note, seen, zero, full, spread=0., error=None):
    """spread: how much the control varies by chance; error: standard error of the reading itself."""
    gap = full - zero
    blind = abs(gap) <= max(2 * spread, 1e-9) or error is not None and error > .5 * abs(gap)
    points = lambda x: 100 * min(1, max(0, (x - zero) / gap))
    return dict(group=group, model=model, key=key, equation=equation, note=note, seen=float(seen), zero=float(zero), full=float(full),
                score=None if blind else round(points(seen)), error=None if blind or error is None else round(100 * error / abs(gap)))


# ---------- Land and mountains
def shuffled(w, seed):
    """The same relief and the same roughness at every scale, but no order in it: the phases are drawn by lot."""
    ground = np.maximum(w.h, -3)
    base = blur(ground, 26)
    fine = ground - base
    env = np.sqrt(np.maximum(blur(fine ** 2, 20), 1e-6))
    f = np.fft.rfft2(fine / env)
    noise = np.fft.rfft2(np.random.default_rng(seed).normal(size=(N, N)))
    return np.where(w.sea, w.h, np.maximum(.05, base + np.fft.irfft2(np.abs(f) * noise / np.abs(noise), (N, N)) * env))


def eroded(w, z):
    """The relief z after running water and creep have worked on it."""
    return evolve(z, w.sea, np.where(w.sea, 0, np.maximum(.01, blur(np.maximum(w.h, -3), 26) * .03)), w.dx)


def terrain(folder):
    w = World(folder)
    still = (w.fresh > .08) | (w.bog > .08) | (w.lava > .25) | w.sea
    high = (w.h > 24) | (w.cone > .02)
    zones = {"land": (w.h > .9) & ~high & ~still, "mountains": high & ~still}
    inner = np.zeros((N, N), bool)
    inner[2:-2, 2:-2] = True

    def read(z):
        f, rec, step, area = drain(z, w.sea)
        run = (z - z.ravel()[rec]) / (step * w.dx)
        bend = lap(blur(z, 2)) / w.dx ** 2
        power = np.sqrt(area) * w.dx * np.maximum(run, 0)
        res = {}
        for name, zone in zones.items():
            m = zone & inner
            stream = m & (area * w.dx ** 2 > 600) & (run > 1e-3)
            la, ls, cone = np.log(area[stream]), np.log(run[stream]), w.cone[stream] > .02
            for part in (cone, ~cone):  # S = U/K A^-1/2: volcanoes and mountains rise at different rates, each has its own U/K
                if part.sum() > 5:
                    la[part] -= la[part].mean(); ls[part] -= ls[part].mean()
            res[name] = dict(balance=corr(rankdata(bend[m]), rankdata(power[m])), concave=-np.polyfit(la, ls, 1)[0],
                             creep=np.sqrt((lap(blur(z, 2))[m] ** 2).mean() / (lap(z)[m] ** 2).mean()), hollows=-float((f - z > .25)[m].mean()))
        return res

    fakes = [shuffled(w, s) for s in (11, 12, 13)]
    worn = eroded(w, fakes[0])
    seen, null, model = read(w.h), [read(z) for z in fakes], read(worn)
    text = dict(balance=("0 = U − K·A^½·S + D∇²h", "隆起・水の削り・土の拡散が釣り合っているか"), concave=("∂h/∂t = U − K·A^m·S^n", "集水面積が増えるほど勾配がゆるむか"),
                creep=("∂h/∂t = D∇²h", "細かい凹凸が拡散でならされているか"), hollows=("∂h/∂t = −∇·q(堆積)", "水の抜けないくぼ地が土砂で埋まっているか"))
    out = []
    for z in zones:
        for k, (eq, note) in text.items():
            v = [f[z][k] for f in null]
            out.append(measure(z, SPREAD, k, eq, note, seen[z][k], np.mean(v), .5 if k == "concave" else model[z][k], np.std(v)))  # S ~ A^-1/2 is the exact steady state
    pictures(w, fakes[0], worn)
    return out


# ---------- Rivers and rocks
def plumes(w, fresh, fine):
    """How far each river's water reaches out before the sea has thinned it to 1/e, in breadths of the river at its mouth."""
    out = []
    for course in w.info["rivers"]:
        u, v, half = np.array(course).T[:3]
        s = np.r_[0, np.cumsum(np.hypot(np.diff(u), np.diff(v)))]
        at = np.arange(0, s[-1])
        u, v, half = (np.interp(at, s, a) for a in (u, v, half))
        c = fine(fresh, u, v) / 255
        pure = np.flatnonzero(c > .97)
        if not len(pure) or len(c) - pure[-1] < 40 or not w.sea[w.cell(u[-1:], v[-1:])][0]:
            continue  # it joins another river, or never gets to the sea
        out.append(min(2, c[pure[-1]:pure[-1] + 240].sum() / (2 * half[pure[-1]])))
    return out


def water_and_rocks(folder):
    w, out = World(folder), []
    h, fresh, murk = (w.raw(k, t).reshape(w.big, w.big).astype(float) for k, t in (("H", np.float32), ("FRESH", np.uint8), ("MURK", np.uint8)))
    fine = lambda a, u, v: a[tuple(np.clip(((np.asarray(q) + w.width / 2) / w.width * w.big).astype(int), 0, w.big - 1) for q in (v, u))]
    area = np.where(w.sea, 0, drain(w.h, w.sea)[3]) * w.dx ** 2  # out at sea nothing gathers

    def gathered(u, v, half):
        """The water that passes, wherever in the river's breadth its main thread runs on the grid."""
        out = []
        for r, c, b in zip(*w.cell(u, v), half):
            n = int(np.ceil(b / w.dx)) + 1
            out.append(area[max(0, r - n):r + n + 1, max(0, c - n):c + n + 1].max())
        return np.maximum(out, w.dx ** 2)
    beds, banks, width, load, mud, model = [], [], [], [], [], []
    # The arms of a delta leave the river instead of gathering water: the laws of a drainage basin do not hold there.
    # A river begins at its spring: the brook above its head belongs to it.
    whole = w.info.get("whole") or [[[*p, 0] for p in c] for c in w.info["rivers"]]
    for course in (c for k, c in enumerate(whole) if k not in w.info.get("arms", [])):
        u, v, half, upper = np.array(course).T
        step = np.hypot(np.diff(u, prepend=u[0]), np.diff(v, prepend=v[0]))
        c, carried = np.interp(half[0], [1.5, 3], [0, 1]), []
        for j in range(len(u)):  # dc/ds = (supply - c) / 160 m; in a pond the mud settles within some 12 m
            supply = np.interp(half[j], [1.5, 3], [0, 1])
            pond = any(np.hypot((u[j] - a) * .86, v[j] - b) < r for a, b, r in w.info["ponds"])
            c = c * np.exp(-step[j] / 12) if pond else supply + (c - supply) * np.exp(-step[j] / 160)
            carried.append(c)
        ok = (np.maximum(abs(u), abs(v)) < w.width / 2 - 30) & ((fine(fresh, u, v) > 120) | (upper > 0)) & ~w.sea[w.cell(u, v)]
        a = np.maximum.accumulate(gathered(u, v, half))  # dQ/ds = inflow >= 0: on its way to the mouth a river loses no water, even where its bed is flat and the routing leaves it
        fall = np.cumsum((step / np.sqrt(a))[::-1])[::-1]  # height above the mouth from  dz/ds = -(U/K) A^-1/2
        turn = np.arange(12) * np.pi / 6
        ring = np.stack([fine(h, u + 26 * np.cos(t), v + 26 * np.sin(t)) for t in turn])
        bank = np.where(ring > .2, ring, np.nan)
        side = ok & np.isfinite(bank).any(0)
        if ok.sum() > 6:
            beds.append(corr(fine(h, u, v)[ok], fall[ok]))
        if side.sum() > 6:
            banks.append(corr(np.nanmin(bank[:, side], 0), fall[side]))
        width += list(np.log(half[ok])); load += list(np.log(a[ok])); seen = ok & ~(upper > 0); mud += list(fine(murk, u, v)[seen]); model += list(np.array(carried)[seen])  # a brook has water of its own, always clear, which this map does not colour
    se = lambda x: float(np.std(x) / np.sqrt(len(x)))
    out += [measure("rivers", SPREAD, "bed", "dz/ds = −(U/K)·A^−½", "川底の高さが、削りと隆起の釣り合う縦断形に合うか", np.mean(beds), 0, 1, error=se(beds)),
            measure("rivers", SPREAD, "valley", "dz/ds = −(U/K)·A^−½", "両岸の土地も同じ形で下流へ低くなるか", np.mean(banks), 0, 1, error=se(banks)),
            measure("rivers", SPREAD, "width", "dQ/ds = 流入, w ∝ Q^½", "集まる水の量に見合った川幅か", corr(width, load), 0, 1),
            measure("rivers", SPREAD, "mud", "u·∂c/∂s = −λc + 供給", "濁りが流れで運ばれ、池で沈むか", corr(mud, model), 0, 1)]
    reach = plumes(w, fresh, fine)
    out.append(measure("rivers", SPREAD, "mouth", "u·∇c = D∇²c − c/T", f"川の水が海へ出てから 1/e に薄まるまでの距離は、川幅の何倍か(2倍以上で満点、0.25倍は線を引いたような境目。{len(reach)}本)", np.mean(reach), .25, 2, error=se(reach)))

    rng = np.random.default_rng(5)
    cliff = np.where((w.h > 1) & (w.shore > .16), np.clip((w.slope - .5) / .9, 0, 1), 0)
    dust = steady(cliff, 22 / w.dx)
    can = (w.h > -5.5) & (w.h < .55) & (w.fresh < .01)
    u, v, size, _ = w.rocks.T
    here, none = dust[w.cell(u, v)], dust[among(can, 8000, rng)]
    out.append(measure("rocks", SPREAD, "source", "0 = D∇²c − λc + S(崖)", "崖から拡散した濃度の高い所に岩があるか", auc(here, none), .5,
                       auc(dust[draw(np.where(can, dust, 0), 6000, rng)], none), error=1 / np.sqrt(12 * len(u))))
    out += rock_fields(w, can, cliff, u, v, size) + bedload(w)
    return out


def crumbled(can, cliff, w, count, lo, hi, rng):
    """Rocks as nature leaves them: a few outcrops break up; dn/dt = D(size) lap n + pieces, D greater for smaller pieces."""
    homes = []
    while len(homes) < 8:
        r, c = draw(cliff, 1, rng)
        p = np.array([r[0], c[0]]) * w.dx
        if all(np.hypot(*(p - q)) > 150 for q in homes):
            homes.append(p)
    size = lo * (1 - rng.random(count) * (1 - (lo / hi) ** 2)) ** -.5  # N(>d) ~ d^-2
    out, share = np.zeros((count, 2)), rng.dirichlet(np.ones(8) * 3)
    for i, d in enumerate(size):
        while True:
            p = homes[rng.choice(8, p=share)] + rng.normal(size=2) * 14 * max(1, (1.75 / d) ** .6)
            r, c = (p / w.dx).astype(int)
            if 0 <= r < N and 0 <= c < N and can[r, c]:
                out[i] = p
                break
    return out, size


def rock_fields(w, can, cliff, u, v, size):
    rng, count = np.random.default_rng(6), len(u)
    place, lo, hi = np.stack([v, u], 1) + w.width / 2, size.min() * .999, size.max() * 1.001

    def read(p, d):
        block = lambda q, m: np.bincount(np.unique((q // 90).astype(int) @ [1000, 1], return_inverse=True)[1], m)
        bulk = np.sort(block(p, d ** 3))[::-1]
        big = d >= np.sort(d)[-max(6, len(d) // 12)]
        apart = cKDTree(p[big]).query(p[~big])[0]
        def entropy(q, k=len(d) // 6):  # of where pieces lie, as many drawn each time
            f = [block(q[rng.choice(len(q), k, replace=False)], None) / k for _ in range(30)]
            return np.mean([-(b * np.log(b)).sum() for b in f])
        by, steps = np.argsort(d), np.arange(1, len(d) + 1) / len(d)
        law = np.clip((lo ** -2 - np.sort(d) ** -2.) / (lo ** -2 - hi ** -2), 0, 1)
        return dict(cluster=bulk[:8].sum() / bulk.sum(), sorting=-spearmanr(apart, d[~big])[0], pieces=-float(abs(steps - law).max()),
                    entropy=entropy(p[by[:len(d) // 3]]) - entropy(p[by[-(len(d) // 3):]]))
    even = []
    for _ in range(8):
        r, c = among(can & (w.shore > .35), count, rng)
        even.append(read(np.stack([r, c], 1) * w.dx + rng.random((count, 2)) * w.dx, rng.uniform(lo, hi, count)))
    models = [crumbled(can, cliff, w, count, lo, hi, rng) for _ in range(6)]
    broken = [read(*m) for m in models]
    bed = w.points("stones", 7)
    scatter(w, "stones.png", [[(place, size, (178, 40, 28))] + ([(bed[:, [1, 0]] + w.width / 2, bed[:, 2], (30, 90, 190))] if len(bed) else []), [(*models[0], (178, 40, 28))]])
    here = read(place, size)
    halves = [read(place[o], size[o]) for o in (rng.permutation(count)[:count // 2] for _ in range(10))]
    text = dict(cluster=("∂n/∂t = D∇²n + Σ Sᵢδ(x−xᵢ)", "少数の岩場に集中しているか(90 m四方の上位8区画が占める岩の体積)"), sorting=("dd/dx = −αd", "巨岩から離れるほど小さくなるか"),
                pieces=("N(>d) ∝ d⁻²(破砕)", "巨岩は少なく小岩が多い、砕けた石の大きさの分布か"), entropy=("dS/dt = D(d)∫|∇n|²/n ≥ 0", "小さい破片ほど広く散り、エントロピーが大きいか"))
    out = []
    for k, (eq, note) in text.items():
        z, b = [q[k] for q in even], [q[k] for q in broken]
        out.append(measure("rocks", SPREAD, k, eq, note, here[k], np.mean(z), np.mean(b), np.std(z), error=float(np.std([q[k] for q in halves]) / 2 ** .5)))
    return out


def bedload(w):
    """Stones on the river beds against the laws of wear and transport."""
    b, rng, out = w.points("stones", 7), np.random.default_rng(12), []
    text = dict(fining=("dD/ds = −αD(Sternberg)", "川の石が下流へ行くほど小さくなるか"), rounding=("dP/ds = (1−P)/λ", "角張った岩が下流へ行くほど丸くなるか"),
                sorting=("τ = ρu² ≥ θ(ρₛ−ρ)gD(Shields)", "流れの速い瀬に大きな石、遅い淵に細かい石があるか"))
    if len(b) < 50:
        return [measure("rivers", SPREAD, k, eq, note + "(川に石が置かれていない)", 0, 0, 1) for k, (eq, note) in text.items()]
    size, wear, river, at, speed = np.log(b[:, 2]), b[:, 3], b[:, 4], b[:, 5], b[:, 6]
    within = lambda a: a - np.array([a[river == k].mean() for k in range(int(river.max()) + 1)])[river.astype(int)] if len(np.unique(river)) > 1 else a - a.mean()
    noise = rng.normal(size=(8, len(b))) * .42
    alpha = 3.2
    law_d = np.mean([corr(within(-alpha * at + n), within(-at)) for n in noise])
    p = 1 - np.exp(-2.6 * at)
    law_p = corr(within(np.digitize(p, [.36, .72]).astype(float)), within(p))
    rest = lambda a: a - np.poly1d(np.polyfit(at, a, 1))(at)
    fast = np.log(np.maximum(speed, .1) ** 2)
    law_u = np.mean([corr(rest(-alpha * at + fast + n), rest(fast)) for n in noise])
    for k, seen, full in (("fining", corr(within(size), within(-at)), law_d), ("rounding", corr(within(wear), within(p)), law_p), ("sorting", corr(rest(size), rest(fast)), law_u)):
        out.append(measure("rivers", SPREAD, k, *text[k], seen, 0, full, 1 / np.sqrt(len(b)), error=1 / np.sqrt(len(b))))
    if w.info.get("rock"):
        out.append(lithology(w, b[:, 4].astype(int), at))
    return out


def lithology(w, river, at):
    """Does each stone's kind follow from the ground upstream? The load of every kind is carried down each course here, dM/ds = g - M / reach, from the ground alone."""
    R, rng = w.info["rock"], np.random.default_rng(5)
    n, kinds, kind = R["grid"], len(R["kinds"]), w.points("kinds", 1)[:, 0].astype(int)
    ground = w.raw("ground", np.float32).reshape(n, n, kinds)
    cell = lambda a: np.clip(((a / w.width + .5) * n).astype(int), 0, n - 1)
    reach, share = np.array(R["reach"], float), np.zeros((len(kind), kinds))
    for k, course in enumerate(w.info["rivers"]):
        mine = river == k
        if not mine.any():
            continue
        u, v, _ = np.array(course).T
        s = np.concatenate([[0], np.cumsum(np.hypot(np.diff(u), np.diff(v)))])
        fine = np.arange(0, s[-1], 3.)
        x, z = np.interp(fine, s, u), np.interp(fine, s, v)
        nx, nz = -np.gradient(z, 3.), np.gradient(x, 3.)
        g = sum(p * ground[cell(z + nz * d), cell(x + nx * d)] for d, p in ((0, .4), (-38, .3), (38, .3)))
        load = np.empty_like(g)
        m = 55 * g[:8].mean(0)
        keep = np.exp(-3. / reach)
        for i in range(len(g)):
            m = m * keep + g[i] * reach * (1 - keep)
            load[i] = m
        load /= load.sum(1, keepdims=True)
        share[mine] = load[np.clip((at[mine] * len(load)).astype(int), 0, len(load) - 1)]
    fits = lambda q: float(np.mean(np.log(share[np.arange(len(q)), q] + .004)))
    shuffled = [fits(rng.permutation(kind)) for _ in range(12)]
    drawn = [fits((share.cumsum(1) > rng.random((len(kind), 1))).argmax(1)) for _ in range(12)]
    spread = np.std(np.log(share[np.arange(len(kind)), kind] + .004)) / np.sqrt(len(kind))
    return measure("rivers", SPREAD, "lithology", "dM/ds = g(s) − M/L", "石の種類が、上流で通ってきた地質から決まる割合になっているか", fits(kind), np.mean(shuffled), np.mean(drawn), np.std(shuffled), error=spread)


# ---------- Turing patterns: one breadth, repeated, shows as a hump in the spectrum with little below it
SIDE = 96


def spectrum(a):
    s = a.shape[0]
    hann = np.hanning(s + 1)[:s]
    p = np.abs(np.fft.fft2((a - a.mean()) * hann[:, None] * hann)) ** 2
    k = np.fft.fftfreq(s, 1 / s)
    ring = np.rint(np.hypot(*np.meshgrid(k, k))).astype(int).ravel()
    return (np.bincount(ring, p.ravel()) / np.bincount(ring))[:s // 2]


def hump(p):
    low, k = p[1:3].mean(), 3 + int(np.argmax(p[3:int(len(p) * .7)]))
    return float((p[k] - low) / (p[k] + low)) if p[k] + low else 0., k


def repeats(a):
    """The hump of a pattern that may cover only the back or only the tail: where it lies is taken off first, along the body or round it."""
    return max(hump(spectrum(a - a.mean(k, keepdims=True)))[0] for k in (0, 1))


def turing():
    model = [gray_scott(SIDE, .037, .060, 1), gray_scott(SIDE, .030, .062, 2)]
    rng = np.random.default_rng(50)
    plain = [hump(sum(spectrum(blur(rng.normal(size=(SIDE, SIDE)), 5)) for _ in range(6)))[0] for _ in range(6)]
    return model, hump(sum(spectrum(m) for m in model))[0], float(np.mean(plain)), float(np.std(plain))


# ---------- Plants
def plants_spread(folder):
    w, rng = World(folder), np.random.default_rng(7)
    upland = w.trees[w.trees[:, 3] < 6]
    water = np.maximum(w.fresh, w.bog)
    wets = water.copy()
    for b in w.info.get("brooks", []):  # too narrow to be seen in the maps, but their banks are wet
        u, v = np.array(b).T
        t = np.arange(0, len(u) - .75, .25)
        wets[w.cell(np.interp(t, np.arange(len(u)), u), np.interp(t, np.arange(len(v)), v))] = 1
    bank = w.dry & (w.slope < .7) & ndimage.binary_dilation(wets > .3, iterations=8)
    fits = [steady(wets, m / w.dx) for m in (3, 5, 8, 12)]
    away = np.roll(w.wet, (60, 60), (0, 1))
    out = [measure("plants", SPREAD, "moisture", "0 = D∇²m − λm + S(水面)", "湿り気が川や池から拡散した形か", max(corr(w.wet[bank], f[bank]) for f in fits), max(corr(away[bank], f[bank]) for f in fits), 1)]
    damp = steady(water, 60 / w.dx)
    room = np.where(w.plantable, np.clip((.95 - w.slope) / .45, 0, 1) * np.clip((88 - w.h) / 38, 0, 1) * (.35 + .65 * np.sqrt(np.clip(damp / damp[w.plantable].max(), 0, 1))), 0)
    wind = np.array(w.info["wind"])
    rho = np.where(w.plantable, fisher(room, .22, wind * .35), 0)
    r, c = w.cell(upland[:, 0], upland[:, 1])
    on = w.plantable[r, c]
    none = rho[among(w.plantable, 20000, rng)]
    lots = [auc(rho[among(w.plantable, 4000, rng)], none) for _ in range(5)]
    out.append(measure("plants", SPREAD, "spread", "∂ρ/∂t = D∇²ρ − w·∇ρ + rρ(K−ρ)", "濃い所から薄い所へ広がり、風に運ばれた分布か", auc(rho[r[on], c[on]], none), .5, auc(rho[draw(rho, 40000, rng)], none), np.std(lots), error=1 / np.sqrt(12 * on.sum())))

    def gap(p):
        """Relative entropy between a layout and the solution, in blocks of 36 m: 0 once nothing is left to even out."""
        b = lambda a: a.reshape(N // 8, 8, N // 8, 8).sum((1, 3)).ravel()
        a, q = b(p) + .02, b(rho) + 1e-3 * rho.sum() / (N // 8) ** 2
        a, q = a / a.sum(), q / q.sum()
        return float((a * np.log(a / q)).sum())
    lot = lambda f: np.bincount(np.ravel_multi_index(f, (N, N)), minlength=N * N).reshape(N, N).astype(float)
    count = int(on.sum())
    patch = lambda s: (lambda q: np.where(w.plantable, np.exp(2.2 * q / q.std()), 0))(blur(np.random.default_rng(s).normal(size=(N, N)), 9))  # stands heaped up anywhere
    heaps = [gap(lot(draw(patch(s), count, rng))) for s in (61, 62, 63, 64)]
    out.append(measure("plants", SPREAD, "entropy", "dF/dt ≤ 0, F = Σρ ln(ρ/ρ*)", "エントロピーが増えきった平衡の分布ρ*に近いか(隔たり、符号は逆)", -gap(lot((r[on], c[on]))), -np.mean(heaps), -gap(lot(draw(rho, count, rng))), np.std(heaps)))

    def along(t):
        """How much more alike stands are 45 m down the wind than 45 m across it."""
        s = blur(t, 2)
        ok = w.plantable
        def alike(a, b):
            one, two = (slice(10, N - 10),) * 2, (slice(10 + b, N - 10 + b), slice(10 + a, N - 10 + a))
            m = ok[one] & ok[two]
            return corr(s[one][m], s[two][m])
        return alike(8, 6) - alike(-6, 8)

    def patchy(seed):
        q = blur(np.random.default_rng(seed).normal(size=(N, N)), 7)
        return room * np.clip(.5 + .9 * q / q.std(), .02, 1.5)
    calm = [along(fisher(patchy(s), .22, (0, 0), .10, 250)) for s in (3, 4, 5, 6)]
    blown = [along(fisher(patchy(s), .22, wind * .7, .10, 250)) for s in (3, 4)]
    stand = w.count(upland[:, 0], upland[:, 1])
    out.append(measure("plants", SPREAD, "wind", "∂ρ/∂t = D∇²ρ − w·∇ρ + …", "種が風下へ流れた跡(風向きに長い群落)があるか", along(stand), np.mean(calm), np.mean(blown), np.std(calm)))
    side_by_side("plants.png", [shade(w, blur(stand, 2)), shade(w, rho)])
    return out


def plants_react(folder):
    w = World(folder)
    model, full, zero, spread = turing()
    upland = w.trees[w.trees[:, 3] < 6]

    def tiles(a):
        total, some = np.zeros(SIDE // 2), 0
        for k in range(0, N - SIDE + 1, 24):
            for i in range(0, N - SIDE + 1, 24):
                cut = (slice(k, k + SIDE), slice(i, i + SIDE))
                m = w.plantable[cut]
                if m.mean() > .72:
                    total += spectrum(np.where(m, a[cut], a[cut][m].mean())); some += 1
        return hump(total) if some else (0., 1)
    out = []
    for key, field, what in (("undergrowth", w.cover, "下草の模様"), ("woods", blur(w.count(upland[:, 0], upland[:, 1]), 2), "林の濃淡")):
        v, k = tiles(field)
        out.append(measure("plants", REACT, key, "∂u/∂t = Dᵤ∇²u + f(u,v), ∂v/∂t = Dᵥ∇²v + g(u,v)", f"{what}に決まった幅のくり返しがあるか(最も強い幅 約{SIDE * w.dx / k:.0f} m)", v, zero, full, spread))
    tall = w.trees[(w.trees[:, 3] < 4) & (w.trees[:, 2] >= 1.4)]
    kind = tall[:, 3].astype(int)
    near = cKDTree(tall[:, :2]).query(tall[:, :2], 2)[1][:, 1]
    same = lambda k: float((k == k[near]).mean())
    share = np.bincount(kind, minlength=4) / len(kind)
    held = compete(192, .8 + .1 * share, 9)
    r, c = w.cell(tall[:, 0], tall[:, 1])
    rng = np.random.default_rng(21)
    out.append(measure("plants", REACT, "rivals", "∂nᵢ/∂t = D∇²nᵢ + nᵢ(1 − nᵢ − cΣnⱼ)", "樹種どうしが競争で棲み分けているか(隣の木が同じ種である割合)", same(kind), same(rng.permutation(kind)), same(held[r // 2, c // 2])))
    bare = w.at / "grazed.bin"
    if bare.exists():  # the share of the low plants missing after one, two and three hours; what stands is the undergrowth without it
        stands = [w.cover * np.kron(1 - g, np.ones((N // 128,) * 2)) for g in np.fromfile(bare, np.float32).reshape(3, 128, 128)]
        turned, note = np.abs(stands[2] - stands[0]).sum() / stands[0].sum(), "分布が時間とともに移り変わるか(2時間のうちに食べられた、または生え戻った下草の割合。木の位置は動かない)"
    else:
        turned, note = 0, "分布が時間とともに移り変わるか(植物の位置は起動時に決まり、動かない)"
    out.append(measure("plants", REACT, "shifting", "∂ρ/∂t ≠ 0", note, turned, 0, 1))
    v = model[0] / model[0].max()
    side_by_side("patterns.png", [shade(w, w.cover, 1), np.repeat(np.repeat(np.uint8(235 - 200 * v)[:, :, None], 3, 2), N // SIDE, 0).repeat(N // SIDE, 1)])
    return out


# ---------- What the fish wear
def marks(pat, n=64):
    """The patterns of PATTERN in src/gfx.js, in numbers: 1 where the ink is. A square of .68 body lengths: down the body, and once round it."""
    kind, f, strength = pat
    t = (np.arange(n) + .5) / n
    s, q = np.meshgrid(.16 + .68 * t, 1 - abs(2 * t - 1))
    step = lambda a, b, x: (lambda k: k * k * (3 - 2 * k))(np.clip((x - a) / (b - a), 0, 1))
    fract = lambda x: x - np.floor(x)
    saw = lambda x: abs(fract(x) - .5) * 2
    row = lambda o: step(.30, .12, np.hypot(fract(s * f + o) - .5, (q - o * .24 - .74) * .34 * f))
    if kind == 1:
        m = step(-.05, .45, np.sin((s * f + np.sin(q * 9 + s * 13) * .30) * 6.283)) * step(.44, .30, q)
    elif kind == 2:
        m = step(.32, .20, np.hypot(fract(s * f) - .5, (q - .44) * .34 * f))
    elif kind == 3:
        m = step(.40, .32, saw((s + (q - .5) ** 2 * .12) * f + .12))
    elif kind == 4:
        m = step(.46, .34, saw(q * f + np.sin(s * 11) * .10))
    elif kind == 5:
        x, y = s * f, q * .34 * f
        i, j = np.floor(x), np.floor(y)
        a, b = fract(np.sin(i * 127.1 + j * 311.7) * 43758.5453), fract(np.sin(i * 269.5 + j * 183.3) * 43758.5453)
        m = step(.33, .22, np.hypot(fract(x) - .5 - (a - .5) * .42, fract(y) - .5 - (b - .5) * .42) / (a * .5 + .65)) * (b >= .22)
    elif kind == 6:
        m = step(-.008, .008, s - f + (q - .5) * .26)
    elif kind == 7:
        m = step(.70, .92, np.maximum(saw((s + q * .34) * f), saw((s - q * .34) * f)))
    else:
        m = np.maximum(row(0), row(.5))
    return m * strength


# ---------- Animals
def animals(folder):
    w, rng = World(folder), np.random.default_rng(31)
    info = w.info["animals"]
    kind, walk = np.array(info["kind"]), w.raw("walk", np.float32).reshape(-1, info["count"], 2).astype(float)
    herd = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(walk[0], axis=0).T) > 60)])
    lags = np.array([12, 18, 24, 36, 48, 72, 96])
    far = np.array([[((walk[24 + g:] - walk[24:-g])[:, herd == q] ** 2).sum(2).mean() for g in lags] for q in range(herd.max() + 1)])
    power = lambda m: np.polyfit(np.log(lags), np.log(m), 1)[0]
    pick = [power(far[rng.integers(0, len(far), len(far))].mean(0)) for _ in range(200)]
    a = power(far.mean(0))
    out = [measure("animals", SPREAD, "wander", "∂p/∂t = D∇²p, ⟨r²⟩ = 4Dt", f"群れの広がり方が拡散か(移動距離の2乗が時間の{a:.2f}乗で伸びる。拡散なら1乗)", 1 - abs(a - 1), 0, 1, error=float(np.std(pick)))]
    grid = (np.indices((48, 48)).transpose(1, 2, 0).reshape(-1, 2) + .5) * w.width / 48 - w.width / 2

    def disorder(p):  # entropy of the density the animals make up, each smeared over some 40 m
        d = np.exp(-((grid[:, None] - p) ** 2).sum(2) / (2 * 40 ** 2)).sum(1)
        d = d[d > 1e-9] / d.sum()
        return float(-(d * np.log(d)).sum())
    grow = np.array([[disorder(walk[i][herd == q]) for i in range(0, len(walk), 24)] for q in range(herd.max() + 1) if (herd == q).sum() > 2])
    trend = [spearmanr(np.arange(grow.shape[1]), g)[0] for g in grow]
    out.append(measure("animals", SPREAD, "entropy", "dS/dt = D∫|∇p|²/p ≥ 0", "群れの散らばり(エントロピー)が時間とともに増えるか", np.mean(trend), 0, 1, error=float(np.std(trend) / np.sqrt(len(trend)))))
    calm = (w.h > .4) & (w.slope < .5) & (w.cone < .1)
    food = np.where(calm, steady(np.where(calm, w.cover, 0), 20 / w.dx), 0)
    none = among(calm, 20000, rng)

    def seat(sel):
        p = walk[::12][:, sel].reshape(-1, 2)
        r, c = w.cell(p[:, 0], p[:, 1])
        ok = calm[r, c]
        return r[ok], c[ok], np.tile(herd[sel], len(walk[::12]))[ok]

    def against(field, r, c, g):
        base = field[none]
        groups = [auc(field[r[g == q], c[g == q]], base) for q in np.unique(g)]
        return auc(field[r, c], base), auc(field[draw(field, 8000, rng)], base), float(np.std(groups) / np.sqrt(len(groups)))
    r, c, g = seat(kind != 2)
    v, full, err = against(food, r, c, g)
    out.append(measure("animals", SPREAD, "forage", "0 = D∇²F − λF + 草", "草食恐竜が、餌の濃い所から広がった分布にいるか", v, .5, full, error=err))
    prey = np.zeros((N, N))
    np.add.at(prey, (r, c), 1)
    smell = np.where(calm, blur(prey, 60 / w.dx), 0)
    v, full, err = against(smell, *seat(kind == 2))
    out.append(measure("animals", REACT, "hunters", "∂P/∂t = D∇²P − χ∇·(P∇N) + …", "肉食恐竜が獲物の分布を追っているか", v, .5, full, error=err))

    model, humped, plain, spread = turing()
    def even(p, land):
        return cKDTree(p).query(p, 2)[0][:, 1].mean() / (.5 * np.sqrt(land / len(p)))
    # Grazing herds only, for hunters keep near their prey; and all through the three hours, not just where they were put.
    grazers = [q for q in range(herd.max() + 1) if kind[herd == q][0] != 2]
    mids = np.stack([walk[::60, herd == q].mean(1) for q in grazers], 1)
    size = calm.sum() * w.dx ** 2
    lots = [even(np.stack(among(calm, len(grazers), rng), 1) * w.dx, size) for _ in range(300)]
    dots = blur(model[1], 1)
    spots = np.argwhere((dots == ndimage.maximum_filter(dots, 5, mode="wrap")) & (dots > dots.mean()))
    out.append(measure("animals", REACT, "spacing", "チューリング斑点の間隔", "草食の群れどうしが、3時間を通して一定の間隔で散らばっているか", np.mean([even(m, size) for m in mids]), np.mean(lots), even(spots, SIDE ** 2), error=float(np.std([even(m, size) for m in mids]) / np.sqrt(len(mids) / 6))))
    moved = np.hypot(*(walk[int(len(walk) * .8):] - walk[0]).transpose(2, 0, 1)).max(0) > 40
    out.append(measure("animals", REACT, "shifting", "∂ρ/∂t ≠ 0", "分布が時間とともに移り変わるか(3時間で40 m以上移った個体の割合)", moved.mean(), 0, 1))
    noise = [repeats(blur(rng.normal(size=(SIDE, SIDE)), 5)) for _ in range(40)]  # the same reading of plain noise and of the solutions
    plain, spread, humped = float(np.mean(noise)), float(np.std(noise) / np.sqrt(len(noise))), float(np.mean([repeats(m) for m in model]))
    each = [repeats(marks(f["pat"])) if f["pat"] else plain for f in w.info["skins"]]  # back and belly set aside: only what is drawn over them
    if each:
        out.append(measure("animals", REACT, "skin", "∂u/∂t = Dᵤ∇²u + f(u,v), …", f"魚の体に縞や斑点のくり返しがあるか({len(each)}種の平均、うち模様のある種 {sum(f['pat'] is not None for f in w.info['skins'])})", np.mean(each), plain, humped, spread, error=float(np.std(each) / np.sqrt(len(each)))))
    return out


# ---------- Pictures
def side_by_side(name, parts):
    Image.fromarray(np.concatenate([np.uint8(np.clip(p, 0, 255)) for p in parts], 1)).save(HERE / name, optimize=True)


def shade(w, a, top=None):
    t = np.clip(a / (top or np.quantile(a[w.plantable], .995)), 0, 1)[:, :, None]
    return np.where(w.sea[:, :, None], [40, 78, 104], np.array([225, 215, 180]) - t * [200, 115, 140])


def scatter(w, name, maps, big=768):
    ground = np.where(w.sea[:, :, None], [196, 214, 224], [236, 230, 214]).astype(np.uint8)
    parts = []
    for layers in maps:
        im = Image.fromarray(ground).resize((big, big), Image.NEAREST)
        pen = ImageDraw.Draw(im)
        for p, d, colour in layers:
            for (y, x), e in zip(p * big / w.width, np.maximum(1, 2.2 * d ** .8)):
                pen.ellipse((x - e, y - e, x + e, y + e), fill=colour)
        parts.append(np.asarray(im))
    side_by_side(name, parts)


def pictures(w, fake, worn):
    def relief(z):
        gz, gx = np.gradient(z, w.dx)
        v, t = (150 + 95 * (gx + gz))[:, :, None], np.clip(z / 90, 0, 1)[:, :, None]
        return np.where(w.sea[:, :, None], [40, 78, 104], v * ([.82, .90, .72] + t * [.22, .06, .25]))
    side_by_side("terrain.png", [relief(fake), relief(w.h), relief(worn)])


# ---------- Results
def facts(folder):
    """What can be counted without a score: the colours of the river stones and the round of the water."""
    w, lines = World(folder), []
    if w.info.get("rock"):
        bed, kind, gray = w.points("stones", 7), w.points("kinds", 1)[:, 0].astype(int), w.info["rock"]["gray"]
        colour = np.where(kind >= gray, 0, np.array([1, 1, 1, 2, 2, 2, 3, 3, 3, 3])[np.minimum(kind, 9)])
        lines += ["## 川の石の色", "", "| 川 | 石の数 | 灰〜黒 | 白 | 赤 | 緑 |", "|---|---:|---:|---:|---:|---:|"]
        rows = [("主流" if k == 0 else f"支流{k}", colour[bed[:, 4] == k]) for k in np.unique(bed[:, 4]).astype(int)] + [("**全体**", colour)]
        lines += [f"| {name} | {len(c)} | " + " | ".join(f"{q:.0f} %" for q in 100 * np.bincount(c, minlength=4) / len(c)) + " |" for name, c in rows]
        lines += ["", "川ごとの差は、上流で通ってきた地質の差です。", ""]
    if w.info.get("weather"):
        W = w.info["weather"]
        store = w.raw("store", np.float64).reshape(-1, 4)
        rain = w.raw("rain", np.float32).reshape(len(store), -1) * 150
        total, kind = store.sum(1), np.array(W["kind"])
        lines += ["## 水の循環", "", f"30分間の天気を {W['every']} 秒ごとに調べました。水蒸気、雲、陸の水、海の増減を足した量のずれは、最大で {100 * np.abs(total / total[0] - 1).max():.5f} % です(水は増えも減りもしない)。", "",
                  "| 場所(周りの海を含む) | 雨か雪の時間 | 最も強い雨(1 = 大雨) |", "|---|---:|---:|"]
        lines += [f"| {name} | {100 * (rain[:, kind == k] > .1).mean():.0f} % | {rain[:, kind == k].max():.2f} |" for k, name in [*enumerate(W["climates"]), (100, "大陸")] if (kind == k).any()]
        lines += [""]
    return lines


def transport_lines(carried):
    """Heat and matter: movement, spreading and decay each have a score of their own."""
    from transport import PLACES
    by = {tuple([q["group"], *q["key"].split(":")]): q for q in carried}
    mark = lambda q: "判別不能" if q["score"] is None else f"{q['score']}" + (f" ± {q['error']}" if q["error"] else "")
    mean = lambda v: str(round(float(np.mean(v)))) if v else "判別不能"
    given = lambda **k: [q["score"] for (g, p, t), q in by.items() if q["score"] is not None and all(dict(g=g, t=t)[a] == b for a, b in k.items())]
    lines = ["## 熱と物質の輸送(移流・拡散・反応)", "", "∂u/∂t = −v·∇u + Σ ∂/∂xᵢ(Dᵢⱼ ∂u/∂xⱼ) − λu + S", "",
             "移動・広がり・減衰を別々に採点しています。0点はその項が無い状態、100点は式のとおりにはたらいている状態です。", "",
             "| 運ばれるもの | " + " | ".join(TERMS.values()) + " |", "|---|---:|---:|---:|"]
    for g, name in KINDS.items():
        lines += [f"| {name}: {PLACES[g, p]} | " + " | ".join(mark(by[g, p, t]) for t in TERMS) + " |" for (k, p) in PLACES if k == g and (g, p, "move") in by]
        lines += [f"| **{name}の平均** | " + " | ".join(f"**{mean(given(g=g, t=t))}**" for t in TERMS) + " |"]
    lines += ["", "| 運ばれるもの | 見ているもの | 読み取った値 | 点 |", "|---|---|---:|---:|"]
    lines += [f"| {KINDS[g]}: {PLACES[g, p]} | {q['note']} | {q['seen']:.3f} | {mark(q)} |" for (g, p, t), q in by.items()]
    return lines + ["", "- 空気は、30分間の記録に式を当てはめて、速さ v、拡散テンソル D、減る速さ λ を読み取りました。点は式の値との近さです(2倍ずれると50点)。水蒸気と雲の動きはゲーム内でこの式から計算しているので、移動と減衰の高い点は「計算が式どおり」という確認です。",
                    "- そのほかは、できあがった分布を「全部の項がある解」「その項だけを抜いた解」と比べ、その項でしか説明できない部分がどれだけ見られるか(偏相関)を読み取った値です。項を抜いても答えがほとんど変わらないものは「判別不能」としました。", ""]


def report(world, label, found, seconds, before=None, extra=(), tests=()):
    mean = lambda v: round(float(np.mean(v))) if (v := [x for x in v if x is not None]) else None
    models = (SPREAD, REACT, TENSOR)
    groups = {g: {m: mean([q["score"] for q in found if (q["group"], q["model"]) == (g, m)]) for m in models} for g in GROUPS}
    total = {m: mean([groups[g][m] for g in GROUPS]) for m in models}
    carried = [q for q in found if q["model"] == CARRY]
    transport = {k: {t: mean([q["score"] for q in carried if q["group"] == k and q["key"].endswith(":" + t)]) for t in TERMS} for k in KINDS}
    day = time.strftime("%Y-%m-%d")
    result = dict(label=label, date=day, sources=world["sources"], seconds=round(seconds, 1), total=total, groups=groups, transport=transport, measures=found)
    text = json.dumps(result, ensure_ascii=False, indent="\t") + "\n"
    (HERE / "runs").mkdir(exist_ok=True)
    (HERE / "runs" / f"{day}-{label}-{world['sources']}.json").write_text(text)
    (HERE / "latest.json").write_text(text)
    old = {(q["group"], q["model"], q["key"]): q["score"] for q in before["measures"]} if before else {}
    was = lambda g, m: f" (前回 {v})" if before and (v := before["groups"].get(g, {}).get(m)) is not None else ""
    cell = lambda v: "対象外" if v is None else str(v)
    lines = ["# 微分方程式による配置の採点", "", f"{day} / {label} / ソース {world['sources']}", "",
             "0点は「荒さは同じだが規則のない配置」、100点は「方程式を解いて作った配置」と同じ値になったことを表します。", "",
             "| 対象 | A 拡散+移流・浸食と堆積 | B 反応拡散 | C 拡散テンソル |", "|---|---:|---:|---:|",
             *[f"| {n} | {cell(groups[g][SPREAD])}{was(g, SPREAD)} | {cell(groups[g][REACT])}{was(g, REACT)} | {cell(groups[g][TENSOR])}{was(g, TENSOR)} |" for g, n in GROUPS.items()], "| **平均** | " + " | ".join(f"**{cell(total[m])}**" + (f" (前回 {before['total'][m]})" if before and before["total"].get(m) is not None else "") for m in models) + " |", "",
             "C は、向きによって広がり方が違う拡散 ∂u/∂t = Σ ∂/∂xᵢ(Dᵢⱼ ∂u/∂xⱼ) です。今までの拡散方程式は Dᵢⱼ = D·δᵢⱼ の場合にあたり、それで解いた配置が0点です。100点は、自然の筋(陸と山は斜面、岩は海岸線、川は流れ、植物は風、動物は等高線)に沿って横の4倍広がる D で解いた配置です。陸と山だけは、浸食の方程式の解と同じ強さの筋ができる D を100点にしています。", "",
             *([f"前回は {before['label']}(ソース {before['sources']})を、同じ採点方法で測った値です。", ""] if before else []),
             "## 内訳", "", "| 対象 | 方程式 | 見ているもの | この世界 | 0点の値 | 100点の値 | 点 |" + (" 前回 |" if before else ""), "|---|---|---|---:|---:|---:|---:|" + ("---:|" if before else "")]
    for q in (q for q in found if q["model"] != CARRY):
        points = "判別不能" if q["score"] is None else f"{q['score']}" + (f" ± {q['error']}" if q["error"] else "")
        lines.append(f"| {GROUPS[q['group']]} | {q['equation']} | {q['note']} | {q['seen']:.3f} | {q['zero']:.3f} | {q['full']:.3f} | {points} |" + (f" {'―' if (v := old.get((q['group'], q['model'], q['key']))) is None else v} |" if before else ""))
    lines += ["", "- 「判別不能」は、規則のない配置と方程式の解の差が偶然のばらつきに埋もれたか、誤差が50点を超えた項目です。平均には入れていません。", "- 「±」は標本数から見積もった標準誤差です。", "- 2026-12-24 に測り方を11か所直しました。山の勾配:火山と山地は隆起の速さが違うので、別々に当てはめます。川の濁り:小川は別の澄んだ水で描かれるので数えません。恐竜の足取り:1時間分ではなく3時間分を読みます。川幅と川底:集まる水の量を、海中を除き、川幅のなかの本流で読みます。川幅と水量:川は下流へ向かって水を失わないので、途中で減った読み取り値は上流の値で補います。植物の湿り気:小川も水面に数えます。魚の模様:モデルの地色ではなく、図鑑の200種に実際に描かれる模様を読みます。岩の筋:散った石は、比べる配置でもいちばん近い巨岩のものとして数えます。群れの間隔:開始直後の1回ではなく3時間の平均を読みます。肉食恐竜は獲物に近づくものなので、草食の群れだけを数えます。海に出た濁り:川の出口を、どの川も半径14 mの点とするのをやめ、海に出る所の川幅で扱います。植物の移り変わり:動かないものとして0点に固定していたのをやめ、恐竜に食べられて減り、また生え戻る下草の量を読みます。それより前の記録とは点を直接比べられません。", "- 海中のサンゴ礁と魚の群れは採点していません。陸、海岸、淡水が対象です。", "- 川底、両岸、川幅、濁りの項目は、水を集める川だけで測っています。三角州の分流は水を配る側なので、この式の対象外です。", "- 陸と山の起伏、川すじ、植物、海岸の岩、川の石は、この採点と同じ方程式(隆起と浸食、移流のあるFisher–KPP、反応拡散、競争、拡散、破砕、Sternberg、円磨、Shields、石の種類の運搬)を規則にして置いています。その項目の高い点は「規則どおりに置けた」ことの確認であり、自然らしさの独立した証拠ではありません。", "", *(transport_lines(carried) if carried else []), *extra,
              *(["## 解き方の照合", "", "採点の前に毎回、計算を厳密解と照らし合わせています。1つでも外れると採点は止まります。", "", "| 照合したこと | 計算 | 正解 |", "|---|---:|---:|", *[f"| {what} | {seen:.4f} | {true:.4f} |" for what, seen, true, _ in tests], ""] if tests else []),
              "## 図", "", "![地形](terrain.png)", "", "左: 規則のない地形(0点)、中央: この世界、右: 浸食と堆積の方程式を解いた地形(100点)", "", "![岩と石](stones.png)", "", "左: この世界の海岸の岩(赤)と川の石(青)、右: 同じ数の岩を、崩れた岩場から拡散させた配置。円の大きさは岩の大きさ(見やすいよう拡大)", "", "![植物](plants.png)", "", "左: 樹木の密度、右: 拡散+風+増殖の方程式の解", "", "![模様](patterns.png)", "", "左: 下草の模様、右: 反応拡散が作る縞(Gray–Scott)", ""]
    (HERE / "SCORES.md").write_text("\n".join(lines))
    return result


def main():
    ask = argparse.ArgumentParser()
    ask.add_argument("--label", default="run")
    ask.add_argument("--world")
    ask.add_argument("--before", help="a file of runs/ to compare with")
    opt, t = ask.parse_args(), time.time()
    import grain, tensor, transport
    tests = tensor.passed()
    folder = opt.world or tempfile.mkdtemp(prefix="world-")
    if not opt.world:
        subprocess.run(["node", str(HERE / "export_world.mjs"), folder], check=True)
    with ProcessPoolExecutor(3) as pool:
        jobs = [pool.submit(f, folder) for f in (terrain, plants_react, animals, plants_spread, water_and_rocks, *grain.JOBS, *transport.JOBS)]
        found = [q for j in jobs for q in j.result()]
    order = [*GROUPS, *KINDS]
    found.sort(key=lambda q: (order.index(q["group"]), q["model"]))
    result = report(json.loads((pathlib.Path(folder) / "world.json").read_text()), opt.label, found, time.time() - t, json.loads(pathlib.Path(opt.before).read_text()) if opt.before else None, facts(folder), tests)
    for q in found:
        print(f"{q['group']:10}{q['model']} {q['key']:12} seen {q['seen']:7.3f}  zero {q['zero']:7.3f}  full {q['full']:7.3f}  score {q['score']} ± {q['error']}")
    print(json.dumps(dict(total=result["total"], groups=result["groups"], transport=result["transport"], seconds=result["seconds"])))


if __name__ == "__main__":
    sys.exit(main())

"""Scores how heat and matter are carried: du/dt = - v . grad u + sum_ij d/dx_i ( D_ij du/dx_j ) - lam u + s.

Movement, spreading and decay are scored one by one.
Where the world keeps a record in time (the air), v, D and lam are fitted to the record and compared with those of the equation: 0 points if the
term is missing, 100 if it is as strong as it should be, half if it is twice too strong or too weak.
Where it only has a lasting state (ground, rivers, sea), that state is compared with the solution of the whole equation and with the solution without
the term in question. The reading is the partial correlation: what the term explains that the others cannot. 0 points if nothing, 100 if all."""
import json
import numpy as np
from scipy import sparse
from scipy.ndimage import binary_dilation, distance_transform_edt
from scipy.sparse.linalg import spsolve
from equations import blur
from score import N, World, corr, measure
from tensor import isotropic, settle

CARRY = "D"
TERMS = {"move": ("movement", "−v·∇u", "移動"), "spread": ("spreading", "Σ∂ᵢ(Dᵢⱼ∂ⱼu)", "広がり"), "decay": ("decay", "−λu", "減衰")}


def row(kind, key, term, note, seen, error=None, blind=False):
    q = measure(kind, CARRY, f"{key}:{term}", TERMS[term][1], note, seen, 0., 1., error=error)
    return {**q, "score": None, "error": None} if blind else q


def near(ratio):
    """1 when as strong as it should be, a half when twice too strong or too weak, 0 when absent or the wrong way."""
    return min(ratio, 1 / ratio) if ratio > 0 else 0.


# ---------- The air, from its record
def air(folder):
    info = json.loads((__import__("pathlib").Path(folder) / "world.json").read_text())["weather"]
    if not info or "AIR" not in info:
        return []
    m, dt, law, dx = info["grid"], info["every"], info["AIR"], info["side"] / info["grid"]
    get = lambda k: np.fromfile(f"{folder}/{k}.bin", np.float32).reshape(-1, m, m).astype(float)
    vapour, cloud, chill, rain = (get(k) for k in ("vapour", "cloud", "chill", "shower"))
    # The cells drift over the ground: what changes at a place is what changes in the cell, less what comes along with it.
    drift = np.fromfile(f"{folder}/drift.bin", np.float32).reshape(-1, 2).astype(float)
    pace = np.diff(np.unwrap(drift, axis=0, period=info["side"]), axis=0)[:, :, None, None] / dt
    way = np.round((drift[1:] + drift[:-1]) / 2 / dx).astype(int)
    under = np.stack([np.add.outer((np.arange(m) + b) % m * m, (np.arange(m) + a) % m) for a, b in way])
    wind = np.array(law["wind"])
    step = lambda a, x, z: np.roll(a, (-z, -x), (1, 2))

    def terms(u):  # what each unit of vx, vz, Dxx, Dxz, Dzz adds to du/dt
        return [-(step(u, 1, 0) - step(u, -1, 0)) / (2 * dx), -(step(u, 0, 1) - step(u, 0, -1)) / (2 * dx), (step(u, 1, 0) + step(u, -1, 0) - 2 * u) / dx ** 2,
                (step(u, 1, 1) + step(u, -1, -1) - step(u, 1, -1) - step(u, -1, 1)) / (2 * dx ** 2), (step(u, 0, 1) + step(u, 0, -1) - 2 * u) / dx ** 2]

    def fit(rate, parts, use, still):
        """Least squares; the error comes from leaving out one tenth of the time after another."""
        if still:  # what never changes at a place (how wet the ground is) belongs to the source
            often = np.bincount(under.ravel(), minlength=m * m).clip(1)
            varies = lambda a: a - (np.bincount(under.ravel(), a.ravel(), m * m) / often)[under]
            rate, parts = varies(rate), [varies(p) for p in parts]
        blocks = np.array_split(np.arange(len(rate)), 10)
        A, b = [], []
        for o in blocks:
            x = np.stack([p[o][use[o]] for p in parts], 1)
            A.append(x.T @ x); b.append(x.T @ rate[o][use[o]])
        solve = lambda k: np.linalg.lstsq(sum(A[i] for i in range(10) if i != k), sum(b[i] for i in range(10) if i != k), rcond=None)[0]
        return solve(-1), [solve(k) for k in range(10)]

    out = []
    water, wet = vapour + cloud, rain > 0
    mid = lambda a: (a[1:] + a[:-1]) / 2
    cases = [("matter", "air", "空気中の水(水蒸気と雲)", water, [mid(-np.where(wet, cloud, 0)), mid(-vapour)], np.ones_like(wet[1:]), True, 1 / law["rain"], "雨になって減る"),
             ("heat", "air", "雨で冷えた空気", chill, [mid(-chill)], ~wet[1:] & ~wet[:-1], False, 1 / law["rest"], "元の温度へ戻る")]
    for kind, key, name, u, losses, use, still, lam, how in cases:
        parts = terms(mid(u))
        c, some = fit(np.diff(u, axis=0) / dt + pace[:, 0] * parts[0] + pace[:, 1] * parts[1], parts + losses, use, still)
        reads = dict(move=lambda c: float(c[:2] @ wind / (wind @ wind)), spread=lambda c: float((c[2] + c[4]) / 2 / law["spread"]), decay=lambda c: float(c[5] / lam))
        notes = dict(move=f"{name}が風で運ばれるか(毎秒 {c[:2] @ wind / np.hypot(*wind):.3f} m。風は {np.hypot(*wind):.3f} m)",
                     spread=f"{name}がまわりへ広がるか(D = [{c[2]:.1f}, {c[3]:.1f}; {c[3]:.1f}, {c[4]:.1f}] m²/s。式の値は {law['spread']:.1f})",
                     decay=f"{name}が{how}か({f'{1 / c[5]:.0f} 秒で 1/e' if c[5] > 1e-6 else '減らない'}。式の値は {1 / lam:.0f} 秒)")
        for t in TERMS:
            lots = np.array([near(reads[t](q)) for q in some])
            out.append(row(kind, key, t, notes[t], near(reads[t](c)), error=float(np.sqrt(.9 * ((lots - lots.mean()) ** 2).sum()))))
    return out


# ---------- Lasting states
def beyond(u, whole, without):
    """What of u the whole solution explains that the one without the term does not: the correlation once both are freed of the latter."""
    base = np.stack([np.ones(len(u)), without], 1)
    free = lambda a: a - base @ np.linalg.lstsq(base, a, rcond=None)[0]
    a, b = free(u), free(whole)
    return float((a * b).sum() / np.sqrt((a * a).sum() * (b * b).sum())) if (a * a).sum() > 1e-9 * len(a) and (b * b).sum() > 1e-12 * len(b) else 0.


def compare(kind, key, notes, u, solutions, block):
    """solutions: {whole, move, spread, decay}, the last three without that term. block: patches of ground that vary together."""
    rng, ids = np.random.default_rng(17), np.unique(block, return_inverse=True)[1]
    parts = np.split(np.argsort(ids, kind="stable"), np.cumsum(np.bincount(ids))[:-1])
    lots = [np.concatenate([parts[k] for k in rng.integers(0, len(parts), len(parts))]) for _ in range(60)]
    out, whole = [], solutions["whole"]
    for t in TERMS:
        f = solutions[t]
        same = f.std() > 1e-9 and corr(whole, f) ** 2 > .99  # with or without the term, the answer is as good as the same
        v = [beyond(u[o], whole[o], f[o]) for o in lots]
        out.append(row(kind, key, t, notes[t], beyond(u, whole, f), error=float(np.std(v)), blind=same))
    return out


def best(u, tries):
    """The constants with which the whole equation comes closest to the world."""
    return max(tries, key=lambda s: corr(u, s[0]))


def rivers(folder):
    """Mud along the rivers. In metres: d( D c' )/ds - c' - rate ( c - what is stirred up ) = 0; ponds let it settle within 12 m.
    Over what length the current stirs it up, and whether a spring brings any, is what suits the world best, as for the other fields."""
    w = World(folder)
    murk = w.raw("MURK", np.uint8).reshape(w.big, w.big) / 255.
    fine = lambda a, u, v: a[tuple(np.clip(((np.asarray(q) + w.width / 2) / w.width * w.big).astype(int), 0, w.big - 1) for q in (v, u))]
    seen, blocks, reaches = [], [], []
    for k, course in enumerate(w.info["rivers"]):
        if k in w.info.get("arms", []):
            continue
        u, v, half = np.array(course).T
        s = np.concatenate([[0], np.cumsum(np.hypot(np.diff(u), np.diff(v)))])
        q = np.arange(0, s[-1], 2.)
        u, v, half = (np.interp(q, s, a) for a in (u, v, half))
        ok = (np.maximum(abs(u), abs(v)) < w.width / 2 - 30) & (w.h[w.cell(u, v)] > -1) & (fine(w.raw("FRESH", np.uint8).reshape(w.big, w.big), u, v) > 120)
        if ok.sum() < 20:
            continue
        pond = np.any([np.hypot((u - a) * .86, v - b) < r for a, b, r in w.info["ponds"]], 0)
        stirred, n = np.where(pond, 0, np.interp(half, [1.5, 3], [0, 1])), len(q)

        def solve(length, spring, move=1., spread=9., settles=True, pond=pond, stirred=stirred, n=n, ok=ok):
            rate = np.where(pond, 1 / 12 if settles else 0, 1 / length)
            d, e = spread / 4., move / 2.
            m = sparse.diags([np.full(n - 1, -d - e), 2 * d + e + rate + 1e-9, np.full(n - 1, -d)], [-1, 0, 1]).tolil()
            m[0, 0] -= d; m[-1, -1] -= d
            b = rate * stirred
            b[0] += e * stirred[0] * spring
            return spsolve(m.tocsc(), b)[ok]
        reaches.append(solve)
        seen.append(fine(murk, u, v)[ok])
        blocks.append((q[ok] // 40).astype(int) + 1000 * k)
    whole, length, spring = best(np.concatenate(seen), [(np.concatenate([f(a, b) for f in reaches]), a, b) for a in (120, 160, 200, 250) for b in (0, 1)])
    without = lambda **o: np.concatenate([f(length, spring, **o) for f in reaches])
    return compare("matter", "river", dict(move="川の濁りが下流へ運ばれるか", spread="川の濁りが流れの向きに混ざって広がるか", decay="川の濁りが池で沈んで減るか"),
                   np.concatenate(seen), dict(whole=whole, move=without(move=0.), spread=without(spread=0.), decay=without(settles=False)), np.concatenate(blocks))


def around(u, m, held, level, v, sizes, pushes, notes, kind, key, block=16):
    """A field that seeps out of `held`: finds the constants that suit the world best, then takes away one term after another. sizes, pushes: how far it spreads and is carried before it is gone, in cells."""
    none = np.zeros((N, N))
    solve = lambda size, push, lam=1.: settle(isotropic(size ** 2), (v[0] * push, v[1] * push), lam, none, held, level)[m]
    c, size, push = best(u[m], [(solve(a, b), a, b) for a in sizes for b in pushes])
    where = np.indices((N, N)) // block
    return compare(kind, key, notes, u[m], dict(whole=c, move=solve(size, 0.), spread=solve(.02, push), decay=solve(size, push, 1e-4)), (where[0] * 1000 + where[1])[m])


def soil(folder):
    w = World(folder)
    water = np.maximum(w.fresh, w.bog) > .3
    for b in w.info.get("brooks", []):  # too narrow to be seen in the maps
        u, v = np.array(b).T
        water[w.cell(u, v)] = True
    held = water | w.sea
    gz, gx = np.gradient(blur(w.h, 2), w.dx)
    m = w.dry & (w.slope < .7) & binary_dilation(water, iterations=8) & ~held
    return around(w.wet, m, held, water.astype(float), (-gx, -gz), [q / w.dx for q in (4, 8, 14)], [q / w.dx for q in (15, 50)],
                  dict(move="土の湿り気が斜面の下へ流れるか", spread="土の湿り気が水辺からしみて広がるか", decay="土の湿り気が水辺から離れると乾くか"), "matter", "soil")


def lava(folder):
    w = World(folder)
    core = w.lava > .85
    if not core.any():
        return []
    m = ~core & ~w.sea & (distance_transform_edt(~core) < 60 / w.dx)
    wind = np.array(w.info["wind"]) / np.hypot(*w.info["wind"])
    return around(w.lava, m, core | w.sea, core.astype(float), [np.full((N, N), q) for q in wind], [q / w.dx for q in (4, 8, 16)], [q / w.dx for q in (5, 15)],
                  dict(move="溶岩の熱が風下へ運ばれるか", spread="溶岩の熱がまわりの地面へ伝わるか", decay="溶岩から離れると冷えるか"), "heat", "lava", 10)


def plume(folder):
    """Mud that the rivers carry out to sea: a jet that slows down, waves that drive it along, silt that sinks."""
    w = World(folder)
    seen, held = w.murk * np.where(w.sea, 1, w.fresh), ~w.sea  # the sea shows its mud wherever it is
    vx, vz, mouth, z = np.zeros((N, N)), np.zeros((N, N)), np.zeros((N, N)), np.indices((N, N)) * w.dx - w.width / 2
    for c in w.info["rivers"]:
        c, half = np.array(c)[:, :2], np.array(c)[:, 2]
        wet = np.flatnonzero(~w.sea[w.cell(c[:, 0], c[:, 1])])
        e = wet[-1] if len(wet) else 0
        if e < 2 or e >= len(c) - 1 or max(abs(c[e])) > w.width / 2 - 60:
            continue  # ends in another river
        d = c[e + 1] - c[max(0, e - 2)]
        d = d / np.hypot(*d)
        far = np.hypot(z[1] - c[e, 0], z[0] - c[e, 1])
        vx += .3 * d[0] * np.exp(-far / 80); vz += .3 * d[1] * np.exp(-far / 80)
        mouth[far < max(14, half[e])] = 1  # as wide as the river is where it meets the sea
    wind = np.array(w.info["wind"]) / np.hypot(*w.info["wind"])
    held &= mouth == 0
    source, lam, D = mouth > 0, .3 / 160, 2.
    vx, vz = (vx + .04 * wind[0]) * ~held, (vz + .04 * wind[1]) * ~held
    m = w.sea & ~source & (distance_transform_edt(~source) < 220 / w.dx)
    solve = lambda v=1., d=D, l=lam: settle(isotropic(np.where(held, 0, d) / w.dx ** 2), (v * vx / w.dx, v * vz / w.dx), l, np.zeros((N, N)), source | held, np.where(source, seen, 0.), even=True)[m]  # each river brings as much as it carries
    where = np.indices((N, N)) // 16
    return compare("matter", "plume", dict(move="川の濁りが海へ流れ出すか", spread="海に出た濁りが広がるか", decay="海に出た濁りが沖で薄まるか"),
                   seen[m], dict(whole=solve(), move=solve(v=0.), spread=solve(d=.01), decay=solve(l=1e-7)), (where[0] * 1000 + where[1])[m])


def warmth(folder):
    """The air over the sea, between islands that are warmer or colder than it."""
    info = json.loads((__import__("pathlib").Path(folder) / "world.json").read_text())["weather"]
    if not info or "AIR" not in info:
        return []
    n, law = info["warmth"], info["AIR"]
    T, ground, sea = np.fromfile(f"{folder}/warmth.bin", np.float32).reshape(n, n, 3).astype(float).transpose(2, 0, 1)
    dx, held = info["side"] / n, ground > 0
    u, level, wind = T - sea, np.where(held, T - sea, 0), np.array(law["wind"])
    solve = lambda v=1., d=law["spread"], l=1 / law["rest"]: settle(isotropic(d / dx ** 2), v * wind / dx, l, np.zeros((n, n)), held, level)[~held]
    where = np.indices((n, n)) // 8
    return compare("heat", "sea", dict(move="島の暖かさや冷たさが風下の海へ運ばれるか", spread="島と海の気温の差が、境目でなだらかに広がるか", decay="島から離れると海の気温に戻るか"),
                   u[~held], dict(whole=solve(), move=solve(v=0.), spread=solve(d=.01), decay=solve(l=1e-6)), (where[0] * 1000 + where[1])[~held])


JOBS = (air, rivers, soil, plume, warmth, lava)
PLACES = {("matter", "air"): "空気中の水", ("matter", "river"): "川の濁り", ("matter", "soil"): "土の湿り気", ("matter", "plume"): "海に出た濁り",
          ("heat", "air"): "雨で冷えた空気", ("heat", "sea"): "島と海の気温", ("heat", "lava"): "溶岩のまわり"}

if __name__ == "__main__":
    import sys, time
    for job in JOBS:
        if len(sys.argv) > 2 and job.__name__ not in sys.argv[2:]:
            continue
        t = time.time()
        for q in job(sys.argv[1]):
            print(f"{q['group']:7}{q['key']:13} seen {q['seen']:7.3f}  score {q['score']} ± {q['error']}  {q['note']}")
        print(f"   {job.__name__}: {time.time() - t:.1f} s")

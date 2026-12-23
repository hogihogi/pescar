"""The differential equations behind the scores, and their solvers. Lengths are in cells unless a name says metres."""
import heapq
import numpy as np
from scipy import ndimage, sparse
from scipy.sparse.linalg import splu


def lap(a):
    """Laplacian with closed edges."""
    p = np.pad(a, 1, mode="edge")
    return p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:] - 4 * a


def lap_ring(a):
    """Laplacian on a field that closes on itself."""
    return np.roll(a, 1, 0) + np.roll(a, -1, 0) + np.roll(a, 1, 1) + np.roll(a, -1, 1) - 4 * a


def steady(source, length, wind=(0.0, 0.0)):
    """0 = D lap c - w.grad c - c + source, D = length^2: leaks out, is carried along, is lost on the way."""
    n = source.shape[0]
    d, (wx, wz) = length ** 2, wind
    e = np.ones(n)
    second = sparse.diags([e[1:], -2 * e, e[1:]], [-1, 0, 1]).tolil()
    second[0, 0] = second[-1, -1] = -1
    back = sparse.diags([-e[1:], e], [-1, 0]).tolil()
    back[0, 0] = 0
    ahead = sparse.diags([-e, e[1:]], [0, 1]).tolil()
    ahead[-1, -1] = 0
    one = sparse.identity(n)
    flow = lambda w: abs(w) * back if w >= 0 else -abs(w) * ahead  # upwind differences
    m = sparse.identity(n * n) - d * (sparse.kron(one, second) + sparse.kron(second, one)) + sparse.kron(one, flow(wx)) + sparse.kron(flow(wz), one)
    return splu(m.tocsc()).solve(source.ravel().astype(float)).reshape(n, n)


def fisher(room, d, wind, r=0.25, steps=450):
    """dp/dt = D lap p - w.grad p + r p (K - p), run until it stands still."""
    p, (wx, wz) = 0.05 + 0.5 * room, wind
    dt = min(1, 0.8 / (4 * d + abs(wx) + abs(wz) + r))  # longer strides than this blow up
    for _ in range(int(np.ceil(steps / dt))):
        q = np.pad(p, 1, mode="edge")
        gx = p - q[1:-1, :-2] if wx >= 0 else q[1:-1, 2:] - p
        gz = p - q[:-2, 1:-1] if wz >= 0 else q[2:, 1:-1] - p
        p = np.maximum(0, p + dt * (d * (q[:-2, 1:-1] + q[2:, 1:-1] + q[1:-1, :-2] + q[1:-1, 2:] - 4 * p) - wx * gx - wz * gz + r * p * (room - p)))
    assert np.isfinite(p).all() and p.max() < 1.5, "the solution has blown up"
    return p


def gray_scott(n, feed, kill, seed, steps=7000):
    """du/dt = Du lap u - u v^2 + F (1 - u),  dv/dt = Dv lap v + u v^2 - (F + k) v: Turing stripes and spots."""
    rng = np.random.default_rng(seed)
    u, v = np.ones((n, n), np.float32), np.zeros((n, n), np.float32)
    for i, j in rng.integers(0, n - 3, (n * n // 60, 2)):
        u[i:i + 3, j:j + 3], v[i:i + 3, j:j + 3] = 0.5, 0.25 + 0.1 * rng.random()
    for _ in range(steps):
        z = u * v * v
        u, v = u + 0.16 * lap_ring(u) - z + feed * (1 - u), v + 0.08 * lap_ring(v) + z - (feed + kill) * v
    return v


def compete(n, weights, seed, steps=260, d=0.2, push=1.6):
    """dn_i/dt = D lap n_i + n_i (1 - n_i - c sum of the others). Returns which kind holds each cell."""
    rng = np.random.default_rng(seed)
    a = np.stack([w * (0.2 + 0.6 * rng.random((n, n))) for w in weights])
    for _ in range(steps):
        total = a.sum(0)
        a = a + np.stack([d * lap_ring(x) + 0.15 * x * (1 - x - push * (total - x)) for x in a])
    return a.argmax(0)


def drain(z, sea):
    """Fills hollows from the sea inwards and sends the rain of each cell down the steepest way.
    Returns the filled surface, the receiver of each cell, the length of that step, and the drained area in cells."""
    n = z.shape[0]
    height, water = z.ravel().tolist(), sea.ravel()
    rim = np.zeros((n, n), bool)
    rim[0] = rim[-1] = rim[:, 0] = rim[:, -1] = True
    seeds = np.flatnonzero(water | rim.ravel())
    filled = [None] * (n * n)
    heap = []
    for o in seeds.tolist():
        filled[o] = 0.0 if water[o] else height[o]
        heap.append((filled[o], o))
    heapq.heapify(heap)
    around = (-n - 1, -n, -n + 1, -1, 1, n - 1, n, n + 1)
    pop, push = heapq.heappop, heapq.heappush
    while heap:
        y, o = pop(heap)
        i = o % n
        for d in around:
            q = o + d
            if q < 0 or q >= n * n or abs(q % n - i) > 1 or filled[q] is not None:
                continue
            filled[q] = max(height[q], y + 1e-5)
            push(heap, (filled[q], q))
    f = np.array(filled).reshape(n, n)
    best, rec, step = np.zeros((n, n)), np.arange(n * n).reshape(n, n), np.ones((n, n))
    p = np.pad(f, 1, constant_values=np.inf)
    for dz in (-1, 0, 1):
        for dx in (-1, 0, 1):
            if dz or dx:
                far = 2 ** 0.5 if dz and dx else 1.0
                s = (f - p[1 + dz:n + 1 + dz, 1 + dx:n + 1 + dx]) / far
                m = s > best
                best[m], step[m] = s[m], far
                rec[m] = np.flatnonzero(m) + dz * n + dx
    rec[sea] = np.arange(n * n).reshape(n, n)[sea]
    order, to, area = np.argsort(-f, axis=None, kind="stable").tolist(), rec.ravel().tolist(), [1.0] * (n * n)
    for o in order:
        if to[o] != o:
            area[to[o]] += area[o]
    return f, rec, step, np.array(area).reshape(n, n)


def evolve(z, sea, uplift, dx, k=0.02, creep=0.15, steps=26):
    """dh/dt = U - K A^.5 S + D lap h: uplift, running water (solved implicitly from the sea upwards) and creep."""
    h, n = z.copy(), z.shape[0]
    for _ in range(steps):
        f, rec, step, area = drain(h, sea)
        y = np.where(sea, h, np.maximum(h, f - 1e-4) + uplift).ravel().tolist()  # hollows fill with sediment
        c = (k * np.sqrt(area) * dx / step).ravel().tolist()
        to = rec.ravel().tolist()
        for o in np.argsort(f, axis=None, kind="stable").tolist():
            r = to[o]
            if r != o:
                y[o] = (y[o] + c[o] * y[r]) / (1 + c[o])
        h = np.array(y).reshape(n, n)
        for _ in range(2):
            h = np.where(sea, h, h + creep * lap(h))
    return h


def blur(a, length):
    """The diffusion equation run for the time in which things spread `length` cells."""
    return ndimage.gaussian_filter(np.asarray(a, float), length / 2 ** 0.5, mode="nearest")

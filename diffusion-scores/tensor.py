"""Diffusion with a grain, and transport with movement, spreading and decay.

    du/dt = sum_ij d/dx_i ( D_ij du/dx_j )                      the diffusion tensor;  D_ij = D delta_ij is the equation of equations.py
    du/dt = - v . grad u + sum_ij d/dx_i ( D_ij du/dx_j ) - lam u + s

Axes are x (columns) and z (rows), lengths are in cells, and a tensor is the three numbers (xx, xz, zz), each a number or a field.
`python tensor.py` compares the solvers with the exact solutions; score.py does so before every run and stops if one fails."""
import functools
import numpy as np
from scipy import sparse
from scipy.sparse.linalg import splu
from equations import lap


def isotropic(d):
    return d, 0. * d, d


def along(x, z, big, small):
    """The tensor that spreads `big` along the unit vector (x, z) and `small` across it."""
    return small + (big - small) * x * x, (big - small) * x * z, small + (big - small) * z * z


def flux(gx, gz, D):
    """What flows, for a gradient (gx, gz): not straight down the gradient unless D is isotropic."""
    return -(D[0] * gx + D[1] * gz), -(D[1] * gx + D[2] * gz)


# ---------- Solvers, closed at the edges
@functools.lru_cache(4)
def faces(n):
    """Differences and means on the faces between cells, and slopes across them, as sparse matrices."""
    e = np.ones(n)
    d, m = sparse.diags([-e, e[1:]], [0, 1], (n - 1, n)), sparse.diags([e / 2, e[1:] / 2], [0, 1], (n - 1, n))
    c = sparse.diags([-e[1:] / 2, e[1:] / 2], [-1, 1]).tolil()
    c[0, 0], c[0, 1], c[-1, -2], c[-1, -1] = -1, 1, -1, 1
    one = sparse.identity(n)
    x = lambda a: sparse.kron(one, a).tocsr()
    z = lambda a: sparse.kron(a, one).tocsr()
    return x(d), z(d), x(m), z(m), (x(m) @ z(c)).tocsr(), (z(m) @ x(c)).tocsr()


def operator(n, D, v=(0., 0.), lam=0., upwind=True):
    """The right-hand side of the equation without its source, as a matrix. No matter is lost but by lam."""
    dx, dz, mx, mz, zx, xz = faces(n)
    field = lambda a: np.broadcast_to(np.asarray(a, float), (n, n)).ravel()
    on = lambda m, a: sparse.diags(m @ field(a))
    out = -dx.T @ (on(mx, D[0]) @ dx + on(mx, D[1]) @ zx) - dz.T @ (on(mz, D[2]) @ dz + on(mz, D[1]) @ xz)
    for d, m, a in ((dx, mx, v[0]), (dz, mz, v[1])):
        w = m @ field(a)
        if not w.any():
            continue
        # the matter that crosses a face comes from the side the flow comes from
        out = out + d.T @ (sparse.diags(w) @ m - (sparse.diags(abs(w) / 2) @ d if upwind else 0 * d))
    return (out - sparse.diags(field(lam))).tocsr()


def march(u, D, t, v=(0., 0.), lam=0., upwind=True):
    """The state after time t, in small steps."""
    a = operator(u.shape[0], D, v, lam, upwind)
    steps = int(np.ceil(t * abs(a.diagonal()).max() / .9))
    p = np.ravel(u).astype(float)
    for _ in range(steps):  # second order in time
        k = a @ p
        p = p + t / steps * (k + t / steps / 2 * (a @ k))
    return p.reshape(u.shape)


def settle(D, v, lam, source, held=None, level=0., even=False):
    """The steady state. Where `held` is true the value is kept at `level`. even: v . grad u in place of div( v u ), for a current that slows down
    by drawing in or sinking under other water, which carries nothing: without this, what it carries would pile up where it slows."""
    n = source.shape[0]
    a, b = operator(n, D, v, lam), -np.ravel(source).astype(float)
    if even:
        a = a - sparse.diags(a @ np.ones(n * n) + lam)
    if held is not None:
        h = held.ravel()
        keep = sparse.diags((~h).astype(float))
        a, b = keep @ a + sparse.diags(h.astype(float)), np.where(h, np.broadcast_to(level, (n, n)).ravel(), b)
    return splu(a.tocsc()).solve(b).reshape(n, n)


# ---------- Exact solutions
def exact(u, D, t, v=(0., 0.), lam=0.):
    """The state after time t on a field that closes on itself, for constant D, v and lam: every wave fades and travels on its own."""
    kz, kx = np.meshgrid(*(2 * np.pi * np.fft.fftfreq(n) for n in u.shape), indexing="ij")
    fade = D[0] * kx * kx + 2 * D[1] * kx * kz + D[2] * kz * kz + 1j * (v[0] * kx + v[1] * kz) + lam
    return np.fft.ifft2(np.fft.fft2(u) * np.exp(-fade * t)).real


def cloud(n, D, t, v=(0., 0.), lam=0., first=2., at=None):
    """What becomes of one unit of matter that began as a round heap of variance `first`: it moves by vt, its covariance grows by 2Dt, exp(-lam t) of it is left."""
    z, x = np.indices((n, n)).astype(float)
    cx, cz = at or ((n - 1) / 2,) * 2
    x, z = x - cx - v[0] * t, z - cz - v[1] * t
    a, b, c = first + 2 * D[0] * t, 2 * D[1] * t, first + 2 * D[2] * t
    det = a * c - b * b
    return np.exp(-lam * t - (c * x * x - 2 * b * x * z + a * z * z) / (2 * det)) / (2 * np.pi * det ** .5)


# ---------- Reading a tensor back
def heap(u):
    """How much there is, where its middle lies, and its covariance (xx, xz, zz)."""
    z, x = np.indices(u.shape).astype(float)
    m = u.sum()
    cx, cz = (u * x).sum() / m, (u * z).sum() / m
    return m, (cx, cz), ((u * (x - cx) ** 2).sum() / m, (u * (x - cx) * (z - cz)).sum() / m, (u * (z - cz) ** 2).sum() / m)


def longer(aa, ac, cc):
    """From the mean products of slopes along (a) and across (c) the grain: how many times longer things are along it.
    Noise that D has evened out has slopes with the covariance (4 D t)^-1, so D is read as the inverse of that matrix."""
    return float(np.sqrt(cc / aa))  # the inverse of [[aa, ac], [ac, cc]] has cc and aa on its diagonal, over the same determinant


def entropy(u):
    p = u[u > 0] / u[u > 0].sum()
    return float(-(p * np.log(p)).sum())


# ---------- Checks
def checks():
    """(what, what was found, what it should be, how far off it may be)"""
    grain, out = (4., 0., 1.), []
    fx, fz = flux(1., 1., grain)
    out += [("勾配 (1, 1) に対する流れの x 成分(D_xx=4, D_yy=1)", fx, -4., 0.), ("同じく y 成分", fz, -1., 0.)]
    n, t = 129, 12.
    start = cloud(n, grain, 0.)
    u = march(start, grain, t)
    (_, _, a), (_, _, b) = heap(start), heap(u)
    out.append(("1点から広がった楕円の縦横比(目に沿う長さ ÷ 横切る長さ)", ((b[0] - a[0]) / (b[2] - a[2])) ** .5, 2., .01))
    rng = np.random.default_rng(1)
    noise = rng.normal(size=(64, 64))
    out.append(("D_ij = D·δ_ij のとき、今までの拡散方程式 D∇²u との最大の差", abs((operator(64, isotropic(.7)) @ noise.ravel()).reshape(64, 64) - .7 * lap(noise)).max(), 0., 1e-12))
    turned = along(np.cos(.5), np.sin(.5), 4., 1.)
    u, true = march(start, turned, t), cloud(n, turned, t)
    out.append(("目が斜めのときの、厳密解との差(最大値に対する割合)", abs(u - true).max() / true.max(), 0., .01))
    out.append(("同じく、斜めの成分 D_xy", (heap(u)[2][1] - a[1]) / (2 * t), turned[1], .01))
    out.append(("エントロピーが減った回数(12回の観察で)", float((np.diff([entropy(march(start, turned, k)) for k in range(13)]) <= 0).sum()), 0., 0.))
    v, lam = (1.2, -.7), .05
    m, c, s = heap(march(cloud(n, turned, 0.), turned, t, v, lam, upwind=False))
    out += [("移流・拡散・反応: 動いた距離 x(= v_x·t)", c[0] - (n - 1) / 2, v[0] * t, .02), ("同じく y(= v_y·t)", c[1] - (n - 1) / 2, v[1] * t, .02),
            ("広がり xx(= 2·D_xx·t)", s[0] - a[0], 2 * turned[0] * t, .1), ("広がり xy(= 2·D_xy·t)", s[1] - a[1], 2 * turned[1] * t, .1),
            ("残った量(= exp(−λt))", m, np.exp(-lam * t), .001)]
    u = exact(rng.normal(size=(512, 512)), grain, 3.)
    gx, gz = (np.roll(u, -1, a) - np.roll(u, 1, a) for a in (1, 0))
    out.append(("模様から読み戻した縦横比", longer((gx * gx).mean(), (gx * gz).mean(), (gz * gz).mean()), 2., .1))
    return out


def passed(show=False):
    rows = checks()
    for what, seen, true, off in rows:
        if show or abs(seen - true) > off:
            print(f"{'ok ' if abs(seen - true) <= off else 'BAD'} {what}: {seen:.4f} (正解 {true:.4f})")
    assert all(abs(seen - true) <= off for _, seen, true, off in rows), "a solver disagrees with the exact solution"
    return rows


if __name__ == "__main__":
    passed(True)

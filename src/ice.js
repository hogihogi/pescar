// Water that has been made to freeze, by the heat equation on a grid of one metre that wraps round with the world:
//   C( T ) dT/dt = D lap T + ( 1 - T ) / TAU - cold
// T is 1 in open water and 0 at the freezing point; around it C is large, since freezing sets heat free and melting takes it up. Where T is below zero there is ice, the thicker the colder.
export const N = 96, FREEZE = .30, TOP = .07; // cells, how much ice carries a person, height of its surface
const D = .5, TAU = 22, COLD = 9, REACH = 6.5, STEP = 1 / 20, LATENT = 4, EDGE = 42;
export function createIce() {
	const T = new Float32Array( N * N ).fill( 1 ), Q = new Float32Array( N * N ), data = new Uint8Array( N * N ), m = v => ( ( v % N ) + N ) % N; let rest = 0, some = false;
	const wrap = v => v - N * Math.round( v / N );
	/** One step of the equation. x, z: who carries the cold; on: whether it is at work. */
	const step = ( x, z, on ) => {
		let most = 0; for ( let j = 0; j < N; j ++ ) for ( let i = 0; i < N; i ++ ) { const o = j * N + i, t = T[ o ], dx = wrap( i + .5 - x ), dz = wrap( j + .5 - z ), r2 = dx * dx + dz * dz;
			if ( Math.abs( dx ) > EDGE || Math.abs( dz ) > EDGE ) { Q[ o ] = 1; continue; } // far behind: that part of the grid is about to stand for another place
			const lap = T[ j * N + ( i + 1 ) % N ] + T[ j * N + ( i + N - 1 ) % N ] + T[ ( ( j + 1 ) % N ) * N + i ] + T[ ( ( j + N - 1 ) % N ) * N + i ] - 4 * t, cold = on && r2 < REACH * REACH ? COLD * ( 1 - r2 / ( REACH * REACH ) ) : 0, C = Math.abs( t ) < .12 ? LATENT : 1, q = Math.max( - 1.5, t + STEP * ( D * lap + ( 1 - t ) / TAU - cold ) / ( cold ? 1 : C ) ); Q[ o ] = q > .999 ? 1 : q; if ( q < .999 ) most = 1; }
		T.set( Q ); some = most > 0; for ( let o = 0; o < N * N; o ++ ) data[ o ] = Math.max( 0, Math.min( 255, - T[ o ] * 255 / 1.2 ) ); };
	/** How much ice there is at a place, 0 to 1. */
	const at = ( x, z ) => { if ( ! some ) return 0; const a = m( x - .5 ), b = m( z - .5 ), i = Math.floor( a ), j = Math.floor( b ), s = a - i, t = b - j, i1 = ( i + 1 ) % N, j1 = ( j + 1 ) % N; return ( ( data[ j * N + i ] * ( 1 - s ) + data[ j * N + i1 ] * s ) * ( 1 - t ) + ( data[ j1 * N + i ] * ( 1 - s ) + data[ j1 * N + i1 ] * s ) * t ) / 255; };
	return { T, data, at, step, get some() { return some; }, bears: ( x, z ) => some && at( x, z ) > FREEZE, clear() { T.fill( 1 ); data.fill( 0 ); some = false; },
		/** Returns whether the picture of it has to be renewed. */
		update( dt, x, z, on ) { if ( ! on && ! some ) return false; let n = 0; for ( rest += Math.min( dt, .2 ); rest >= STEP; rest -= STEP ) { step( x, z, on ); n ++; } return n > 0; } };
}

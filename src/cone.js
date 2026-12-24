// The flanks of a volcano: a smooth cone of ash and lava as it was thrown up, then worn by the rain for a while.
// dh/dt = - K A^1/2 S + D lap h: rills gather down the slope into fewer and deeper gullies, soil creeps off the ribs between them. A: the ground that drains through a place, S: the slope.
import { rng } from './rng.js';

const STEPS = 44, K = .0585, D = .45; // per step: K in 1/step for A in m2, D in m2/step
const AROUND = [ [ 1, 0 ], [ 0, 1 ], [ - 1, 0 ], [ 0, - 1 ], [ 1, 1 ], [ - 1, 1 ], [ - 1, - 1 ], [ 1, - 1 ] ];

// R: radius of the foot in metres, prof( t ): height over the foot at the share t of the way from the middle to it. Returns depth( x, z ), east and south of the middle: by how much the ground there lies above or below the smooth cone.
export function worn( R, prof, seed ) {
	const Q = 2.25, n = 2 * Math.ceil( R * 1.06 / Q ) + 4, N = n * n, W = rng( seed ), h = new Float64Array( N ), h1 = new Float64Array( N ), area = new Float64Array( N ), to = new Int32Array( N ), far = new Float32Array( N ), ring = new Int16Array( N ).fill( - 1 ), many = Math.ceil( R / Q ) + 1, sum = new Float64Array( many ), inside = [], step = AROUND.map( ( [ a, b ] ) => b * n + a ), long = AROUND.map( ( [ a, b ] ) => Q * Math.hypot( a, b ) ), smooth0 = new Float64Array( N ), count = new Float64Array( many );
	for ( let k = 1; k < n - 1; k ++ ) for ( let i = 1; i < n - 1; i ++ ) { const o = k * n + i, d = Math.hypot( i + .5 - n / 2, k + .5 - n / 2 ) * Q; if ( d >= R ) continue; smooth0[ o ] = prof( d / R ); h[ o ] = smooth0[ o ] + ( W() - .5 ) * 1.2; ring[ o ] = d / Q; count[ ring[ o ] ] ++; inside.push( o ); }
	const order = Int32Array.from( inside ), keys = new Float64Array( order.length ); // height in tenths of a millimetre, and behind it the cell: numbers sort faster than cells by their height
	for ( let s = 0; s < STEPS; s ++ ) {
		// Which way the water goes: one of the lower neighbours, the steeper the likelier, so that the grid leaves no star on the mountain.
		for ( const o of order ) { let all = 0, low = 1e9; to[ o ] = - 1; for ( let q = 0; q < 8; q ++ ) { const p = o + step[ q ], g = ( h[ o ] - h[ p ] ) / long[ q ]; low = Math.min( low, h[ p ] ); if ( g <= 0 ) continue; const w = g * g * g * g; all += w; if ( W() * all < w ) { to[ o ] = p; far[ o ] = long[ q ]; } } if ( to[ o ] < 0 ) h[ o ] = low + .002; area[ o ] = Q * Q; } // hollows fill up
		for ( let q = 0; q < order.length; q ++ ) keys[ q ] = Math.round( ( h[ order[ q ] ] + 100 ) * 1e4 ) * 65536 + order[ q ]; keys.sort(); for ( let q = 0; q < order.length; q ++ ) order[ q ] = keys[ q ] % 65536;
		for ( let q = order.length - 1; q >= 0; q -- ) { const o = order[ q ]; if ( to[ o ] >= 0 ) area[ to[ o ] ] += area[ o ]; }
		for ( const o of order ) if ( to[ o ] >= 0 ) { const c = K * Math.sqrt( area[ o ] ) / far[ o ]; h[ o ] = ( h[ o ] + c * Math.min( h[ o ], h[ to[ o ] ] ) ) / ( 1 + c ); }
		for ( const o of order ) h1[ o ] = h[ o ] + D / Q / Q * ( h[ o - 1 ] + h[ o + 1 ] + h[ o - n ] + h[ o + n ] - 4 * h[ o ] );
		sum.fill( 0 ); for ( const o of order ) sum[ ring[ o ] ] += h1[ o ] - smooth0[ o ]; for ( const o of order ) h[ o ] = h1[ o ] - sum[ ring[ o ] ] / count[ ring[ o ] ]; // the mountain as a whole keeps its shape
	}
	const off = ( i, k ) => i < 0 || k < 0 || i >= n || k >= n ? 0 : h[ k * n + i ] - smooth0[ k * n + i ];
	return ( x, z ) => { const a = x / Q + n / 2 - .5, b = z / Q + n / 2 - .5, i = Math.floor( a ), k = Math.floor( b ), s = a - i, t = b - k, B = f => [ ( 1 - f ) ** 3 / 6, ( 3 * f ** 3 - 6 * f * f + 4 ) / 6, ( - 3 * f ** 3 + 3 * f * f + 3 * f + 1 ) / 6, f ** 3 / 6 ], U = B( s ), V = B( t ); let q = 0; for ( let c = 0; c < 4; c ++ ) for ( let e = 0; e < 4; e ++ ) q += off( i - 1 + e, k - 1 + c ) * U[ e ] * V[ c ]; return q; };
}

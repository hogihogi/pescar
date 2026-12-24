// Trails: which way a herd goes. The effort of getting from one spot to every other around is worked out over the
// ground (Dijkstra): climbing, thickets, water and rocks cost more than level walking, so trails follow the lie of
// the land. Spread from the next pasture, the same reckoning tells every beast, wherever it strayed, its way there.
// It is done in small helpings, so that no frame has to wait for it.
const { abs, floor, hypot } = Math;
const M = 45, CELL = 12, HALF = M >> 1, ALL = M * M, CLIMB = 25; // metres of level walking one metre of height is worth
const NEXT = [ [ 1, 0 ], [ - 1, 0 ], [ 0, 1 ], [ 0, - 1 ], [ 1, 1 ], [ 1, - 1 ], [ - 1, 1 ], [ - 1, - 1 ] ].map( ( [ a, b ] ) => [ a, b, b * M + a, CELL * hypot( a, b ) ] );

export function createTrails( height, rough, herds ) {
	const F = n => new Float32Array( n ), effort = F( ALL ), H = F( ALL ), S = F( ALL ), W = F( ALL ), shut = new Uint8Array( ALL ), heap = new Int32Array( ALL * 8 ), key = F( ALL * 8 ), back = new Int16Array( ALL * ( herds + 1 ) ), corner = F( ( herds + 1 ) * 2 ), end = new Int16Array( herds + 1 );
	let n = 0, x0 = 0, z0 = 0;
	const push = ( c, e ) => { let i = n ++; while ( i > 0 ) { const p = ( i - 1 ) >> 1; if ( key[ p ] <= e ) break; key[ i ] = key[ p ]; heap[ i ] = heap[ p ]; i = p; } key[ i ] = e; heap[ i ] = c; };
	const pop = () => { const top = heap[ 0 ]; n --; const e = key[ n ], c = heap[ n ]; let i = 0; for ( ;; ) { let k = 2 * i + 1; if ( k >= n ) break; if ( k + 1 < n && key[ k + 1 ] < key[ k ] ) k ++; if ( key[ k ] >= e ) break; key[ i ] = key[ k ]; heap[ i ] = heap[ k ]; i = k; } key[ i ] = e; heap[ i ] = c; return top; };
	const cell = ( h, X, Z ) => { const i = floor( ( X - corner[ h * 2 ] ) / CELL + .5 ), k = floor( ( Z - corner[ h * 2 + 1 ] ) / CELL + .5 ); return i < 0 || k < 0 || i >= M || k >= M ? - 1 : k * M + i; };
	const look = k => { const z = z0 + k * CELL; for ( let i = 0, c = k * M; i < M; i ++, c ++ ) { const x = x0 + i * CELL; S[ c ] = height( x, z ); W[ c ] = 1 + rough( x, z ); } };
	const even = () => { H.set( S ); for ( let k = 1; k < M - 1; k ++ ) for ( let i = 1; i < M - 1; i ++ ) { const c = k * M + i; H[ c ] = S[ c ] * .25 + ( S[ c - 1 ] + S[ c + 1 ] + S[ c - M ] + S[ c + M ] ) * .125 + ( S[ c - M - 1 ] + S[ c - M + 1 ] + S[ c + M - 1 ] + S[ c + M + 1 ] ) * .0625; } }; // the lie of the land, not every hump
	const spread = ( h, c0 ) => { // the effort from cell c0 to all around, and for every cell the next one on the way back
		const o = h * ALL; corner[ h * 2 ] = x0; corner[ h * 2 + 1 ] = z0; end[ h ] = c0; n = 0; shut.fill( 0 ); effort.fill( 1e9 ); effort[ c0 ] = 0; back[ o + c0 ] = c0; push( c0, 0 );
		while ( n ) {
			const c = pop(); if ( shut[ c ] ) continue; shut[ c ] = 1; const i = c % M, k = ( c - i ) / M;
			for ( let q = 0; q < 8; q ++ ) { const N = NEXT[ q ], a = i + N[ 0 ], b = k + N[ 1 ], t = c + N[ 2 ]; if ( a < 0 || a >= M || b < 0 || b >= M || shut[ t ] ) continue; const e = effort[ c ] + N[ 3 ] * ( W[ c ] + W[ t ] ) * .5 + CLIMB * abs( H[ t ] - H[ c ] ); if ( e < effort[ t ] ) { effort[ t ] = e; back[ o + t ] = c; push( t, e ); } }
		}
	};
	return {
		ROWS: M,
		open: ( X, Z ) => { x0 = X - HALF * CELL; z0 = Z - HALF * CELL; }, // the land round where a herd stands
		look, // reads one row of it
		survey: () => { even(); spread( herds, HALF * M + HALF ); }, // how far everything is from there, to choose a pasture
		lead: ( h, X, Z ) => spread( h, cell( herds, X, Z ) ), // from the pasture, for all the way there
		reach: ( X, Z ) => { const c = cell( herds, X, Z ); return c < 0 ? 1e9 : effort[ c ]; },
		// Which way from X, Z, looking some 30 m ahead on the trail; - 9 where it ends or nothing is known.
		heading: ( h, X, Z ) => {
			let c = cell( h, X, Z ); if ( c < 0 ) return - 9; const o = h * ALL; for ( let q = 0; q < 3; q ++ ) c = back[ o + c ]; if ( c === end[ h ] ) return - 9;
			const i = c % M; return Math.atan2( corner[ h * 2 + 1 ] + ( c - i ) / M * CELL - Z, corner[ h * 2 ] + i * CELL - X );
		}
	};
}

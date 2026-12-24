// Where the islands lie and how large each of them is. Plain numbers only; the rock itself is made in world.js.
// A model is one piece of land: its shape, its size and its place within the 144 m that the seabed repeats in. It stands at several places in the ocean, always over the same stretch of seabed, so that the two fit together wherever it is.
// Few islands are large and many small, as on earth: the number of islands larger than A falls with a power of A ( Korcak's law ). Where they stand is left to chance, but none comes closer than GAP to another or to the continent.
import { rng, smooth, lerp } from './rng.js';
import { TT, CC, contY } from './continent.js';
const L = TT / 20, floor = Math.floor;
export const GRID = 6, TN = TT / GRID, AX = - 16 * L, AZ = - 12 * L, GAP = 80, VENT = [ 122, 78 ]; // one cell of the table of places; how many there are; corner of the table; the volcano on the seabed, in every 144 m
// [ kind, size, turned by, how many of them ]. kind: 0 dormant volcano, 1 atoll, 2 tilted ridge, 3 two hills, 4 limestone towers, 5 drowned crater, 6 sand cay. Size 1 is about 30 m across.
const LIST = [ [ 0, 1.7, 0, 1 ], [ 0, 3.2, 2.1, 4 ], [ 1, 2.8, 1.2, 3 ], [ 1, 1.2, - 2, 5 ], [ 2, 2.3, .4, 4 ], [ 2, 1.3, 2.6, 4 ], [ 3, 3.0, - 1.1, 3 ], [ 3, 1.5, 1.9, 4 ], [ 4, 2.7, .8, 3 ], [ 4, 1.4, - 1.6, 4 ], [ 5, 2.4, - .7, 4 ], [ 5, 1.1, 2.4, 5 ], [ 6, 2.1, .5, 4 ], [ 6, 1.0, - 1.2, 5 ] ];
const RIM = [ 17, 17, 22, 17, 17, 17, 18.5 ], TALL = [ 7.8, 1.9, 8, 7.6, 9, 7.6, 2.3 ], RISE = [ .8, .4, .75, .75, .85, .75, .4 ]; // for size 1: how far out the shape goes, how high, and with which power of the size the height grows
export const NY = 116, Y0 = - 32.5, HN = 260; // cells upward, the lowest height, and the most cells across
export const MODELS = LIST.map( ( [ kind, S, yaw, n ], i ) => {
	const out = 1 + ( S - 1 ) * .25, rim = RIM[ kind ] * S, W = Math.ceil( ( rim + 13.5 * out + .5 ) / 6 ) * 12, Q = 16 * Math.round( W / lerp( .375, .6, smooth( 1, 2.8, S ) ) / 16 ), up = S ** RISE[ kind ]; // out: how much wider the slope under water gets
	return { kind, S, yaw, n, seed: i * 7.3, rim, out, up, W, V: W / Q, Q, N: Q + 3, VY: Math.max( .375, ( TALL[ kind ] * up * ( S > 1 ? 1.2 : 1 ) + 3.4 - Y0 ) / ( NY - 1 ) ), R: RIM[ kind ] * S * .9, x: 0, z: 0, bx: 0, bz: 0 }; } ); // x, z: its middle; bx, bz: the corner of its block
export const HOME = [ 122, 4 ];
export const PLACES = [], table = new Uint8Array( TN * TN ); // each island: its model and where its middle is; and for every 6 m of the ocean the island it belongs to, counted from 1
let done = false;
export function settle() { // needs the continent
	if ( done ) return; done = true; const R = rng( 7 ), wrap = d => d - L * Math.round( d / L );
	for ( const m of MODELS ) { const h = m.W / 2;
		if ( m === MODELS[ 0 ] ) { m.x = HOME[ 0 ]; m.z = HOME[ 1 ]; m.bx = 6 * Math.round( ( m.x - h ) / 6 ); m.bz = 6 * Math.round( ( m.z - h ) / 6 ); continue; }
		for ( ;; ) { m.x = 6 * R.int( 24 ); m.z = 6 * R.int( 24 ); const a = Math.abs( wrap( m.x - VENT[ 0 ] ) ), b = Math.abs( wrap( m.z - VENT[ 1 ] ) ), clear = Math.max( a, b ) > h + 19, inside = Math.max( a, b ) < h - 19 && L - Math.max( a, b ) > h + 19; if ( clear || inside ) break; } // the volcano on the seabed is either well outside the block or wholly in it, where it is left out
		m.bx = m.x - h; m.bz = m.z - h; }
	const put = ( m, x, z ) => { PLACES.push( { m, x, z } ); const M = MODELS[ m ], i0 = ( x + M.bx - M.x - AX ) / GRID, k0 = ( z + M.bz - M.z - AZ ) / GRID, n = M.W / GRID; for ( let k = k0; k < k0 + n; k ++ ) for ( let i = i0; i < i0 + n; i ++ ) table[ k * TN + i ] = PLACES.length; };
	const free = ( m, x, z ) => { const M = MODELS[ m ], h = M.W / 2; if ( x - h < AX + 6 || z - h < AZ + 6 || x + h > AX + TT - 6 || z + h > AZ + TT - 6 ) return false;
		for ( const p of PLACES ) { const N = MODELS[ p.m ], a = x - p.x - TT * Math.round( ( x - p.x ) / TT ), b = z - p.z - TT * Math.round( ( z - p.z ) / TT ), far = Math.hypot( a, b ); if ( far < M.R + N.R + GAP || Math.max( Math.abs( a ), Math.abs( b ) ) < h + N.W / 2 + 6 || M.kind === N.kind && far < 420 ) return false; }
		for ( let k = - h - 24; k <= h + 24; k += 12 ) for ( let i = - h - 24; i <= h + 24; i += 12 ) if ( contY( x + i, z + k ) > - 26 ) return false; return true; };
	put( 0, ...HOME ); const queue = []; MODELS.forEach( ( M, m ) => { for ( let i = m ? 0 : 1; i < M.n; i ++ ) queue.push( m ); } ); queue.sort( ( a, b ) => MODELS[ b ].S - MODELS[ a ].S || a - b ); // the large ones first, they are the hardest to fit in
	for ( const m of queue ) for ( let t = 0; t < 600; t ++ ) { const x = MODELS[ m ].x + L * ( R.int( 22 ) - 17 ), z = MODELS[ m ].z + L * ( R.int( 22 ) - 13 ); if ( free( m, x, z ) ) { put( m, x, z ); break; } }
}
export const MOST = LIST.reduce( ( a, l ) => a + l[ 3 ], 0 );
// The island in whose block ( x, z ) lies, counted from 0, or - 1 over the open seabed.
export const blockAt = ( x, z ) => table[ floor( ( z - AZ - TT * floor( ( z - AZ ) / TT ) ) / GRID ) * TN + floor( ( x - AX - TT * floor( ( x - AX ) / TT ) ) / GRID ) ] - 1;
export const near = ( v, o ) => v + TT * Math.round( ( o - v ) / TT ); // the copy of v closest to o
// The island whose shore is nearest: fills hit with its number, the way to its middle and how far its shore is.
export const hit = { i: - 1, x: 0, z: 0, shore: 0 };
export const nearest = ( x, z ) => { hit.i = - 1; hit.shore = 1e9; for ( let i = 0; i < PLACES.length; i ++ ) { const p = PLACES[ i ], a = near( p.x, x ), b = near( p.z, z ), s = Math.hypot( a - x, b - z ) - MODELS[ p.m ].R; if ( s < hit.shore ) { hit.i = i; hit.x = a; hit.z = b; hit.shore = s; } } return hit; };
export const kindOf = i => MODELS[ PLACES[ i ].m ].kind;
// The kind of island whose waters these are, or - 1 out at sea and by the continent.
export const isleNear = ( x, z ) => { const h = nearest( x, z ); return h.shore < 36 ? kindOf( h.i ) : - 1; };

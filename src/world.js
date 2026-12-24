// The world repeats every L metres in x and z, so it has no edge to find.
import { rng, pnoise, smooth, lerp } from './rng.js';
import { buildContinent, contY, freshAt } from './continent.js';
import { MODELS, PLACES, NY, Y0, HOME, VENT, blockAt, near, settle } from './isles.js';
export { MODELS, PLACES, NY, Y0, isleNear, nearest, near, blockAt, kindOf } from './isles.js';
export const L = 144, N = 384, V = L / N;
export const SUN = ( () => { const h = 40 * Math.PI / 180, a = Math.atan2( - .30, .36 ); return [ Math.cos( h ) * Math.cos( a ), Math.sin( h ), Math.cos( h ) * Math.sin( a ) ]; } )(); // it stands 40 degrees high, always
// Water bends its light: under the surface the rays come down more steeply, at 55 degrees. Everything that slants with the sun takes its height through here.
export const SINK = Math.tan( Math.asin( Math.hypot( SUN[ 0 ], SUN[ 2 ] ) / 1.33 ) ) / ( Math.hypot( SUN[ 0 ], SUN[ 2 ] ) / SUN[ 1 ] ), slant = y => y < 0 ? y * SINK : y;
export const wrapd = d => d - L * Math.round( d / L );
const mod = i => { i = ( i | 0 ) % N; return i < 0 ? i + N : i; }; // whole numbers only
export const den = new Float32Array( N * NY * N );
const id = ( i, j, k ) => ( mod( k ) * NY + j ) * N + mod( i );

const R = rng( 77 );
// Open, level spots kept for the skeletons: x, z, radius.
export const SPOTS = [ [ 14, 6, 9 ], [ 78, 30, 10 ], [ 40, 98, 9 ], [ 112, 104, 9 ] ];
export const LOGS = [];
{ const at = [ [ 6, - 10 ], [ 30, 18 ], [ 58, 60 ], [ 96, 14 ], [ 122, 52 ], [ 20, 74 ], [ 84, 96 ], [ 52, 124 ], [ 104, 125 ], [ 140, 92 ], [ 74, - 14 ] ];
	for ( const [ x, z ] of at ) LOGS.push( { x, z, y: - .38, len: R.range( 9, 15 ), rad: R.range( .68, .95 ), yaw: R.range( 0, 6.28 ), seed: R.int( 1e6 ) } ); }
// Active volcano on the seabed, in every tile, and the middle of the island where you begin.
export const VOLC = VENT, ISLE = HOME, LAVA_Y = - 11.9;
const ARCHES = [ [ 26, - 16, 9.5, 2.3, .5 ], [ 62, 10, 11, 2.6, 2.1 ], [ 100, 66, 10, 2.4, 1.1 ], [ 40, 74, 8.5, 2.1, 2.7 ], [ 90, 122, 10, 2.5, 1.7 ] ];
const BOULDERS = [];
{ const at = [ [ 2, - 26, - 11 ], [ 34, - 4, - 9 ], [ 22, 24, - 13 ], [ 50, 36, - 10 ], [ 70, - 4, - 12 ], [ 92, 42, - 9 ], [ 66, 84, - 10 ], [ 12, 106, - 11 ], [ 60, 108, - 13 ], [ 36, 52, - 14 ], [ 130, 118, - 9 ], [ 8, 46, - 9 ] ];
	for ( const [ x, z, y ] of at ) BOULDERS.push( [ x, y, z, R.range( 1.6, 3.6 ), R.range( .55, .85 ) ] ); }

const smax = ( a, b, k ) => { const h = Math.max( k - Math.abs( a - b ), 0 ) / k; return Math.max( a, b ) + h * h * k * .25; };
const n2 = ( x, z, f, s ) => pnoise( x * f / L, s, z * f / L, f );

function column( x, z, out ) {
	let dune = n2( x, z, 5, 3.3 ) * 1.6 + n2( x, z, 11, 7.7 ) * .7;
	const w = n2( x, z, 4, 1.5 ) * 6, w2 = n2( x + 40, z, 5, 5.5 ) * 6;
	const m = n2( x + w, z + w2, 5, 12.4 ) + .32 * n2( x, z, 11, 20.1 );
	let wall = smooth( .05, .24, m ), top = lerp( - 13, - 4.5, smooth( - .3, .5, n2( x, z, 5, 31.2 ) ) );
	for ( let i = 0; i < SPOTS.length; i ++ ) { const s = SPOTS[ i ], d = Math.hypot( wrapd( x - s[ 0 ] ), wrapd( z - s[ 1 ] ) ), k = smooth( s[ 2 ] * .75, s[ 2 ] * 1.5, d ); wall *= k; dune *= lerp( .25, 1, k ); }
	out[ 0 ] = - 25 + dune; out[ 1 ] = wall; out[ 2 ] = top;
}
export function buildDensity() {
	buildContinent(); settle();
	const c = [ 0, 0, 0 ];
	for ( let k = 0; k < N; k ++ ) for ( let i = 0; i < N; i ++ ) {
		const x = i * V, z = k * V; column( x, z, c );
		const [ fl, wall, top ] = c, rockTop = lerp( fl - 4, top, wall );
		for ( let j = 0; j < NY; j ++ ) {
			const y = Y0 + j * V; let d = fl - y;
			if ( wall > .001 && y < top + 5 && y > fl - 4 ) {
				const n0 = pnoise( x * 15 / L, y * .085, z * 15 / L, 15 ) * 3.4, most = n0 + 3.0; // the other octaves add less than that: far out in the water they cannot matter
				if ( Math.min( ( wall - .5 ) * 9 + most + .75, rockTop - y + most * .55 ) < d - 1.2 ) { den[ id( i, j, k ) ] = Math.max( - 6, Math.min( 6, d ) ); continue; }
				const n = n0 + pnoise( x * 34 / L, y * .3 + 9, z * 34 / L, 34 ) * 1.35 + pnoise( x * 80 / L, y * .6, z * 80 / L, 80 ) * .62 + ( .5 - Math.abs( pnoise( x * 52 / L, y * .34 + 40, z * 52 / L, 52 ) ) * 2 ) * .55 + pnoise( x * 150 / L, y * 1.05, z * 150 / L, 150 ) * .26;
				const strata = Math.sin( y * 1.55 + pnoise( x * 9 / L, y * .1, z * 9 / L, 9 ) * 4 ); const ledge = ( strata > 0 ? Math.pow( strata, .5 ) : strata ) * .75;
				const side = ( wall - .5 ) * 9 + n + ledge, cap = rockTop - y + n * .55;
				d = smax( d, Math.min( side, cap ), 1.2 );
			}
			den[ id( i, j, k ) ] = Math.max( - 6, Math.min( 6, d ) );
		}
	}
	const stamp = ( cx, cy, cz, r, f ) => {
		const i0 = Math.floor( ( cx - r ) / V ), i1 = Math.ceil( ( cx + r ) / V ), k0 = Math.floor( ( cz - r ) / V ), k1 = Math.ceil( ( cz + r ) / V ), j0 = Math.max( 0, Math.floor( ( cy - r - Y0 ) / V ) ), j1 = Math.min( NY - 5, Math.ceil( ( cy + r - Y0 ) / V ) );
		for ( let k = k0; k <= k1; k ++ ) for ( let i = i0; i <= i1; i ++ ) for ( let j = j0; j <= j1; j ++ ) { const x = i * V, y = Y0 + j * V, z = k * V, q = id( i, j, k ); den[ q ] = smax( den[ q ], Math.max( - 6, f( x, y, z ) ), 1.0 ); }
	};
	const prof = ( T, r ) => { let i = 0; while ( i < T.length - 2 && r > T[ i + 1 ][ 0 ] ) i ++; const t = Math.min( 1, Math.max( 0, ( r - T[ i ][ 0 ] ) / ( T[ i + 1 ][ 0 ] - T[ i ][ 0 ] ) ) ); return lerp( T[ i ][ 1 ], T[ i + 1 ][ 1 ], T[ i ][ 2 ] ? t : t * t * ( 3 - 2 * t ) * .5 + t * .5 ); };
	const rough = ( x, y, z ) => pnoise( x * 34 / L, y * .24, z * 34 / L, 34 ) * 1.1 + pnoise( x * 80 / L, y * .56, z * 80 / L, 80 ) * .5 + pnoise( x * 150 / L, y * 1.05, z * 150 / L, 150 ) * .24;
	for ( const [ ax, az, r, t, yaw ] of ARCHES ) { const cs = Math.cos( yaw ), sn = Math.sin( yaw );
		stamp( ax, - 25, az, r + t + 3, ( x, y, z ) => { const u = ( x - ax ) * cs + ( z - az ) * sn, w = - ( x - ax ) * sn + ( z - az ) * cs, v = ( y + 25 ) * .82; const q = Math.hypot( u, v ) - r, th = t * ( 1 + .35 * Math.abs( u ) / r ); return th - Math.hypot( q, w * .8 ) + rough( x, y, z ) * 1.2; } ); }
	for ( const [ bx, by, bz, r, sq ] of BOULDERS ) stamp( bx, by, bz, r * 1.7 + 2, ( x, y, z ) => { const v = ( y - by ) / sq, h = Math.hypot( x - bx, z - bz ); if ( y > by ) return r - Math.hypot( h, v * 1.25 ) + rough( x, y, z ) * 1.3; const q0 = ( by - y ) / ( r * 1.55 ), q = Math.min( 1, q0 ), lean = r * .22 * q; return ( r * Math.pow( 1 - q, .72 ) - Math.hypot( x - bx - lean, z - bz + lean * .6 ) ) * ( 1 - .25 * q ) - .25 * q + rough( x, y, z ) * 1.3 * ( 1 - .55 * q ) - Math.max( 0, q0 - .82 ) * 5; } ); // the tip narrows to nothing before the stamp ends
	// Cones are written over whatever was there: height profile by radius, cut with gullies and ledges.
	const cone = ( cx, cz, R, f ) => { const n = Math.ceil( R / V ), ci = Math.round( cx / V ), ck = Math.round( cz / V ); for ( let k = - n; k <= n; k ++ ) for ( let i = - n; i <= n; i ++ ) { const x = ( ci + i ) * V, z = ( ck + k ) * V, r = Math.hypot( x - cx, z - cz ); if ( r > R ) continue; const a = Math.atan2( z - cz, x - cx ), e = smooth( R, R * .82, r ); for ( let j = 0; j < NY; j ++ ) { const y = Y0 + j * V, q = id( ci + i, j, ck + k ), d = Math.max( - 6, Math.min( 6, f( x, y, z, r, a ) ) ); den[ q ] = r < R * .6 ? d : smax( lerp( den[ q ], Math.min( den[ q ], d ), e * smooth( - 24, - 20, y ) ), d, 1 ); } } };
	const VP = [ [ 0, - 12.5 ], [ 2.3, - 12.4, 1 ], [ 3.0, - 10.2 ], [ 3.9, - 10.4, 1 ], [ 8.5, - 17.6, 1 ], [ 14, - 24, 1 ], [ 19, - 29 ] ];
	cone( ...VOLC, 18, ( x, y, z, r, a ) => { const g = pnoise( a * 7 / 6.28318 + 9, r * .16, 3.3, 7 ) * 1.5 * smooth( 2.6, 7, r ); return ( prof( VP, r + pnoise( x * 34 / L, y * .3, z * 34 / L, 34 ) * .7 * smooth( 2.4, 4, r ) ) + g - y ) * .62 + rough( x, y, z ) * .55 * smooth( 2, 4, r ); } );
	for ( let k = 0; k < N; k ++ ) for ( let i = 0; i < N; i ++ ) { let j = NY - 2; while ( j > 0 && den[ id( i, j, k ) ] <= 0 ) j --; const a = den[ id( i, j, k ) ], b = den[ id( i, j + 1, k ) ]; topY[ k * N + i ] = Y0 + ( j + ( a > 0 ? a / ( a - b ) : 0 ) ) * V; }
}
// Height of the highest seabed at x, z, islands left out.
export const topY = new Float32Array( N * N );

// ---------- Islands. Each model is a block of its own, cut out of the seabed where the island stands: MODELS[ m ].N cells across and one cell wider than its place on every side, so that it overlaps the seabed around it.
export const BASE = - 2; // for use(): the seabed alone, as if there were no islands
let forced = - 1, live = - 1, bx = 0, bz = 0; export const use = m => { forced = m; }; // look at one island where its model lies, whatever stands there in the ocean, while building
const VD = [], VT = []; let work = null;
// The model at ( x, z ), or - 1; bx, bz: the corner of its block.
const model = ( x, z ) => { if ( forced === BASE ) return - 1; if ( forced >= 0 ) { const M = MODELS[ forced ]; bx = M.bx; bz = M.bz; return x >= bx && z >= bz && x < bx + M.W && z < bz + M.W ? forced : - 1; } const i = blockAt( x, z ); if ( i < 0 ) return - 1; const p = PLACES[ i ], M = MODELS[ p.m ]; bx = near( p.x, x ) + M.bx - M.x; bz = near( p.z, z ) + M.bz - M.z; return VT[ p.m ] ? p.m : - 1; };
export const solid = d => Math.round( ( d + 6 ) / 12 * 255 );

const sea = s => { const T = [ [ 0, 0 ], [ - 1.8, - .7 ], [ - 3.6, - 2.6 ], [ - 6.5, - 9 ], [ - 10, - 19 ], [ - 13, - 29 ], [ - 40, - 34 ] ]; let i = 0; while ( i < T.length - 2 && s < T[ i + 1 ][ 0 ] ) i ++; return lerp( T[ i ][ 1 ], T[ i + 1 ][ 1 ], Math.min( 1, ( T[ i ][ 0 ] - s ) / ( T[ i ][ 0 ] - T[ i + 1 ][ 0 ] ) ) ); };
const q2 = ( x, z, f, s ) => pnoise( x * f + 50, s, z * f + 50, 4096 ), turn = ( x, z, a ) => [ x * Math.cos( a ) + z * Math.sin( a ), - x * Math.sin( a ) + z * Math.cos( a ) ];
const capsule = ( x, z, ax, az, bx, bz ) => { const dx = bx - ax, dz = bz - az, t = Math.max( 0, Math.min( 1, ( ( x - ax ) * dx + ( z - az ) * dz ) / ( dx * dx + dz * dz ) ) ); return Math.hypot( x - ax - dx * t, z - az - dz * t ); };
const away = ( a, b ) => Math.abs( a - b - 6.28318 * Math.round( ( a - b ) / 6.28318 ) );
const TOWERS = [ [ - 7.5, - 5.5, 3.2, 8.2 ], [ 1.5, - 9.2, 2.6, 6.4 ], [ 8.8, - 3.4, 3.0, 8.6 ], [ 7.2, 6.6, 2.2, 5.0 ], [ - 2.4, 9.6, 2.8, 7.0 ], [ - 10.6, 3.8, 2.0, 4.9 ], [ 13.4, 2.6, 1.3, 3.4 ] ];
let colX = NaN, colZ = NaN, colN = 0; const colT = [], colE = new Float64Array( 8 ); // towers near the column that was asked for last
// Each shape: h(x, z) gives the ground height round the island's centre; add(x, y, z) may add solid rock on top of it.
const SHAPES = [
	{ h: ( x, z ) => { // dormant volcano with a crater
		const r = Math.hypot( x, z ), a = Math.atan2( z, x ), w = 1 + .13 * Math.sin( a * 2 + 1 ) + .08 * Math.sin( a * 3 + .4 ) + .05 * Math.sin( a * 5 + 2 ), rr = r / w, T = [ [ 0, 5.0 ], [ 1.8, 5.1 ], [ 3.3, 7.3 ], [ 4.2, 6.9 ], [ 7.2, 2.9 ], [ 9.4, 1.05 ], [ 12.2, .35 ], [ 14.6, - .9 ], [ 17.5, - 6 ], [ 22, - 18 ], [ 27, - 29 ], [ 40, - 34 ] ];
		let i = 0; while ( i < T.length - 2 && rr > T[ i + 1 ][ 0 ] ) i ++; const t = Math.min( 1, ( rr - T[ i ][ 0 ] ) / ( T[ i + 1 ][ 0 ] - T[ i ][ 0 ] ) ); return lerp( T[ i ][ 1 ], T[ i + 1 ][ 1 ], i > 0 && i < 4 ? t * t * ( 3 - 2 * t ) * .5 + t * .5 : t ) + pnoise( a * 9 / 6.28318 + 9, rr * .2, 6.1, 9 ) * ( 1.1 * smooth( 9.6, 7.5, rr ) * smooth( 2.5, 5, rr ) + 1.6 * smooth( 12.5, 16, rr ) ); } },
	{ h: ( x0, z0 ) => { // atoll: low sand islets round a lagoon
		const x = x0 + q2( x0, z0, .12, 3 ) * 2.4, z = z0 + q2( x0, z0, .12, 9 ) * 2.4, r = Math.hypot( x, z ), a = Math.atan2( z, x ), w = 3.5 * smooth( .32, 1.0, away( a, .9 ) ) * ( .55 + .45 * smooth( .10, .42, away( a, - 1.75 ) ) ) * ( 1 + .25 * Math.sin( a * 3 + 1 ) ) - 1.1 * ( 1 - smooth( .1, .4, away( a, .9 ) ) ) - 1.3 * ( 1 - smooth( .06, .24, away( a, - 1.75 ) ) ), s = w - Math.abs( r - 12.2 );
		const l = Math.max( 0, s ); return s > 0 ? Math.min( 1.75, l * .62 ) + q2( x, z, .5, 2 ) * .3 * Math.min( 1, l ) : r < 12.2 ? Math.max( sea( s * 1.25 ), - 2.9 + q2( x, z, .3, 4 ) * 1.4 ) : sea( s ); } },
	{ h: ( x0, z0 ) => { // tilted ridge: cliffs on one side, a long green slope on the other
		const [ u, v0 ] = turn( x0, z0, .5 ), v = v0 - u * u * .018 + 1.6 + q2( u, 0, .16, 5 ) * 1.6, s = 5.4 - 2.2 * smooth( 6, 13.5, Math.abs( u ) ) - Math.hypot( Math.max( 0, Math.abs( u ) - 10.5 ), v ) + q2( x0, z0, .3, 7 ) * 1.0, e = v / 5;
		if ( s <= 0 ) return Math.max( sea( v < 0 ? s * 1.35 : s ), - 40 ); return lerp( 7.5, .9, smooth( - .75, .8, e ) ) * ( 1 - .45 * smooth( 4, 13, Math.abs( u + 1.5 ) ) ) * smooth( 0, lerp( 1.0, 4.6, smooth( - .6, .7, e ) ), s ) + .35 * Math.min( 1, s ) + q2( u, v0, .4, 1 ) * .7 * Math.min( 1, s * .5 ); },
		add: ( x, y, z ) => { if ( y > 4.6 ) return - 6; const u = x * Math.cos( .5 ) + z * Math.sin( .5 ), v = - x * Math.sin( .5 ) + z * Math.cos( .5 ), c = v - 1.5; if ( Math.abs( c ) > 14 || u < 3 ) return y > - 1.5 ? - 7 : - 6; const w = q2( u * 2, y * 2 + v, .35, 3 ) * .5, leg = 1.9 + Math.max( 0, - y ) * .13 + w - Math.hypot( u - 19.4, c ), q = Math.hypot( u - 15.7, ( y + .4 ) * .88 ) - 3.7; return smax( Math.min( leg, 3.4 - y ), y > - 1.5 ? 1.15 + w * .7 - Math.hypot( q, c * .72 ) : - 6, .8 ); } }, // sea arch at the tip
	{ h: ( x0, z0 ) => { // two hills tied together by a sandbar
		const x = x0 + q2( x0, z0, .14, 6 ) * 2.6, z = z0 + q2( x0, z0, .14, 1 ) * 2.6, a = 6.9 - Math.hypot( x + 8.6, z + 2.6 ), b = 5.6 - Math.hypot( x - 9.0, z - 3.4 ), c = 1.9 + .5 * Math.cos( x * .5 ) - capsule( x, z, - 6, - 1.2, 7, 2.4 ), s = smax( smax( a, b, 3 ), c, 2.4 );
		if ( s <= 0 ) return sea( s ); return Math.min( 1.0, s * .55 ) + 6.4 * Math.pow( smooth( .9, 6.6, a ), 1.1 ) + 4.3 * Math.pow( smooth( .8, 5.2, b ), .9 ) + q2( x, z, .45, 8 ) * .8 * smooth( 1.2, 3, Math.max( a, b ) ); } },
	{ h: ( x0, z0 ) => { // limestone towers on a shallow shelf
		const x = x0 + q2( x0, z0, .13, 2 ) * 3, z = z0 + q2( x0, z0, .13, 5 ) * 3, r = Math.hypot( x, z ), b = 4.6 - Math.hypot( x + 1, ( z - .6 ) * 1.25 ), s = 15.2 - r; return b > 0 ? Math.min( 1.05, b * .5 ) : s > 0 ? Math.max( - 2.1, b * .30 ) - .35 * smooth( 0, - 3, b ) + q2( x, z, .5, 4 ) * .35 * smooth( 0, - 2, b ) : sea( s ) - 1.9; },
		add: ( x, y, z ) => { if ( x !== colX || z !== colZ ) { colX = x; colZ = z; colN = 0; for ( const t of TOWERS ) { const e = Math.hypot( x - t[ 0 ], z - t[ 1 ] ); if ( e <= t[ 2 ] + 3 ) { colT[ colN ] = t; colE[ colN ++ ] = e; } } } let d = - 6; for ( let q = 0; q < colN; q ++ ) { const t = colT[ q ], tx = t[ 0 ], tz = t[ 1 ], r = t[ 2 ], h = t[ 3 ], e = colE[ q ], g = 1 + .20 * q2( x + y * .5, z, .42, tx ), rr = r * g * ( 1 - .30 * Math.pow( Math.max( 0, y ) / h, 3 ) ) - .55 * Math.exp( - Math.pow( ( y - .45 ) / .5, 2 ) ) + .25 * Math.max( 0, - y ); d = smax( d, Math.min( rr - e, ( h * ( 1 + .1 * q2( x, z, .8, tz ) ) - e * e * .10 - y ) * .8 ), .7 ); } return d; } },
	{ h: ( x0, z0 ) => { // drowned crater open to the sea on one side
		const a = Math.atan2( z0, x0 ), r = Math.hypot( x0, z0 ) * ( 1 + .07 * Math.sin( a * 3 + 2 ) ), g = away( a, 2.3 ), H = .9 + 6.2 * smooth( .5, 2.3, g ) + q2( x0, z0, .2, 11 ) * 1.6 * smooth( .7, 1.1, g ), d = r - 9.8, bay = lerp( - 2.6, - 7, smooth( 8, 3, r ) ), wi = 1.2 + H * .30, wo = 1.4 + H * .62;
		const gap = d > 0 ? Math.min( bay, sea( - d * .95 ) - 2.6 ) : bay, t = d < 0 ? - d / wi : d / wo, rim = t < 1 ? lerp( .7, H, Math.pow( 1 - t, d < 0 ? 1.6 : 1.35 ) ) + ( d < 0 ? 0 : pnoise( a * 11 / 6.28318 + 11, 2.2, 1.1, 11 ) * 1.3 * t * smooth( 2, 6, H ) ) : d < 0 ? Math.max( bay, .7 + ( d + wi ) * lerp( 1.6, .6, smooth( .5, 1.4, g ) ) ) : d - wo < 1.8 ? .7 - ( d - wo ) * .39 : sea( - ( d - wo - 1.8 ) * 1.05 );
		return lerp( gap, rim, smooth( .30, .72, g + q2( x0, z0, .3, 2 ) * .12 ) ); } },
	{ h: ( x0, z0 ) => { // long, low sand cay
		const [ x, v ] = turn( x0, z0, - .7 ), z = v - 3.4 * Math.sin( x * .19 + .5 ), t = Math.abs( x + 1 ) / 17.5, w = 5.4 * Math.sqrt( Math.max( 0, 1 - t * t ) ) * ( 1 + .30 * Math.sin( x * .43 + 2 ) ) - .4, s = ( t < 1 ? w - Math.abs( z ) : - Math.hypot( ( t - 1 ) * 17.5, z ) - .4 ) + q2( x0, z0, .5, 6 ) * .5; return s > 0 ? Math.min( 1.7, s * .5 ) + q2( x0, z0, .35, 3 ) * .55 * Math.min( 1, s * .5 ) : sea( s ); } },
];
// The seabed's own density at a point.
const plain = ( x, y, z ) => { const gx = x / V, gy = Math.max( 0, Math.min( NY - 1.001, ( y - Y0 ) / V ) ), gz = z / V, i = Math.floor( gx ), j = Math.floor( gy ), k = Math.floor( gz ), fx = gx - i, fy = gy - j, fz = gz - k, a = mod( i ), b = mod( i + 1 ), k0 = mod( k ) * NY, k1 = mod( k + 1 ) * NY, p = ( k0 + j ) * N, q = p + N, r = ( k1 + j ) * N, s = r + N;
	return ( ( den[ p + a ] * ( 1 - fx ) + den[ p + b ] * fx ) * ( 1 - fy ) + ( den[ q + a ] * ( 1 - fx ) + den[ q + b ] * fx ) * fy ) * ( 1 - fz ) + ( ( den[ r + a ] * ( 1 - fx ) + den[ r + b ] * fx ) * ( 1 - fy ) + ( den[ s + a ] * ( 1 - fx ) + den[ s + b ] * fx ) * fy ) * fz; };
export function buildIsle( m ) {
	const M = MODELS[ m ], S = SHAPES[ M.kind ], { N: n, V: v, VY: vy } = M, W1 = n + 2, H = new Float32Array( W1 * W1 ), CX = new Float32Array( n * n ), CZ = new Float32Array( n * n ), T = new Float32Array( n * n ), D8 = new Int8Array( n * NY * n ), e = ( M.S - 1 ) / M.S, cs = Math.cos( M.yaw ), sn = Math.sin( M.yaw ), half = M.W / 2, mx = M.bx + half, mz = M.bz + half, grow = Math.min( M.S, 3 ), q = [ 0, 0 ]; work = new Float32Array( n * NY * n );
	// From metres round the middle to the measure the shapes are written in. A large island is more than a small one seen through a glass: its shore has bays of its own, and its foot under water is only a little wider.
	const own = ( x, z ) => { const a = x + e * ( 13 * q2( x, z, .031, M.seed ) + 4.5 * q2( x, z, .083, M.seed + 3 ) ), b = z + e * ( 13 * q2( x, z, .031, M.seed + 20 ) + 4.5 * q2( x, z, .083, M.seed + 23 ) ), r = Math.hypot( a, b ), f = r <= M.rim ? 1 / M.S : ( M.rim / M.S + ( r - M.rim ) / M.out ) / r; q[ 0 ] = ( a * cs + b * sn ) * f; q[ 1 ] = ( - a * sn + b * cs ) * f; };
	for ( let c = 0; c < W1; c ++ ) for ( let a = 0; a < W1; a ++ ) { const x = M.bx + ( a - 2 ) * v - M.x, z = M.bz + ( c - 2 ) * v - M.z; own( x, z ); let h = S.h( q[ 0 ], q[ 1 ] ); if ( h > 0 ) { h *= M.up; if ( e && h > 1.2 ) { const k = e * smooth( 1.2, 4, h ), g = 1 - Math.abs( q2( x, z, .052, M.seed + 40 ) ) * 2.6; h *= 1 + k * ( .55 * q2( x, z, .046, M.seed + 30 ) + .3 * q2( x, z, .11, M.seed + 33 ) ); h -= k * Math.min( 2.6, h * .28 ) * smooth( .45, 1, g ); } } H[ c * W1 + a ] = h; if ( a && c && a <= n && c <= n ) { const o = ( c - 1 ) * n + a - 1; CX[ o ] = q[ 0 ]; CZ[ o ] = q[ 1 ]; } } // valleys and shoulders on the higher ground
	for ( let c = 0; c < n; c ++ ) for ( let a = 0; a < n; a ++ ) {
		const x = M.bx + ( a - 1 ) * v, z = M.bz + ( c - 1 ) * v, o = ( c + 1 ) * W1 + a + 1, h = H[ o ], g = 1 / Math.max( 1, Math.min( 4, Math.hypot( 1, ( H[ o + 1 ] - H[ o - 1 ] ) / ( 2 * v ), ( H[ o + W1 ] - H[ o - W1 ] ) / ( 2 * v ) ) ) ), far = smooth( half - .8, half - 3, Math.hypot( x - mx, z - mz ) ), ux = CX[ c * n + a ], uz = CZ[ c * n + a ];
		const wx = wrapd( x - VOLC[ 0 ] ), wz = wrapd( z - VOLC[ 1 ] ), cone = M.W > 108 ? smooth( 18, 15, Math.hypot( wx, wz ) ) : 0, flat = cone ? - 25 + n2( x, z, 5, 3.3 ) * 1.6 + n2( x, z, 11, 7.7 ) * .7 : 0; // no live volcano under an island
		const sand = ( h > - 1 && h < 1.9 ? 1 : 0 ) * smooth( .72, .9, g ), steep = smooth( .95, .6, g ), am = lerp( lerp( .30, .06, sand ) + .55 * steep, 1.0, smooth( - 1.2, - 5, h ) ), Q0 = c * NY * n + a; let top = Y0;
		for ( let j = 0; j < NY; j ++ ) {
			const y = Y0 + j * vy, i = Q0 + j * n; let b = y < 10 ? plain( x, y, z ) : - 6; if ( cone ) b = lerp( b, Math.max( - 6, Math.min( 6, flat - y ) ), cone ); let d = ( h - y ) * g; const yc = y > 0 ? y / M.up : y, more = S.add && yc > - 27 && yc < 16;
			if ( d > - 6 || more ) { let rock = false; if ( more ) { const k = S.add( ux, yc, uz ) * grow; rock = k > d; d = smax( d, k, .8 ); }
				if ( Math.abs( d ) < 2.6 ) { const k = rock && y > .4 ? .8 : am; d += ( pnoise( x * 34 / L, y * .24, z * 34 / L, 34 ) * 1.1 + pnoise( x * 80 / L, y * .56, z * 80 / L, 80 ) * .5 + ( v < .5 ? pnoise( x * 150 / L, y * 1.05, z * 150 / L, 150 ) * .24 : 0 ) ) * k; } }
			d = smax( b, Math.max( - 6, d ), 1 ); if ( far < 1 ) d = lerp( b, d, far ); d = Math.max( - 6, Math.min( 6, d ) ); work[ i ] = d; D8[ i ] = Math.round( d / 6 * 127 );
		}
		let j = NY - 2; while ( j > 0 && work[ Q0 + j * n ] <= 0 ) j --; const p = work[ Q0 + j * n ], r = work[ Q0 + ( j + 1 ) * n ]; T[ c * n + a ] = top = Y0 + ( j + ( p > 0 ? p / ( p - r ) : 0 ) ) * vy;
	}
	VD[ m ] = D8; VT[ m ] = T; forced = live = m; const out = buildTerrain( m ); live = forced = - 1; return out;
}
export const isleTop = m => VT[ m ];
const inland = ( x, z, c ) => c > - 33 && freshAt( x, z ) > 242; // fresh water: the sea's reefs under it do not count ( gfx.js )
export const aground = ( x, z ) => contY( x, z ) > - 9 || blockAt( x, z ) >= 0 && seabed( x, z ) > - 10; // driftwood does not float here
export function ground( x, z ) { const b = seabed( x, z ); if ( forced !== - 1 ) return b; const c = contY( x, z ); return c > b || inland( x, z, c ) ? c : b; }
function seabed( x, z ) {
	const m = model( x, z ); if ( m >= 0 ) { const M = MODELS[ m ], T = VT[ m ], n = M.N, gx = ( x - bx ) / M.V + 1, gz = ( z - bz ) / M.V + 1, i = Math.floor( gx ), k = Math.floor( gz ), fx = gx - i, fz = gz - k, o = k * n + i; return ( T[ o ] * ( 1 - fx ) + T[ o + 1 ] * fx ) * ( 1 - fz ) + ( T[ o + n ] * ( 1 - fx ) + T[ o + n + 1 ] * fx ) * fz; }
	const gx = x / V, gz = z / V, i = Math.floor( gx ), k = Math.floor( gz ), fx = gx - i, fz = gz - k, a = mod( i ), b = mod( i + 1 ), c = mod( k ) * N, d = mod( k + 1 ) * N; return ( topY[ c + a ] * ( 1 - fx ) + topY[ c + b ] * fx ) * ( 1 - fz ) + ( topY[ d + a ] * ( 1 - fx ) + topY[ d + b ] * fx ) * fz;
}
// Trilinear density in world space; positive inside rock.
export function sample( x, y, z ) {
	const m = live >= 0 ? live : model( x, z ); let d;
	if ( m < 0 ) d = plain( x, y, z );
	else { const M = MODELS[ m ], n = M.N; if ( live >= 0 ) { bx = M.bx; bz = M.bz; } const gx = ( x - bx ) / M.V + 1, gz = ( z - bz ) / M.V + 1, gy = Math.max( 0, Math.min( NY - 1.001, ( y - Y0 ) / M.VY ) ), i = Math.floor( gx ), j = Math.floor( gy ), k = Math.floor( gz );
		if ( i < 0 || k < 0 || i > n - 2 || k > n - 2 ) d = plain( x, y, z );
		else { const F = live >= 0 ? work : VD[ m ], fx = gx - i, fy = gy - j, fz = gz - k, p = ( k * NY + j ) * n + i, q = p + n, r = p + NY * n, s = r + n; d = ( ( ( F[ p ] * ( 1 - fx ) + F[ p + 1 ] * fx ) * ( 1 - fy ) + ( F[ q ] * ( 1 - fx ) + F[ q + 1 ] * fx ) * fy ) * ( 1 - fz ) + ( ( F[ r ] * ( 1 - fx ) + F[ r + 1 ] * fx ) * ( 1 - fy ) + ( F[ s ] * ( 1 - fx ) + F[ s + 1 ] * fx ) * fy ) * fz ) * ( live >= 0 ? 1 : 6 / 127 ); } }
	if ( forced !== - 1 || y > 125 ) return d; const c = contY( x, z ); return c < - 50 ? d : inland( x, z, c ) ? Math.max( - 6, Math.min( 6, ( c - y ) * .75 ) ) : Math.max( d, Math.min( 6, ( c - y ) * .75 ) );
}
export const blocked = plain; // rock of the seabed, islands left out
// A column of the density field: its array, where it starts and the step from one height to the next.
let colF = null, colO = 0, colS = 0; const column1 = ( i, k ) => { if ( live >= 0 ) { const n = MODELS[ live ].N; colF = work; colO = k * NY * n + i; colS = n; } else { colF = den; colO = mod( k ) * NY * N + mod( i ); colS = N; } };
// For every cell of the block at hand: 0 no corner in rock, 1 some, 2 all. Most questions "is this point in rock?" are settled by it.
let full = null, fullW = 0; const at3 = { x: 0, z: 0, V: 1, VY: 1 };
const chart = ( F, w ) => { if ( ! full || full.length < w * NY * w ) full = new Uint8Array( w * NY * w ); fullW = w; const n = w * NY;
	for ( let k = 0; k < w - 1; k ++ ) for ( let j = 0; j < NY - 1; j ++ ) { const o = ( k * NY + j ) * w; let a = ( F[ o ] > 0 ? 1 : 0 ) + ( F[ o + w ] > 0 ? 1 : 0 ) + ( F[ o + n ] > 0 ? 1 : 0 ) + ( F[ o + n + w ] > 0 ? 1 : 0 ); for ( let i = 0; i < w - 1; i ++ ) { const q = o + i + 1, b = ( F[ q ] > 0 ? 1 : 0 ) + ( F[ q + w ] > 0 ? 1 : 0 ) + ( F[ q + n ] > 0 ? 1 : 0 ) + ( F[ q + n + w ] > 0 ? 1 : 0 ), c = a + b; full[ o + i ] = c === 0 ? 0 : c === 8 ? 2 : 1; a = b; } } };
const inRock = ( x, y, z ) => { const i = Math.floor( ( x - at3.x ) / at3.V ), k = Math.floor( ( z - at3.z ) / at3.V ); if ( i >= 0 && k >= 0 && i < fullW - 1 && k < fullW - 1 ) { const g = ( y - Y0 ) / at3.VY, j = g <= 0 ? 0 : g >= NY - 1.001 ? NY - 2 : Math.floor( g ), f = full[ ( k * NY + j ) * fullW + i ]; if ( f !== 1 ) return f === 2; } return sample( x, y, z ) > 0; };
// Surface nets, cut into chunks so each one can be placed at its nearest copy to the camera.
let B9 = new Float32Array( 9 * 150000 ), I3 = new Uint32Array( 3 * 250000 ); const more = a => { const b = new a.constructor( a.length * 2 ); b.set( a ); return b; };
export const tidy = () => { B9 = I3 = full = work = null; }; // once the world is built
export function buildTerrain( isle = - 1 ) {
	const C = 16, W = C + 2; let nv = 0, ni = 0;
	const map = new Int32Array( W * W * NY ), e = .7, dirs = new Float64Array( 48 );
	for ( let i = 0; i < 16; i ++ ) { const y = 1 - ( i + .5 ) / 8, r = Math.sqrt( 1 - y * y ), a = i * 2.39996; dirs[ i * 3 ] = Math.cos( a ) * r; dirs[ i * 3 + 1 ] = y; dirs[ i * 3 + 2 ] = Math.sin( a ) * r; }
	const M = MODELS[ isle ], Vx = M ? M.V : V, Vy = M ? M.VY : V, X0 = M ? M.bx - Vx : 0, Z0 = M ? M.bz - Vx : 0, n0 = M ? 1 : 0, nc = M ? M.Q : N, was = forced; if ( ! M ) forced = BASE; Object.assign( at3, { x: X0, z: Z0, V: Vx, VY: Vy } ); chart( M ? work : den, M ? M.N : N );
	const cor = new Float64Array( 8 );
	const TT = M ? VT[ isle ] : topY, wide = M ? M.N : N;
	for ( let cz = n0; cz < n0 + nc; cz += C ) for ( let cx = n0; cx < n0 + nc; cx += C ) {
		map.fill( - 1 ); const eX = M && cx + C >= n0 + nc ? C + 1 : C, eZ = M && cz + C >= n0 + nc ? C + 1 : C; // a block ends one cell further out
		let mx = ( cx + C / 2 ) * V, mz = ( cz + C / 2 ) * V, top = 0;
		for ( let k = - 1; k <= C + 1; k ++ ) for ( let i = - 1; i <= C + 1; i ++ ) top = Math.max( top, TT[ M ? ( cz + k ) * wide + cx + i : mod( cz + k ) * N + mod( cx + i ) ] - Y0 ); top = Math.min( NY - 1, Math.ceil( top / Vy ) + 2 );
		if ( M ) { mx = M.x; mz = M.z; } // an island moves as one piece
		for ( let k = - 1; k <= C; k ++ ) for ( let i = - 1; i <= C; i ++ ) { column1( cx + i, cz + k ); const F0 = colF, O0 = colO, S0 = colS; column1( cx + i + 1, cz + k ); const F1 = colF, O1 = colO, S1 = colS; column1( cx + i, cz + k + 1 ); const F2 = colF, O2 = colO, S2 = colS; column1( cx + i + 1, cz + k + 1 ); const F3 = colF, O3 = colO, S3 = colS; let low = ( F0[ O0 ] > 0 ? 1 : 0 ) | ( F1[ O1 ] > 0 ? 2 : 0 ) | ( F2[ O2 ] > 0 ? 16 : 0 ) | ( F3[ O3 ] > 0 ? 32 : 0 ); for ( let j = 0; j < top; j ++ ) {
			const J = j + 1, high = ( F0[ O0 + J * S0 ] > 0 ? 1 : 0 ) | ( F1[ O1 + J * S1 ] > 0 ? 2 : 0 ) | ( F2[ O2 + J * S2 ] > 0 ? 16 : 0 ) | ( F3[ O3 + J * S3 ] > 0 ? 32 : 0 ), m = low | high << 2; low = high;
			if ( m === 0 || m === 255 ) continue;
			cor[ 0 ] = F0[ O0 + j * S0 ]; cor[ 1 ] = F1[ O1 + j * S1 ]; cor[ 2 ] = F0[ O0 + J * S0 ]; cor[ 3 ] = F1[ O1 + J * S1 ]; cor[ 4 ] = F2[ O2 + j * S2 ]; cor[ 5 ] = F3[ O3 + j * S3 ]; cor[ 6 ] = F2[ O2 + J * S2 ]; cor[ 7 ] = F3[ O3 + J * S3 ];
			let sx = 0, sy = 0, sz = 0, n = 0;
			for ( let a = 0; a < 8; a ++ ) for ( let b = 0; b < 3; b ++ ) { const o = a | ( 1 << b ); if ( o === a || ( ( m >> a ) & 1 ) === ( ( m >> o ) & 1 ) ) continue; const t = cor[ a ] / ( cor[ a ] - cor[ o ] ); sx += ( a & 1 ) + ( b === 0 ? t : 0 ); sy += ( ( a >> 1 ) & 1 ) + ( b === 1 ? t : 0 ); sz += ( a >> 2 ) + ( b === 2 ? t : 0 ); n ++; }
			const x = X0 + ( cx + i + sx / n ) * Vx, y = Y0 + ( j + sy / n ) * Vy, z = Z0 + ( cz + k + sz / n ) * Vx;
			let gx = sample( x - e, y, z ) - sample( x + e, y, z ), gy = sample( x, y - e, z ) - sample( x, y + e, z ), gz = sample( x, y, z - e ) - sample( x, y, z + e );
			const l = Math.hypot( gx, gy, gz ) || 1; gx /= l; gy /= l; gz /= l;
			let occ = 0, tot = 0;
			for ( let q = 0; q < 48; q += 3 ) { const dx = dirs[ q ], dy = dirs[ q + 1 ], dz = dirs[ q + 2 ], c = dx * gx + dy * gy + dz * gz; if ( c < .1 ) continue; const w = c * ( .6 + .4 * Math.max( 0, dy ) ); tot += w * 2; if ( inRock( x + dx * 1.3, y + dy * 1.3, z + dz * 1.3 ) ) occ += w; if ( inRock( x + dx * 3.6, y + dy * 3.6, z + dz * 3.6 ) ) occ += w; }
			map[ ( ( k + 1 ) * W + i + 1 ) * NY + j ] = nv; if ( nv * 9 + 9 > B9.length ) B9 = more( B9 );
			const o = nv ++ * 9; B9[ o ] = x; B9[ o + 1 ] = y; B9[ o + 2 ] = z; B9[ o + 3 ] = gx; B9[ o + 4 ] = gy; B9[ o + 5 ] = gz; B9[ o + 6 ] = mx; B9[ o + 7 ] = mz; B9[ o + 8 ] = 1 - occ / tot;
		} }
		const at = ( i, j, k ) => map[ ( ( k + 1 ) * W + i + 1 ) * NY + j ];
		const quad = ( a, b, c, d, f ) => { if ( a < 0 || b < 0 || c < 0 || d < 0 ) return; if ( ni + 6 > I3.length ) I3 = more( I3 ); const o = ni; ni += 6; I3[ o ] = I3[ o + 3 ] = a; if ( f ) { I3[ o + 1 ] = b; I3[ o + 2 ] = I3[ o + 4 ] = c; I3[ o + 5 ] = d; } else { I3[ o + 1 ] = I3[ o + 5 ] = c; I3[ o + 2 ] = b; I3[ o + 4 ] = d; } };
		for ( let k = 0; k < eZ; k ++ ) for ( let i = 0; i < eX; i ++ ) { column1( cx + i, cz + k ); const F0 = colF, O0 = colO, S0 = colS; column1( cx + i + 1, cz + k ); const F1 = colF, O1 = colO, S1 = colS; column1( cx + i, cz + k + 1 ); const F2 = colF, O2 = colO, S2 = colS; for ( let j = 1; j < top; j ++ ) {
			const s = F0[ O0 + j * S0 ] > 0;
			if ( s !== F1[ O1 + j * S1 ] > 0 ) quad( at( i, j - 1, k - 1 ), at( i, j, k - 1 ), at( i, j, k ), at( i, j - 1, k ), s );
			if ( s !== F0[ O0 + ( j + 1 ) * S0 ] > 0 ) quad( at( i - 1, j, k - 1 ), at( i - 1, j, k ), at( i, j, k ), at( i, j, k - 1 ), s );
			if ( s !== F2[ O2 + j * S2 ] > 0 ) quad( at( i - 1, j - 1, k ), at( i, j - 1, k ), at( i, j, k ), at( i - 1, j, k ), s );
		} }
	}
	forced = was; const pos = new Float32Array( nv * 3 ), nor = new Float32Array( nv * 3 ), ctr = new Float32Array( nv * 2 ), ao = new Float32Array( nv ); for ( let i = 0, o = 0; i < nv; i ++, o += 9 ) { const p = i * 3; pos[ p ] = B9[ o ]; pos[ p + 1 ] = B9[ o + 1 ]; pos[ p + 2 ] = B9[ o + 2 ]; nor[ p ] = B9[ o + 3 ]; nor[ p + 1 ] = B9[ o + 4 ]; nor[ p + 2 ] = B9[ o + 5 ]; ctr[ i * 2 ] = B9[ o + 6 ]; ctr[ i * 2 + 1 ] = B9[ o + 7 ]; ao[ i ] = B9[ o + 8 ]; }
	return { pos, nor, ctr, ao, idx: I3.slice( 0, ni ) };
}
// Sun shadow: for each sun ray, the height of the highest thing that blocks it. Everything below is in shade.
// One map for the repeating seabed, and a smaller one per island laid over it.
export const SM = 768, SN = 704, SPAN = 20, isleMap = M => ( { x: M.bx - 6, z: M.bz - 14, q: ( M.W + SPAN ) / SN } ); // the island's map starts here and has texels of q metres: wider than its block, since shadows lean
const kx = SUN[ 0 ] / SUN[ 1 ], kz = SUN[ 2 ] / SUN[ 1 ], ms = a => { a = ( a | 0 ) % SM; return a < 0 ? a + SM : a; };
const disc = ( x, y, z, r, sc, ox, oz, f ) => { const u = ( x - kx * slant( y ) - ox ) * sc, v = ( z - kz * slant( y ) - oz ) * sc, q = r * sc; for ( let b = Math.floor( v - q ); b <= v + q; b ++ ) for ( let a = Math.floor( u - q ); a <= u + q; a ++ ) if ( Math.hypot( a + .5 - u, b + .5 - v ) <= q + .7 ) f( a, b, y ); };
const edge = ( F, w, wrap, vx, vy, ox, oz, put ) => { const m = i => wrap ? mod( i ) : i, e = wrap ? 0 : 1, at = ( i, j, k ) => F[ ( m( k ) * NY + j ) * w + m( i ) ]; for ( let k = e; k < w - e; k ++ ) for ( let i = e; i < w - e; i ++ ) for ( let j = NY - 2; j > 0; j -- ) { const a = at( i, j, k ); if ( a > 0 && ( at( i, j + 1, k ) <= 0 || at( i + 1, j, k ) <= 0 || at( i - 1, j, k ) <= 0 || at( i, j, k + 1 ) <= 0 || at( i, j, k - 1 ) <= 0 ) ) { const b = at( i, j + 1, k ); put( ox + i * vx, Y0 + ( j + ( b <= 0 ? a / ( a - b ) : .5 ) ) * vy, oz + k * vx, Math.max( vx, vy ) * .62 ); } } };
export function buildShadow() {
	const h = new Float32Array( SM * SM ).fill( - 60 ), set = ( a, b, y ) => { const t = ms( b ) * SM + ms( a ); if ( h[ t ] < y ) h[ t ] = y; }, put = ( x, y, z, r ) => disc( x, y, z, r, SM / L, 0, 0, set );
	edge( den, N, true, V, V, 0, 0, put ); return { h, put };
}
export function isleShadow( base, m ) { // base: the seabed's own shade, for what stands outside the block
	const M = MODELS[ m ], { x: ox, z: oz, q } = isleMap( M ), h = new Float32Array( SN * SN ), set = ( a, b, y ) => { if ( a < 0 || b < 0 || a >= SN || b >= SN ) return; const t = b * SN + a; if ( h[ t ] < y ) h[ t ] = y; }, put = ( x, y, z, r ) => disc( x, y, z, r, 1 / q, ox, oz, set );
	for ( let b = 0; b < SN; b ++ ) for ( let a = 0; a < SN; a ++ ) { const x = ox + ( a + .5 ) * q, z = oz + ( b + .5 ) * q; h[ b * SN + a ] = M.W > 108 && Math.hypot( wrapd( x - VOLC[ 0 ] ), wrapd( z - VOLC[ 1 ] ) ) < 34 ? - 60 : base[ ms( Math.floor( z * SM / L ) ) * SM + ms( Math.floor( x * SM / L ) ) ]; }
	edge( VD[ m ], M.N, false, M.V, M.VY, M.bx - M.V, M.bz - M.V, put ); return { h, put };
}

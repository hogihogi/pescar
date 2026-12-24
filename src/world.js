// The world repeats every L metres in x and z, so it has no edge to find.
import { rng, pnoise, smooth, lerp } from './rng.js';
import { buildContinent, contY, freshAt } from './continent.js';
export const L = 144, N = 384, NY = 116, V = L / N, Y0 = - 32.5;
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
// Active volcano on the seabed, and the place in every tile where an island stands.
export const VOLC = [ 122, 78 ], ISLE = [ 122, 4 ], LAVA_Y = - 11.9;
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
	// No islands under or beside the continent.
	buildContinent(); for ( let j = 0; j < TAB; j ++ ) for ( let i = 0; i < TAB; i ++ ) { let near = false; for ( let q = 0; q < 24 && ! near; q ++ ) near = contY( ISLE[ 0 ] + i * L + Math.cos( q ) * ( q % 3 ) * 17, ISLE[ 1 ] + j * L + Math.sin( q ) * ( q % 3 ) * 17 ) > - 24; if ( near ) table[ j * TAB + i ] = 7; }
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
	// Level seabed where the islands go; their own shapes are added per tile further down.
	{ const n = Math.ceil( 31 / V ), ci = Math.round( ISLE[ 0 ] / V ), ck = Math.round( ISLE[ 1 ] / V ); for ( let k = - n; k <= n; k ++ ) for ( let i = - n; i <= n; i ++ ) { const x = ( ci + i ) * V, z = ( ck + k ) * V, r = Math.hypot( x - ISLE[ 0 ], z - ISLE[ 1 ] ), e = smooth( 30, 24, r ); if ( ! e ) continue; const f = - 25 + n2( x, z, 5, 3.3 ) * 1.6 + n2( x, z, 11, 7.7 ) * .7; for ( let j = 0; j < NY; j ++ ) { const q = id( ci + i, j, ck + k ); den[ q ] = lerp( den[ q ], Math.max( - 6, Math.min( den[ q ], f - Y0 - j * V ) ), e ); } } }
	for ( let k = 0; k < N; k ++ ) for ( let i = 0; i < N; i ++ ) { let j = NY - 2; while ( j > 0 && den[ id( i, j, k ) ] <= 0 ) j --; const a = den[ id( i, j, k ) ], b = den[ id( i, j + 1, k ) ]; topY[ k * N + i ] = Y0 + ( j + ( a > 0 ? a / ( a - b ) : 0 ) ) * V; }
}
// Height of the highest seabed at x, z, islands left out.
export const topY = new Float32Array( N * N );

// ---------- Islands. The seabed repeats every L metres, but each tile carries one of several islands.
export const TAB = 20, ISLES = 8, BI = 240, BK = - 80, BN = 176; // tile table size; island block in cells, on chunk borders
export const table = ( () => { // tile 0,0 is the dormant volcano; neighbours always differ
	const t = new Uint8Array( TAB * TAB ), Q = rng( 411 ); for ( let j = 0; j < TAB; j ++ ) for ( let i = 0; i < TAB; i ++ ) { if ( i + j === 0 ) continue; let v; do v = 1 + Q.int( ISLES - 2 ); while ( [ [ - 1, 0 ], [ 1, 0 ], [ 0, - 1 ], [ 0, 1 ], [ - 1, - 1 ], [ 1, - 1 ] ].some( d => t[ ( ( j + d[ 1 ] + TAB ) % TAB ) * TAB + ( i + d[ 0 ] + TAB ) % TAB ] === v ) ); t[ j * TAB + i ] = v; }
	return t;
} )();
const mt = i => ( ( i % TAB ) + TAB ) % TAB;
export const tileOf = ( x, o ) => Math.floor( ( x - ISLE[ o ] ) / L + .5 );
export const isleAt = ( i, j ) => table[ mt( j ) * TAB + mt( i ) ];
// The kind of island whose waters these are, or - 1 out at sea and by the continent.
export const isleNear = ( x, z ) => { const i = tileOf( x, 0 ), j = tileOf( z, 1 ), v = isleAt( i, j ), a = x - ISLE[ 0 ] - i * L, b = z - ISLE[ 1 ] - j * L; return v < ISLES - 1 && a * a + b * b < 50 * 50 ? v : - 1; };
let forced = - 1; export const use = k => { forced = k; }; // look at one island whatever the tile, while building
const isleFor = ( x, z ) => forced < 0 ? isleAt( tileOf( x, 0 ), tileOf( z, 1 ) ) : forced;
const VD = [], VT = [], work = new Float32Array( BN * NY * BN ); let live = false;
export const union = new Uint8Array( BN * NY * BN ), solid = d => Math.round( ( d + 6 ) / 12 * 255 );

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
	{ h: () => - 40 }, // open water, for the tiles the continent takes up
];
export function buildIsle( k ) {
	const S = SHAPES[ k ], W1 = BN + 2, H = new Float32Array( W1 * W1 ), T = new Float32Array( BN * BN ), D8 = new Int8Array( BN * NY * BN ); forced = k;
	for ( let c = 0; c < W1; c ++ ) for ( let a = 0; a < W1; a ++ ) H[ c * W1 + a ] = S.h( ( BI + a - 1 ) * V - ISLE[ 0 ], ( BK + c - 1 ) * V - ISLE[ 1 ] );
	for ( let c = 0; c < BN; c ++ ) for ( let a = 0; a < BN; a ++ ) {
		const x = ( BI + a ) * V, z = ( BK + c ) * V, lx = x - ISLE[ 0 ], lz = z - ISLE[ 1 ], o = ( c + 1 ) * W1 + a + 1, h = H[ o ], g = 1 / Math.max( 1, Math.min( 4, Math.hypot( 1, ( H[ o + 1 ] - H[ o - 1 ] ) / ( 2 * V ), ( H[ o + W1 ] - H[ o - W1 ] ) / ( 2 * V ) ) ) ), far = smooth( 30.5, 28.5, Math.hypot( lx, lz ) );
		const sand = ( h > - 1 && h < 1.9 ? 1 : 0 ) * smooth( .72, .9, g ), steep = smooth( .95, .6, g ), am = lerp( lerp( .30, .06, sand ) + .55 * steep, 1.0, smooth( - 1.2, - 5, h ) ), D0 = id( BI + a, 0, BK + c ), Q0 = c * NY * BN + a; let top = Y0;
		for ( let j = 0; j < NY; j ++ ) {
			const y = Y0 + j * V, b = den[ D0 + j * N ]; let d = ( h - y ) * g; if ( d <= - 6 && ( ! S.add || y <= - 27 || y > 16 ) ) { d = b >= - 5 ? b : smax( b, - 6, 1 ); if ( far < 1 ) d = lerp( b, d, far ); d = Math.max( - 6, Math.min( 6, d ) ); const q = Q0 + j * BN; work[ q ] = d; D8[ q ] = Math.round( d / 6 * 127 ); const t = solid( d ); if ( t > union[ q ] ) union[ q ] = t; continue; } if ( S.add && y > - 27 ) d = smax( d, S.add( lx, y, lz ), .8 );
			if ( Math.abs( d ) < 2.6 ) { const n = S.add && y > .4 && d > ( h - y ) * g + .02 ? .8 : am; d += ( pnoise( x * 34 / L, y * .24, z * 34 / L, 34 ) * 1.1 + pnoise( x * 80 / L, y * .56, z * 80 / L, 80 ) * .5 + pnoise( x * 150 / L, y * 1.05, z * 150 / L, 150 ) * .24 ) * n; }
			d = Math.max( - 6, Math.min( 6, far < 1 ? lerp( b, smax( b, Math.max( - 6, d ), 1 ), far ) : smax( b, Math.max( - 6, d ), 1 ) ) ); const q = ( c * NY + j ) * BN + a; work[ q ] = d; D8[ q ] = Math.round( d / 6 * 127 ); const u = solid( d ); if ( u > union[ q ] ) union[ q ] = u;
		}
		let j = NY - 2; while ( j > 0 && work[ ( c * NY + j ) * BN + a ] <= 0 ) j --; const p = work[ ( c * NY + j ) * BN + a ], q = work[ ( c * NY + j + 1 ) * BN + a ]; T[ c * BN + a ] = top = Y0 + ( j + ( p > 0 ? p / ( p - q ) : 0 ) ) * V;
	}
	VD[ k ] = D8; VT[ k ] = T; live = true; const m = buildTerrain( k ); live = false; forced = - 1; return m;
}
export const isleTop = k => VT[ k ];
const inland = ( x, z, c ) => c > - 33 && freshAt( x, z ) > 242; // fresh water: the sea's reefs under it do not count ( gfx.js )
export function ground( x, z ) { const c = contY( x, z ), b = seabed( x, z ); return c > b || inland( x, z, c ) ? c : b; }
function seabed( x, z ) {
	const gx = x / V, gz = z / V, i = Math.floor( gx ), k = Math.floor( gz ), fx = gx - i, fz = gz - k, bi = mod( i - BI ), bk = mod( k - BK );
	if ( bi < BN - 1 && bk < BN - 1 ) { const T = VT[ isleFor( x, z ) ], o = bk * BN + bi; if ( T ) return ( T[ o ] * ( 1 - fx ) + T[ o + 1 ] * fx ) * ( 1 - fz ) + ( T[ o + BN ] * ( 1 - fx ) + T[ o + BN + 1 ] * fx ) * fz; }
	const a = mod( i ), b = mod( i + 1 ), c = mod( k ) * N, d = mod( k + 1 ) * N; return ( topY[ c + a ] * ( 1 - fx ) + topY[ c + b ] * fx ) * ( 1 - fz ) + ( topY[ d + a ] * ( 1 - fx ) + topY[ d + b ] * fx ) * fz;
}
// Trilinear density in world space; positive inside rock.
export function sample( x, y, z ) {
	const gx = x / V, gy = Math.max( 0, Math.min( NY - 1.001, ( y - Y0 ) / V ) ), gz = z / V;
	const i = Math.floor( gx ), j = Math.floor( gy ), k = Math.floor( gz ), fx = gx - i, fy = gy - j, fz = gz - k, bi = mod( i - BI ), bk = mod( k - BK );
	let F = den, m = 1, a = 0, b = 0, p = 0, q = 0, r = 0, s = 0;
	if ( bi < BN - 1 && bk < BN - 1 && VT.length ) { if ( live ) F = work; else { F = VD[ isleFor( x, z ) ]; m = 6 / 127; } a = bi; b = bi + 1; p = ( bk * NY + j ) * BN; q = p + BN; r = ( ( bk + 1 ) * NY + j ) * BN; s = r + BN; }
	else { a = mod( i ); b = mod( i + 1 ); const k0 = mod( k ) * NY, k1 = mod( k + 1 ) * NY; p = ( k0 + j ) * N; q = ( k0 + j + 1 ) * N; r = ( k1 + j ) * N; s = ( k1 + j + 1 ) * N; }
	const c0 = ( F[ p + a ] * ( 1 - fx ) + F[ p + b ] * fx ) * ( 1 - fy ) + ( F[ q + a ] * ( 1 - fx ) + F[ q + b ] * fx ) * fy;
	const c1 = ( F[ r + a ] * ( 1 - fx ) + F[ r + b ] * fx ) * ( 1 - fy ) + ( F[ s + a ] * ( 1 - fx ) + F[ s + b ] * fx ) * fy;
	const d = ( c0 * ( 1 - fz ) + c1 * fz ) * m; if ( live || forced >= 0 || y > 125 ) return d; const c = contY( x, z ); return c < - 50 ? d : inland( x, z, c ) ? Math.max( - 6, Math.min( 6, ( c - y ) * .75 ) ) : Math.max( d, Math.min( 6, ( c - y ) * .75 ) );
}
// Rock in any of the islands: fish keep clear of all of them, so none is caught inside when the tile changes.
export const blocked = ( x, y, z ) => { const i = mod( Math.round( x / V ) - BI ), k = mod( Math.round( z / V ) - BK ), j = Math.max( 0, Math.min( NY - 1, Math.round( ( y - Y0 ) / V ) ) ); return i < BN && k < BN ? union[ ( k * NY + j ) * BN + i ] / 255 * 12 - 6 : sample( x, y, z ); };
// A column of the density field: its array, where it starts and the step from one height to the next.
let colF = null, colO = 0, colS = 0; const column1 = ( i, k ) => { const a = mod( i - BI ), c = mod( k - BK ); if ( live && a < BN && c < BN ) { colF = work; colO = c * NY * BN + a; colS = BN; } else { colF = den; colO = mod( k ) * NY * N + mod( i ); colS = N; } };
const cell = ( i, j, k ) => { const a = mod( i - BI ), c = mod( k - BK ); return live && a < BN && c < BN ? work[ ( c * NY + j ) * BN + a ] : den[ ( mod( k ) * NY + j ) * N + mod( i ) ]; };
// For every cell of the block at hand: 0 no corner in rock, 1 some, 2 all. Most questions "is this point in rock?" are settled by it.
let full = null, fullW = 0, fullX = 0, fullZ = 0;
const chart = ( F, w, x, z ) => { if ( ! full || full.length < w * NY * w ) full = new Uint8Array( w * NY * w ); fullW = w; fullX = x; fullZ = z; const n = w * NY;
	for ( let k = 0; k < w - 1; k ++ ) for ( let j = 0; j < NY - 1; j ++ ) { const o = ( k * NY + j ) * w; let a = ( F[ o ] > 0 ? 1 : 0 ) + ( F[ o + w ] > 0 ? 1 : 0 ) + ( F[ o + n ] > 0 ? 1 : 0 ) + ( F[ o + n + w ] > 0 ? 1 : 0 ); for ( let i = 0; i < w - 1; i ++ ) { const q = o + i + 1, b = ( F[ q ] > 0 ? 1 : 0 ) + ( F[ q + w ] > 0 ? 1 : 0 ) + ( F[ q + n ] > 0 ? 1 : 0 ) + ( F[ q + n + w ] > 0 ? 1 : 0 ), c = a + b; full[ o + i ] = c === 0 ? 0 : c === 8 ? 2 : 1; a = b; } } };
const inRock = ( x, y, z ) => { const i = Math.floor( x / V ) - fullX, k = Math.floor( z / V ) - fullZ; if ( i >= 0 && k >= 0 && i < fullW - 1 && k < fullW - 1 ) { const g = ( y - Y0 ) / V, j = g <= 0 ? 0 : g >= NY - 1.001 ? NY - 2 : Math.floor( g ), f = full[ ( k * NY + j ) * fullW + i ]; if ( f !== 1 && ( live || x > 40 ) ) return f === 2; } return sample( x, y, z ) > 0; };
// Surface nets, cut into chunks so each one can be placed at its nearest copy to the camera.
let B9 = new Float32Array( 9 * 150000 ), I3 = new Uint32Array( 3 * 250000 ); const more = a => { const b = new a.constructor( a.length * 2 ); b.set( a ); return b; };
export const tidy = () => { B9 = I3 = full = null; }; // once the world is built
export function buildTerrain( isle = - 1 ) {
	const C = 16, W = C + 2; let nv = 0, ni = 0;
	const map = new Int32Array( W * W * NY ), e = .7, dirs = new Float64Array( 48 );
	for ( let i = 0; i < 16; i ++ ) { const y = 1 - ( i + .5 ) / 8, r = Math.sqrt( 1 - y * y ), a = i * 2.39996; dirs[ i * 3 ] = Math.cos( a ) * r; dirs[ i * 3 + 1 ] = y; dirs[ i * 3 + 2 ] = Math.sin( a ) * r; }
	if ( isle < 0 ) chart( den, N, 0, 0 ); else chart( work, BN, BI, BK );
	const cor = new Float64Array( 8 );
	const [ x0, z0, nc ] = isle < 0 ? [ 0, 0, N ] : [ BI, BK, BN ], TT = isle < 0 ? null : VT[ isle ];
	for ( let cz = z0; cz < z0 + nc; cz += C ) for ( let cx = x0; cx < x0 + nc; cx += C ) {
		if ( isle < 0 && mod( cx - BI ) < BN && mod( cz - BK ) < BN ) continue; map.fill( - 1 );
		let mx = ( cx + C / 2 ) * V, mz = ( cz + C / 2 ) * V, top = 0;
		for ( let k = - 1; k <= C + 1; k ++ ) for ( let i = - 1; i <= C + 1; i ++ ) { const p = mod( cx + i - BI ), q = mod( cz + k - BK ); top = Math.max( top, ( TT && p < BN && q < BN ? TT[ q * BN + p ] : topY[ mod( cz + k ) * N + mod( cx + i ) ] ) - Y0 ); } top = Math.min( NY - 1, Math.ceil( top / V ) + 2 );
		if ( isle >= 0 ) { mx = ISLE[ 0 ]; mz = ISLE[ 1 ]; } // an island moves as one piece
		for ( let k = - 1; k <= C; k ++ ) for ( let i = - 1; i <= C; i ++ ) { column1( cx + i, cz + k ); const F0 = colF, O0 = colO, S0 = colS; column1( cx + i + 1, cz + k ); const F1 = colF, O1 = colO, S1 = colS; column1( cx + i, cz + k + 1 ); const F2 = colF, O2 = colO, S2 = colS; column1( cx + i + 1, cz + k + 1 ); const F3 = colF, O3 = colO, S3 = colS; let low = ( F0[ O0 ] > 0 ? 1 : 0 ) | ( F1[ O1 ] > 0 ? 2 : 0 ) | ( F2[ O2 ] > 0 ? 16 : 0 ) | ( F3[ O3 ] > 0 ? 32 : 0 ); for ( let j = 0; j < top; j ++ ) {
			const J = j + 1, high = ( F0[ O0 + J * S0 ] > 0 ? 1 : 0 ) | ( F1[ O1 + J * S1 ] > 0 ? 2 : 0 ) | ( F2[ O2 + J * S2 ] > 0 ? 16 : 0 ) | ( F3[ O3 + J * S3 ] > 0 ? 32 : 0 ), m = low | high << 2; low = high;
			if ( m === 0 || m === 255 ) continue;
			cor[ 0 ] = F0[ O0 + j * S0 ]; cor[ 1 ] = F1[ O1 + j * S1 ]; cor[ 2 ] = F0[ O0 + J * S0 ]; cor[ 3 ] = F1[ O1 + J * S1 ]; cor[ 4 ] = F2[ O2 + j * S2 ]; cor[ 5 ] = F3[ O3 + j * S3 ]; cor[ 6 ] = F2[ O2 + J * S2 ]; cor[ 7 ] = F3[ O3 + J * S3 ];
			let sx = 0, sy = 0, sz = 0, n = 0;
			for ( let a = 0; a < 8; a ++ ) for ( let b = 0; b < 3; b ++ ) { const o = a | ( 1 << b ); if ( o === a || ( ( m >> a ) & 1 ) === ( ( m >> o ) & 1 ) ) continue; const t = cor[ a ] / ( cor[ a ] - cor[ o ] ); sx += ( a & 1 ) + ( b === 0 ? t : 0 ); sy += ( ( a >> 1 ) & 1 ) + ( b === 1 ? t : 0 ); sz += ( a >> 2 ) + ( b === 2 ? t : 0 ); n ++; }
			const x = ( cx + i + sx / n ) * V, y = Y0 + ( j + sy / n ) * V, z = ( cz + k + sz / n ) * V;
			let gx = sample( x - e, y, z ) - sample( x + e, y, z ), gy = sample( x, y - e, z ) - sample( x, y + e, z ), gz = sample( x, y, z - e ) - sample( x, y, z + e );
			const l = Math.hypot( gx, gy, gz ) || 1; gx /= l; gy /= l; gz /= l;
			let occ = 0, tot = 0;
			for ( let q = 0; q < 48; q += 3 ) { const dx = dirs[ q ], dy = dirs[ q + 1 ], dz = dirs[ q + 2 ], c = dx * gx + dy * gy + dz * gz; if ( c < .1 ) continue; const w = c * ( .6 + .4 * Math.max( 0, dy ) ); tot += w * 2; if ( inRock( x + dx * 1.3, y + dy * 1.3, z + dz * 1.3 ) ) occ += w; if ( inRock( x + dx * 3.6, y + dy * 3.6, z + dz * 3.6 ) ) occ += w; }
			map[ ( ( k + 1 ) * W + i + 1 ) * NY + j ] = nv; if ( nv * 9 + 9 > B9.length ) B9 = more( B9 );
			const o = nv ++ * 9; B9[ o ] = x; B9[ o + 1 ] = y; B9[ o + 2 ] = z; B9[ o + 3 ] = gx; B9[ o + 4 ] = gy; B9[ o + 5 ] = gz; B9[ o + 6 ] = mx; B9[ o + 7 ] = mz; B9[ o + 8 ] = 1 - occ / tot;
		} }
		const at = ( i, j, k ) => map[ ( ( k + 1 ) * W + i + 1 ) * NY + j ];
		const quad = ( a, b, c, d, f ) => { if ( a < 0 || b < 0 || c < 0 || d < 0 ) return; if ( ni + 6 > I3.length ) I3 = more( I3 ); const o = ni; ni += 6; I3[ o ] = I3[ o + 3 ] = a; if ( f ) { I3[ o + 1 ] = b; I3[ o + 2 ] = I3[ o + 4 ] = c; I3[ o + 5 ] = d; } else { I3[ o + 1 ] = I3[ o + 5 ] = c; I3[ o + 2 ] = b; I3[ o + 4 ] = d; } };
		for ( let k = 0; k < C; k ++ ) for ( let i = 0; i < C; i ++ ) { column1( cx + i, cz + k ); const F0 = colF, O0 = colO, S0 = colS; column1( cx + i + 1, cz + k ); const F1 = colF, O1 = colO, S1 = colS; column1( cx + i, cz + k + 1 ); const F2 = colF, O2 = colO, S2 = colS; for ( let j = 1; j < top; j ++ ) {
			const s = F0[ O0 + j * S0 ] > 0;
			if ( s !== F1[ O1 + j * S1 ] > 0 ) quad( at( i, j - 1, k - 1 ), at( i, j, k - 1 ), at( i, j, k ), at( i, j - 1, k ), s );
			if ( s !== F0[ O0 + ( j + 1 ) * S0 ] > 0 ) quad( at( i - 1, j, k - 1 ), at( i - 1, j, k ), at( i, j, k ), at( i, j, k - 1 ), s );
			if ( s !== F2[ O2 + j * S2 ] > 0 ) quad( at( i - 1, j - 1, k ), at( i, j - 1, k ), at( i, j, k ), at( i - 1, j, k ), s );
		} }
	}
	const pos = new Float32Array( nv * 3 ), nor = new Float32Array( nv * 3 ), ctr = new Float32Array( nv * 2 ), ao = new Float32Array( nv ); for ( let i = 0, o = 0; i < nv; i ++, o += 9 ) { const p = i * 3; pos[ p ] = B9[ o ]; pos[ p + 1 ] = B9[ o + 1 ]; pos[ p + 2 ] = B9[ o + 2 ]; nor[ p ] = B9[ o + 3 ]; nor[ p + 1 ] = B9[ o + 4 ]; nor[ p + 2 ] = B9[ o + 5 ]; ctr[ i * 2 ] = B9[ o + 6 ]; ctr[ i * 2 + 1 ] = B9[ o + 7 ]; ao[ i ] = B9[ o + 8 ]; }
	return { pos, nor, ctr, ao, idx: I3.slice( 0, ni ) };
}
// Sun shadow: for each sun ray, the height of the highest thing that blocks it. Everything below is in shade.
// One map for the repeating seabed, and a smaller one per island laid over it.
export const SM = 768, SN = 560, SU = 384, SV = - 252;
const kx = SUN[ 0 ] / SUN[ 1 ], kz = SUN[ 2 ] / SUN[ 1 ], sc = SM / L, ms = a => { a = ( a | 0 ) % SM; return a < 0 ? a + SM : a; };
const disc = ( x, y, z, r, f ) => { const u = ( x - kx * slant( y ) ) * sc, v = ( z - kz * slant( y ) ) * sc, q = r * sc; for ( let b = Math.floor( v - q ); b <= v + q; b ++ ) for ( let a = Math.floor( u - q ); a <= u + q; a ++ ) if ( Math.hypot( a + .5 - u, b + .5 - v ) <= q + .7 ) f( a, b, y ); };
const edge = ( get, put, i0, k0, n, skip ) => { for ( let k = k0; k < k0 + n; k ++ ) for ( let i = i0; i < i0 + n; i ++ ) { if ( skip && skip( i, k ) ) continue; for ( let j = NY - 2; j > 0; j -- ) { const a = get( i, j, k ); if ( a > 0 && ( get( i, j + 1, k ) <= 0 || get( i + 1, j, k ) <= 0 || get( i - 1, j, k ) <= 0 || get( i, j, k + 1 ) <= 0 || get( i, j, k - 1 ) <= 0 ) ) { const b = get( i, j + 1, k ); put( i * V, Y0 + ( j + ( b <= 0 ? a / ( a - b ) : .5 ) ) * V, k * V, V * .62 ); } } } };
export function buildShadow() {
	const h = new Float32Array( SM * SM ).fill( - 60 ), set = ( a, b, y ) => { const t = ms( b ) * SM + ms( a ); if ( h[ t ] < y ) h[ t ] = y; }, put = ( x, y, z, r ) => disc( x, y, z, r, set );
	edge( ( i, j, k ) => den[ id( i, j, k ) ], put, 0, 0, N, ( i, k ) => mod( i - BI ) < BN && mod( k - BK ) < BN );
	return { h, put };
}
export function isleShadow( base, k ) {
	const h = new Float32Array( SN * SN ), D = VD[ k ], set = ( a, b, y ) => { a -= SU; b -= SV; if ( a < 0 || b < 0 || a >= SN || b >= SN ) return; const t = b * SN + a; if ( h[ t ] < y ) h[ t ] = y; }, put = ( x, y, z, r ) => disc( x, y, z, r, set );
	for ( let b = 0; b < SN; b ++ ) for ( let a = 0; a < SN; a ++ ) h[ b * SN + a ] = base[ ms( b + SV ) * SM + ms( a + SU ) ];
	edge( ( i, j, c ) => D[ ( ( c - BK ) * NY + j ) * BN + i - BI ], put, BI + 1, BK + 1, BN - 2 ); return { h, put };
}

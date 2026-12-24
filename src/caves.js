// Caves behind the waterfalls. A stream drops through a hole in the roof into its pool; under an arch the water finds its way out to the river.
// Everything is measured in the cave's own frame: x into the hill, y across, in metres from the middle of the pool. gfx.js holds the same outline ( caveLight ).
import { rng, pnoise, smooth, lerp, hypot } from './rng.js';
import { fern } from './plants.js';
const { min, max, abs, sin, cos, floor, ceil, PI } = Math, TAU = PI * 2, n2 = ( x, y, f, s ) => pnoise( x * f + 300, s, y * f + 300, 4096 ), n3 = ( x, y, z, f ) => pnoise( x * f + 900, y * f + 40, z * f + 900, 4096 );

/** f: a waterfall: place u, v, radius r of its pool, way a into the hill. crown: height of the vault; top: of the ground above it. */
export const caveOf = f => { const R = f.r, crown = .9 + .82 * R; return { u: f.u, v: f.v, a: f.a, R, crown, top: crown + 1.5 + .06 * R, x0: - 1.25 * R, x1: .12 * R }; };
export const into = ( K, u, v ) => [ ( u - K.u ) * K.a[ 0 ] + ( v - K.v ) * K.a[ 1 ], ( v - K.v ) * K.a[ 0 ] - ( u - K.u ) * K.a[ 1 ] ], outOf = ( K, x, y ) => [ K.u + x * K.a[ 0 ] - y * K.a[ 1 ], K.v + x * K.a[ 1 ] + y * K.a[ 0 ] ];
/** Half the breadth of the floor: narrow at the mouth, with a ledge to stand on beside the pool. */
export const half = ( K, x ) => lerp( .62 * K.R + 1.3, K.R + 2.4, smooth( - 1.25 * K.R, - .35 * K.R, x ) );
export const hole = ( K, y ) => K.x1 + .50 * K.R * min( 1.3, ( y / ( K.R + 2.4 ) ) ** 2 ); // where the roof ends and the sky begins
export const over = ( K, x, y ) => K.top + .55 * n2( K.u + x, K.v + y, .16, 3 ) + .22 * n2( K.u + x, K.v + y, .5, 9 ) + 1.1 * smooth( half( K, x ) - 1, half( K, x ) + 5, abs( y ) );
export const vault = ( K, x, y ) => { const q = min( 1, abs( y ) / ( half( K, x ) + .7 ) ); return ( K.crown * lerp( .80, 1, smooth( K.x0, - .3 * K.R, x ) ) + .45 * n2( K.u + x, K.v + y, .20, 21 ) ) * ( 1 - q ** 2.4 ) ** .5; };
/** The roof over a place: [ underside, top ], or null under the open sky. */
export const roofAt = ( K, u, v ) => { const [ x, y ] = into( K, u, v ); return x < K.x0 - .5 || x > hole( K, y ) + .4 || abs( y ) > half( K, x ) + .6 ? null : [ vault( K, x, y ), over( K, x, y ) ]; };

// ---- The roof as a mesh: once round the slab for every line that runs along the cave.
const EMERALD = [ [ .006, .030, .012 ], [ .040, .135, .045 ] ], TEAL = [ [ .010, .040, .036 ], [ .070, .150, .120 ] ], COPPER = [ [ .060, .016, .006 ], [ .230, .070, .020 ] ];
export const roof = ( K, seed ) => K.roof ??= build( K, seed );
function build( K, seed ) { // p, n: place and normal, y up; c: colour and what it is ( 0 rock, 1 leaf, .5 dripstone ); a: how far it sways, shade
	const R = rng( 7100 + seed ), P = [], N = [], C = [], A = [], I = [], W = K.R + 4.6, nq = ceil( 2 * W / .34 ), nU = ceil( ( K.x1 - K.x0 + .5 * K.R ) / .34 ), nE = 7, nL = 2 * nU + 2 * nE, at = [];
	const shape = ( q, l, o ) => { const e = q * W, xa = K.x0 - .09 * K.R * ( 1 - q * q ) + .7 * n2( e, seed * 9, .33, 5 ) + 3.4 * smooth( .70, 1, abs( q ) ) /* its ends go into the hill */, xb = hole( K, e ) + .8 * n2( e, seed * 9 + 40, .30, 7 ), place = x => q * ( half( K, x ) + 2.2 ); let x, y, z;
		const slab = x => { const y = place( x ), b = abs( y ) > half( K, x ) ? - .4 : vault( K, x, y ), t = over( K, x, y ) - .35 * smooth( half( K, x ) + 1.1, half( K, x ) + 2.2, abs( y ) ); return [ y, b, t ]; }; // at the sides it dips into the hill
		if ( l < nU ) { x = lerp( xb, xa, l / nU ); [ y, z ] = slab( x ); } else if ( l < nU + nE ) { const w = ( l - nU ) / nE * PI - PI / 2, s = slab( xa ), h = ( s[ 2 ] - s[ 1 ] ) / 2; x = xa - min( 1.2, .4 * h ) * cos( w ); y = s[ 0 ]; z = s[ 1 ] + h + h * sin( w ); }
		else if ( l < 2 * nU + nE ) { x = lerp( xa, xb, ( l - nU - nE ) / nU ); const s = slab( x ); y = s[ 0 ]; z = s[ 2 ]; } else { const w = PI / 2 - ( l - 2 * nU - nE ) / nE * PI, s = slab( xb ), h = ( s[ 2 ] - s[ 1 ] ) / 2; x = xb + min( 1.0, .35 * h ) * cos( w ); y = s[ 0 ]; z = s[ 1 ] + h + h * sin( w ); }
		o[ 0 ] = K.u + x * K.a[ 0 ] - y * K.a[ 1 ]; o[ 1 ] = z; o[ 2 ] = K.v + x * K.a[ 1 ] + y * K.a[ 0 ]; };
	const B = new Float32Array( ( nq + 1 ) * nL * 3 ), D = new Float32Array( B.length ), o = [ 0, 0, 0 ], id = ( k, l ) => ( k * nL + ( l + nL ) % nL ) * 3;
	for ( let k = 0; k <= nq; k ++ ) for ( let l = 0; l < nL; l ++ ) { shape( k / nq * 2 - 1, l, o ); B.set( o, id( k, l ) ); }
	const normals = ( S, T ) => { for ( let k = 0; k <= nq; k ++ ) for ( let l = 0; l < nL; l ++ ) { const a = id( max( 0, k - 1 ), l ), b = id( min( nq, k + 1 ), l ), c = id( k, l - 1 ), d = id( k, l + 1 ), ux = S[ b ] - S[ a ], uy = S[ b + 1 ] - S[ a + 1 ], uz = S[ b + 2 ] - S[ a + 2 ], vx = S[ d ] - S[ c ], vy = S[ d + 1 ] - S[ c + 1 ], vz = S[ d + 2 ] - S[ c + 2 ]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const h = hypot( x, y, z ) || 1, q = id( k, l ); T[ q ] = x / h; T[ q + 1 ] = y / h; T[ q + 2 ] = z / h; } };
	normals( B, D ); { const q = id( nq >> 1, nU >> 1 ); if ( D[ q + 1 ] > 0 ) for ( let i = 0; i < D.length; i ++ ) D[ i ] *= - 1; } // outwards: down on the underside
	const E = B.slice(); for ( let q = 0; q < B.length; q += 3 ) { const x = B[ q ], y = B[ q + 1 ], z = B[ q + 2 ], ny = D[ q + 1 ], face = 1 - ny * ny, b = ( y + .35 * x * .825 + .35 * z * .565 ) / .62 + .5 * n3( x, y, z, .3 ), i = floor( b ), f = b - i, h = i => { const t = sin( i * 12.9898 ) * 43758.5453; return t - floor( t ); }, bed = lerp( h( i ), h( i + 1 ), smooth( .72, 1, f ) ) - .5; // beds of unlike hardness stand out by turns
		const d = ( .62 * n3( x, y, z, .34 ) + .30 * n3( x, y, z, .9 ) + .13 * n3( x, y, z, 2.1 ) ) * ( ny > .7 ? .35 : 1 ) + .62 * bed * face; E[ q ] += D[ q ] * d; E[ q + 1 ] += D[ q + 1 ] * d * .8; E[ q + 2 ] += D[ q + 2 ] * d; }
	const flip = ( () => { const T = new Float32Array( B.length ); normals( E, T ); const q = id( nq >> 1, nU >> 1 ), s = T[ q + 1 ] > 0 ? - 1 : 1; for ( let i = 0; i < T.length; i ++ ) D[ i ] = T[ i ] * s; return s < 0; } )();
	for ( let q = 0; q < E.length; q += 3 ) { P.push( E[ q ], E[ q + 1 ], E[ q + 2 ] ); N.push( D[ q ], D[ q + 1 ], D[ q + 2 ] ); C.push( 0, 0, 0, 0 ); A.push( 0, 1 ); }
	for ( let k = 0; k < nq; k ++ ) for ( let l = 0; l < nL; l ++ ) { const a = id( k, l ) / 3, b = id( k + 1, l ) / 3, c = id( k, l + 1 ) / 3, d = id( k + 1, l + 1 ) / 3; flip ? I.push( a, c, b, b, c, d ) : I.push( a, b, c, b, d, c ); }
	const caster = P.length / 3;

	// Dripstone hangs in rows where water comes through the cracks.
	for ( let n = 0, t = 0; n < 12 + 5 * K.R && t < 3000; t ++ ) { const x = lerp( K.x0 + .5, K.x1 - .2, R() ), y = ( R() * 2 - 1 ) * half( K, x ) * .86; if ( abs( n2( x * .8 + y * .5, y, .42, 31 + seed ) ) > .07 + .1 * R() ) continue; n ++; const L = min( .34 * vault( K, x, y ), .16 + 1.5 * R() ** 2.4 ), r = .035 + .075 * L + .03 * R(), M = 6, S = 7, z = vault( K, x, y ) + .45, b = P.length / 3, [ u, v ] = outOf( K, x, y ), w = R() * TAU;
		for ( let i = 0; i <= M; i ++ ) { const f = i / M, g = r * ( ( 1 - f ) ** .8 + .12 ) * ( 1 + .18 * sin( f * 17 + w ) ) * ( f < .2 ? 1.5 : 1 ) * ( i === M ? .1 : 1 ); for ( let j = 0; j < S; j ++ ) { const e = j / S * TAU + w; P.push( u + cos( e ) * g, z - .45 * min( 1, f * 6 ) - L * f, v + sin( e ) * g ); N.push( cos( e ) * .96, - .28, sin( e ) * .96 ); const s = .75 + .4 * R(); C.push( .30 * s, .262 * s, .205 * s, .5 ); A.push( 0, .55 + .45 * f ); if ( i < M ) { const o0 = b + i * S + j, o1 = b + i * S + ( j + 1 ) % S; I.push( o0, o1, o0 + S, o1, o1 + S, o0 + S ); } } } }

	// Growth that hangs over the brow and round the hole: thin stems with leaves by turns.
	const tint = ( [ a, b ], t ) => [ 0, 1, 2 ].map( i => lerp( a[ i ], b[ i ], t ) );
	for ( let n = 0; n < 60 + 16 * K.R; n ++ ) { const rim = R() < .45, q = ( R() * 2 - 1 ) * .80, e = q * W; if ( n2( e, rim ? 50 + seed : seed, .45, 13 ) < - .12 ) continue; const l = rim ? 2 * nU + nE + 2 + R.int( 3 ) : nU + 2 + R.int( nE - 3 ), k = Math.round( ( q + 1 ) / 2 * nq ), s = id( k, l ), u = E[ s ] + D[ s ] * .03, z = E[ s + 1 ], v = E[ s + 2 ] + D[ s + 2 ] * .03, len = min( .30 * K.crown, .35 + 2.3 * R() ** 1.7 ), pal = R() < .62 ? EMERALD : R() < .6 ? TEAL : COPPER, m = ceil( len / .075 ), w = R() * TAU, dx = D[ s ], dz = D[ s + 2 ];
		for ( let i = 0; i < m; i ++ ) { const f = i / m, bow = .16 * ( 1 - Math.exp( - f * len * 4 ) ), g = ( .050 + .034 * R() ) * ( 1.15 - .6 * f ), e = w + i * 2.4 + R() * .6, cx = u + dx * bow, cz = v + dz * bow, y = z - f * len, tx = cos( e ), tz = sin( e ), b = P.length / 3, c = tint( pal, .25 + .75 * R() ), sway = f * len; P.push( cx, y, cz, cx + tx * g - tz * g * .5, y - g * .5, cz + tz * g + tx * g * .5, cx + tx * g + tz * g * .5, y - g * .8, cz + tz * g - tx * g * .5, cx + tx * g * 1.9, y - g * 1.5, cz + tz * g * 1.9 ); for ( let j = 0; j < 4; j ++ ) { N.push( tx * .5, .82, tz * .5 ); C.push( ...c.map( x => x * ( j === 0 ? .7 : 1 ) ), 1 ); A.push( sway, .55 + .45 * f ); } I.push( b, b + 1, b + 2, b + 1, b + 3, b + 2 ); } }

	// Ferns stand on the roof and look over its edges.
	const models = [ 0, 1, 2 ].map( i => fern( 1, 40 + i + seed * 3 ) ); for ( let n = 0; n < 22 + 6 * K.R; n ++ ) { const q = ( R() * 2 - 1 ) * .74, edge = R() < .6, t = edge ? R() < .5 ? .06 + .1 * R() : .97 - .1 * R() : R(), l = nU + nE + Math.round( t * ( nU - 1 ) ), k = Math.round( ( q + 1 ) / 2 * nq ), s = id( k, l ), m = models[ n % 3 ], g = .40 + .75 * R() ** 1.6, w = R() * TAU, c0 = cos( w ) * g, s0 = sin( w ) * g, b = P.length / 3, pal = R() < .55 ? EMERALD : R() < .5 ? COPPER : TEAL; if ( D[ s + 1 ] < .5 ) continue;
		for ( let i = 0; i < m.p.length / 3; i ++ ) { const x = m.p[ i * 3 ], y = m.p[ i * 3 + 1 ], z = m.p[ i * 3 + 2 ], nx = m.n[ i * 3 ], nz = m.n[ i * 3 + 2 ]; P.push( E[ s ] + x * c0 + z * s0, E[ s + 1 ] - .05 + y * g, E[ s + 2 ] - x * s0 + z * c0 ); N.push( ( nx * c0 + nz * s0 ) / g, m.n[ i * 3 + 1 ], ( nz * c0 - nx * s0 ) / g ); C.push( ...tint( pal, min( 1, .12 + 5 * m.c[ i * 4 + 1 ] ) ), 1 ); A.push( .55 * hypot( x, z ) * g, .45 + .55 * min( 1, hypot( x, z ) * 2 ) ); } for ( const i of m.i ) I.push( b + i ); }
	return { p: new Float32Array( P ), n: new Float32Array( N ), c: new Float32Array( C ), a: new Float32Array( A ), i: new Uint32Array( I ), caster };
}

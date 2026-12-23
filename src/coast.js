// The rocky stretches of the continent's shore. Rock lies crowded where a cliff breaks up, giants first, and thins out to small stones on either side.
// Each stretch has a bench cut by the waves: a washboard of hard and soft beds, a floor of basalt columns, or folded rock bored through by potholes.
import { rng, pnoise, smooth, lerp, hypot } from './rng.js';
import { cell, hash } from './rocks.js';
import { CC, SITES, DIP, bed, contY, inland, freshAt, wetAt } from './continent.js';
const { sin, cos, max, min, abs, floor, round, exp, pow, PI } = Math, TAU = PI * 2, n2 = ( x, z, f, k ) => pnoise( x * f + 700, k * 3.7 + .5, z * f + 700, 4096 );
export const SPAN = 42, EDGE = 27; // half length of a bench, and how far it reaches out

// The bench without its relief: a little above high water at the foot of the cliff, awash at its brink, then a drop.
function level( S, u, v, s = inland( u, v ) ) {
	const d = hypot( u - S.u, v - S.v ) + 6 * n2( u, v, .06, 11 ), brink = - s + 2.6 * n2( u, v, .13, 12 ) + 1.2 * n2( u, v, .5, 13 );
	return ( s > 0 ? .52 + .018 * min( s, 12 ) : lerp( .52, .10, min( 1, - s / EDGE ) ) ) - 4.6 * smooth( EDGE - .8, EDGE + 3, brink ) - 1.7 * smooth( SPAN - 9, SPAN, d );
}
// Round hollows bored by stones that the surf turns: 0 none … 1 the floor of a pothole.
function pits( x, z, c, p, r0, r1, k ) {
	const i0 = floor( x / c ), j0 = floor( z / c ); let best = 0, deep = 0;
	for ( let j = j0 - 1; j <= j0 + 1; j ++ ) for ( let i = i0 - 1; i <= i0 + 1; i ++ ) { const h = hash( i * 7.13 + j * 3.71 + k ); if ( h > p ) continue; const g = hash( i * 2.9 + j * 11.3 + k + 5 ), r = r0 + ( r1 - r0 ) * g * g, dx = x - ( i + .25 + .5 * hash( i * 5.3 + j + k ) ) * c, dz = ( z - ( j + .25 + .5 * hash( j * 4.7 + i + k ) ) * c ) * ( 1 + .6 * h / p ), f = smooth( r, r * .70, hypot( dx, dz ) ); if ( f > best ) { best = f; deep = min( .55, r * .95 ); } }
	PIT[ 0 ] = best * deep; return best;
}
const PIT = [ 0 ], mix3 = ( o, a, b, t ) => { o[ 0 ] = a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t; o[ 1 ] = a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t; o[ 2 ] = a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * t; };
const SANDY = [ [ .170, .138, .094 ], [ .315, .258, .172 ] ], MUDDY = [ [ .036, .038, .042 ], [ .074, .074, .072 ] ], SLATE = [ [ .088, .104, .122 ], [ .098, .122, .100 ] ];
// Beds of sandstone stand up as ridges, the mudstone between them is washed out: cuts across, broken blocks. Returns the height, fills o with the colour and the shade.
function washboard( u, v, o ) {
	const bend = 1.1 * n2( u, v, .035, 21 ) + .16 * n2( u, v, .17, 22 ) + .05 * n2( u, v, 1.1, 26 ), t0 = ( bed( u, 0, v ) + .42 * bend ) / .41 + 900, t = t0 + .36 * sin( t0 * 1.13 ) + .24 * sin( t0 * .37 + 1.7 ), i = floor( t ), f = t - i, hard = hash( i * 1.31 ), w = .44 + .26 * hash( i * 3.7 );
	const along = u * DIP[ 1 ] - v * DIP[ 0 ], step = ( 1.7 + 4.2 * hash( i * 5.1 ) ) * .507, a = along / step + hash( i * 9.3 ) * 7 + .06 * n2( u, v, .9, 23 ), j = floor( a ), e = min( a - j, j + 1 - a ) * step / .507, gone = hash( i * 17.3 + j * 5.77 ) < .12 ? .22 : 1;
	const bare = smooth( 0, .07, f ) * smooth( w + .09, w - .01, f ), top = ( .20 + .27 * hard ) * ( 1 - .34 * f / w ) * ( 1 + .30 * n2( u, v, 1.3, 24 ) + .22 * n2( u, v, .3, 27 ) ) * gone, joint = smooth( .02, .10, e ), h = bare * top * ( .25 + .75 * joint ) - ( 1 - bare ) * ( .11 + .08 * hash( i * 2.3 ) + .05 * n2( u, v, 1.1, 25 ) );
	mix3( o, MUDDY[ 0 ], MUDDY[ 1 ], hash( i * 4.4 ) ); const k = bare * ( .35 + .65 * gone ); if ( k > 0 ) { const q = .3 + .7 * hash( i * 8.7 ); for ( let c = 0; c < 3; c ++ ) o[ c ] += ( SANDY[ 0 ][ c ] + ( SANDY[ 1 ][ c ] - SANDY[ 0 ][ c ] ) * q - o[ c ] ) * k; }
	const p = pits( u, v, 5.2, .30, .22, .62, 3 ); o[ 3 ] = ( .52 + .48 * smooth( - .13, .10, h ) ) * ( .72 + .28 * joint ) * ( 1 - .45 * p ); return h - PIT[ 0 ] * .8;
}
// Rock folded at depth and polished by the surf, with potholes of all sizes.
function folded( u, v, o ) {
	const t = ( bed( u, 0, v ) * 1.5 + .9 * n2( u, v, .06, 31 ) + .42 * sin( u * .55 + v * .3 ) + .30 * sin( v * .9 - u * .35 ) ) * 2.3, r = pow( abs( sin( t ) ), .7 ), h = .24 * ( r - .55 ) + .20 * n2( u, v, .30, 32 ) + .10 * n2( u, v, .95, 33 ), p = pits( u, v, 2.7, .50, .20, 1.05, 9 );
	mix3( o, SLATE[ 0 ], SLATE[ 1 ], smooth( - .25, .25, n2( u, v, .33, 34 ) + .16 * sin( t * .6 ) ) ); const k = .56 + .32 * r; o[ 0 ] *= k; o[ 1 ] *= k; o[ 2 ] *= k; o[ 3 ] = ( .60 + .40 * r ) * ( 1 - .55 * p ); return h - PIT[ 0 ];
}
// A bench as a sheet of cells a by b metres, only where it shows above the ground and is not deep in the sea.
function sheet( S, a, b, relief, type ) {
	const c = cos( S.yaw ), s = sin( S.yaw ), R = SPAN + 4, nx = round( 2 * R / a ), nz = round( 2 * R / b ), W = nx + 1, N = W * ( nz + 1 ), Y = new Float32Array( N ).fill( - 99 ), K = new Float32Array( N * 4 ), use = new Int32Array( N ).fill( - 1 ), o = [ 0, 0, 0, 0 ], i = [];
	for ( let k = 0, q = 0; k <= nz; k ++ ) for ( let m = 0; m <= nx; m ++, q ++ ) { const X = - R + m * a, Z = - R + k * b; if ( X * X + Z * Z > R * R ) continue; const u = S.u + X * c + Z * s, v = S.v - X * s + Z * c, l = inland( u, v ); if ( l < - EDGE - 6 || l > 24 ) continue; const y = level( S, u, v, l ); Y[ q ] = y + relief( u, v, o ); for ( let e = 0; e < 4; e ++ ) K[ q * 4 + e ] = o[ e ]; if ( Y[ q ] < contY( CC[ 0 ] + u, CC[ 1 ] + v ) - .25 || Y[ q ] < - 3.6 ) use[ q ] = - 2; }
	for ( let k = 0; k < nz; k ++ ) for ( let m = 0; m < nx; m ++ ) { const q = k * W + m, A = [ q, q + 1, q + W, q + W + 1 ]; if ( A.some( e => Y[ e ] < - 90 ) || A.every( e => use[ e ] === - 2 ) ) continue; i.push( A[ 0 ], A[ 2 ], A[ 1 ], A[ 1 ], A[ 2 ], A[ 3 ] ); }
	const at = new Int32Array( N ).fill( - 1 ); let n = 0; for ( let t = 0; t < i.length; t ++ ) { const q = i[ t ]; if ( at[ q ] < 0 ) at[ q ] = n ++; }
	const M = { p: new Float32Array( n * 3 ), n: new Float32Array( n * 3 ), c: new Float32Array( n * 4 ), a: new Float32Array( n * 4 ), i: Uint32Array.from( i, q => at[ q ] ) };
	for ( let q = 0; q < N; q ++ ) { const e = at[ q ]; if ( e < 0 ) continue; const m = q % W, k = ( q - m ) / W, g = ( p, d ) => Y[ p ] < - 90 ? Y[ q ] : Y[ p ], nX = ( g( m ? q - 1 : q ) - g( m < nx ? q + 1 : q ) ) / ( 2 * a ), nZ = ( g( k ? q - W : q ) - g( k < nz ? q + W : q ) ) / ( 2 * b ), l = hypot( nX, 1, nZ );
		M.p.set( [ - R + m * a, Y[ q ], - R + k * b ], e * 3 ); M.n.set( [ nX / l, 1 / l, nZ / l ], e * 3 ); M.c.set( [ K[ q * 4 ], K[ q * 4 + 1 ], K[ q * 4 + 2 ], 0 ], e * 4 ); M.a.set( [ 0, K[ q * 4 + 3 ], 1, type ], e * 4 ); }
	return M;
}
// Lava that cooled slowly and shrank: columns of five to seven sides, packed without gaps. They step down into the sea and stand as a wall before the cliff.
function columns( S, size ) {
	const c = cos( S.yaw ), s = sin( S.yaw ), R = SPAN + 2, n = Math.ceil( R / size / .866 ), W = n * 2 + 1, top = new Float32Array( W * W ).fill( - 99 ), at = ( i, j ) => j < - n || i < - n || j > n || i > n ? - 99 : top[ ( j + n ) * W + i + n ], P = [], N = [], C = [], A = [], I = [], q = [ 0, 0 ];
	for ( let j = - n; j <= n; j ++ ) for ( let i = - n; i <= n; i ++ ) { cell.at( i, j, size, S.k0, q ); if ( hypot( q[ 0 ], q[ 1 ] ) > R ) continue; const u = S.u + q[ 0 ] * c + q[ 1 ] * s, v = S.v - q[ 0 ] * s + q[ 1 ] * c, l = inland( u, v ); if ( l < - EDGE - 5 || l > 30 ) continue; const x = CC[ 0 ] + u, z = CC[ 1 ] + v, e = size * .62, g = max( contY( x, z ), contY( x + e, z ), contY( x - e, z ), contY( x, z + e ), contY( x, z - e ) ), h = hash( i * 3.1 + j * 7.7 ), steep = max( abs( contY( x + 1.2, z ) - contY( x - 1.2, z ) ), abs( contY( x, z + 1.2 ) - contY( x, z - 1.2 ) ) ) / 2.4;
		let y = level( S, u, v, l ) - .22 + floor( ( .55 * n2( u, v, .075, 41 ) + .35 * n2( u, v, .22, 42 ) + .25 * h ) / .17 ) * .17 + .05 * hash( i + j * 5.9 ) + smooth( - 3, 9, l ) * max( 0, n2( u, v, .09, 43 ) + .12 ) * 4.2; if ( steep > .42 && l > - 3 ) y = max( y, g + .16 + .5 * h + .8 * max( 0, n2( u, v, .16, 44 ) ) ); if ( y < g - .1 || y < - 2.8 ) continue; top[ ( j + n ) * W + i + n ] = y; }
	const put = ( x, y, z, a, b, d, k, o ) => { P.push( x, y, z ); N.push( a, b, d ); C.push( k[ 0 ], k[ 1 ], k[ 2 ], 0 ); A.push( 0, o, 1, 1 ); return P.length / 3 - 1; };
	for ( let j = - n; j <= n; j ++ ) for ( let i = - n; i <= n; i ++ ) { const y = at( i, j ); if ( y < - 90 ) continue; cell.at( i, j, size, S.k0, q ); const x = q[ 0 ], z = q[ 1 ], G = cell.sides( i, j, size, S.k0 ), t = hash( i * 13.7 + j * 2.3 ), rust = hash( i * 5.1 + j * 9.7 ) < .2 ? .35 : .04, tone = [ lerp( .036, .105, t ), lerp( .034, .100, t ), lerp( .036, .098, t ) ], side = tone.map( ( v, e ) => lerp( v, [ .19, .058, .024 ][ e ], rust * .5 ) ), cap = tone.map( ( v, e ) => lerp( v * .7 + [ .045, .043, .040 ][ e ], [ .21, .070, .028 ][ e ], rust * .6 ) );
		let near = - 99; for ( const g of G ) near = max( near, at( g.i, g.j ) ); const low = smooth( 0, 1.2, near - y ), m = put( x, y + .03 * ( t - .3 ), z, 0, 1, 0, cap, 1 - .35 * low ), k0 = P.length / 3; for ( const g of G ) { const l = hypot( g.x, g.z ) || 1, o = at( g.i, g.j ) > y + .1 ? .55 : .92; put( x + g.x * .985, y - .02, z + g.z * .985, g.x / l * .42, .9, g.z / l * .42, cap, o * ( 1 - .3 * low ) ); }
		G.forEach( ( g, e ) => { const f = G[ ( e + 1 ) % G.length ]; I.push( m, k0 + ( e + 1 ) % G.length, k0 + e ); const o = at( f.i, f.j ), b = o < - 90 ? - 3.2 : o - .25; if ( b > y - .27 ) return; const nx = g.z - f.z, nz = f.x - g.x, l = hypot( nx, nz ) || 1, v = nx * ( g.x + f.x ) + nz * ( g.z + f.z ) < 0 ? - 1 : 1, T = max( 1, min( 5, round( ( y - b ) / 1.6 ) ) ); // the edge from corner e to corner e + 1 belongs to the neighbour named at e + 1
			for ( let h = 0; h < T; h ++ ) { const y0 = lerp( y - .02, b, h / T ), y1 = lerp( y - .02, b, ( h + 1 ) / T ), k = side.map( q => q * ( .75 + .5 * hash( i * 3 + j * 7 + h * 11 + e ) ) ), a0 = .95 - .45 * smooth( 0, 1, h / T ), a1 = .95 - .50 * smooth( 0, 1, ( h + 1 ) / T ), r0 = .985 + .010 * ( h & 1 ), w = put( x + g.x * r0, y0, z + g.z * r0, nx / l * v, .02, nz / l * v, k, a0 ); put( x + f.x * r0, y0, z + f.z * r0, nx / l * v, .02, nz / l * v, k, a0 ); put( x + g.x * r0, y1, z + g.z * r0, nx / l * v, .02, nz / l * v, k, a1 ); put( x + f.x * r0, y1, z + f.z * r0, nx / l * v, .02, nz / l * v, k, a1 ); I.push( w, w + 1, w + 2, w + 1, w + 3, w + 2 ); } } ); }
	return { p: new Float32Array( P ), n: new Float32Array( N ), c: new Float32Array( C ), a: new Float32Array( A ), i: new Uint32Array( I ) };
}
export function benches() {
	return SITES.map( S => { if ( S.kind === 1 ) return [ columns( S, .74 ), null, columns( S, 1.5 ) ]; const f = S.kind ? folded : washboard; return [ sheet( S, S.kind ? .20 : .26, S.kind ? .17 : .105, f, S.kind ), sheet( S, .55, .30, f, S.kind ), sheet( S, 1.6, .9, f, S.kind ) ]; } );
}
export const outline = S => sheet( S, 1.2, 1.2, () => 0, 0 ); // where the bench meets the sea, for the foam
export const onBench = ( x, z ) => { const u = x - CC[ 0 ], v = z - CC[ 1 ]; for ( const S of SITES ) if ( hypot( u - S.u, v - S.v ) < SPAN - 6 ) { const s = inland( u, v ); if ( s > - EDGE && s < 12 ) return S; } return null; };
export const benchTop = ( S, u, v ) => level( S, u, v ) - .05;

// Where everything lies. Stones wander from the place they broke off: dn/dt = D lap n, and the smaller the stone the greater D, so the crowd is thick at the cliff and thin and fine far from it.
export function layout() {
	const R = rng( 80 ), gauss = () => Math.sqrt( - 2 * Math.log( 1 - R() ) ) * cos( TAU * R() ), crags = [], odds = [], stones = [], P = [ 0, 0 ];
	// The point s metres inland on the ray that meets the shore a metres along from the middle of the stretch.
	const shore = ( S, a, s ) => { const w = Math.atan2( S.v, S.u ) + a / hypot( S.u, S.v ), c = cos( w ), n = sin( w ); let r = 760; while ( r > 260 && inland( c * r, n * r ) < s ) r -= .8; P[ 0 ] = c * r; P[ 1 ] = n * r; return r > 262; };
	const slope = ( u, v ) => { const x = CC[ 0 ] + u, z = CC[ 1 ] + v; return max( abs( contY( x + 1, z ) - contY( x - 1, z ) ), abs( contY( x, z + 1 ) - contY( x, z - 1 ) ) ) / 2; }, lies = S => slope( P[ 0 ], P[ 1 ] ) < .7 && contY( CC[ 0 ] + P[ 0 ], CC[ 1 ] + P[ 1 ] ) < level( S, P[ 0 ], P[ 1 ] ) + .3; // nothing stays on a wall
	const broken = ( lo, hi ) => lo * pow( 1 - R() * ( 1 - pow( lo / hi, 2 ) ), - .5 ); // sizes of broken rock: N( > d ) ~ d^-2
	SITES.forEach( ( S, q ) => { const ty = S.kind, side = R() < .5 ? - 1 : 1, crag = ( u, v, s, fo ) => { const h = contY( CC[ 0 ] + u, CC[ 1 ] + v ), y0 = h + min( 0, h ) * .55 - .15; if ( h < - 11 || h > 4 || y0 + 5.6 * s < .7 || freshAt( CC[ 0 ] + u, CC[ 1 ] + v ) > 0 ) return false; crags.push( { u, v, s, ty, fo, yaw: R() * TAU, q } ); return true; };
		// One or two giants at the brink, what fell from them heaped against their feet, ever smaller outwards.
		for ( let g = 0, want = q % 3 === 1 ? 2 : 3; g < want; g ++ ) { const big = ( [ 2.5, 1.75, 1.35 ][ g ] + .3 * R() ) * ( ty === 1 ? .82 : 1 ); let u = 0, v = 0, ok = false; for ( let t = 0; t < 40 && ! ok; t ++ ) { shore( S, side * ( g ? 6 + 30 * R() : 14 + 10 * R() ) * ( g === 1 ? - 1 : 1 ), - EDGE + 3 - 9 * R() ); u = P[ 0 ]; v = P[ 1 ]; ok = crags.every( c => c.q !== q || hypot( c.u - u, c.v - v ) > 2.7 * ( c.s + big ) ) && crag( u, v, big, ty ? R.int( 2 ) : g ? R.int( 2 ) : 0 ); } if ( ! ok ) continue;
			for ( let k = 0, s = big, a = R() * TAU; k < ( g ? 3 : 5 ); k ++ ) { s = big * pow( .74, k + 1 ) * R.range( .8, 1.15 ); a += 1.9 + R(); const d = ( big + s ) * 2.35; crag( u + cos( a ) * d, v + sin( a ) * d, s, ty ? R.int( 2 ) : 0 ); } }
		for ( let k = 0; k < 2; k ++ ) { shore( S, - side * ( 12 + 18 * R() + 6 * k ), 5 + 3 * R() ); crag( P[ 0 ], P[ 1 ], R.range( .55, .95 ), ty ? R.int( 2 ) : 0 ); }
		// What rockfall and surf have left standing against all likelihood.
		for ( let t = 0; t < 60; t ++ ) { shore( S, R.range( - 22, 22 ), R.range( - 15, - 3 ) ); const s = R.range( .85, 1.2 ); if ( crags.some( c => hypot( c.u - P[ 0 ], c.v - P[ 1 ] ) < 3.4 * c.s + 4 * s ) ) continue; odds.push( { u: P[ 0 ], v: P[ 1 ], s, k: ty === 1 ? 1 : ty === 2 ? 1 : q % 2 ? 0 : 2, ty, yaw: Math.atan2( S.ox, S.oz ) + R.range( - .5, .5 ) } ); break; }
		for ( let k = 0; k < 46; k ++ ) { const s = broken( .20, 1.25 ), l = 8 - 20 * pow( R(), 1.7 ) * min( 1, .45 / s + .3 ); if ( shore( S, R.range( - 34, 34 ), l ) && lies( S ) ) stones.push( { u: P[ 0 ], v: P[ 1 ], s, ty, q } ); } } );
	for ( let k = 0, t = 0; k < 520 && t < 6000; t ++ ) { const S = SITES[ R.int( SITES.length ) ], s = broken( .11, .75 ), a = gauss() * 30 * pow( .75 / s, .72 ); if ( abs( a ) < 24 || ! shore( S, a, R.range( - 7, 9 ) - 3 * R() ) ) continue; const x = CC[ 0 ] + P[ 0 ], z = CC[ 1 ] + P[ 1 ]; if ( freshAt( x, z ) > 0 || wetAt( x, z ) > 60 || contY( x, z ) > 1.5 || contY( x, z ) < - 2.2 || slope( P[ 0 ], P[ 1 ] ) > .5 ) continue; stones.push( { u: P[ 0 ], v: P[ 1 ], s, ty: S.kind, q: - 1 } ); k ++; }
	return { crags, odds, stones: stones.filter( s => crags.every( c => hypot( c.u - s.u, c.v - s.v ) > 2.6 * c.s ) ), R };
}

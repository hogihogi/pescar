// Land plants known from Jurassic rocks. No grass, flowers or palms: none had evolved yet.
// q: 2 close up, 1.5 a step away (ferns), 1 middle distance, .5 far ground cover, 0 other islands. aux: along, depth inside the crown, flex, bark (1) or leaf (0).
import { rng } from './rng.js';
import { Builder } from './models.js';
const TAU = Math.PI * 2, { sin, cos, max, min, abs, pow, PI, hypot, floor, sqrt } = Math;
const mul = ( a, b, s ) => [ a[ 0 ] + b[ 0 ] * s, a[ 1 ] + b[ 1 ] * s, a[ 2 ] + b[ 2 ] * s ], norm = a => { const l = hypot( a[ 0 ], a[ 1 ], a[ 2 ] ) || 1; return [ a[ 0 ] / l, a[ 1 ] / l, a[ 2 ] / l ]; };
const cross = ( a, b ) => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ], mixc = ( a, b, t ) => [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t, a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * t, 0 ];
const polar = ( az, el ) => [ cos( az ) * cos( el ), sin( el ), sin( az ) * cos( el ) ], fr = x => x - floor( x );
const soft = n => norm( [ n[ 0 ], n[ 1 ] + .55, n[ 2 ] ] ); // leaves are lit mostly from above

// A lance-shaped leaflet: two triangles, bent down at the tip.
function leaflet( B, p, d, n, len, w, c0, c1, fx, oc ) {
	const s = cross( d, n ), m = mul( p, d, len * .42 ), t = mul( mul( p, d, len ), n, - len * .10 ), N = soft( n ), b = B.count, a = mul( m, s, w * .5 ), e = mul( m, s, - w * .5 ), c = mixc( c0, c1, .5 );
	B.v( p[ 0 ], p[ 1 ], p[ 2 ], N[ 0 ], N[ 1 ], N[ 2 ], c0, 0, oc, fx, 0 ); B.v( a[ 0 ], a[ 1 ], a[ 2 ], N[ 0 ] + s[ 0 ] * .3, N[ 1 ], N[ 2 ] + s[ 2 ] * .3, c, .4, oc * .7, fx + len * .2, 0 ); B.v( e[ 0 ], e[ 1 ], e[ 2 ], N[ 0 ] - s[ 0 ] * .3, N[ 1 ], N[ 2 ] - s[ 2 ] * .3, c, .4, oc * .7, fx + len * .2, 0 ); B.v( t[ 0 ], t[ 1 ], t[ 2 ], N[ 0 ], N[ 1 ], N[ 2 ], c1, 1, oc * .4, fx + len * .5, 0 );
	B.i.push( b, b + 1, b + 2, b + 1, b + 3, b + 2 );
}
// A side branch of a divided frond, its edge cut into small lobes.
function pinna( B, p, d, n, len, w, m, c0, c1, fx, oc, plain ) {
	if ( plain ) { const s = cross( d, n ), N = soft( n ), b = B.count, K = max( 3, Math.round( m * .6 ) ); // at some distance: one whole leaflet with a toothed edge
		for ( let i = 0; i <= K; i ++ ) { const t = i / K, q = mul( mul( p, d, len * t ), n, - len * .16 * t * t ), h = i === K ? 0 : w * .56 * pow( 1 - t * .94, .6 ) * ( i % 2 ? 1.12 : i ? .74 : .5 ), a = mixc( c0, c1, t * .5 ), c = mixc( c0, c1, ( i % 2 ? .75 : .35 ) + .25 * t ); B.v( q[ 0 ], q[ 1 ], q[ 2 ], N[ 0 ], N[ 1 ], N[ 2 ], a, t, oc * ( 1 - t * .5 ), fx + len * t * .5, 0 );
			for ( const k of [ 1, - 1 ] ) { const z = mul( mul( q, s, k * h ), d, i % 2 ? len / K * .35 : 0 ); B.v( z[ 0 ], z[ 1 ], z[ 2 ], N[ 0 ] + s[ 0 ] * k * .3, N[ 1 ], N[ 2 ] + s[ 2 ] * k * .3, c, t, oc * .4, fx + len * t * .5, 0 ); } }
		for ( let i = 0; i < K; i ++ ) { const x = b + i * 3, y = x + 3; B.i.push( x, y, x + 1, x + 1, y, y + 1, x, x + 2, y, x + 2, y + 2, y ); } return; }
	const s = cross( d, n ), N = soft( n ), at = t => mul( mul( p, d, len * t ), n, - len * .16 * t * t ); let b = B.count;
	for ( let i = 0; i <= m; i ++ ) { const t = i / m, q = at( t ); B.v( q[ 0 ], q[ 1 ], q[ 2 ], N[ 0 ], N[ 1 ], N[ 2 ], mixc( c0, c1, t * .5 ), t, oc * ( 1 - t * .5 ), fx + len * t * .5, 0 ); }
	for ( let i = 0; i < m; i ++ ) for ( const k of [ 1, - 1 ] ) { const t = ( i + .5 ) / m, h = k * w * .5 * pow( 1 - i / m, .5 ), o = at( t ), g = len / m, c = mixc( c0, c1, .55 + .45 * t ), e = B.count; for ( const z of [ mul( mul( o, s, h * .80 ), d, - g * .10 ), mul( mul( o, s, h * 1.06 ), d, g * .38 ), mul( mul( o, s, h * .86 ), d, g * .80 ) ] ) B.v( z[ 0 ], z[ 1 ], z[ 2 ], N[ 0 ] + s[ 0 ] * k * .25, N[ 1 ], N[ 2 ] + s[ 2 ] * k * .25, c, t, oc * .4, fx + len * t * .5, 0 ); B.i.push( b + i, e + 1, e, b + i, b + i + 1, e + 1, e + 1, b + i + 1, e + 2 ); }
	b = B.count; for ( let i = 0; i <= m; i ++ ) { const t = i / m, q = mul( at( t ), n, .0016 ), y = .0022 * ( 1.1 - t ), c = mixc( mixc( c0, c1, .6 ), [ .16, .14, .07 ], .45 ); for ( const k of [ 1, - 1 ] ) { const z = mul( q, s, k * y ); B.v( z[ 0 ], z[ 1 ], z[ 2 ], N[ 0 ] + s[ 0 ] * k * .5, N[ 1 ], N[ 2 ] + s[ 2 ] * k * .5, c, t, oc * .5, fx + len * t * .5, 0 ); } if ( i ) { const x = b + i * 2; B.i.push( x - 2, x, x - 1, x - 1, x, x + 1 ); } } // the rib of the side branch
}
// A whole toothed blade: midrib, a raised middle line and a lobed margin on each side, with pale side veins.
function blade( B, p, d, n, len, w, m, c0, c1, fx, oc ) {
	const s = cross( d, n ), N = soft( n ), b = B.count, K = m * 2, half = t => w * .5 * pow( sin( PI * min( 1, .10 + .86 * t ) ), .75 ), at = t => mul( mul( p, d, len * t ), n, len * ( .10 * sin( t * PI ) - .26 * t * t ) );
	for ( let i = 0; i <= K; i ++ ) { const t = i / K, o = at( t ), h = i === 0 ? .0035 : i === K ? 0 : half( t ), lobe = i % 2, a = mixc( c0, c1, .22 + .45 * t ), v = mixc( a, c1, lobe * .6 + .1 ), rib = mixc( v, [ .15, .13, .07 ], .35 );
		B.v( o[ 0 ], o[ 1 ], o[ 2 ], N[ 0 ], N[ 1 ], N[ 2 ], rib, t, oc * ( 1 - t * .5 ), fx + len * t * .5, 0 );
		for ( const k of [ 1, - 1 ] ) for ( const e of [ 0, 1 ] ) { const y = e ? h * ( lobe ? 1 : .60 ) : h * .48, f = len / K * ( e ? ( lobe ? .75 : .10 ) : .25 ), q = mul( mul( mul( o, s, k * y ), d, i === K ? 0 : f ), n, e ? - y * .10 : y * .20 ), g = k * ( e ? .55 : - .10 ); B.v( q[ 0 ], q[ 1 ], q[ 2 ], N[ 0 ] + s[ 0 ] * g, N[ 1 ] + s[ 1 ] * g, N[ 2 ] + s[ 2 ] * g, e ? mixc( v, c0, lobe ? 0 : .75 ) : mixc( a, v, lobe ), t, oc * ( e ? .35 : .7 ), fx + len * t * .5, 0 ); } }
	for ( let i = 0; i < K; i ++ ) { const x = b + i * 5, y = x + 5; for ( const [ u, v ] of [ [ 0, 1 ], [ 1, 2 ], [ 0, 3 ], [ 3, 4 ] ] ) B.i.push( x + u, y + u, x + v, x + v, y + u, y + v ); }
	const pale = [ .30, .26, .27 ], at3 = i => [ B.p[ ( b + i ) * 3 ], B.p[ ( b + i ) * 3 + 1 ], B.p[ ( b + i ) * 3 + 2 ] ], strip = ( P, r0, r1, c ) => { const e = B.count; P.forEach( ( q, j ) => { const z = P[ min( j + 1, P.length - 1 ) ], y = P[ max( j - 1, 0 ) ], T = norm( [ z[ 0 ] - y[ 0 ], z[ 1 ] - y[ 1 ], z[ 2 ] - y[ 2 ] ] ), W = norm( cross( T, n ) ), h = r0 + ( r1 - r0 ) * j / ( P.length - 1 ), o = mul( q, n, .0022 ); for ( const k of [ 1, - 1 ] ) { const x = mul( o, W, k * h ); B.v( x[ 0 ], x[ 1 ], x[ 2 ], N[ 0 ] + W[ 0 ] * k * .4, N[ 1 ], N[ 2 ] + W[ 2 ] * k * .4, c, .5, oc * .5, fx + len * .3, 0 ); } if ( j ) { const x = e + j * 2; B.i.push( x - 2, x, x - 1, x - 1, x, x + 1 ); } } ); };
	strip( Array.from( { length: m + 1 }, ( _, i ) => at3( i * 10 ) ), .0036, .0010, pale ); for ( let i = 1; i < K; i += 2 ) for ( const k of [ 0, 2 ] ) strip( [ at3( ( i - 1 ) * 5 ), at3( i * 5 + 1 + k ), at3( i * 5 + 2 + k ) ], .0018, .0006, pale ); // midrib, and a vein into every lobe
}
// An arching leaf with leaflets on both sides. o.sub > 0 divides it twice.
function frond( B, q, base, az, o ) {
	const near = q > 1, N = near ? 12 : q === 1 ? 7 : 5, P = [ [ ...base, o.r ?? .01 ] ], S = [ - sin( az ), 0, cos( az ) ], T = []; let p = base;
	for ( let i = 0; i <= N; i ++ ) { const t = i / N, e = o.e0 + o.curl * t * ( .45 + .55 * t ); T.push( polar( az, e ) ); if ( i < N ) { p = mul( p, T[ i ], o.len / N ); P.push( [ ...p, ( o.r ?? .01 ) * ( 1 - .8 * ( i + 1 ) / N ) ] ); } }
	if ( q >= 1 ) B.tube( P, q === 2 ? 4 : 3, o.stem ?? mixc( o.c0, [ .10, .085, .03 ], .5 ), t => [ t, .5, o.f0 + t * o.len * .5, .35 ], false );
	const n = near ? o.n : q === 1 ? max( 5, Math.round( o.n * ( o.sub ? .68 : .42 ) ) ) : q ? 5 : 4, st = q < 1 ? .03 : o.st ?? .1, k = near ? 1 : q === 1 ? ( o.sub ? 1.45 : 2.1 ) : q ? 3.0 : 3.6;
	for ( let i = 0; i < n; i ++ ) { const t = st + ( 1 - st ) * ( i + .5 ) / n, f = t * N, j = min( N - 1, floor( f ) ), g = f - j, C = mul( P[ j ], [ P[ j + 1 ][ 0 ] - P[ j ][ 0 ], P[ j + 1 ][ 1 ] - P[ j ][ 1 ], P[ j + 1 ][ 2 ] - P[ j ][ 2 ] ], g ), R = T[ j ], U = norm( cross( S, R ) ).map( v => v ), up = U[ 1 ] < 0 ? U.map( v => - v ) : U, u = ( t - st ) / ( 1 - st ), l = o.leaf * o.prof( u ), sw = o.sweep * ( 1 - .45 * u ), oc = o.oc * ( 1 - t ), fx = o.f0 + t * o.len * .5;
		for ( const h of [ 1, - 1 ] ) { const d = norm( [ 0, 1, 2 ].map( m => R[ m ] * cos( sw ) + S[ m ] * h * sin( sw ) + up[ m ] * o.fold ) ), nn = norm( mul( up, S, - h * o.fold ) ), c0 = mixc( o.c0, o.c1, u * .35 + .12 * ( i % 2 ) ), c1 = mixc( o.c0, o.c1, .55 + u * .45 );
			if ( o.sub && near ) pinna( B, C, d, nn, l, o.w, o.sub, c0, c1, fx, oc, q < 2 ); else leaflet( B, C, d, nn, l, min( o.w * k * ( o.sub ? .72 : 1 ), l * ( o.sub && q === 1 ? .36 : .6 ) ), c0, c1, fx, oc ); } }
}
const bell = ( a, b ) => u => pow( sin( PI * min( 1, a + u * ( 1 - a ) * b ) ), .7 );
// Shoot wrapped in short, sharp, overlapping leaves, as in the araucarias.
function foxtail( B, q, p, d, len, r, c0, c1, fx, oc, sd ) {
	const a = abs( d[ 1 ] ) < .9 ? norm( cross( d, [ 0, 1, 0 ] ) ) : [ 1, 0, 0 ], b = cross( d, a );
	if ( q <= 1 ) { for ( const u of [ a, b ] ) leaflet( B, p, d, u, len * 1.05, r * 1.75, c0, c1, fx, oc ); return; }
	const fine = q === 2, w = fine ? 5 : 4, m = max( 4, Math.round( len / ( fine ? .062 : .098 ) ) ), e = mul( p, d, len ), droop = i => - .10 * len * pow( i / m, 2 ); if ( fine ) B.tube( [ [ ...p, .010 ], [ ...e, .004 ] ], 3, mixc( c0, [ .06, .05, .02 ], .4 ), t => [ t, .6, fx, .2 ], false );
	for ( let i = 0; i < m; i ++ ) for ( let k = 0; k < w; k ++ ) { const an = ( k + ( i % 2 ) * .5 + sd ) / w * TAU, u = mul( [ a[ 0 ] * cos( an ), a[ 1 ] * cos( an ), a[ 2 ] * cos( an ) ], b, sin( an ) ), t = i / m, R = r * ( 1 - .55 * t * t ), o = mul( p, d, len * t ), s = cross( d, u ), h = len / m * .62, x = mul( mul( o, d, h * 1.9 ), u, R ), v = B.count, c = mixc( c0, c1, .35 + .65 * t ), N = soft( u );
		o[ 1 ] += droop( i ); x[ 1 ] += droop( i + .8 ); const y = mul( o, s, h * .55 ), z = mul( o, s, - h * .55 ); B.v( y[ 0 ], y[ 1 ], y[ 2 ], N[ 0 ], N[ 1 ], N[ 2 ], c0, 0, oc + .3, fx, 0 ); B.v( z[ 0 ], z[ 1 ], z[ 2 ], N[ 0 ], N[ 1 ], N[ 2 ], c0, 0, oc + .3, fx, 0 ); B.v( x[ 0 ], x[ 1 ], x[ 2 ], N[ 0 ], N[ 1 ], N[ 2 ], c, 1, oc * .5, fx + .02, 0 ); B.i.push( v, v + 1, v + 2 ); }
}
const bark = [ .115, .082, .060 ], barkD = [ .045, .032, .024 ];
const scars = ( rows, cols, a, b ) => ( t, v ) => mixc( b, a, min( 1, ( abs( fr( t * rows + v * cols ) - .5 ) + abs( fr( t * rows - v * cols ) - .5 ) ) * 1.5 ) ); // diamond leaf bases

// Araucaria: straight trunk, whorls of level branches, flat-topped when old.
const pick = ( q, a, b, c, d ) => q === 2 ? d : q > 1 ? c : q ? b : a; // by level: distant, middle, close, at hand
export function araucaria( q, seed ) {
	const R = rng( seed * 91 ), B = new Builder(), H = R.range( 5.6, 7.6 ), lean = R.range( - .5, .5 ), old = seed % 2, P = [], n = pick( q, 4, 8, 12, 22 ), X = t => [ lean * t * t * .6, t * H, .25 * lean * sin( t * 3 ) ], rad = t => .165 * ( 1.12 - t ) + .02;
	for ( let i = 0; i <= n; i ++ ) { const t = i / n, x = X( t ); P.push( [ x[ 0 ], x[ 1 ] - ( i ? 0 : .5 ), x[ 2 ], rad( t ) * ( 1 + .5 * pow( 1 - min( 1, t * 9 ), 2 ) + .55 * pow( 1 - min( 1, t * 13 ), 3 ) ) * ( q === 2 && i % 2 ? .95 : 1 ) ] ); }
	B.tube( P, pick( q, 4, 7, 10, 14 ), ( t, v ) => mixc( bark, barkD, .5 + .5 * sin( t * H * 26 + sin( v * TAU * 3 ) * .6 ) ), ( t, v ) => [ t, .2, t * t * .35, 1 ] );
	const W = 12, c0 = [ .016, .040, .015 ], c1 = [ .062, .105, .034 ];
	for ( let j = 0; j < W; j ++ ) { const s = j / ( W - 1 ), t = ( old ? .50 : .34 ) + s * ( old ? .49 : .64 ), m = 5 + ( j % 2 ), o = X( t ), L = ( old ? 1.95 * pow( 1 - s * .72, .5 ) * ( .55 + .45 * min( 1, s * 3 ) ) : .35 + 1.75 * pow( 1 - s, .8 ) ) * ( .85 + R() * .25 );
		for ( let k = 0; k < m; k ++ ) { const a = k / m * TAU + j * 1.1 + R.range( - .2, .2 ), l = L * R.range( .75, 1.1 ), e0 = ( old ? .15 : .05 ) + s * .55 + R.range( - .12, .12 ), gone = R() < ( s < .2 ? .35 : .04 ), Q = [], K = 6; let p = o; const D = [];
			for ( let i = 0; i <= K; i ++ ) { const u = i / K, d = polar( a, e0 - .55 * sin( u * PI * .8 ) + .75 * u * u ); D.push( d ); Q.push( [ ...p, .034 * ( 1.1 - u ) * ( .5 + l * .3 ) ] ); p = mul( p, d, l / K ); }
			if ( q ) B.tube( gone ? Q.slice( 0, 3 ) : Q, pick( q, 3, 3, 4, 6 ), barkD, u => [ u, .7, t * t * .35 + u * l * .25, 1 ], q === 2 ); if ( gone ) continue;
			if ( q === 0 ) { for ( const z of [ - .5, 0, .5 ] ) leaflet( B, mul( o, D[ 0 ], l * .15 ), norm( mul( D[ 3 ], [ - sin( a ), 0, cos( a ) ], z ) ), [ 0, 1, 0 ], l * .95, .42, c0, c1, .3, .5 ); continue; }
			const nb = max( 5, Math.round( l * 7.5 ) ), S = [ - sin( a ), 0, cos( a ) ];
			for ( let i = 0; i < nb; i ++ ) { const u = .22 + .78 * ( i + .5 ) / nb, f = u * K, g = min( K - 1, floor( f ) ), c = mul( Q[ g ], D[ g ], l / K * ( f - g ) ), z = i % 2 ? 1 : - 1, ln = ( .30 + .26 * sin( u * PI ) ) * R.range( .8, 1.2 ) * min( 1, .45 + l * .4 ), d = norm( mul( mul( mul( [ 0, 0, 0 ], D[ g ], .62 ), S, z * .85 ), [ 0, 1, 0 ], R.range( - .28, .30 ) ) ), sd = R(); foxtail( B, q, c, d, ln, .058, c0, mixc( c1, [ .10, .14, .04 ], u * .5 ), t * t * .35 + u * l * .3, ( 1 - u ) * .8, sd ); }
			foxtail( B, q, Q[ K ], D[ K ], .34 * min( 1, .5 + l * .4 ), .062, c0, [ .10, .15, .045 ], t * t * .35 + l * .3, 0, .3 ); } }
	return B.done();
}
// Forking trunk used by the spreading trees; calls tip(p, dir, flex) at the ends and side(p, dir, flex) along twigs.
function limbs( B, q, R, p, d, r, len, lv, o, fx, out ) {
	const K = 4, P = [ [ ...p, r ] ]; let e = d, c = p; const w = [ R.range( - 1, 1 ), R.range( - 1, 1 ), R.range( - 1, 1 ), R.range( - 1, 1 ) ];
	for ( let i = 1; i <= K; i ++ ) { const t = i / K; e = norm( [ e[ 0 ] + sin( t * 3 + w[ 0 ] * 3 ) * o.wild / K * 2.4 * abs( w[ 2 ] ), e[ 1 ] + o.rise / K, e[ 2 ] + cos( t * 3 + w[ 1 ] * 3 ) * o.wild / K * 2.4 * abs( w[ 3 ] ) ] ); c = mul( c, e, len / K ); P.push( [ ...c, r * ( 1 - .34 * t ) ] ); if ( lv < o.lv - 1 || o.lv === 1 ) out.side?.( c, e, fx + t * len * .16, lv, t ); }
	if ( q || lv > 1 ) B.tube( P, q === 2 ? max( 5, 5 + lv * 2 ) : q > 1 ? 4 + lv : q === 1 ? 4 : 3, o.col, t => [ t, .4, fx + t * len * .16, 1 ], false );
	const f1 = fx + len * .16; if ( q > 1 && lv ) B.ball( c[ 0 ], c[ 1 ], c[ 2 ], r * .73, r * .80, r * .73, q === 2 ? 8 : 4, q === 2 ? 12 : 6, o.col, () => [ 1, .4, f1, 1 ] ); if ( lv === 0 ) { out.tip( c, e, f1 ); return; }
	const n = o.fork( R ), a0 = R() * TAU; for ( let k = 0; k < n; k ++ ) { const a = a0 + k / n * TAU + R.range( - .4, .4 ), s = o.spread * R.range( .7, 1.25 ), l = len * R.range( .62, .84 ); limbs( B, q, R, c, norm( [ e[ 0 ] + cos( a ) * s, e[ 1 ] * .9 + R.range( - .1, .15 ), e[ 2 ] + sin( a ) * s ] ), r * ( n > 2 ? .58 : .66 ), l, lv - 1, o, f1, out ); }
}
// Cheirolepidiaceae: salt-hardy conifer of the shore, gnarled, with jointed twigs clad in scale leaves.
export function cheirolepid( q, seed ) {
	const R = rng( seed * 57 ), B = new Builder(), c0 = [ .034, .054, .030 ], c1 = [ .105, .135, .068 ];
	limbs( B, q, R, [ 0, - .35, 0 ], norm( [ R.range( - .3, .3 ), 1, R.range( - .3, .3 ) ] ), .13, R.range( 1.15, 1.45 ), 3, { lv: 4, wild: .5, rise: .10, spread: .85, fork: r => 2 + ( r() > .35 ? 1 : 0 ), col: ( t, v ) => mixc( [ .13, .095, .07 ], [ .05, .036, .028 ], .5 + .5 * sin( v * TAU * 5 + t * 7 ) ) }, 0, {
		tip: ( p, d, fx ) => spray( p, d, fx, 1 ), side: ( p, d, fx, lv ) => { const a = R() * TAU, up = R.range( - .1, .6 ); spray( p, norm( [ d[ 0 ] * .4 + cos( a ), up, d[ 2 ] * .4 + sin( a ) ] ), fx, lv ? .8 : 1 ); } } );
	function spray( p, d, fx, k ) { const m = 5, tw = R() * 9; for ( let i = 0; i < m; i ++ ) { const a = i / m * TAU + tw, e = norm( [ d[ 0 ] + cos( a ) * .55, d[ 1 ] + sin( a * 1.7 ) * .35 + .1, d[ 2 ] + sin( a ) * .55 ] ), l = R.range( .22, .40 ) * k, t = R(), c = mixc( c0, c1, .3 + t * .7 );
		if ( q > 1 ) { const s = norm( cross( e, [ 0, 1, 0 ] ) ), n = cross( s, e ), m = q === 2 ? 14 : 7; for ( let j = 0; j < m; j ++ ) { const u = j / m, o = mul( p, e, l * u ), z = j % 2 ? 1 : - 1, g = norm( mul( mul( mul( [ 0, 0, 0 ], e, .8 ), s, z * .75 ), n, .25 * sin( j * 2 + tw ) ) ); leaflet( B, o, g, n, l * .46 * ( 1 - u * .5 ), m > 7 ? .0125 : .023, c0, c, fx + u * .1, .8 - u * .7 ); } leaflet( B, p, e, n, l * 1.15, .015, c0, c, fx + .1, .2 ); }
		else if ( q === 1 ) for ( const z of [ - .5, .5 ] ) leaflet( B, p, norm( mul( e, cross( e, [ 0, 1, 0 ] ), z ) ), [ 0, 1, 0 ], l * 1.15, .105, c0, c, fx, .5 ); else if ( i < 2 ) leaflet( B, p, e, [ 0, 1, 0 ], l * 1.5, .30, c0, c, fx, .5 ); } }
	return B.done();
}
// Ginkgo: fan leaves cut into lobes, in tufts on short shoots.
export function ginkgo( q, seed ) {
	const R = rng( seed * 33 ), B = new Builder(), c0 = [ .040, .075, .014 ], c1 = [ .105, .150, .032 ];
	const tuft = ( p, d, fx, k ) => { const m = q > 1 ? 6 : q === 1 ? 4 : 2, tw = R() * 9, cc = R(), s0 = R.range( .8, 1.2 ); for ( let i = 0; i < m; i ++ ) { const a = i / m * TAU + tw, e = norm( [ d[ 0 ] * .3 + cos( a ), .25 + .5 * sin( a * 2 + tw ), d[ 2 ] * .3 + sin( a ) ] ), c = mixc( c0, c1, .25 + .5 * cc + .25 * fr( i * .618 ) );
		if ( q <= 1 ) { leaflet( B, p, e, [ 0, 1, 0 ], ( q ? .19 : .34 ) * s0, q ? .17 : .30, c0, c, fx, .4 ); continue; }
		const s = norm( cross( e, [ 0, 1, 0 ] ) ), n = norm( mul( cross( s, e ), e, - .35 ) ), o = mul( p, e, .055 ), r = .115 * s0, N = soft( n ), b = B.count; B.v( o[ 0 ], o[ 1 ], o[ 2 ], N[ 0 ], N[ 1 ], N[ 2 ], c0, 0, .6, fx, 0 ); const K = q === 2 ? 8 : 4; for ( let j = 0; j <= K; j ++ ) { const an = ( j / K - .5 ) * 2.1, rr = r * ( j === K / 2 ? .52 : j === 0 || j === K ? .82 : j % 2 ? 1 : .80 ), x = mul( mul( mul( o, e, cos( an ) * rr ), s, sin( an ) * rr ), n, - rr * .25 ); B.v( x[ 0 ], x[ 1 ], x[ 2 ], N[ 0 ], N[ 1 ], N[ 2 ], c, 1, .15, fx + .03, 0 ); if ( j ) B.i.push( b, b + j, b + j + 1 ); } } };
	limbs( B, q, R, [ 0, - .4, 0 ], norm( [ R.range( - .12, .12 ), 1, R.range( - .12, .12 ) ] ), .15, R.range( 1.5, 1.8 ), 4, { lv: 5, wild: .28, rise: .16, spread: .62, fork: r => 2 + ( r() > .5 ? 1 : 0 ), col: ( t, v ) => mixc( [ .16, .135, .11 ], [ .06, .048, .038 ], .5 + .5 * sin( v * TAU * 6 + sin( t * 9 ) * 1.5 ) ) }, 0, {
		tip: ( p, d, fx ) => { tuft( p, d, fx ); tuft( mul( p, d, - .12 ), d, fx ); }, side: ( p, d, fx, lv ) => { if ( lv < 3 ) { tuft( mul( p, d, .02 ), d, fx ); if ( lv < 2 ) tuft( mul( p, d, - .09 ), d, fx ); } } } );
	return B.done();
}
// Bennettitales (Williamsonia): slim scarred trunk, forked, with narrow comb leaves and flower-like cones.
export function williamsonia( q, seed ) {
	const R = rng( seed * 71 ), B = new Builder(), n = 2 + seed % 2, c0 = [ .024, .055, .018 ], c1 = [ .085, .135, .034 ], h0 = R.range( .5, .85 );
	const stem = ( p, d, l, r ) => { const P = [], K = [ 2, 5, 16 ][ q ]; let e = d, c = p; for ( let i = 0; i <= K; i ++ ) { P.push( [ ...c, r * ( 1.1 - .25 * i / K ) * ( q === 2 && i % 2 ? 1.07 : .97 ) ] ); e = norm( [ e[ 0 ] * .985, e[ 1 ] + .06, e[ 2 ] * .985 ] ); c = mul( c, e, l / K ); } B.tube( P, [ 4, 7, 14 ][ q ], scars( l * 11, 6, [ .16, .115, .07 ], [ .035, .025, .017 ] ), t => [ t, .2, 0, 1 ] ); return P[ K ]; };
	const top = stem( [ 0, - .25, 0 ], [ 0, 1, 0 ], h0 + .25, .088 );
	for ( let k = 0; k < n; k ++ ) { const a = k / n * TAU + seed, s = .55 + R() * .2, t = stem( [ top[ 0 ], top[ 1 ] - .05, top[ 2 ] ], norm( [ cos( a ) * s, 1, sin( a ) * s ] ), R.range( .55, 1.05 ), .066 ), m = [ 7, 14, 24 ][ q ];
		for ( let i = 0; i < m; i ++ ) { const u = i / m; frond( B, q, [ t[ 0 ], t[ 1 ] - .02, t[ 2 ] ], i * 2.39996 + k, { e0: 1.35 - u * 1.25, curl: - .75 - u * .5, len: R.range( .58, .80 ), leaf: .085, prof: bell( .25, .95 ), w: .015, n: 24, sweep: 1.25, fold: .22, c0, c1, r: .006, st: .12, f0: .04, oc: .7 } ); }
		if ( q ) for ( let f = 0; f < 2; f ++ ) { const b = a + f * 2.6 + 1, o = [ t[ 0 ] + cos( b ) * .10, t[ 1 ] - .10 - f * .05, t[ 2 ] + sin( b ) * .10 ]; for ( let ring = 0; ring < 2; ring ++ ) for ( let i = 0; i < 9; i ++ ) { const g = ( i + ring * .5 ) / 9 * TAU, x = [ cos( b ), .35, sin( b ) ], y = [ - sin( b ), 0, cos( b ) ], d = norm( [ x[ 0 ] * ( .5 + ring * .7 ) + y[ 0 ] * cos( g ), x[ 1 ] * ( .5 + ring * .7 ) + sin( g ), x[ 2 ] * ( .5 + ring * .7 ) + y[ 2 ] * cos( g ) ] ); leaflet( B, o, d, norm( x ), .105, .034, [ .30, .17, .08 ], ring ? [ .62, .46, .26 ] : [ .52, .24, .16 ], .06, .3 ); } B.ball( o[ 0 ] + cos( b ) * .03, o[ 1 ] + .012, o[ 2 ] + sin( b ) * .03, .024, .024, .024, 6, 8, [ .36, .22, .06, 0 ], () => [ 0, .2, .06, .4 ] ); } }
	return B.done();
}
// Tree fern (Dicksoniaceae): fibrous trunk, lacy arching crown, young fronds still coiled, dead ones hanging.
export function treefern( q, seed ) {
	const R = rng( seed * 13 ), B = new Builder(), H = R.range( 1.5, 2.9 ), P = [], K = pick( q, 3, 7, 11, 22 ), lean = R.range( .1, .5 ), la = R() * TAU, X = t => [ cos( la ) * lean * t * t, t * H, sin( la ) * lean * t * t ];
	for ( let i = 0; i <= K; i ++ ) { const t = i / K, x = X( t ); P.push( [ x[ 0 ], x[ 1 ] - ( i ? 0 : .3 ), x[ 2 ], .098 * ( 1.35 - .5 * t + .5 * pow( 1 - min( 1, t * 6 ), 2 ) ) * ( q === 2 ? 1 + .10 * sin( i * 2.4 ) : 1 ) ] ); }
	B.tube( P, pick( q, 5, 8, 10, 14 ), ( t, v ) => mixc( [ .085, .055, .034 ], [ .022, .015, .011 ], .5 + .5 * sin( v * TAU * 9 + t * 22 ) ), t => [ t, .3, 0, 1 ] ); const top = X( 1 ), c0 = [ .020, .056, .012 ], c1 = [ .080, .145, .030 ];
	for ( let i = 0; i < pick( q, 8, 13, 17, 17 ); i ++ ) { const u = i / 17; frond( B, q, [ top[ 0 ], top[ 1 ] - .02, top[ 2 ] ], i * 2.39996, { e0: 1.15 - u * .75, curl: - 1.25 - u * .35, len: R.range( 1.35, 1.8 ), leaf: .42, prof: bell( .16, .97 ), w: .10, n: 17, sub: 8, sweep: 1.22, fold: .08, c0, c1, r: .013, st: .16, f0: .1, oc: .8, stem: [ .10, .075, .03, 0 ] } ); }
	if ( q ) { for ( let i = 0; i < 7; i ++ ) frond( B, q === 2 ? 1.5 : min( q, 1 ), [ top[ 0 ], top[ 1 ] - .08, top[ 2 ] ], i * .95 + 1, { ...q === 2 ? { sub: 6 } : {}, e0: - .5, curl: - .95, len: R.range( .8, 1.2 ), leaf: .22, prof: bell( .2, .95 ), w: .05, n: 14, sweep: 1.0, fold: - .3, c0: [ .075, .045, .02 ], c1: [ .15, .095, .042 ], r: .009, st: .2, f0: .05, oc: .4 } );
		for ( let i = 0; i < 3; i ++ ) { const a = i * 2.1 + seed, Q = []; for ( let j = 0; j <= 16; j ++ ) { const t = j / 16, w = t < .55 ? 0 : ( t - .55 ) / .45 * 8.5, r = t < .55 ? 0 : .06 * ( 1 - ( t - .55 ) / .5 ); const h = min( t, .55 ) / .55 * .42; Q.push( [ top[ 0 ] + cos( a ) * ( .05 + h * .25 + ( t < .55 ? 0 : .06 - r * cos( w ) ) ), top[ 1 ] + h + r * sin( w ), top[ 2 ] + sin( a ) * ( .05 + h * .25 + ( t < .55 ? 0 : .06 - r * cos( w ) ) ), .013 * ( 1.2 - t * .6 ) ] ); } B.tube( Q, 5, [ .13, .15, .045, 0 ], t => [ t, .2, t * .15, .2 ] ); } }
	return B.done();
}
// Cycad: stout armoured trunk, stiff leaves, a cone in the middle.
export function cycad( q, seed ) {
	const R = rng( seed * 19 ), B = new Builder(), H = R.range( .45, 1.05 ), P = [], K = [ 2, 5, 14 ][ q ], c0 = [ .017, .046, .014 ], c1 = [ .062, .120, .030 ];
	for ( let i = 0; i <= K; i ++ ) { const t = i / K; P.push( [ .10 * sin( t * 1.6 + seed ) - .10 * sin( seed ), - .2 + t * ( H + .2 ), .05 * t, .175 * ( 1.08 - .28 * t * t ) * ( q === 2 && i % 2 ? 1.09 : .96 ) ] ); }
	B.tube( P, [ 5, 8, 16 ][ q ], scars( H * 9, 7, [ .14, .10, .062 ], [ .030, .021, .014 ] ), t => [ t, .3, 0, 1 ] ); const top = P[ K ];
	for ( let i = 0; i < [ 11, 20, 34 ][ q ]; i ++ ) { const u = i / 34; frond( B, q, [ top[ 0 ], top[ 1 ] + .02, top[ 2 ] ], i * 2.39996, { e0: 1.32 - u * 1.2, curl: - .62 - u * .45, len: R.range( .95, 1.35 ), leaf: .185, prof: bell( .3, .93 ), w: .021, n: 30, sweep: 1.12, fold: .38, c0, c1, r: .010, st: .14, f0: .05, oc: .75 } ); }
	if ( q ) B.ball( top[ 0 ], top[ 1 ] + .15, top[ 2 ], .062, .16, .062, q === 2 ? 14 : 6, q === 2 ? 14 : 7, ( u, v ) => mixc( [ .32, .19, .06 ], [ .12, .065, .02 ], fr( u * 11 + v * 7 ) ), () => [ 0, .3, .02, .5 ] );
	return B.done();
}
// Osmunda-like ground fern (Cladophlebis foliage).
export function fern( q, seed ) {
	const R = rng( seed * 7 ), B = new Builder(), c0 = [ .018, .052, .010 ], c1 = [ .072, .140, .026 ];
	for ( let i = 0; i < ( q > 1 ? 13 : 8 ); i ++ ) { const u = i / 13; frond( B, q, [ 0, - .03, 0 ], i * 2.39996 + seed, { e0: 1.38 - u * .72, curl: - 1.15 - u * .3, len: R.range( .62, .98 ), leaf: .20, prof: bell( .2, .96 ), w: .056, n: 16, sub: 7, sweep: 1.2, fold: .1, c0, c1, r: .006, st: .2, f0: .02, oc: .8 } ); }
	return B.done();
}
// Umbrella fern (Dictyophyllum): each stalk opens into a wheel of toothed blades.
export function umbrella( q, seed ) {
	const R = rng( seed * 29 ), B = new Builder(), c0 = [ .022, .060, .018 ], c1 = [ .085, .140, .042 ];
	for ( let i = 0; i < 6; i ++ ) { const a = i * 2.39996 + seed, h = R.range( .30, .66 ), o = .08 + .24 * sqrt( i / 6 ), P = []; for ( let j = 0; j <= 5; j ++ ) { const t = j / 5; P.push( [ cos( a ) * o * t * ( .4 + .6 * t ), - .03 + h * t, sin( a ) * o * t * ( .4 + .6 * t ), .007 * ( 1.2 - .5 * t ) ] ); } if ( q ) B.tube( P, q === 2 ? 5 : 3, [ .07, .045, .022, 0 ], t => [ t, .6, t * .2, .3 ], false ); const c = P[ 5 ];
		for ( let k = 0; k < 8; k ++ ) { const b = a + ( k / 8 - .5 ) * 5.4, d = polar( b, - .12 + .16 * cos( b - a ) ), l = R.range( .24, .36 ) * ( .75 + .25 * cos( ( b - a ) * .5 ) ); q === 2 ? blade( B, c, d, norm( [ - d[ 0 ] * d[ 1 ], 1 - d[ 1 ] * d[ 1 ], - d[ 2 ] * d[ 1 ] ] ), l, .125, 8, c0, c1, h * .3, .5 ) : leaflet( B, c, d, [ 0, 1, 0 ], l, .085, c0, c1, h * .3, .4 ); } }
	return B.done();
}
// Equisetites: ribbed, jointed stems with dark toothed sheaths and spore cones.
export function horsetail( q, seed ) {
	const near = q > 1, step = q === 2 ? 4 : 3, R = rng( seed * 41 ), B = new Builder(), c0 = [ .035, .085, .024 ], c1 = [ .115, .165, .052 ];
	for ( let k = 0; k < 9; k ++ ) { const a = k * 2.39996, o = .30 * sqrt( ( k + .3 ) / 9 ), x = cos( a ) * o, z = sin( a ) * o, h = R.range( .75, 1.55 ), r = R.range( .013, .021 ), m = Math.round( h / .125 ), lx = R.range( - .12, .12 ), lz = R.range( - .12, .12 ), at = y => [ x + lx * pow( y / h, 2 ), y, z + lz * pow( y / h, 2 ) ], P = [];
		if ( near && q < 2 ) for ( let j = 0; j <= m; j ++ ) { const y = j / m * h, w = r * ( 1.05 - .55 * j / m ); P.push( [ ...at( j ? y - .02 : - .17 ), w ], [ ...at( y + .010 ), w * 1.30 ], [ ...at( y + .032 ), w * .96 ] ); } else if ( near ) for ( let j = 0; j <= m; j ++ ) { const y = j / m * h, w = r * ( 1.05 - .55 * j / m ); P.push( [ ...at( j ? y - .02 : - .17 ), w ], [ ...at( y + .001 ), w * 1.34 ], [ ...at( y + .030 ), w * 1.20 ], [ ...at( y + .032 ), w * .94 ] ); } else for ( let j = 0; j <= 4; j ++ ) P.push( [ ...at( j ? j / 4 * h : - .12 ), r * ( 1.1 - .5 * j / 4 ) ] );
		B.tube( P, q === 2 ? 9 : near ? 5 : 3, ( t, v ) => { const f = fr( t * ( P.length - 1 ) / step + 1e-6 ); return near && f > .2 && f < .62 ? mixc( [ .030, .022, .014 ], [ .12, .10, .05 ], fr( v * 9 ) ) : mixc( c0, c1, t * .8 + ( q === 2 ? .2 * ( fr( v * 4.5 ) - .5 ) : 0 ) ); }, t => [ t, .3 * ( 1 - t ), t * h * .4, .15 ] );
		if ( q ) for ( let j = 2; j < m; j ++ ) for ( let i = 0; i < ( q === 2 ? 10 : near ? 7 : 4 ); i ++ ) { const g = i / ( q === 2 ? 10 : near ? 7 : 4 ) * TAU + j, l = .15 * sin( PI * min( 1, .2 + j / m * .8 ) ) + .02, d = polar( g, .55 ); leaflet( B, at( j / m * h + .028 ), d, norm( [ - d[ 0 ] * .6, 1, - d[ 2 ] * .6 ] ), l, q === 2 ? .009 : near ? .013 : .03, c0, c1, j / m * h * .4, .4 ); }
		if ( near ) B.grid( q === 2 ? 2 : 1, q === 2 ? 9 : 6, ( u, v ) => { const g = - v * TAU, e = r * ( 1.1 + u * ( 1.3 + .8 * u ) ) * ( 1 + .12 * sin( g * 3 + k ) ); return [ x + cos( g ) * e, .062 - .062 * sqrt( u ), z + sin( g ) * e ]; }, u => mixc( [ .040, .040, .018 ], [ .085, .066, .038 ], u ), () => [ 0, .5, 0, 1 ], true ); // earth heaped round the foot
		if ( near && k % 3 === 0 ) { const t = at( h + .05 ), e = q === 2 ? 9 : 6; B.ball( t[ 0 ], t[ 1 ], t[ 2 ], r * .95, .055, r * .95, e, e, ( u, v ) => mixc( [ .30, .20, .09 ], [ .09, .055, .025 ], fr( u * 7 + v * 5 ) ), () => [ 0, 0, h * .4, .4 ] ); } }
	return B.done();
}
// Moss cushion: a low mound of upright leafy shoots, some carrying spore capsules.
export function moss( q, seed ) {
	const R = rng( seed * 83 ), B = new Builder(), c0 = [ .012, .030, .006 ], c1 = [ .085, .135, .018 ], n = pick( q, 9, q < 1 ? 16 : 30, 30, 150 ), wide = ( u, a ) => u * .33 * ( 1 + .20 * sin( a * 3 + seed ) + .09 * sin( a * 5 ) + .045 * sin( a * 9 + 2 ) ), top = ( r, a ) => .080 * ( 1 - pow( r, 2.1 ) ) + .010 * sin( r * 17 + a * 2 ) + .034 * sin( a * 7 + r * 5 ) * r * ( 1 - r );
	B.grid( pick( q, 3, q < 1 ? 4 : 5, 5, 10 ), pick( q, 8, q < 1 ? 14 : 22, 22, 34 ), ( u, v ) => { const a = - v * TAU, r = wide( u, a ); return [ cos( a ) * r, top( u, a ) - ( u > .95 ? .07 : 0 ), sin( a ) * r ]; }, u => mixc( c0, c1, .55 - u * u * .4 ), ( u, v ) => [ u, .3 + .5 * u * u * u, 0, - 1 ], true ); // aux.w -1: a napped surface
	if ( q ) for ( let i = 0, m = q === 2 ? 110 : q < 1 ? 16 : 30; i < m; i ++ ) { const a = ( i + R() ) / m * TAU, u = R.range( .40, .82 ), r = wide( u, a ); leaflet( B, [ cos( a ) * r, top( u, a ) - .006, sin( a ) * r ], polar( a + R.range( - .7, .7 ), R.range( - .35, .6 ) ), norm( [ cos( a ) * .5, 1, sin( a ) * .5 ] ), R.range( .04, .075 ), q === 2 ? .016 : .042, c0, mixc( c0, c1, .3 + .5 * R() ), .02, .3 ); } // shoots hanging over the edge
	for ( let i = 0; i < n; i ++ ) { const a = i * 2.39996, u = sqrt( ( i + .5 ) / n ), r = wide( u * .95, a ), p = [ cos( a ) * r, top( u * .95, a ) - .004, sin( a ) * r ], h = R.range( .028, .055 ), w = R() * TAU, t = R(), c = mixc( c0, c1, .45 + .55 * t );
		if ( q === 2 ) for ( let k = 0; k < 5; k ++ ) { const g = w + k * 2.2, d = polar( g, .45 + .2 * k ); leaflet( B, mul( p, [ 0, 1, 0 ], h * k / 5 ), d, norm( [ - d[ 0 ] * .5, 1, - d[ 2 ] * .5 ] ), .026, .0105, c0, c, h * .6 + .04, .5 - k * .1 ); } else for ( let k = 0; k < 2; k ++ ) leaflet( B, p, polar( w + k * 1.6, .85 ), [ 0, 1, 0 ], h * 1.35, q ? .034 : .055, c0, c, .05, .3 );
		if ( q === 2 && i % 9 === 0 ) { const s = mul( p, [ sin( w ) * .2, 1, cos( w ) * .2 ], .085 ); B.tube( [ [ ...p, .0012 ], [ ...s, .0010 ] ], 3, [ .24, .085, .03, 0 ], x => [ x, 0, .06 + x * .05, .2 ], false ); B.ball( s[ 0 ], s[ 1 ], s[ 2 ], .0035, .0065, .0035, 4, 5, [ .30, .15, .045, 0 ], () => [ 0, 0, .1, .2 ] ); } }
	return B.done();
}
// ---------- Algae of the sea floor. aux.z is the sway weight.
export function ulva( q, seed ) { // meadow of wavy green ribbons
	const R = rng( seed * 101 ), B = new Builder(), n = q ? 46 : 22, m = q ? 5 : 3;
	for ( let i = 0; i < n; i ++ ) { const a = i * 2.39996 + seed, D = .50 * sqrt( ( i + .4 ) / n ), bx = cos( a ) * D, bz = sin( a ) * D, g = R() * TAU, h = R.range( .17, .38 ) * ( 1.15 - D ), w = R.range( .018, .034 ) * ( q ? 1 : 1.4 ), le = R.range( .2, .7 ), ph = R() * 9, t = R(), c0 = [ .014, .038, .018 ], c1 = mixc( [ .050, .150, .050 ], [ .150, .170, .035 ], t );
		B.grid( m, 1, ( u, v ) => { const s = ( v - .5 ) * w * pow( sin( PI * min( 1, .2 + u * .80 ) ), .6 ) * 2, k = .012 * sin( u * 9 + ph ) * ( v - .5 ) * 2, r = le * h * u * u; return [ bx + cos( g ) * r - sin( g ) * s + cos( g ) * k, h * u * ( 1 - .12 * u ) - .03, bz + sin( g ) * r + cos( g ) * s + sin( g ) * k ]; }, u => mixc( c0, c1, pow( u, .7 ) ), u => [ u, 0, h * u, .10 * u ] ); }
	return B.done();
}
export function dasyclad( q, seed ) { // lime-coated bottlebrushes, common in Jurassic lagoons
	const R = rng( seed * 61 ), B = new Builder();
	for ( let i = 0; i < 15; i ++ ) { const a = i * 2.39996 + seed, o = .46 * sqrt( ( i + .3 ) / 15 ), x = cos( a ) * o, z = sin( a ) * o, h = R.range( .10, .30 ), lx = R.range( - .05, .05 ), at = t => [ x + lx * t * t, t * h - .02, z + lx * t ], P = []; for ( let j = 0; j <= 2; j ++ ) P.push( [ ...at( j / 2 ), .006 ] ); if ( q ) B.tube( P, 3, [ .20, .25, .16, 0 ], t => [ t, 0, t * h * .8, 0 ], false );
		const m = q ? 8 : 3; for ( let j = 1; j <= m; j ++ ) { const t = j / m, p = at( t ), k = q ? 7 : 3, l = .042 * pow( sin( PI * min( 1, .15 + t * .75 ) ), .8 ); for ( let s = 0; s < k; s ++ ) { const d = polar( s / k * TAU + j, .35 + t * .5 ); leaflet( B, p, d, [ 0, 1, 0 ], l * ( q ? 1 : 1.3 ), q ? .012 : .035, [ .04, .09, .04 ], mixc( [ .11, .21, .09 ], [ .30, .36, .23 ], t ), t * h * .8, .3 ); } } }
	return B.done();
}
export function redweed( q, seed ) { // feathery red algae
	const R = rng( seed * 47 ), B = new Builder(), c0 = [ .050, .009, .020 ], c1 = [ .27, .040, .080 ];
	const T = q ? 4 : 3, m = q ? 6 : 4; for ( let i = 0; i < T * m; i ++ ) { const j = i % T, a = j * 2.39996 + seed, o = .36 * sqrt( ( j + .2 ) / T ), b = ( i - j ) / T * 2.39996 + j, h = R.range( .7, 1.1 ); frond( B, 1, [ cos( a ) * o + cos( b ) * .012, - .035, sin( a ) * o + sin( b ) * .012 ], b, { e0: R.range( 1.0, 1.45 ), curl: R.range( - .75, - .1 ), len: h * ( .36 - .10 * j / T ), leaf: .085, prof: bell( .25, .9 ), w: .011, n: q ? 17 : 11, sweep: .75, fold: .2, c0, c1, r: .012, st: .20, f0: .02, oc: .8, stem: [ .13, .022, .038, 0 ] } ); }
	return B.done();
}
export const WEEDS = { ulva, dasyclad, redweed };
export { leaflet, mixc, polar, pick };
export const PLANTS = { araucaria, ginkgo, cheirolepid, treefern, cycad, williamsonia, fern, umbrella, horsetail, moss };
// ---------- Wet ground.
// Swamp conifer standing on a tangle of prop roots: umber bark, grey-brown roots, moss on whatever faces up.
export function swamptree( q, seed ) {
	const R = rng( seed * 67 ), Z = rng( seed * 67 + 9 ), B = new Builder(), umber = [ [ .105, .072, .050 ], [ .036, .024, .017 ] ], root = [ [ .175, .140, .108 ], [ .062, .048, .036 ] ], moss = [ .040, .066, .022 ], c0 = [ .010, .030, .010 ], c1 = [ .060, .115, .030 ];
	const col = ( k, f, up ) => ( t, v ) => { const s = .5 + .5 * sin( v * TAU * 5 + sin( t * 11 + f ) * 1.6 ), m = sin( t * 13 + f * 3 ) + sin( v * TAU + f * 5 + t * 5 ) + up; return m > .9 ? mixc( moss, [ .072, .104, .036 ], s ) : mixc( k[ 0 ], k[ 1 ], s ); };
	const top = 4.3, bend = seed % 2 ? .5 : - .4, X = t => [ bend * t * t, .75 + t * ( top - .75 ), .3 * sin( t * 2.5 ) ], n = pick( q, 5, 9, 15, 15 ), K = pick( q, 5, 8, 12, 24 ), at = ( a, t, w ) => { const x = X( max( 0, ( w.h - .75 ) / ( top - .75 ) ) ), e = pow( 1 - t, 1.6 ); // roots leave the trunk where the trunk is
		 const g = a + w.t * sin( t * 3.4 + w.p ) * .55, r = .10 + ( w.r - .10 ) * pow( t, .82 ); return [ cos( g ) * r + x[ 0 ] * e, w.h * ( 1 - pow( t, 1.75 ) ) + .16 * sin( t * 7 + w.p ) * t * ( 1 - t ) * 2 - ( t > .97 ? .45 : 0 ), sin( g ) * r + x[ 2 ] * e ]; }, W = [];
	for ( let i = 0; i < n; i ++ ) { const a = i / n * TAU + R.range( - .2, .2 ), w = { t: ( i % 2 ? 1 : - 1 ) * R.range( .5, 1.3 ), p: R() * 6, r: R.range( 1.2, 2.5 ), h: R.range( 1.0, 2.3 ), a, k: R.range( .055, .115 ) }, P = []; W.push( w ); for ( let j = 0; j <= K; j ++ ) { const t = j / K; P.push( [ ...at( a, t, w ), w.k * ( 1.35 - .75 * t ) ] ); } B.tube( P, pick( q, 4, 6, 8, 14 ), col( root, i, .15 ), t => [ t, .4, 0, 1 ], false );
		if ( q && i % 2 ) { const u = W[ i - 1 ], p0 = at( u.a, .30, u ), p1 = at( a, .72, w ), Q = []; for ( let j = 0; j <= 7; j ++ ) { const t = j / 7; Q.push( [ p0[ 0 ] + ( p1[ 0 ] - p0[ 0 ] ) * t + .10 * sin( t * 8 + i ), p0[ 1 ] + ( p1[ 1 ] - p0[ 1 ] ) * t + .22 * sin( t * PI ), p0[ 2 ] + ( p1[ 2 ] - p0[ 2 ] ) * t + .10 * cos( t * 7 + i ), .042 * ( 1 - .3 * t ) ] ); } B.tube( Q, pick( q, 4, 4, 5, 8 ), col( root, i + 9, .35 ), t => [ t, .5, 0, 1 ], false ); } // cross-roots grown into their neighbours
		if ( q > 1 ) for ( let k = 0; k < 2; k ++ ) { const t0 = Z.range( .45, .8 ), p0 = at( a, t0, w ), g = a + ( k ? .9 : - .9 ), Q = []; for ( let j = 0; j <= 5; j ++ ) { const t = j / 5; Q.push( [ p0[ 0 ] + cos( g ) * .7 * t, p0[ 1 ] * ( 1 - t * t ) - ( j === 5 ? .3 : 0 ), p0[ 2 ] + sin( g ) * .7 * t, .030 * ( 1.2 - .7 * t ) ] ); } B.tube( Q, q === 2 ? 6 : 4, col( root, i + k + 20, 0 ), t => [ t, .5, 0, 1 ], false ); } }
	const T = [], M = pick( q, 3, 5, 14, 34 ); if ( q ) for ( const [ y, r ] of [ [ - .60, .06 ], [ - .10, .13 ], [ .18, .21 ], [ .40, .32 ], [ .56, .42 ], [ .67, .48 ] ] ) T.push( [ .04 * sin( y * 7 ), y, .04 * cos( y * 5 ) - .04, r ] ); for ( let i = 0; i <= M; i ++ ) { const t = i / M; T.push( [ ...X( t ), .33 * ( 1.15 - .55 * t ) * ( 1 + .35 * pow( 1 - min( 1, t * 4 ), 2 ) + ( q > 1 ? .035 * sin( t * 23 + seed ) + .02 * sin( t * 51 ) : 0 ) ) ] ); } B.tube( T, pick( q, 6, 9, 14, 28 ), col( umber, seed, - .1 ), t => [ t, .3, t * t * .1, 1 ] );
	const hang = ( p, fx, k ) => { const m = q > 1 ? 5 : q ? 3 : 1, J = q === 2 ? 13 : 7; for ( let i = 0; i < m; i ++ ) { const a = Z() * TAU, d = norm( [ cos( a ) * .8, Z.range( - .5, .3 ), sin( a ) * .8 ] ), l = Z.range( .45, .85 ) * k; if ( q > 1 ) { const s = norm( cross( d, [ 0, 1, 0 ] ) ), nn = cross( s, d ); { const b = B.count, tw = mixc( umber[ 1 ], c0, .4 ); for ( const u of [ 0, .55, 1 ] ) { const o = mul( mul( p, d, l * u ), [ 0, - 1, 0 ], .30 * l * u * u ); for ( const e of [ - 1, 1 ] ) { const h = mul( o, s, e * .0085 * ( 1.15 - u * .8 ) ); B.v( ...h, ...nn, tw, 0, .3, fx + u * .2, .5 ); } } B.i.push( b, b + 2, b + 1, b + 1, b + 2, b + 3, b + 2, b + 4, b + 3, b + 3, b + 4, b + 5 ); } // the twig that carries the spray, a ribbon
			 for ( let j = 0; j < J; j ++ ) { const u = j / J, o = mul( mul( p, d, l * u ), [ 0, - 1, 0 ], .30 * l * u * u ), z = j % 2 ? 1 : - 1; leaflet( B, o, norm( [ d[ 0 ] * .6 + s[ 0 ] * z, d[ 1 ] - .25, d[ 2 ] * .6 + s[ 2 ] * z ] ), nn, l * .30 * ( 1 - u * .5 ), q === 2 ? .020 : .036, c0, mixc( c0, c1, .4 + .6 * Z() ), fx + u * .2, .7 - u * .5 ); } } else leaflet( B, p, d, [ 0, 1, 0 ], l * 1.1, q ? .30 : .62, c0, c1, fx, .5 ); }
		if ( q && Z() < .45 ) { const L = Z.range( .5, 1.3 ), P = [], on = u => { const a = .05 * min( 1, u * 3 ); return [ p[ 0 ] + a * sin( u * 4 ), p[ 1 ] - L * u, p[ 2 ] + a * cos( u * 4 ) ]; }; for ( let j = 0, m = q === 2 ? 8 : 4; j <= m; j ++ ) P.push( [ ...on( j / m ), .016 * ( 1.2 - j / m ) ] ); B.tube( P, 3, [ .085, .125, .045, 0 ], t => [ t, .3, fx + t * L * .5, .1 ], false ); if ( q > 1 ) for ( let e = q === 2 ? 1 : 2, j = 0; j < 9; j += e ) leaflet( B, on( j / 9 ), polar( j * 2.4, - 1.1 ), [ 1, 0, 0 ], .20, .016 * e, [ .045, .075, .025 ], [ .12, .17, .07 ], fx + j / 9 * L * .5, .2 ); } }; // beards of moss
	for ( let k = 0; k < 4; k ++ ) { const t = .72 + k * .093, a = k * 2.4 + seed; limbs( B, q, R, X( t ), norm( [ cos( a ), .55, sin( a ) ] ), .115, R.range( 1.15, 1.5 ), 2, { lv: 3, wild: .7, rise: .12, spread: .9, fork: r => 2 + ( r() > .5 ? 1 : 0 ), col: col( umber, k + seed, .1 ) }, .08, { tip: ( p, d, fx ) => hang( p, fx, 1.15 ), side: ( p, d, fx, lv ) => { if ( lv < 2 ) hang( p, fx, .9 ); } } ); }
	return B.done();
}
// Lotus: dark round leaves on the water and above it, pale flowers (seed odd: blush pink, even: white).
export function lotus( q, seed ) {
	const R = rng( seed * 37 ), B = new Builder(), pink = seed % 2, c0 = [ .006, .034, .013 ], c1 = [ .019, .088, .030 ], stalk = [ .040, .070, .025, 0 ];
	const leaf = ( x, y, z, r, cup, tx, tz, fx ) => { const f = R() * 9; B.grid( pick( q, 1, q < 1 ? 1 : 2, 2, 6 ), pick( q, 8, 10, 10, 30 ), ( u, v ) => { const a = v * TAU, e = r * u * ( 1 + .035 * sin( a * 5 + f ) * u ), X = cos( - a ) * e, Z = sin( - a ) * e; return [ x + X, y + cup * r * u * u - .02 * r * ( u < .1 ? 1 : 0 ) + tx * X + tz * Z + .022 * r * sin( a * 7 + f ) * u * u * ( cup ? 3 : 1 ), z + Z ]; }, ( u, v ) => mixc( mixc( c0, c1, .3 + .5 * u + .2 * sin( f ) ), [ .055, .150, .055 ], q === 2 && u < .97 ? pow( abs( cos( v * PI * 11 ) ), 26 ) * .55 * ( 1 - u * .5 ) : 0 ), ( u ) => [ u, .1, fx, 0 ], true ); };
	const stem = ( x, y, z, lx, lz ) => { if ( q ) B.tube( [ [ x, - .5, z, .011 ], [ x + lx * .4, y * .5, z + lz * .4, .010 ], [ x + lx, y, z + lz, .008 ] ], q === 2 ? 7 : 3, stalk, t => [ t, .4, t * y * .5, .2 ], false ); };
	if ( q ) for ( let i = 1; i < 8; i += 2 ) { const a = i * 2.39996 + seed, d = .20 + .62 * sqrt( i / 8 ), m = q === 2 ? 9 : 4, P = []; for ( let j = 0; j <= m; j ++ ) { const t = j / m; P.push( [ cos( a ) * d * ( 1 - .8 * t ) + .10 * sin( t * 5 + i ), - 3.6 * t, sin( a ) * d * ( 1 - .8 * t ) + .10 * sin( t * 4 + i * 2 ), .0085 ] ); } B.tube( P, q === 2 ? 6 : 3, t => mixc( [ .10, .085, .030 ], [ .045, .030, .014 ], t ), () => [ 0, .2, 0, 0 ], false ); } // in deeper water one sees the long stalks from below
	for ( let i = 0; i < 8; i ++ ) { const a = i * 2.39996 + seed, d = .20 + .62 * sqrt( i / 8 ); leaf( cos( a ) * d, .004 + .004 * ( i % 3 ), sin( a ) * d, R.range( .15, .27 ), 0, 0, 0, 0 ); }
	for ( let i = 0; i < 3; i ++ ) { const a = i * 2.1 + seed * 2, d = R.range( .15, .55 ), h = R.range( .22, .52 ), x = cos( a ) * d, z = sin( a ) * d; stem( x, h, z, .05, .02 ); leaf( x + .05, h, z + .02, R.range( .19, .28 ), .30, R.range( - .25, .25 ), R.range( - .25, .25 ), h * .3 ); }
	for ( let f = 0; f < 2; f ++ ) { const a = f * 2.7 + seed + .8, d = .12 + f * .34, h = R.range( .34, .62 ), x = cos( a ) * d, z = sin( a ) * d, o = [ x + .03, h, z - .02 ], open = f ? .55 : 1; stem( x, h, z, .03, - .02 ); const rings = q ? 3 : 1;
		for ( let g = 0; g < rings; g ++ ) { const m = q === 2 ? 8 : 6, el = ( q ? [ .30, .72, 1.12 ][ g ] : .7 ) + ( 1 - open ) * .55, l = [ .150, .138, .115 ][ g ], w = [ .060, .055, .045 ][ g ]; for ( let i = 0; i < m; i ++ ) { const b = ( i + g * .5 ) / m * TAU, S = [ - sin( b ), 0, cos( b ) ]; B.grid( q === 2 ? 5 : 2, pick( q, 1, q < 1 ? 1 : 2, 2, 4 ), ( u, v ) => { const e = el + u * .55, r = .018 + l * ( u * cos( el ) + .10 * u * u ), y = l * u * sin( e ) * .95, s = ( v - .5 ) * 2, ww = w * pow( sin( PI * min( 1, .10 + u * .88 ) ), .75 ), cu = .30 * ww * s * s; return [ o[ 0 ] + cos( b ) * ( r - cu * sin( e ) ) + S[ 0 ] * ww * s, o[ 1 ] + y + cu * cos( e ), o[ 2 ] + sin( b ) * ( r - cu * sin( e ) ) + S[ 2 ] * ww * s ]; }, u => pink ? mixc( [ .62, .54, .50 ], [ .66, .27, .36 ], pow( u, 1.3 ) ) : mixc( [ .56, .58, .44 ], [ .68, .66, .64 ], u ), u => [ u, 0, h * .35, .05 ] ); } }
		if ( q ) { B.ball( o[ 0 ], h + .030, o[ 2 ], .026, .026, .026, q < 1 ? 3 : 8, q < 1 ? 5 : 12, u => u < .35 ? [ .30, .34, .07, 0 ] : [ .45, .33, .05, 0 ], () => [ 0, 0, h * .35, .2 ] ); if ( q === 2 ) for ( let i = 0; i < 22; i ++ ) leaflet( B, [ o[ 0 ], h + .02, o[ 2 ] ], polar( i * 2.4, .55 + .3 * sin( i ) ), [ 0, 1, 0 ], .052, .006, [ .55, .38, .05 ], [ .72, .52, .10 ], h * .35, 0 ); } }
	return B.done();
}
// Withered reeds: straw-coloured canes, some snapped, with torn dry blades.
export function reed( q, seed ) {
	const R = rng( seed * 53 ), B = new Builder(), c0 = [ .150, .105, .052 ], c1 = [ .46, .365, .205 ], n = q === 2 ? 17 : 9;
	for ( let k = 0; k < n; k ++ ) { const a = k * 2.39996, o = .40 * sqrt( ( k + .3 ) / n ), x = cos( a ) * o, z = sin( a ) * o, h = R.range( .8, 1.95 ), g = R() * TAU, le = R.range( .05, .40 ), br = R() < .28 ? R.range( .45, .75 ) : 2, P = [], m = pick( q, 2, 4, 4, 9 ), tone = R(), at = t => { const u = min( t, br ), v = max( 0, t - br ), r = le * u * u + v * .85; return [ x + cos( g ) * r * h, h * ( u * ( 1 - .12 * le * u ) - v * .55 ) - .06, z + sin( g ) * r * h ]; };
		for ( let j = 0; j <= m; j ++ ) P.push( [ ...at( j / m ), ( q === 2 ? .0085 : .013 ) * ( 1.15 - .65 * j / m ) * ( q === 2 && j % 3 === 0 ? 1.25 : 1 ) ] ); B.tube( P, q === 2 ? 6 : 3, t => mixc( c0, c1, .25 + .6 * t * tone + .15 * ( j => j % 2 )( floor( t * 9 ) ) ), t => [ t, .3 * ( 1 - t ), t * h * .45, .2 ], false );
		for ( let j = 0; j < pick( q, 1, 2, 2, 5 ); j ++ ) { const t = .25 + .6 * R(), p = at( t ), b = R() * TAU, L = R.range( .25, .6 ), d = [ cos( b ), 0, sin( b ) ], S = [ - d[ 2 ], 0, d[ 0 ] ], w = q === 2 ? .011 : .022, c = mixc( c0, c1, .4 + .6 * R() ), rise = R.range( .2, .8 ), fx = t * h * .45; B.grid( q === 2 ? 5 : 2, 1, ( u, v ) => { const ww = w * ( 1 - u * .85 ) * ( v * 2 - 1 ), y = L * ( rise * u - 1.15 * u * u ); return [ p[ 0 ] + d[ 0 ] * L * u * .75 + S[ 0 ] * ww, max( - .05, p[ 1 ] + y ), p[ 2 ] + d[ 2 ] * L * u * .75 + S[ 2 ] * ww ]; }, u => mixc( c, [ .30, .20, .10 ], u * u ), u => [ u, .2, fx + u * L * .4, 0 ] ); }
		if ( ! q ) R.skip( 5 ); // the blade left out, so that all canes stand as they do close by
		if ( k % 3 === 0 && br > 1 ) { const p = at( 1 ); for ( let j = 0; j < pick( q, 3, 4, 4, 12 ); j ++ ) leaflet( B, [ p[ 0 ], p[ 1 ] - j * .012, p[ 2 ] ], polar( j * 2.4 + g, .9 - j * .05 ), [ 0, 1, 0 ], .12, q === 2 ? .012 : q ? .03 : .04, [ .20, .125, .06 ], [ .42, .30, .16 ], h * .45, .2 ); } }
	return B.done();
}
// Withered leaves lying on the water: ginkgo fans and long blades in russet, faded amber and dull gold, edges curled up as they dried.
export function drift( q, seed ) {
	const R = rng( seed * 41 ), B = new Builder(), C = [ [ [ .150, .046, .018 ], [ .085, .026, .012 ] ], [ [ .345, .165, .046 ], [ .200, .086, .026 ] ], [ [ .400, .270, .062 ], [ .235, .145, .035 ] ] ], n = 7;
	for ( let k = 0; k < n; k ++ ) { const a = k * 2.39996 + seed, d = .10 + .46 * sqrt( ( k + R() ) / n ), x = cos( a ) * d, z = sin( a ) * d, y = R() * TAU, [ c, e ] = C[ R.int( 3 ) ], cu = R.range( .15, .5 ), cs = cos( y ), sn = sin( y ), put = ( X, Y, Z ) => [ x + X * cs - Z * sn, .003 + Y, z + X * sn + Z * cs ];
		if ( ( k + seed ) % 2 ) { const r = R.range( .045, .085 ), sp = R.range( .75, 1.15 ), sl = R() < .7 ? .30 : 0; B.grid( pick( q, 1, 2, 2, 5 ), pick( q, 3, 6, 6, 14 ), ( u, v ) => { const g = ( v * 2 - 1 ) * sp, w = r * u * ( 1 + .05 * sin( v * 23 + k ) - sl * exp1( ( v - .5 ) / .035 ) * u ); return put( cos( g ) * w, cu * r * u * u * ( .35 + .65 * abs( v * 2 - 1 ) ) + .004 * sin( v * 40 ) * u, sin( g ) * w ); }, ( u, v ) => mixc( c, e, min( 1, .25 + .5 * abs( sin( v * 34 ) ) * u + ( u > .9 ? .4 : 0 ) ) ), () => [ 0, 0, 0, 0 ] ); if ( q === 2 ) B.tube( [ [ ...put( 0, 0, 0 ), .0018 ], [ ...put( - r * .5, .004, .01 ), .0015 ], [ ...put( - r * .95, .002, .004 ), .0012 ] ], 4, [ ...e, 0 ], () => [ 0, 0, 0, 0 ], false ); }
		else { const l = R.range( .10, .19 ), w = R.range( .016, .032 ), tw = R.range( - .5, .5 ); B.grid( pick( q, 2, 3, 3, 9 ), pick( q, 1, 2, 2, 4 ), ( u, v ) => { const s = v * 2 - 1, ww = w * pow( sin( PI * min( .98, .06 + u * .92 ) ), .7 ); return put( ( u - .5 ) * l, cu * ww * s * s * 1.4 + .012 * u * u, s * ww + tw * .05 * u * u ); }, ( u, v ) => mixc( c, e, min( 1, .2 + ( abs( v - .5 ) < .05 ? .7 : 0 ) + .45 * abs( sin( u * 22 + v * 3 ) ) ) ), () => [ 0, 0, 0, 0 ] ); } }
	return B.done();
}
const exp1 = x => Math.exp( - x * x );
// Dung of the plant eaters (even seed: a slumped heap; odd: scattered lumps), full of undigested stalks.
export function dung( q, seed ) {
	const R = rng( seed * 59 ), B = new Builder(), dark = [ .036, .022, .012 ], olive = [ .098, .082, .030 ], straw = [ [ .175, .125, .056 ], [ .27, .205, .100 ] ], n = seed % 2 ? 9 : 11, L = [];
	for ( let k = 0; k < n; k ++ ) { const heap = seed % 2 === 0, a = k * 2.39996 + seed, d = heap ? .175 * sqrt( k / n ) * 1.5 : .10 + .42 * sqrt( ( k + R() ) / n ), r = heap ? R.range( .080, .125 ) * ( 1.15 - .3 * k / n ) : R.range( .045, .085 ), x = cos( a ) * d, z = sin( a ) * d, y = heap ? .19 * ( 1 - k / n ) + .03 : r * .45, f = R() * 60, tone = R(), sx = R.range( .85, 1.35 ), sy = R.range( .62, .85 ); L.push( [ x, y, z, r, sx, sy ] );
		B.grid( [ 4, 6, 13 ][ q ], [ 6, 10, 22 ][ q ], ( u, v ) => { const e = u * PI, b = - v * TAU, X = sin( e ) * cos( b ), Y = cos( e ), Z = sin( e ) * sin( b ), g = r * ( 1 + .10 * sin( X * 7 + f ) * sin( Z * 6 + f ) + .07 * sin( Y * 13 + X * 9 + f ) + .045 * sin( X * 21 + Z * 17 + f ) ); return [ x + X * g * sx, max( - .05, y + Y * g * sy ), z + Z * g ]; }, ( u, v ) => { const s = sin( v * 61 + u * 17 + f ) * sin( v * 23 - u * 31 + f ); return s > .90 && q ? mixc( straw[ 0 ], straw[ 1 ], tone ) : mixc( dark, olive, max( 0, min( 1, .12 + .55 * tone + .3 * s + .25 * ( .5 - u ) ) ) ); }, u => [ 0, .55 * u, 0, .9 ], true ); }
	if ( q ) for ( let k = 0, m = q === 2 ? 95 : 26; k < m; k ++ ) { const o = L[ R.int( n ) ], a = R() * TAU, e = R.range( - .1, 1.35 ), d = polar( a, e ), p = [ o[ 0 ] + d[ 0 ] * o[ 3 ] * o[ 4 ] * .96, o[ 1 ] + d[ 1 ] * o[ 3 ] * o[ 5 ] * .96, o[ 2 ] + d[ 2 ] * o[ 3 ] * .96 ], g = norm( [ d[ 0 ] * .18 + R.range( - 1, 1 ), d[ 1 ] * .15 + R.range( - .6, .3 ), d[ 2 ] * .18 + R.range( - 1, 1 ) ] ), l = R.range( .025, .075 ), c = mixc( straw[ 0 ], straw[ 1 ], R() ), w = q === 2 ? .0016 : .004; B.tube( [ [ ...mul( p, g, - l * .4 ), w ], [ ...mul( mul( p, g, l * .3 ), d, .004 ), w * .9 ], [ ...mul( p, g, l ), w * .5 ] ], 3, c, () => [ 0, 0, 0, .3 ], false ); }
	return B.done();
}
// Under fresh water. Stoneworts ( green and gold ) have grown in lakes since long before the dinosaurs; the wine-red tufts are fresh-water red algae. Whorls of fine branches round every joint.
export function stonewort( q, seed ) {
	const R = rng( seed * 71 ), B = new Builder(), wine = seed % 2, c0 = wine ? [ .070, .010, .040 ] : [ .024, .080, .018 ], c1 = wine ? [ .40, .075, .26 ] : [ .19, .36, .060 ], tip = wine ? [ .80, .30, .52 ] : [ .62, .54, .12 ], n = pick( q, 4, 7, 8, 14 ), up = [ 0, 1, 0 ];
	for ( let k = 0; k < n; k ++ ) { const a = k * 2.39996 + seed, o = .30 * sqrt( ( k + .3 ) / n ), x = cos( a ) * o, z = sin( a ) * o, h = R.range( .34, .80 ), g = R() * TAU, le = R.range( .05, .30 ), m = pick( q, 3, 5, 6, 9 ), w = pick( q, 3, 5, 6, 9 ), at = t => [ x + cos( g ) * le * h * t * t, h * t * ( 1 - .1 * t ) - .03, z + sin( g ) * le * h * t * t ];
		if ( q ) { const P = []; for ( let j = 0; j <= pick( q, 2, 2, 3, 7 ); j ++ ) { const t = j / pick( q, 2, 2, 3, 7 ); P.push( [ ...at( t ), ( q === 2 ? .0032 : .006 ) * ( 1.2 - .6 * t ) ] ); } B.tube( P, q === 2 ? 5 : 3, t => mixc( c0, c1, t * .8 ), t => [ t, .3 * ( 1 - t ), t * h, 0 ], false ); }
		for ( let j = 1; j <= m; j ++ ) { const t = j / m, p = at( t ), l = .125 * ( 1.15 - .72 * t ), top = j === m; for ( let i = 0; i < w; i ++ ) { const b = i / w * TAU + j * .7; leaflet( B, p, polar( b, top ? 1.05 : .42 + .35 * t ), up, l * R.range( .85, 1.15 ), pick( q, .040, .022, .018, .0095 ), mixc( c0, c1, .25 + .6 * t ), mixc( c1, tip, .25 + .75 * t * t ), t * h, .55 * ( 1 - t ) ); } } }
	return B.done();
}
// Quillworts: a rosette of hollow, tapering quills, red where the light is strong.
export function quillwort( q, seed ) {
	const R = rng( seed * 73 ), B = new Builder(), red = seed % 2, c0 = [ .018, .060, .022 ], c1 = red ? [ .30, .110, .050 ] : [ .11, .27, .075 ], n = pick( q, 9, 15, 20, 38 );
	for ( let k = 0; k < n; k ++ ) { const a = k * 2.39996 + seed, e = 1.42 - 1.05 * sqrt( k / n ), l = R.range( .17, .36 ), w = pick( q, .020, .013, .011, .0065 ), d = [ cos( a ), 0, sin( a ) ], S = [ - d[ 2 ], 0, d[ 0 ] ], bend = R.range( .15, .55 ); B.grid( pick( q, 2, 2, 3, 7 ), 1, ( u, v ) => { const el = e - bend * u, r = .02 + l * u * cos( el ), y = l * u * sin( el ), h = w * ( 1 - .88 * u ) * ( v * 2 - 1 ); return [ d[ 0 ] * r + S[ 0 ] * h, y - .015, d[ 2 ] * r + S[ 2 ] * h ]; }, u => mixc( c0, c1, pow( u, 1.4 ) ), u => [ u, .5 * ( 1 - u ), l * u * .7, 0 ] ); }
	return B.done();
}
// Long tresses of water moss: they hold on to stones and stream out where the current goes.
export function streamer( q, seed ) {
	const R = rng( seed * 79 ), B = new Builder(), v1 = seed % 2, c0 = v1 ? [ .040, .014, .012 ] : [ .006, .036, .016 ], c1 = v1 ? [ .165, .055, .040 ] : [ .040, .135, .045 ], n = pick( q, 4, 7, 8, 13 );
	for ( let k = 0; k < n; k ++ ) { const a = k * 2.39996 + seed, o = .16 * sqrt( k / n ), x = cos( a ) * o, z = sin( a ) * o, L = R.range( .7, 1.5 ), w = R.range( .020, .040 ) * ( q === 2 ? .8 : 1.15 ), g = R() * TAU, S = [ cos( g ), 0, sin( g ) ], f = R() * 9, le = R.range( - .22, .22 ); B.grid( pick( q, 3, 6, 8, 18 ), q === 2 ? 2 : 1, ( u, v ) => { const s = v * 2 - 1, h = w * pow( sin( PI * min( .99, .08 + u * .90 ) ), .6 ) * ( 1 + ( q === 2 ? .30 * sin( u * 46 + f ) : 0 ) ), r = .05 * sin( u * 7 + f ) * u; return [ x + S[ 0 ] * s * h + le * u * u * L * .4 - S[ 2 ] * ( r + .3 * h * s * s ), L * u - .03, z + S[ 2 ] * s * h + S[ 0 ] * ( r + .3 * h * s * s ) ]; }, ( u, v ) => mixc( mixc( c0, c1, .15 + .85 * u ), c0, abs( v - .5 ) < .1 ? .5 : 0 ), u => [ u, .5 * ( 1 - u ), L * u, 0 ] ); }
	return B.done();
}
// Great brown algae of the open coast: a claw on the rock, long stalks, and blades that hang from floats all the way up. Five metres at scale 1.
export function kelp( q, seed ) {
	const R = rng( seed * 83 ), B = new Builder(), v1 = seed % 2, c0 = v1 ? [ .050, .016, .008 ] : [ .032, .026, .006 ], c1 = v1 ? [ .34, .105, .030 ] : [ .30, .200, .032 ], n = pick( q, 2, 3, 3, 4 ), H = 5, sway = y => .06 * y + .022 * y * y;
	for ( let k = 0; k < n; k ++ ) { const a = k / n * TAU + R() * .8, top = H * R.range( .72, 1.04 ), f = R() * 9, lean = R.range( .10, .42 ), at = t => { const y = top * t, r = .05 + lean * t * t; return [ cos( a ) * r + .11 * sin( t * 8 + f ) * t, y - .04, sin( a ) * r + .11 * cos( t * 7 + f ) * t ]; }, m = pick( q, 4, 8, 12, 18 ), P = []; for ( let i = 0; i <= m; i ++ ) P.push( [ ...at( i / m ), ( q > 1 ? .0125 : .016 ) * ( 1.3 - .6 * i / m ) ] ); B.tube( P, pick( q, 3, 3, 4, 7 ), t => mixc( c0, c1, .25 + .35 * t ), t => [ .35 + t * .65, 0, sway( top * t ), 0 ], false );
		const b = pick( q, 7, 13, 20, 26 ); for ( let i = 0; i < b; i ++ ) { const t = .10 + .90 * ( i + .5 ) / b, o = at( t ), g = i * 2.39996 + f, L = ( .46 + .40 * sin( t * PI ) ) * R.range( .8, 1.2 ) * ( q ? 1 : 1.25 ), w = L * ( q ? .085 : .14 ), D = [ cos( g ), sin( g ) ], dr = R.range( .15, .75 ), tw = R.range( - .9, .9 ), z0 = sway( top * t );
			if ( q > 1 ) B.ball( o[ 0 ] + D[ 0 ] * .040, o[ 1 ] + .010, o[ 2 ] + D[ 1 ] * .040, .014, .022, .014, q === 2 ? 7 : 3, q === 2 ? 10 : 5, mixc( c1, [ .42, .32, .09 ], .3 ), () => [ .9, .5, z0, .06 ] );
			B.grid( pick( q, 2, 3, 6, 18 ), q === 2 ? 4 : 1, ( u, v ) => { const e = v * 2 - 1, h = w * pow( sin( PI * min( .985, .10 + u * .885 ) ), .7 ) * ( q === 2 ? 1 + .09 * sin( u * 23 + e * 3 + f ) : 1 ), r = .045 + u * L, rip = ( q ? .020 : 0 ) * ( sin( u * 13 + f + i ) * ( .3 + abs( e ) ) + ( q === 2 ? .7 * e * e * sin( u * 27 + e * 2 + f ) : 0 ) ), x = e * h * cos( tw * u ), y = e * h * sin( tw * u ); return [ o[ 0 ] + D[ 0 ] * r - D[ 1 ] * x, o[ 1 ] + .02 + .20 * u * L - dr * u * u * L + y + rip, o[ 2 ] + D[ 1 ] * r + D[ 0 ] * x ]; }, ( u, v ) => mixc( mixc( c0, c1, .35 + .65 * u ), c0, q === 2 && abs( v - .5 ) < .12 ? .35 : 0 ), u => [ .5 + .5 * u, .5 * ( 1 - u ), z0 + .10 * u, .04 ] ); } }
	if ( q ) for ( let i = 0; i < pick( q, 0, 4, 6, 11 ); i ++ ) { const g = i * 2.39996, l = R.range( .12, .24 ); B.tube( [ [ 0, .06, 0, .024 ], [ cos( g ) * l * .6, .03, sin( g ) * l * .6, .016 ], [ cos( g ) * l, - .07, sin( g ) * l, .008 ] ], q === 2 ? 5 : 3, mixc( c0, c1, .3 ), () => [ .2, 0, 0, 0 ], false ); }
	return B.done();
}
export const WETLAND = { swamptree, lotus, reed, drift, dung, stonewort, quillwort, streamer, kelp };

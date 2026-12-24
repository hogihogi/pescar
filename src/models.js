// Every shape in the scene is built here from curves and random numbers.
// Vertex layout: position, normal, col (rgb + iridescence), aux (u along, v around, flex, glow/type)
import { rng } from './rng.js';
const TAU = Math.PI * 2, { sin, cos, max, min, abs, sqrt, pow, PI, hypot } = Math;
export class Builder {
	constructor() { this.p = []; this.n = []; this.c = []; this.a = []; this.i = []; }
	get count() { return this.p.length / 3; }
	v( x, y, z, nx, ny, nz, c, u, w, flex, glow ) { this.p.push( x, y, z ); this.n.push( nx, ny, nz ); this.c.push( c[ 0 ], c[ 1 ], c[ 2 ], c[ 3 ] ?? 0 ); this.a.push( u, w, flex, glow ); return this.count - 1; }
	// Grid surface from f(u,v)->[x,y,z]; normals come from the finished mesh.
	grid( nu, nv, f, col, aux, wrap = false ) {
		const b = this.count;
		for ( let i = 0; i <= nu; i ++ ) for ( let j = 0; j <= nv; j ++ ) { const u = i / nu, v = j / nv, p = f( u, v ), a = aux( u, v ); this.v( p[ 0 ], p[ 1 ], p[ 2 ], 0, 0, 0, typeof col === 'function' ? col( u, v ) : col, a[ 0 ], a[ 1 ], a[ 2 ], a[ 3 ] ?? 0 ); }
		const w = nv + 1, i0 = this.i.length;
		for ( let i = 0; i < nu; i ++ ) for ( let j = 0; j < nv; j ++ ) { const q = b + i * w + j; this.i.push( q, q + w, q + 1, q + 1, q + w, q + w + 1 ); }
		this.normals( b, i0 );
		if ( wrap ) for ( let i = 0; i <= nu; i ++ ) { const s = ( b + i * w ) * 3, e = s + nv * 3, x = this.n[ s ] + this.n[ e ], y = this.n[ s + 1 ] + this.n[ e + 1 ], z = this.n[ s + 2 ] + this.n[ e + 2 ], l = hypot( x, y, z ) || 1; for ( const o of [ s, e ] ) { this.n[ o ] = x / l; this.n[ o + 1 ] = y / l; this.n[ o + 2 ] = z / l; } }
	}
	normals( b, i0 ) {
		const { p, n, i } = this;
		for ( let t = i0; t < i.length; t += 3 ) { const a = i[ t ] * 3, c = i[ t + 1 ] * 3, d = i[ t + 2 ] * 3, x = p[ c ] - p[ a ], y = p[ c + 1 ] - p[ a + 1 ], z = p[ c + 2 ] - p[ a + 2 ], X = p[ d ] - p[ a ], Y = p[ d + 1 ] - p[ a + 1 ], Z = p[ d + 2 ] - p[ a + 2 ], nx = y * Z - z * Y, ny = z * X - x * Z, nz = x * Y - y * X; for ( const q of [ a, c, d ] ) { n[ q ] += nx; n[ q + 1 ] += ny; n[ q + 2 ] += nz; } }
		for ( let q = b * 3; q < n.length; q += 3 ) { const l = hypot( n[ q ], n[ q + 1 ], n[ q + 2 ] ) || 1; n[ q ] /= l; n[ q + 1 ] /= l; n[ q + 2 ] /= l; }
	}
	// Tube along points [x,y,z,r]. aux(t,v) -> [u,v,flex,glow]
	tube( pts, seg, col, aux, cap = true ) {
		const n = pts.length, b = this.count; let N = null;
		const T = i => { const a = pts[ max( 0, i - 1 ) ], c = pts[ min( n - 1, i + 1 ) ], d = [ c[ 0 ] - a[ 0 ], c[ 1 ] - a[ 1 ], c[ 2 ] - a[ 2 ] ], l = hypot( ...d ) || 1; return d.map( q => q / l ); };
		for ( let i = 0; i < n; i ++ ) {
			const t = T( i ); if ( ! N ) N = abs( t[ 1 ] ) < .9 ? [ 0, 1, 0 ] : [ 1, 0, 0 ];
			const k = N[ 0 ] * t[ 0 ] + N[ 1 ] * t[ 1 ] + N[ 2 ] * t[ 2 ]; N = N.map( ( q, m ) => q - k * t[ m ] ); const l = hypot( ...N ) || 1; N = N.map( q => q / l );
			const B = [ t[ 1 ] * N[ 2 ] - t[ 2 ] * N[ 1 ], t[ 2 ] * N[ 0 ] - t[ 0 ] * N[ 2 ], t[ 0 ] * N[ 1 ] - t[ 1 ] * N[ 0 ] ];
			const r1 = pts[ min( n - 1, i + 1 ) ][ 3 ] - pts[ max( 0, i - 1 ) ][ 3 ], pa = pts[ max( 0, i - 1 ) ], pc = pts[ min( n - 1, i + 1 ) ], sl = - r1 / ( hypot( pc[ 0 ] - pa[ 0 ], pc[ 1 ] - pa[ 1 ], pc[ 2 ] - pa[ 2 ] ) || 1 );
			for ( let j = 0; j <= seg; j ++ ) { const v = j / seg, c = cos( v * TAU ), s = sin( v * TAU ), d = [ 0, 1, 2 ].map( m => N[ m ] * c + B[ m ] * s ), P = pts[ i ], nn = d.map( ( q, m ) => q + t[ m ] * sl ), l2 = hypot( ...nn ), a = aux( i / ( n - 1 ), v ); this.v( P[ 0 ] + d[ 0 ] * P[ 3 ], P[ 1 ] + d[ 1 ] * P[ 3 ], P[ 2 ] + d[ 2 ] * P[ 3 ], nn[ 0 ] / l2, nn[ 1 ] / l2, nn[ 2 ] / l2, typeof col === 'function' ? col( i / ( n - 1 ), v ) : col, a[ 0 ], a[ 1 ], a[ 2 ], a[ 3 ] ?? 0 ); }
		}
		const w = seg + 1; for ( let i = 0; i < n - 1; i ++ ) for ( let j = 0; j < seg; j ++ ) { const q = b + i * w + j; this.i.push( q, q + 1, q + w, q + 1, q + w + 1, q + w ); }
		if ( cap ) for ( const [ i, s ] of [ [ 0, - 1 ], [ n - 1, 1 ] ] ) { const t = T( i ), P = pts[ i ], c0 = typeof col === 'function' ? col( i ? 1 : 0, 0 ) : col, a = aux( i ? 1 : 0, 0 ), k = this.v( P[ 0 ] + t[ 0 ] * s * P[ 3 ] * .5, P[ 1 ] + t[ 1 ] * s * P[ 3 ] * .5, P[ 2 ] + t[ 2 ] * s * P[ 3 ] * .5, t[ 0 ] * s, t[ 1 ] * s, t[ 2 ] * s, c0, a[ 0 ], a[ 1 ], a[ 2 ], a[ 3 ] ?? 0 ); for ( let j = 0; j < seg; j ++ ) { const q = b + i * w + j; s > 0 ? this.i.push( q, q + 1, k ) : this.i.push( q + 1, q, k ); } }
	}
	ball( x, y, z, rx, ry, rz, nu, nv, col, aux = () => [ 0, 0, 0, 0 ] ) { this.grid( nu, nv, ( u, v ) => { const a = u * PI, b = - v * TAU, s = sin( a ); return [ x + rx * s * cos( b ), y + ry * cos( a ), z + rz * s * sin( b ) ]; }, col, aux, true ); }
	done() { return { p: new Float32Array( this.p ), n: new Float32Array( this.n ), c: new Float32Array( this.c ), a: new Float32Array( this.a ), i: new Uint32Array( this.i ) }; }
}
export const curve = ( pts, s ) => { // smooth interpolation of [s, ...values]
	let i = 0; while ( i < pts.length - 2 && s > pts[ i + 1 ][ 0 ] ) i ++;
	const a = pts[ max( 0, i - 1 ) ], b = pts[ i ], c = pts[ i + 1 ], d = pts[ min( pts.length - 1, i + 2 ) ], t = min( 1, max( 0, ( s - b[ 0 ] ) / ( c[ 0 ] - b[ 0 ] ) ) ), h = c[ 0 ] - b[ 0 ], o = [];
	for ( let k = 1; k < b.length; k ++ ) { const m0 = ( c[ k ] - a[ k ] ) / ( ( c[ 0 ] - a[ 0 ] ) || 1 ) * h, m1 = ( d[ k ] - b[ k ] ) / ( ( d[ 0 ] - b[ 0 ] ) || 1 ) * h, t2 = t * t, t3 = t2 * t; o.push( ( 2 * t3 - 3 * t2 + 1 ) * b[ k ] + ( t3 - 2 * t2 + t ) * m0 + ( 3 * t2 - 2 * t3 ) * c[ k ] + ( t3 - t2 ) * m1 ); }
	return o;
};
const mixc = ( a, b, t ) => a.map( ( q, i ) => q + ( ( b[ i ] ?? 0 ) - q ) * t );

// ---------- Fish. Nose at +x .5, body length 1. Profile rows: [s, half height, half width, centre y]. aux.w: 0 scales, 1 fin, 2 eye
export const SPECIES = [
	{ name: 'Pholidophorus', prof: [ [ 0, .012, .008, 0 ], [ .06, .055, .035, 0 ], [ .2, .105, .055, 0 ], [ .4, .125, .06, - .005 ], [ .65, .09, .042, 0 ], [ .85, .042, .018, 0 ], [ .93, .036, .010, 0 ] ], back: [ .012, .085, .120 ], side: [ .62, .72, .74 ], belly: [ .95, .97, .95 ], stripe: [ .10, .38, .42 ], mir: .92, pat: [ 2, 11, .70 ], ink: [ .008, .040, .060 ], irid: .7, tail: [ .2, .19, .45 ], dorsal: [ .5, .16, .1 ], anal: [ .7, .1, .06 ], pelvic: .07, pect: .1, eye: .021, size: [ .24, .34 ], n: 190, schools: 9, speed: 1.5, y: [ - 18, - 6 ], amp: .075 },
	{ name: 'Leptolepis', prof: [ [ 0, .01, .008, 0 ], [ .07, .045, .03, 0 ], [ .25, .085, .045, 0 ], [ .5, .085, .04, 0 ], [ .8, .036, .016, 0 ], [ .93, .028, .008, 0 ] ], back: [ .012, .080, .170 ], side: [ .66, .76, .80 ], belly: [ .96, .98, .97 ], stripe: [ .08, .42, .60 ], mir: 1, irid: .9, tail: [ .18, .16, .5 ], dorsal: [ .48, .12, .09 ], anal: [ .72, .09, .05 ], pelvic: .05, pect: .08, eye: .02, size: [ .13, .19 ], n: 240, schools: 8, speed: 1.7, y: [ - 14, - 4 ], amp: .08 },
	{ name: 'Dapedium', prof: [ [ 0, .02, .015, - .02 ], [ .05, .10, .04, 0 ], [ .2, .245, .07, .02 ], [ .42, .32, .08, .02 ], [ .65, .23, .06, .01 ], [ .83, .07, .03, 0 ], [ .92, .06, .015, 0 ] ], back: [ .50, .060, .020 ], side: [ .90, .22, .030 ], belly: [ .97, .52, .22 ], stripe: [ .95, .34, .040 ], mir: .15, pat: [ 3, 3.4, .92 ], ink: [ .93, .93, .90 ], irid: .55, tail: [ .17, .2, .2 ], dorsal: [ .46, .1, .36 ], anal: [ .62, .09, .22 ], pelvic: .06, pect: .12, eye: .03, size: [ .4, .62 ], n: 20, schools: 6, speed: .8, y: [ - 21, - 9 ], amp: .06 },
	{ name: 'Lepidotes', prof: [ [ 0, .02, .02, - .02 ], [ .06, .08, .05, - .01 ], [ .2, .155, .085, 0 ], [ .42, .18, .095, 0 ], [ .68, .12, .06, 0 ], [ .86, .062, .03, 0 ], [ .93, .058, .016, 0 ] ], back: [ .010, .010, .013 ], side: [ .040, .038, .044 ], belly: [ .20, .18, .16 ], stripe: [ .09, .08, .10 ], mir: .35, irid: .3, tail: [ .19, .19, .25 ], dorsal: [ .6, .14, .13 ], anal: [ .76, .1, .07 ], pelvic: .09, pect: .14, eye: .02, size: [ .9, 1.4 ], n: 6, schools: 4, speed: .8, y: [ - 22, - 12 ], amp: .06 },
	{ name: 'Hypsocormus', prof: [ [ 0, .012, .01, 0 ], [ .08, .05, .035, 0 ], [ .25, .105, .065, 0 ], [ .45, .115, .07, 0 ], [ .7, .065, .04, 0 ], [ .88, .02, .016, 0 ], [ .94, .018, .010, 0 ] ], back: [ .008, .028, .095 ], side: [ .42, .54, .62 ], belly: [ .95, .97, .97 ], stripe: [ .05, .22, .48 ], mir: .75, pat: [ 1, 15, .50 ], ink: [ .004, .012, .040 ], irid: .4, tail: [ .15, .28, .75 ], dorsal: [ .56, .15, .1 ], anal: [ .72, .09, .12 ], pelvic: .04, pect: .22, eye: .019, size: [ 1.0, 1.5 ], n: 9, schools: 3, speed: 2.6, y: [ - 15, - 5 ], amp: .055 },
	{ name: 'Aspidorhynchus', prof: [ [ 0, .003, .003, .004 ], [ .12, .012, .01, .004 ], [ .2, .032, .024, 0 ], [ .32, .054, .036, 0 ], [ .6, .056, .036, 0 ], [ .82, .03, .017, 0 ], [ .93, .022, .008, 0 ] ], back: [ .012, .100, .075 ], side: [ .60, .72, .66 ], belly: [ .95, .97, .94 ], stripe: [ .06, .34, .28 ], mir: .85, irid: .5, tail: [ .12, .12, .55 ], dorsal: [ .75, .08, .07 ], anal: [ .74, .08, .07 ], pelvic: .05, pect: .07, eye: .013, eyeAt: .215, size: [ .7, 1.0 ], n: 12, schools: 6, speed: 1.9, y: [ - 13, - 3 ], amp: .05 },
	{ name: 'Holophagus', prof: [ [ 0, .025, .025, - .01 ], [ .07, .075, .05, 0 ], [ .22, .125, .07, 0 ], [ .45, .135, .07, 0 ], [ .7, .095, .045, 0 ], [ .86, .06, .02, 0 ], [ .97, .02, .006, 0 ] ], back: [ .010, .014, .035 ], side: [ .030, .045, .095 ], belly: [ .10, .12, .17 ], stripe: [ .04, .06, .12 ], mir: .08, pat: [ 5, 12, .70 ], ink: [ .75, .80, .85 ], irid: .25, tail: [ .13, .12, .02, 1 ], dorsal: [ .36, .15, .12 ], dorsal2: [ .62, .13, .06 ], anal: [ .7, .12, .06 ], pelvic: .14, pect: .17, eye: .02, size: [ .9, 1.4 ], n: 3, schools: 4, speed: .55, y: [ - 23, - 15 ], amp: .045 },
	{ name: 'Hybodus', prof: [ [ 0, .02, .025, .005 ], [ .07, .055, .055, .005 ], [ .22, .088, .078, 0 ], [ .4, .098, .08, 0 ], [ .65, .06, .045, .005 ], [ .84, .03, .022, .012 ], [ .97, .016, .008, .05 ] ], back: [ .10, .11, .105 ], side: [ .28, .295, .28 ], belly: [ .90, .91, .87 ], stripe: [ .1, .1, .09 ], mir: .05, irid: 0, tail: [ .2, .2, .8, 2 ], dorsal: [ .34, .14, .11 ], dorsal2: [ .64, .1, .08 ], spine: 1, anal: [ .78, .06, .06 ], pelvic: .08, pect: .2, eye: .011, size: [ 2.0, 2.8 ], n: 1, schools: 5, speed: 1.3, y: [ - 20, - 7 ], amp: .07 },
	{ name: 'Leedsichthys', prof: [ [ 0, .045, .05, - .01 ], [ .04, .078, .075, - .005 ], [ .15, .112, .098, 0 ], [ .35, .128, .1, 0 ], [ .6, .09, .066, 0 ], [ .84, .032, .026, 0 ], [ .94, .024, .012, 0 ] ], back: [ .012, .030, .060 ], side: [ .10, .17, .23 ], belly: [ .74, .80, .80 ], stripe: [ .20, .28, .32 ], mir: .12, pat: [ 5, 16, .35 ], ink: [ .30, .42, .46 ], irid: .1, tail: [ .14, .24, .7 ], dorsal: [ .52, .09, .12 ], anal: [ .74, .05, .07 ], pelvic: .10, pect: .24, eye: .019, eyeAt: .098, size: [ 10, 10 ], n: 1, schools: 2, speed: 1.1, y: [ - 13, - 9 ], amp: .05 },
	// Fresh water only: they live in no sea, so they have no schools out there.
	{ name: 'Coccolepis', prof: [ [ 0, .014, .012, 0 ], [ .06, .048, .034, 0 ], [ .2, .088, .05, 0 ], [ .42, .092, .046, 0 ], [ .68, .058, .028, 0 ], [ .86, .030, .014, .006 ], [ .95, .018, .006, .022 ] ], back: [ .055, .060, .020 ], side: [ .46, .40, .17 ], belly: [ .90, .88, .74 ], stripe: [ .20, .15, .05 ], mir: .30, pat: [ 5, 15, .50 ], ink: [ .025, .025, .010 ], irid: .35, tail: [ .19, .17, .7, 2 ], dorsal: [ .52, .15, .12 ], anal: [ .70, .10, .08 ], pelvic: .07, pect: .10, eye: .024, size: [ .14, .30 ], amp: .085, n: 0, schools: 0, speed: 1, y: [ - 3, - 2 ] },
	{ name: 'Ceratodus', prof: [ [ 0, .030, .034, - .012 ], [ .06, .062, .056, - .004 ], [ .2, .092, .072, 0 ], [ .42, .098, .070, 0 ], [ .66, .078, .044, 0 ], [ .84, .048, .018, 0 ], [ .97, .014, .005, 0 ] ], back: [ .050, .062, .030 ], side: [ .19, .20, .095 ], belly: [ .52, .44, .25 ], stripe: [ .085, .095, .045 ], irid: .08, tail: [ .17, .10, .02, 1 ], dorsal: [ .46, .09, .46 ], anal: [ .72, .07, .22 ], pelvic: .09, pect: .15, eye: .014, eyeAt: .085, size: [ .55, 1.35 ], amp: .085, n: 0, schools: 0, speed: 1, y: [ - 3, - 2 ] },
	// Fire fish of the crater lake. Not of this world, and caught nowhere else.
	{ name: 'Homura', fire: 1, prof: [ [ 0, .012, .010, 0 ], [ .06, .056, .036, 0 ], [ .2, .118, .056, 0 ], [ .42, .138, .058, 0 ], [ .68, .080, .036, 0 ], [ .86, .036, .015, 0 ], [ .93, .032, .009, 0 ] ], back: [ .30, .022, .006 ], side: [ .62, .085, .012 ], belly: [ .85, .32, .050 ], stripe: [ .95, .50, .08 ], irid: .15, tail: [ .26, .25, .55 ], dorsal: [ .36, .20, .28 ], anal: [ .64, .15, .16 ], pelvic: .12, pect: .17, eye: .024, size: [ .18, .38 ], amp: .085, n: 0, schools: 0, speed: 1, y: [ - 3, - 2 ] },
	{ name: 'Magmadai', fire: 1, prof: [ [ 0, .022, .018, - .02 ], [ .05, .092, .045, 0 ], [ .2, .225, .078, .015 ], [ .42, .275, .085, .012 ], [ .66, .185, .058, .006 ], [ .84, .066, .028, 0 ], [ .92, .058, .014, 0 ] ], back: [ .22, .014, .005 ], side: [ .56, .055, .010 ], belly: [ .88, .25, .035 ], stripe: [ 1, .42, .05 ], irid: .15, tail: [ .23, .26, .40 ], dorsal: [ .34, .15, .42 ], anal: [ .62, .13, .20 ], pelvic: .12, pect: .20, eye: .026, size: [ .45, .95 ], amp: .085, n: 0, schools: 0, speed: 1, y: [ - 3, - 2 ] },
	{ name: 'Enryu', fire: 1, prof: [ [ 0, .016, .016, 0 ], [ .08, .044, .034, 0 ], [ .2, .070, .050, 0 ], [ .4, .076, .052, 0 ], [ .62, .062, .040, 0 ], [ .82, .038, .022, 0 ], [ .97, .014, .006, 0 ] ], back: [ .13, .008, .004 ], side: [ .46, .038, .008 ], belly: [ .92, .36, .060 ], stripe: [ 1, .58, .10 ], irid: .15, tail: [ .20, .18, .50 ], dorsal: [ .20, .13, .62 ], anal: [ .60, .10, .32 ], pelvic: .13, pect: .24, eye: .017, eyeAt: .075, size: [ 1.3, 2.6 ], amp: .085, n: 0, schools: 0, speed: 1, y: [ - 3, - 2 ] },
];
export function fishModel( S, hi ) {
	const small = S.size[ 1 ] < .4, B = new Builder(), nu = hi ? ( small ? 22 : 44 ) : small ? 8 : 14, nv = hi ? ( small ? 12 : 22 ) : small ? 5 : 8, end = S.prof[ S.prof.length - 1 ][ 0 ];
	const flex = s => s;
	B.grid( nu, nv, ( u, v ) => { const s = pow( u, 1.25 ) * end, [ h, w, c ] = curve( S.prof, s ), a = v * TAU, k = cos( a ), q = sin( a ); return [ .5 - s, c + h * k, w * q * ( .82 + .18 * abs( q ) ) ]; },
		( u, v ) => { const y = cos( v * TAU ); let c = y > .06 ? mixc( S.side, S.back, min( 1, ( y - .06 ) / .42 ) ) : mixc( S.side, S.belly, min( 1, ( .06 - y ) / .8 ) ); c = mixc( c, S.stripe, .75 * max( 0, 1 - abs( y - .12 ) / .20 ) ); return [ ...c, S.fire ? S.irid : ( S.mir ?? 0 ) * min( 1, max( 0, ( .50 - y ) / .42 ) ) * ( y < - .7 ? .75 : 1 ) ]; }, // alpha: how much of a mirror the scales are, most of all along the flank
		( u, v ) => [ pow( u, 1.25 ) * end, v, flex( pow( u, 1.25 ) * end ), 0 ], true );
	const finC = [ ...mixc( S.side, S.stripe, .55 ).map( ( q, i ) => i < 3 ? q * ( S.mir < .5 && ! S.fire ? .80 : .55 ) : q ), S.irid * .5 ], fn = hi && ! small ? 8 : small && ! hi ? 2 : 3, fm = hi && ! small ? 9 : small && ! hi ? 1 : 3;
	// Fin sheet: base from s0 to s1 along the body edge, swept back.
	const fin = ( s0, len, ht, dir, sweep ) => B.grid( fn, fm, ( u, v ) => { const s = s0 + u * len, [ h, , c ] = curve( S.prof, s ), e = ht * pow( 1 - u, .7 ) * ( .35 + .65 * min( 1, ( u + .12 ) * 5 ) ) + ht * .12; return [ .5 - s - v * sweep * ht * ( 1 - u * .3 ), c + dir * ( h * .9 + v * e ), 0 ]; }, finC, ( u, v ) => [ v, u, s0 + u * len, 1 ] );
	fin( S.dorsal[ 0 ], S.dorsal[ 2 ], S.dorsal[ 1 ], 1, .9 ); if ( S.dorsal2 ) fin( S.dorsal2[ 0 ], S.dorsal2[ 2 ], S.dorsal2[ 1 ], 1, .8 );
	fin( S.anal[ 0 ], S.anal[ 2 ], S.anal[ 1 ], - 1, .9 );
	if ( S.finlets ) for ( let i = 1; i < S.finlets; i ++ ) fin( S.dorsal[ 0 ] + i * .53 / S.finlets, S.dorsal[ 2 ], S.dorsal[ 1 ], 1, .8 );
	const thorn = ( a, b, r, s ) => B.tube( [ [ ...a, r ], [ ( a[ 0 ] + b[ 0 ] ) / 2, ( a[ 1 ] + b[ 1 ] ) / 2, ( a[ 2 ] + b[ 2 ] ) / 2, r * .7 ], [ ...b, r * .12 ] ], 5, [ .75, .70, .58, 0 ], () => [ 0, 0, s, 2.5 ] );
	if ( S.saw ) for ( let i = 0; i < 17; i ++ ) for ( const z of [ 1, - 1 ] ) { const s = .012 + i / 16 * S.saw, [ , w, c ] = curve( S.prof, s ); thorn( [ .5 - s, c, z * w * .8 ], [ .493 - s, c, z * ( w + .030 ) ], .0045, s ); }
	if ( S.horns ) { const [ s, d ] = S.horns, [ h, w, c ] = curve( S.prof, s ); thorn( [ .5 - s, c + d * h * .85, 0 ], [ .38 - s, c + d * ( h + .13 ), 0 ], .016, s ); for ( const z of [ 1, - 1 ] ) thorn( [ .5 - s, c - h * .25, z * w * .85 ], [ .36 - s, c - h * .2, z * ( w + .13 ) ], .014, s ); }
	if ( S.spine ) for ( const d of [ S.dorsal, S.dorsal2 ] ) { if ( d[ 1 ] < .06 ) continue; const h = curve( S.prof, d[ 0 ] )[ 0 ]; B.tube( [ [ .505 - d[ 0 ], h * .8, 0, .008 ], [ .49 - d[ 0 ], h + d[ 1 ] * .5, 0, .005 ], [ .46 - d[ 0 ], h + d[ 1 ] * .85, 0, .001 ] ], 5, [ .75, .7, .58, 0 ], () => [ 0, 0, d[ 0 ], 2.5 ] ); }
	{ const [ len, span, fork, kind ] = S.tail, s0 = end - .02, [ h, , c ] = curve( S.prof, end );
		B.grid( hi && ! small ? 14 : 6, hi && ! small ? 7 : small && ! hi ? 1 : 3, ( u, v ) => { const t = u * 2 - 1, at = abs( t ); let sp = span, L = len * ( 1 - fork * ( 1 - pow( at, .8 ) ) ); if ( kind === 1 ) L = len * sqrt( max( .02, 1 - t * t * .8 ) ); if ( kind === 2 && t < 0 ) { sp *= .5; L *= .6; } return [ .5 - s0 - v * L, c + t * ( h * .95 + ( sp - h ) * pow( v, .8 ) ), 0 ]; }, finC, ( u, v ) => [ v, u, min( 1.15, s0 + v * len ), 1 ] ); }
	for ( const z of [ 1, - 1 ] ) {
		const pair = ( s, ln, y, w, sp ) => { const [ h, wd, c ] = curve( S.prof, s ); B.grid( fn, fm, ( u, v ) => { const L = ln * pow( v, .9 ), wid = ln * w * ( .34 + 1.9 * v * Math.exp( - 2.3 * v ) ) * sqrt( max( .01, 1 - pow( v, 3.2 ) ) ) * ( u - .3 ), cam = ln * .05 * sin( u * PI ) * ( 1 - v ); return [ .5 - s - wid - L * .5 - ln * .28 * v * v, c + y * h - L * sp + wid * .15 + cam, z * ( wd * .66 + L * .62 ) ]; }, finC, ( u, v ) => [ v, u, s + v * .04, 1 ] ); };
		if ( S.pect ) pair( .24, S.pect, - .5, .42, .3 ); if ( S.pelvic ) pair( .53, S.pelvic, - .88, .5, .5 );
		const es = S.eyeAt ?? .1, [ h, w, c ] = curve( S.prof, es ), e = S.eye;
		B.ball( .5 - es, c + h * ( S.flat ? .86 : .28 ), z * w * ( S.flat ? .34 : .86 ), e, S.flat ? e * .6 : e, S.flat ? e : e * .55, hi ? ( small ? 5 : 11 ) : small ? 2 : 4, hi ? ( small ? 7 : 18 ) : small ? 3 : 5, ( u, v ) => { const r = hypot( cos( u * PI ), sin( u * PI ) * cos( v * TAU ) ); return r < .55 ? [ .004, .004, .006, 0 ] : r < .82 ? [ .85, .68, .3, .3 ] : [ .2, .2, .18, 0 ]; }, () => [ 0, 0, es, 2 ] );
	}
	return B.done();
}

// ---------- Crinoid hanging from y=0 downwards: stem, cup, feathered arms. flex grows along the hang.
export function crinoid( hi, seed ) {
	const R = rng( seed ), B = new Builder(), H = 1, crown = .78, sg = hi ? 26 : 8, pts = [];
	for ( let i = 0; i <= sg; i ++ ) { const t = i / sg; pts.push( [ .022 * sin( t * 5 + seed ), - t * crown, .022 * cos( t * 4.2 + seed ) - .022 * cos( seed ), .0034 * ( 1 + ( hi && i % 2 ? .09 : 0 ) ) * ( 1.15 - .3 * t ) ] ); }
	const [ ex, ey, ez ] = pts[ sg ], stem = [ .20, .15, .05, .15 ];
	B.tube( pts, hi ? 8 : 5, ( t ) => mixc( mixc( [ .055, .040, .026, 0 ], stem, min( 1, t * 14 ) ), [ .30, .19, .06, .3 ], t ), t => [ t, 0, t * crown, 0 ], false );
	{ const r0 = pts[ 0 ], dark = [ .034, .031, .026, 0 ], foot = t => mixc( [ .022, .022, .020, 0 ], dark, t ); B.tube( [ [ r0[ 0 ], .010, r0[ 2 ], .019 ], [ r0[ 0 ], - .002, r0[ 2 ], .0125 ], [ r0[ 0 ], - .009, r0[ 2 ], .0068 ], [ r0[ 0 ], - .024, r0[ 2 ], .0038 ] ], hi ? 9 : 5, foot, () => [ 0, 0, 0, 0 ], false ); // holdfast: a flared foot and rootlets gripping the bark
		for ( let k = 0; k < ( hi ? 7 : 4 ); k ++ ) { const a = k * 2.39996 + seed, l = R.range( .018, .036 ), P = []; for ( let i = 0; i <= 4; i ++ ) { const t = i / 4; P.push( [ r0[ 0 ] + cos( a + t * .5 ) * ( .006 + l * t ), - .006 + .022 * t, r0[ 2 ] + sin( a + t * .5 ) * ( .006 + l * t ), .0042 * ( 1.1 - t * .75 ) ] ); } B.tube( P, hi ? 5 : 3, foot( .6 ), () => [ 0, 0, 0, 0 ], false ); } }
	B.ball( ex, ey - .01, ez, .0135, .02, .0135, hi ? 6 : 4, hi ? 8 : 5, [ .34, .2, .06, .35 ], () => [ 1, 0, crown, 0 ] );
	const arms = hi ? 18 : 10, seg = hi ? 13 : 6;
	for ( let k = 0; k < arms; k ++ ) {
		const a = k / arms * TAU + R() * .2, inner = k % 2, len = ( inner ? .19 : .235 ) * R.range( .85, 1.12 ), open = ( inner ? .5 : 1 ) * R.range( .8, 1.2 ), P = [];
		for ( let i = 0; i <= seg; i ++ ) { const t = i / seg, r = .011 + open * len * ( .62 * sin( min( 1, t * 1.05 ) * 2.0 ) ) , y = - .018 - len * ( t * .95 - .12 * t * t ); P.push( [ ex + cos( a + t * .25 ) * r, ey + y, ez + sin( a + t * .25 ) * r, .0032 * ( 1 - t * .72 ) ] ); }
		const c0 = [ .30, .19, .04, .5 ], c1 = [ .10, .23, .05, .8 ], tip = [ .52, .36, .07, .9 ];
		B.tube( P, hi ? 4 : 3, t => mixc( c0, c1, t ), t => [ t, 0, crown + t * .24, .15 * t ], false );
		// Pinnules: two rows of slender blades per arm.
		const sub = hi ? 2 : 1;
		for ( let i = 1; i < seg * sub; i ++ ) for ( const sd of [ - 1, 1 ] ) {
			const g = i / sub, q = min( seg - 1, Math.floor( g ) ), f = g - q, A = P[ q ], C = P[ q + 1 ], t = g / seg, o = [ 0, 1, 2 ].map( m => A[ m ] + ( C[ m ] - A[ m ] ) * f ), T = [ 0, 1, 2 ].map( m => C[ m ] - A[ m ] ), tl = hypot( ...T );
			const sx = - sin( a ) * sd, sz = cos( a ) * sd, l = .052 * sin( PI * min( 1, .16 + t * .86 ) ) * ( hi ? 1 : 1.12 ) + .008, wd = hi ? .0022 : .0085;
			const d = [ sx * .8 + T[ 0 ] / tl * .65, T[ 1 ] / tl * .65, sz * .8 + T[ 2 ] / tl * .65 ], nx = cos( a ) * .8, ny = .6, nz = sin( a ) * .8, tw = i % 2 ? .72 : - .72, u = [ T[ 0 ] / tl * .70 + cos( a ) * tw, T[ 1 ] / tl * .70, T[ 2 ] / tl * .70 + sin( a ) * tw ].map( m => m * wd ), fx = crown + t * .24; // blades set at a slant, so a crown is as airy from the front as from the side
			const cm = mixc( c1, tip, .36 + .18 * R() ), b = B.count;
			B.v( o[ 0 ] - u[ 0 ], o[ 1 ] - u[ 1 ], o[ 2 ] - u[ 2 ], nx, ny, nz, c1, t, 0, fx, 0 ); B.v( o[ 0 ] + u[ 0 ], o[ 1 ] + u[ 1 ], o[ 2 ] + u[ 2 ], nx, ny, nz, c1, t, 0, fx, 0 );
			B.v( o[ 0 ] + d[ 0 ] * l * .6 - u[ 0 ] * .7, o[ 1 ] + d[ 1 ] * l * .6 - u[ 1 ] * .7 - .002, o[ 2 ] + d[ 2 ] * l * .6 - u[ 2 ] * .7, nx, ny, nz, cm, t, .6, fx + .02, .2 ); B.v( o[ 0 ] + d[ 0 ] * l * .6 + u[ 0 ] * .7, o[ 1 ] + d[ 1 ] * l * .6 + u[ 1 ] * .7 - .002, o[ 2 ] + d[ 2 ] * l * .6 + u[ 2 ] * .7, nx, ny, nz, cm, t, .6, fx + .02, .2 );
			B.v( o[ 0 ] + d[ 0 ] * l, o[ 1 ] + d[ 1 ] * l - .006, o[ 2 ] + d[ 2 ] * l, nx, ny, nz, tip, t, 1, fx + .03, .9 );
			B.i.push( b, b + 1, b + 2, b + 1, b + 3, b + 2, b + 2, b + 3, b + 4 );
		}
	}
	return B.done();
}

// ---------- Reef builders. Base at y=0, height about 1.
const still = ( u, v ) => [ u, v, 0, 0 ];
// far: a third form for the middle of the haze, a few hundred triangles. All forms of one seed grow along the same lines, so nothing shifts when they change over.
export function staghorn( hi, seed, far ) { // Thecosmilia-like branching coral
	const R = rng( seed ), B = new Builder(), a0 = [ .20, .03, .22, .5 ], a1 = [ .86, .16, .62, .9 ], tip = [ 1, .72, .95, 1 ];
	const br = ( p, d, r, len, lv, t0 ) => { const n = 5, P = []; let q = [ ...p ], e = [ ...d ]; for ( let i = 0; i <= n; i ++ ) { P.push( [ ...q, r * ( 1 - .3 * i / n ) * ( hi ? 1 + .1 * sin( i * 2.3 + seed ) : far ? 1.12 : 1 ) ] ); e[ 0 ] += R.range( - .16, .16 ); e[ 2 ] += R.range( - .16, .16 ); e[ 1 ] += .09; const l = hypot( ...e ); e = e.map( m => m / l ); q = q.map( ( m, k ) => m + e[ k ] * len / n ); }
		const t1 = t0 + .3; B.tube( hi ? P : P.filter( ( _, i ) => i % 5 === 0 || i === 3 && ! far ), hi ? 7 : far ? 3 : 4, t => { const h = min( 1, t0 + t * .3 ); return lv === 0 && t > .72 ? mixc( a1, tip, ( t - .72 ) * 3.4 ) : mixc( a0, a1, h ); }, ( t, v ) => [ t0 + t * .3, v, 0, lv === 0 ? max( 0, t - .6 ) * .8 : 0 ], ! far );
		if ( lv > 0 ) { const m = lv === 2 ? 3 : 2 + ( R() > .5 ? 1 : 0 ); for ( let k = 0; k < m; k ++ ) { const a = k / m * TAU + R() * 1.4, s = R.range( .55, .95 ); br( P[ n ].slice( 0, 3 ), [ e[ 0 ] + cos( a ) * s, e[ 1 ], e[ 2 ] + sin( a ) * s ], r * .7, len * R.range( .72, .95 ), lv - 1, t1 ); } } };
	for ( let k = 0; k < 4; k ++ ) { const a = k / 4 * TAU + R(); br( [ cos( a ) * .055, - .02, sin( a ) * .055 ], [ cos( a ) * .55, .8, sin( a ) * .55 ], .058, .32, 2, 0 ); }
	B.ball( 0, - .03, 0, .215, .155, .200, hi ? 9 : 3, hi ? 18 : far ? 5 : 7, u => mixc( [ .30, .05, .30, .5 ], [ .14, .02, .16, .4 ], u ), ( u, v ) => [ 0, v, 0, 0 ] );
	return B.done();
}
export function vase( hi, seed ) { // open vase sponge with ribbed wall
	const R = rng( seed ), B = new Builder(), o = R() * 9, nu = hi ? 26 : 9, nv = hi ? 40 : 12;
	B.grid( nu, nv, ( u, v ) => { const a = v * TAU, out = u < .55, t = out ? u / .55 : 1 - ( u - .55 ) / .45 * .82, rib = 1 + .05 * sin( a * 14 ) * ( hi ? 1 : 0 ) + .06 * sin( a * 3 + o ) * t; const r = ( .1 + .33 * pow( t, 1.5 ) + .04 * sin( t * 7 ) ) * rib - ( out ? 0 : .045 ); const y = t + .05 * sin( a * 2 + o ) * t - ( out ? 0 : .01 ); return [ r * cos( a ), y - .04, r * sin( a ) ]; },
		( u ) => { const t = u < .55 ? u / .55 : 1; return u > .6 ? [ .16, .02, .2, .4 ] : mixc( [ .28, .04, .38, .6 ], [ .92, .26, .72, 1 ], pow( t, 2 ) ); }, ( u, v ) => [ u, v, 0, u > .48 && u < .6 ? .5 : 0 ], true );
	return B.done();
}
export function tubes( hi, seed, far ) { // cluster of tube sponges
	const R = rng( seed ), B = new Builder();
	B.ball( 0, - .05, 0, .27, .15, .27, hi ? 9 : far ? 3 : 4, hi ? 20 : far ? 6 : 8, u => mixc( [ .17, .045, .28, .25 ], [ .10, .02, .20, .2 ], u ), ( u, v ) => [ u * .3, v, 0, 0 ] );
	for ( let k = 0; k < 7; k ++ ) { const a = k * 2.4, d = .055 * sqrt( k ) * 1.7, h = R.range( .45, 1 ), r = R.range( .055, .085 ), lx = cos( a ) * d * 1.3, lz = sin( a ) * d * 1.3;
		B.grid( hi ? 18 : far ? 4 : 7, hi ? 16 : far ? 5 : 7, ( u, v ) => { const b = v * TAU, out = u < .7, t = out ? u / .7 : 1 - ( u - .7 ) / .3 * .5, q = r * ( .75 + .3 * t + ( hi ? .07 * sin( t * 26 + k ) : 0 ) ) * ( out ? 1 : .68 ); const f = .45 + .55 * min( 1, t * 2.2 ); return [ cos( a ) * d * f + lx * t * t + q * cos( b ), t * ( h + .10 ) - .10, sin( a ) * d * f + lz * t * t + q * sin( b ) ]; },
			u => u > .74 ? [ .1, .01, .12, .2 ] : mixc( [ .22, .05, .42, .7 ], [ .72, .3, .95, 1 ], min( 1, u / .7 ) ), ( u, v ) => [ u, v, 0, u > .62 && u < .76 ? .6 : 0 ], true ); }
	return B.done();
}
export function fan( hi, seed, far ) { // sea fan: flat lattice of fine branches
	const R = rng( seed ), B = new Builder(), c0 = [ .32, .02, .26, .6 ], c1 = [ .95, .12, .55, 1 ];
	const br = ( x, y, a, r, len, lv ) => { const n = 4, P = [], y0 = y; let b = a; for ( let i = 0; i <= n; i ++ ) { P.push( [ x, y, .03 * sin( x * 7 + y * 5 + seed ), r * ( 1 - .25 * i / n ) ] ); if ( i === n ) break; x += cos( b ) * len / n; y += sin( b ) * len / n; b += R.range( - .1, .1 ) + ( PI / 2 - b ) * .04; }
		const col = mixc( c0, c1, min( 1, ( 5 - lv ) / 4 ) ), aux = t => [ y, 0, max( 0, y0 + ( y - y0 ) * t ) * .35, lv === 0 ? .35 * t : 0 ];
		if ( ! far ) B.tube( hi && lv > 1 ? P : P.filter( ( _, i ) => i % ( hi || lv > 2 ? 2 : 4 ) === 0 ), hi ? lv > 1 ? 5 : 4 : 3, col, aux, false );
		else { const A = P[ 0 ], C = P[ n ], l = hypot( C[ 0 ] - A[ 0 ], C[ 1 ] - A[ 1 ] ) || 1, w = max( .0085, r * 1.3 ), u = ( C[ 1 ] - A[ 1 ] ) / l * w, v = - ( C[ 0 ] - A[ 0 ] ) / l * w, g = B.count, put = ( Q, s, t ) => { const a = aux( t ); B.v( Q[ 0 ] + u * s, Q[ 1 ] + v * s, Q[ 2 ], u / w * s * .6, v / w * s * .6, .8, col, a[ 0 ], a[ 1 ], a[ 2 ], a[ 3 ] ); }; put( A, 1, 0 ); put( A, - 1, 0 ); put( C, lv ? .8 : 0, 1 ); if ( lv ) put( C, - .8, 1 ); B.i.push( g, g + 1, g + 2 ); if ( lv ) B.i.push( g + 1, g + 3, g + 2 ); }
		if ( lv > 0 ) { br( x, y, b + R.range( .18, .5 ), r * .76, len * R.range( .8, .96 ), lv - 1 ); br( x, y, b - R.range( .18, .5 ), r * .76, len * R.range( .8, .96 ), lv - 1 ); } };
	for ( const a of [ 1.1, 1.57, 2.05 ] ) br( 0, - .04, a, .02, .27, 5 );
	return B.done();
}
export function dome( hi, seed ) { // Isastrea-like head coral; the shader adds the corallites
	const R = rng( seed ), B = new Builder(), o = R() * 9;
	B.grid( hi ? 20 : 8, hi ? 32 : 12, ( u, v ) => { const a = - v * TAU, t = u * 1.75, r = .5 * ( 1 + .1 * sin( a * 3 + o ) * sin( t ) ** 2 + .07 * sin( a * 5 + t * 4 + o ) * min( 1, t * t * t ) ); return [ r * sin( t ) * cos( a ), .62 * cos( t ) * r * 1.6 + .02, r * sin( t ) * sin( a ) ]; }, u => mixc( [ .74, .2, .66, .8 ], [ .24, .05, .32, .5 ], u ), ( u, v ) => [ u, v, 0, 3 ], true );
	return B.done();
}
export function plates( hi, seed, far ) { // stacked shelf coral on one gnarled stalk
	const R = rng( seed ), B = new Builder(); B.tube( [ [ 0, - .24, 0, .03 ], [ 0, - .20, 0, .10 ], [ .01, - .11, 0, .165 ], [ .01, - .01, 0, .18 ], [ .02, .10, .01, .15 ], [ - .01, .30, 0, .125 ], [ .01, .52, - .01, .10 ], [ 0, .74, 0, .07 ] ], hi ? 14 : far ? 5 : 8, t => mixc( [ .13, .03, .17, .3 ], [ .30, .06, .44, .7 ], t ), t => [ t, 0, 0, 0 ] );
	for ( let k = 0; k < 4; k ++ ) { const y = .12 + k * .22, r0 = ( .52 - k * .085 ) * R.range( .85, 1.15 ), ox = R.range( - .08, .08 ), oz = R.range( - .08, .08 ), o = R() * 9;
		B.grid( hi ? 15 : far ? 4 : 7, hi ? 52 : far ? 12 : 20, ( u, v ) => { const a = - v * TAU, top = u < .551, t = top ? min( 1, u / .55 ) : 1 - ( u - .55 ) / .45, r = r0 * sin( t * 1.5708 ) * ( 1 + .10 * sin( a * 3 + o ) + .05 * sin( a * 5 - o * 2 ) + .022 * sin( a * 9 + o ) * t ); return [ ox + r * cos( a ), y + .12 * t * t + ( .022 * sin( a * 4 + o ) + .012 * sin( a * 7 + o ) ) * t - ( top ? 0 : .035 + .16 * ( 1 - t ) ), oz + r * sin( a ) ]; }, u => { const t = u < .55 ? u / .55 : 1; return u > .6 ? [ .14, .02, .2, .3 ] : mixc( mixc( [ .10, .02, .16, .4 ], [ .3, .06, .46, .8 ], min( 1, t * 1.9 ) ), [ .98, .42, .85, 1 ], pow( t, 3 ) ); }, ( u, v ) => [ u, v, 0, u > .46 && u < .62 ? .55 : 0 ], true ); }
	return B.done();
}
export function frond( hi, seed ) { // ribbon algae
	const R = rng( seed ), B = new Builder();
	for ( let k = 0; k < ( hi ? 11 : 7 ); k ++ ) { const a = k * 2.4 + R(), h = R.range( .5, 1 ), w = R.range( .025, .045 ), ln = R.range( .1, .34 ), tw = R.range( - 1.5, 1.5 );
		B.grid( hi ? 14 : 6, 2, ( u, v ) => { const b = a + tw * u + 1.57, s = ( v - .5 ) * 2 * w * sin( PI * min( 1, .12 + u * .88 ) ) * ( hi ? 1 + .25 * sin( u * 22 + v * 3 ) : 1 ), r = .03 + ln * u * u; return [ cos( a ) * r + cos( b ) * s, u * h - .03, sin( a ) * r + sin( b ) * s ]; }, u => mixc( [ .16, .02, .09, .2 ], [ .62, .1, .3, .7 ], u ), ( u, v ) => [ u, v, u * h, .1 * u ] ); }
	return B.done();
}
export function anemone( hi, seed, far ) {
	const R = rng( seed ), B = new Builder(), n = 46, every = hi ? 1 : far ? 4 : 2; B.ball( 0, .05, 0, .2, .16, .2, hi ? 7 : 4, hi ? 12 : 6, [ .4, .06, .34, .5 ] );
	for ( let k = 0; k < n; k ++ ) { const t = ( k + .5 ) / n, a = k * 2.39996, e = t * 1.35, l = R.range( .42, .62 ) * ( 1 - .25 * t ), d = [ sin( e ) * cos( a ), cos( e ), sin( e ) * sin( a ) ], P = []; if ( k % every ) continue; const m = hi ? 5 : far ? 1 : 2; for ( let i = 0; i <= m; i ++ ) { const q = i / m; P.push( [ d[ 0 ] * ( .14 + l * q ), .08 + d[ 1 ] * .1 + l * q * d[ 1 ] + .2 * q * q * t, d[ 2 ] * ( .14 + l * q ), .021 * ( hi ? 1 : far ? 1.6 : 1.2 ) * ( 1 - .55 * q ) ] ); } B.tube( P, hi ? 5 : 3, q => mixc( [ .5, .08, .5, .7 ], [ 1, .55, .9, 1 ], q * q ), q => [ q, 0, q * .7, q > .8 ? .7 : 0 ], ! far ); }
	return B.done();
}
// ---------- Shells, lying on y=0.
export function ammonite( hi ) {
	const B = new Builder(), T = 3.6, K = .19, pts = hi ? 110 : 34, P = []; for ( let i = 0; i <= pts; i ++ ) { const a = i / pts * T * TAU, r = .5 * Math.exp( K * ( a - T * TAU ) ), w = r * .34 * ( hi ? 1 + .13 * max( 0, sin( a * 15 ) ) : 1 ); P.push( [ cos( a ) * ( r - w * .6 ), .14, sin( a ) * ( r - w * .6 ), w ] ); }
	B.tube( P, hi ? 12 : 6, t => mixc( [ .62, .38, .3, .5 ], [ .88, .74, .62, .9 ], t ), ( t, v ) => [ t, v, 0, 0 ] ); for ( let i = 1; i < B.p.length; i += 3 ) B.p[ i ] = .02 + ( B.p[ i ] ) * .8; return B.done();
}
export function bivalve( hi, seed ) { // ribbed scallop, and with seed 2 a curled Gryphaea
	const B = new Builder(), g = seed === 2; for ( const s of g ? [ 1 ] : [ 1, .35 ] ) B.grid( hi ? 12 : 5, hi ? 36 : 12, ( u, v ) => { const a = ( v - .5 ) * ( g ? 3.6 : 2.7 ), r = u * .5 * ( 1 + ( hi ? .025 * cos( v * 72 ) * u : 0 ) ), y = ( g ? .5 : .2 ) * sqrt( max( 0, 1 - pow( u * 1.9 - .85, 2 ) * .92 ) ) * cos( a * .5 ) * s; return [ sin( a ) * r, y + ( hi ? .012 * cos( v * 72 ) * u : 0 ) + ( s < 1 ? - .02 : 0 ), cos( a ) * r - .2 ]; }, ( u ) => mixc( g ? [ .32, .3, .3, .2 ] : [ .95, .72, .62, .5 ], g ? [ .55, .5, .45, .3 ] : [ .82, .4, .42, .7 ], .5 + .5 * sin( u * 20 ) ), still );
	return B.done();
}
export function belemnite( hi ) { const B = new Builder(), P = []; for ( let i = 0; i <= 8; i ++ ) { const t = i / 8; P.push( [ t - .5, .06, 0, .06 * sqrt( max( .01, 1 - pow( t, 3.5 ) ) ) ] ); } B.tube( P, hi ? 9 : 5, [ .5, .3, .16, .2 ], still ); return B.done(); }

// ---------- Driftwood, along x, unit length scale in metres.
export function log( L ) {
	const R = rng( L.seed ), B = new Builder(), n = 92, W = 44, P = [], c0 = [ .17, .105, .06, 0 ], c1 = [ .33, .24, .15, 0 ], o = R() * 9;
	const path = t => [ ( t - .5 ) * L.len, .15 * sin( t * 3.1 + o ) * ( L.len / 12 ), .55 * sin( t * 2.3 + o * 2 ) ], rad = t => L.rad * ( 1.12 - .62 * t ) * ( 1 + .12 * sin( t * 17 + o ) ) * ( t < .02 ? .8 : 1 );
	for ( let i = 0; i <= n; i ++ ) { const t = i / n; P.push( [ ...path( t ), rad( t ) ] ); }
	const bark = b => { for ( let q = b * 3, k = b; q < B.p.length; q += 3, k ++ ) { const v = B.a[ k * 4 + 1 ], u = B.a[ k * 4 ], s = .045 * ( sin( v * TAU * 7 + u * 9 ) + .6 * sin( v * TAU * 13 - u * 15 ) ) * L.rad * 1.6; for ( let m = 0; m < 3; m ++ ) B.p[ q + m ] += B.n[ q + m ] * s; } };
	B.tube( P, W, ( t, v ) => mixc( c0, c1, .5 + .5 * sin( v * TAU * 7 + t * 9 ) ), ( t, v ) => [ t * L.len / 2, v, 0, 0 ] ); bark( 0 );
	for ( let j = 0; j <= W; j ++ ) { const a = j % W * TAU / W, s = L.rad * ( .30 * sin( a + o ) + .20 * sin( a * 3 + o * 2 ) + .42 * pow( abs( sin( a * 4.5 + o ) ), 5 ) + .22 * pow( abs( sin( j % W * 2.399 ) ), 4 ) ); for ( const [ u, f ] of [ [ 0, 1 ], [ 1, .72 ], [ 2, .48 ], [ 3, .28 ], [ 4, .12 ] ] ) B.p[ ( ( n - u ) * ( W + 1 ) + j ) * 3 ] += s * f; for ( const u of [ 0, 1 ] ) { const i = ( ( n - u ) * ( W + 1 ) + j ) * 3, e = path( 1 - u / n ), f = u ? .93 : .80 - .14 * sin( j % W * 2.399 ) ** 2; for ( const q of [ 1, 2 ] ) B.p[ i + q ] = e[ q ] + ( B.p[ i + q ] - e[ q ] ) * f; } } B.p[ ( ( n + 1 ) * ( W + 1 ) + 1 ) * 3 ] -= L.rad * .75; // torn off: splinters round a hollow break
	for ( let k = 0; k < 9; k ++ ) { const root = k > 4, t = root ? .015 : R.range( .3, .97 ), p = path( t ), a = root ? k * 1.4 + R() : R() * TAU, l = root ? R.range( .8, 1.8 ) : R.range( .9, 2.8 ), Q = [], b = B.count; let d = root ? [ - .7, cos( a ) * .8, sin( a ) ] : [ .7, cos( a ) * .6, sin( a ) ], q = [ ...p ];
		for ( let i = 0; i <= 11; i ++ ) { Q.push( [ ...q, rad( t ) * ( root ? .42 : .34 ) * pow( 1 - i / 12, .8 ) ] ); d = d.map( m => m + R.range( - .2, .2 ) ); const m = hypot( ...d ); q = q.map( ( z, j ) => z + d[ j ] / m * l / 11 ); if ( q[ 1 ] > .75 ) q[ 1 ] = .75; }
		B.tube( Q, 9, ( u, v ) => mixc( c0, c1, .4 + .4 * sin( v * TAU * 4 ) ), ( u, v ) => [ u * l / 2, v, 0, 0 ] ); }
	const g = B.done(); g.path = path; g.rad = rad; const S = g.spine = new Float32Array( 41 * 3 ); for ( let i = 0; i <= 40; i ++ ) { const p = path( i / 40 ); S[ i * 3 ] = p[ 1 ]; S[ i * 3 + 1 ] = p[ 2 ]; S[ i * 3 + 2 ] = rad( i / 40 ); } return g;
}

// ---------- Fishing tackle
export function rod() { // along -z from the grip, 2.1 m. Shaft in neutral tones, jointed like bamboo; the rod's own colour comes from its tint
	const B = new Builder(), P = [], K = [ .13, .27, .40, .52, .63, .73, .82, .90 ], near = t => min( ...K.map( k => abs( t - k ) ) ); for ( let i = 0; i <= 150; i ++ ) { const t = i / 150; P.push( [ 0, 0, - t * 2.1, .0080 * ( 1 - t * .80 ) * ( 1 + .22 * Math.exp( - pow( near( t ) / .006, 2 ) ) ) ] ); } B.tube( P, 10, ( t, v ) => { const n = near( t ), k = n < .0035 ? .42 : n < .012 ? 1.12 : .86 + .10 * sin( v * TAU * 3 + t * 40 ) + .05 * sin( t * 300 ); return [ k, k, k, 0 ]; }, t => [ t, 0, t, 0 ] );
	B.tube( [ [ 0, 0, .28, .013 ], [ 0, 0, .2, .017 ], [ 0, 0, .05, .0155 ], [ 0, 0, - .16, .0155 ], [ 0, 0, - .2, .009 ] ], 12, [ .30, .185, .10, 0 ], () => [ 0, 0, 0, 1 ] );
	B.tube( [ [ - .025, - .05, - .06, .034 ], [ .025, - .05, - .06, .034 ] ], 18, [ .5, .42, .25, 0 ], () => [ 0, 0, 0, 1 ] ); B.tube( [ [ .03, - .05, - .06, .005 ], [ .06, - .05, - .06, .005 ], [ .06, - .085, - .06, .005 ], [ .09, - .085, - .06, .008 ] ], 7, [ .1, .08, .07, 0 ], () => [ 0, 0, 0, 1 ] );
	for ( const t of [ .3, .5, .68, .84, .985 ] ) { const Q = []; for ( let i = 0; i <= 10; i ++ ) { const a = i / 10 * TAU, r = .014 * ( 1.2 - t * .7 ); Q.push( [ cos( a ) * r, - .009 - r + sin( a ) * r, - t * 2.1, .0014 ] ); } B.tube( Q, 5, [ .6, .55, .4, 0 ], () => [ t, 0, t, 1 ], false ); }
	return B.done();
}
// A corked bottle with a rolled letter in it, neck up, its middle at y = 0. Two parts: the glass, and what is not glass.
export const BOTTLE = .26;
export function bottle() {
	const G = new Builder(), I = new Builder(), T = Math.PI * 2, lathe = ( B, R, n, col, wrap = 1 ) => B.grid( R.length - 1, n, ( u, v ) => { const [ y, r ] = R[ Math.round( u * ( R.length - 1 ) ) ], a = - v * T; return [ Math.cos( a ) * r * wrap, y, Math.sin( a ) * r * wrap ]; }, col, still, true );
	const R = [ [ - .116, 0 ], [ - .121, .018 ], [ - .128, .029 ], [ - .130, .034 ], [ - .127, .0385 ], [ - .120, .0405 ] ]; for ( let i = 1; i <= 6; i ++ ) R.push( [ - .120 + i * .0245, .0405 ] ); for ( let i = 1; i <= 9; i ++ ) { const t = i / 9; R.push( [ .027 + t * .040, .0140 + .0265 * ( 1 - t * t * ( 3 - 2 * t ) ) ] ); } R.push( [ .085, .0132 ], [ .101, .0130 ], [ .102, .0162 ], [ .107, .0170 ], [ .112, .0162 ], [ .1125, .0125 ] ); lathe( G, R, 40, [ .16, .34, .25, 0 ] );
	lathe( I, [ [ .088, 0 ], [ .088, .0105 ], [ .112, .0118 ], [ .124, .0124 ], [ .1255, .0112 ], [ .1255, 0 ] ], 22, ( u, v ) => { const k = .75 + .25 * Math.sin( v * 71 + u * 23 ) * Math.sin( v * 31 ); return [ .42 * k, .27 * k, .14 * k, 0 ]; } );
	const lean = ( x, y, z ) => [ x + ( y + .1 ) * .11, y, z + ( y + .1 ) * .05 ]; I.grid( 14, 84, ( u, v ) => { const a = v * T * 2.6, r = .0095 + .0075 * v + .0008 * Math.sin( u * 9 + v * 5 ); return lean( Math.cos( a ) * r - .008, - .116 + u * .135, Math.sin( a ) * r ); }, ( u, v ) => { const k = 1 - .16 * Math.pow( Math.abs( u * 2 - 1 ), 6 ) - .05 * Math.sin( u * 40 ) * Math.sin( v * 60 ); return [ .80 * k, .70 * k, .49 * k, 0 ]; }, still ); // the letter, rolled up
	{ const P = []; for ( let i = 0; i <= 28; i ++ ) { const a = i / 28 * T; P.push( [ ...lean( Math.cos( a ) * .0185 - .008, - .050 + .002 * Math.sin( a * 2 ), Math.sin( a ) * .0185 ), .0011 ] ); } I.tube( P, 6, [ .46, .10, .06, 0 ], still, false ); } return [ I.done(), G.done() ];
}
// Relics, about .2 m across, middle at y = 0. col.w: how much a spot glows; aux.x: 1 metal, 0 stone; aux.y: 1 on faces that shine.
export function relic( id ) {
	const B = new Builder(), T = Math.PI * 2, st = ( a, b, x ) => { const t = max( 0, min( 1, ( x - a ) / ( b - a ) ) ); return t * t * ( 3 - 2 * t ); }, metal = () => [ 1, 1, 0, 0 ], stone = () => [ 0, 0, 0, 0 ];
	if ( id === 'ring' ) { // a square-shouldered ring with twelve lit notches, and a thin one hanging free inside it
		const sq = a => { const c = Math.cos( a ), s = Math.sin( a ), k = Math.pow( Math.pow( abs( c ), 5 ) + Math.pow( abs( s ), 5 ), - .2 ); return [ c * k, s * k ]; };
		B.grid( 180, 40, ( u, v ) => { const a = u * T, [ c, s ] = sq( - v * T ), n = Math.cos( a * 12 ), cut = st( .93, .985, n ) * st( .2, .7, - c ) * .0035, r = .083 + c * ( .0155 - 0 ) + cut; return [ Math.cos( a ) * r, Math.sin( a ) * r, s * .0125 ]; }, ( u, v ) => { const a = u * T, c = Math.cos( - v * T ), n = Math.cos( a * 12 ), big = Math.round( u * 12 ) % 3 === 0 ? 1 : .55, line = st( .012, .004, abs( v - .25 ) ) + st( .012, .004, abs( v - .75 ) ); return [ .46, .50, .56, max( st( .955, .985, n ) * st( .1, .6, - c ) * big, line * .16 ) ]; }, metal, true );
		B.grid( 90, 14, ( u, v ) => { const a = u * T, b = - v * T, r = .050 + Math.cos( b ) * .0032, x = Math.cos( a ) * r, y = Math.sin( a ) * r, z = Math.sin( b ) * .0032; return [ x, y * .42 - z * .9, y * .9 + z * .42 ]; }, u => [ .75, .80, .85, .35 + .65 * st( .6, .95, Math.cos( u * T * 3 ) ) ], metal, true );
	} else if ( id === 'disc' ) { // a disc with five dimples round a boss, finely turned
		const dim = ( x, y ) => { let m = 9; for ( let i = 0; i < 5; i ++ ) { const a = i / 5 * T + T / 4; m = min( m, hypot( x - Math.cos( a ) * .062, y - Math.sin( a ) * .062 ) ); } return m; }, rise = ( r, x, y ) => .0085 * st( .1055, .099, r ) + .0035 * st( .032, .024, r ) - .0010 * st( .4, 1, Math.sin( r * 1500 ) ) * st( .076, .082, r ) * st( .100, .096, r ) - .0065 * st( .0185, .008, dim( x, y ) );
		for ( const d of [ 1, - 1 ] ) B.grid( 80, 150, ( u, v ) => { const a = d * v * T, r = u * .1055, x = Math.cos( a ) * r, y = Math.sin( a ) * r; return [ x, y, d * rise( r, x, y ) ]; }, ( u, v ) => { const a = d * v * T, r = u * .1055, q = dim( Math.cos( a ) * r, Math.sin( a ) * r ); return [ .60, .52, .40, max( st( .0165, .006, q ), .5 * st( .0022, .0006, abs( r - .036 ) ) ) ]; }, metal, true );
	} else if ( id === 'stone' ) { // a water-worn stone with a spiral sunk into both its faces
		const arm = ( x, y ) => { const r = hypot( x, y / 1.25 ), a = Math.atan2( y / 1.25, x ), q = ( r - .006 ) / .0145 - a / T; return r > .052 || r < .004 ? 1 : abs( q - Math.round( q ) ) * .0145; };
		B.grid( 150, 170, ( u, v ) => { const a = u * PI, b = - v * T, s = Math.sin( a ), x = s * Math.cos( b ), y = Math.cos( a ), z = s * Math.sin( b ), lump = 1 + .05 * Math.sin( x * 3.1 + y * 2.3 ) + .035 * Math.sin( y * 5.3 - z * 3.7 + 1 ) + .02 * Math.sin( x * 9 + z * 8 ), X = x * .072 * lump * ( 1 + .10 * y ), Y = y * .098 * lump, Z = Math.sign( z ) * Math.pow( abs( z ), .8 ) * .036 * lump; return [ X, Y, Z - Math.sign( Z ) * .0022 * st( .0026, .0008, arm( X, Y ) ) * st( .35, .7, abs( z ) ) ]; },
			( u, v ) => { const a = u * PI, b = - v * T, s = Math.sin( a ), x = s * Math.cos( b ), y = Math.cos( a ), z = s * Math.sin( b ), lump = 1 + .05 * Math.sin( x * 3.1 + y * 2.3 ) + .035 * Math.sin( y * 5.3 - z * 3.7 + 1 ) + .02 * Math.sin( x * 9 + z * 8 ); return [ .055, .058, .070, st( .0024, .0008, arm( x * .072 * lump * ( 1 + .10 * y ), y * .098 * lump ) ) * st( .35, .7, abs( z ) ) ]; }, stone, true );
	} else { // a six-sided wedge, point down, each face flat, with marks like nested angles
		const at = ( k, y ) => { const a = k / 6 * T + .3, t = ( .10 - y ) / .20, w = .040 * ( 1 - Math.pow( t, 1.5 ) ) + .002; return [ Math.cos( a ) * w * 1.15, y + ( t < .001 ? .016 * Math.cos( a - .8 ) : 0 ), Math.sin( a ) * w * .82 ]; }, mix3 = ( a, b, t ) => a.map( ( q, i ) => q + ( b[ i ] - q ) * t );
		for ( let k = 0; k < 6; k ++ ) { const deep = k % 2; B.grid( 70, 24, ( u, v ) => mix3( at( k + 1, .10 - u * .20 ), at( k, .10 - u * .20 ), v ), ( u, v ) => { const c = abs( v - .5 ); let g = 0; if ( deep ) for ( let i = 0; i < 4; i ++ ) g = max( g, st( .016, .005, abs( u - .17 - i * .115 + c * .16 ) ) * st( .36, .30, c ) ); g = max( g, .4 * st( .48, .5, c ) ); return [ .10, .145, .185, g ]; }, () => [ 0, 1, 0, 0 ] );
			B.grid( 6, 6, ( u, v ) => mix3( mix3( at( k + 1, .10 ), at( k, .10 ), v ), [ 0, .100, 0 ], u ), () => [ .17, .22, .27, 0 ], () => [ 0, 1, 0, 0 ] ); } }
	return B.done();
}
export function float_() { const B = new Builder(); B.ball( 0, 0, 0, .05, .065, .05, 14, 16, u => u < .47 ? [ .85, .04, .02, 0 ] : u < .53 ? [ .02, .02, .02, 0 ] : [ .9, .88, .82, 0 ] ); B.tube( [ [ 0, .05, 0, .006 ], [ 0, .17, 0, .005 ] ], 6, [ .95, .75, .05, 0 ], still ); return B.done(); }

// ---------- Skeletons, resting on y=0, facing +x.
const bone = ( u = .5 ) => mixc( [ .54, .48, .36, 0 ], [ .86, .82, .68, 0 ], u );
const seg = ( B, a, b, r0, r1, n = 7 ) => { const P = []; for ( let i = 0; i <= 6; i ++ ) { const t = i / 6; P.push( [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t, a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * t, ( r0 + ( r1 - r0 ) * t ) * ( .72 + .5 * pow( abs( t * 2 - 1 ), 2.5 ) ) ] ); } B.tube( P, n, bone( .7 ), still ); };
let BED = .05, J = rng( 9 ); // wear and tear: nothing in a grave stays in line
const vert = ( B, p, r, l, spine ) => {
	const o = ( J() - .5 ) * r * .22, y = p[ 1 ] + ( J() - .5 ) * r * .2, z = p[ 2 ] + o; B.tube( [ [ p[ 0 ] - l * .48, y, z, r ], [ p[ 0 ] - l * .36, y, z, r * .96 ], [ p[ 0 ] - l * .12, y, z, r * .74 ], [ p[ 0 ] + l * .12, y, z, r * .74 ], [ p[ 0 ] + l * .36, y, z, r * .96 ], [ p[ 0 ] + l * .48, y, z, r ] ], 12, bone( .45 + J() * .2 ), still );
	if ( spine <= 0 || J() < .05 ) return; const h = spine * ( J() < .10 ? .45 : .86 + J() * .2 ), le = ( J() - .5 ) * .16, w = l * .40, c = bone( .65 + J() * .2 );
	B.grid( 8, 10, ( u, v ) => { const a = v * TAU, k = w * ( 1.05 - .35 * u + .25 * pow( u, 6 ) ) * ( u > .97 ? .72 : 1 ), q = u > .97 ? 0 : r * ( .20 - .05 * u ); return [ p[ 0 ] - spine * .34 * u * u - spine * .06 + cos( a ) * k, y + r * .7 + h * u + ( u > .9 ? .02 * sin( a * 2 + o * 99 ) : 0 ), z + le * h * u + sin( a ) * q ]; }, u => mixc( c, bone( .3 ), pow( u, 5 ) * .6 ), still, true );
	for ( const s of [ 1, - 1 ] ) if ( J() > .12 ) B.tube( [ [ p[ 0 ], y + r * .55, z + s * r * .4, r * .2 ], [ p[ 0 ] - l * .1, y + r * .6, z + s * r * 1.15, r * .15 ], [ p[ 0 ] - l * .2, y + r * .5, z + s * r * 1.7, r * .07 ] ], 5, c, still, false );
};
const rib = ( B, p, s, len, r, sag ) => {
	const k = J(), end = k < .10 ? .28 + J() * .3 : 1, L = len * ( .9 + J() * .16 ), tw = ( J() - .5 ) * .28, c = J() * .25; if ( k > .94 ) return; // some broken off, some gone
	if ( k > .87 ) { const P = [], a0 = J() * 1.2 - .6 + ( s > 0 ? 1.57 : - 1.57 ); for ( let i = 0; i <= 10; i ++ ) { const t = i / 10, b = a0 + t * 1.5; P.push( [ p[ 0 ] + cos( b ) * L * .55 * t + tw, BED + .03 * sin( t * 3 ), p[ 2 ] + s * ( .55 + len * .35 ) + sin( b ) * L * .4 * t, r * ( .95 - .55 * t ) ] ); } B.tube( P, 7, bone( .5 + c ), still ); return; } // fallen flat on the sand
	const P = []; for ( let i = 0; i <= 14; i ++ ) { const t = i / 14 * end, a = t * 2.35; P.push( [ p[ 0 ] - L * ( .28 + tw ) * t, max( .02, p[ 1 ] + r - L * .5 * ( 1 - cos( a ) ) * sag ), p[ 2 ] + s * ( .04 + L * .55 * sin( a ) ), r * ( t < .06 ? 1.45 : 1.12 - .62 * t + .10 * sin( t * 9 + k * 30 ) ) ] ); } B.tube( P, 7, t => mixc( bone( .55 + c ), bone( .15 ), pow( t, 4 ) * .7 ), still );
};
const paddle = ( B, p, s, len, w, back ) => { // upper arm, two forearm bones, then five fingers of close-set joints
	const dx = - back, l = hypot( dx, 1 ), ax = [ dx / l, - .12, s / l ], cr = [ s / l, 0, - dx / l ], at = ( u, v ) => [ p[ 0 ] + ax[ 0 ] * u + cr[ 0 ] * v, max( BED + .02, p[ 1 ] + ax[ 1 ] * u * 1.6 ), p[ 2 ] + ax[ 2 ] * u + cr[ 2 ] * v ];
	const link = ( a, b, r ) => { const P = []; for ( let i = 0; i <= 5; i ++ ) { const t = i / 5; P.push( [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t, a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * t, r * ( .70 + .34 * pow( abs( t * 2 - 1 ), 2 ) ) ] ); } B.tube( P, 7, bone( .4 + J() * .35 ), still ); };
	seg( B, p, at( len * .30, 0 ), w * .24, w * .34, 10 ); for ( const v of [ - 1, 1 ] ) link( at( len * .305, v * w * .15 ), at( len * .415, v * w * .21 ), w * .155 ); for ( const v of [ - 1.5, - .5, .5, 1.5 ] ) link( at( len * .42, v * w * .13 ), at( len * .47, v * w * .14 ), w * .075 );
	for ( let j = 0; j < 5; j ++ ) { const v = j - 2, n = 10 - abs( v ) * 1.5; let u = .475; for ( let i = 0; i < n; i ++ ) { const d = .066 * ( 1 - i * .055 ), f = t => v * w * .125 * ( 1 + .35 * sin( ( t - .47 ) * 5 ) - pow( ( t - .47 ) / .56, 2 ) * .85 ) - w * .22 * pow( ( t - .47 ) / .55, 2 ); if ( J() > .05 ) link( at( len * u, f( u ) ), at( len * ( u + d * .97 ), f( u + d ) + ( J() - .5 ) * w * .02 ), w * .062 * ( 1.08 - i * .07 ) ); u += d; } }
};
export function ichthyosaur() {
	J = rng( 31 ); BED = .37; // they lie .36 deep in the sand
	const B = new Builder(), y = .75, n = 58; const sp = t => [ 1.7 - t * 6, y - .15 * t + .12 * sin( t * 3 ) - max( 0, t - .75 ) * 1.6, .35 * sin( t * 2.6 ) ];
	for ( let i = 0; i < n; i ++ ) { const t = i / ( n - 1 ), p = sp( t ), r = .105 * ( 1 - .82 * pow( t, 1.6 ) ); p[ 1 ] = max( .06, p[ 1 ] ); vert( B, p, r, .082, .3 * ( 1 - t ) ); if ( i > 1 && i < 30 ) for ( const s of [ 1, - 1 ] ) rib( B, p, s, 1.05 * sin( PI * min( 1, ( i + 5 ) / 37 ) ), .024, .62 ); }
	// Skull: long tapering snout, big eye ring, teeth.
	{ const h = sp( 0 ); B.ball( h[ 0 ] + .09, h[ 1 ] + .05, h[ 2 ], .20, .15, .165, 8, 14, bone( .6 ), still ); for ( const s of [ 1, - 1 ] ) seg( B, [ h[ 0 ] - .52, h[ 1 ] - .04, h[ 2 ] + s * .16 ], [ 1.24, .43, s * .44 ], .050, .085, 8 ); } // back of the head, shoulder blades
	const S = sp( 0 ), prof = [ [ 0, .2, .17 ], [ .2, .27, .22 ], [ .42, .17, .13 ], [ .7, .075, .06 ], [ 1, .02, .02 ] ];
	B.grid( 26, 18, ( u, v ) => { const [ h, w ] = curve( prof, u ), a = v * PI; return [ S[ 0 ] + .1 + u * 1.75, S[ 1 ] + .02 + max( 0, h ) * sin( a ) * 1.0, S[ 2 ] + max( 0, w ) * cos( a ) ]; }, ( u, v ) => bone( .65 + .2 * sin( u * 40 ) ), still );
	for ( const s of [ 1, - 1 ] ) { const Q = []; for ( let i = 0; i <= 12; i ++ ) { const t = i / 12, w = curve( prof, t )[ 1 ]; Q.push( [ S[ 0 ] + .08 + t * 1.68, S[ 1 ] - .2 * ( 1 - t ) - .05, S[ 2 ] + s * ( w * .92 + .005 ), .045 * ( 1 - .65 * t ) ] ); } B.tube( Q, 7, bone( .6 ), still );
		const R = []; for ( let i = 0; i <= 20; i ++ ) { const a = i / 20 * TAU; R.push( [ S[ 0 ] + .5 + .125 * cos( a ), S[ 1 ] + .13 + .115 * sin( a ), S[ 2 ] + s * ( .19 + .03 * sin( - a ) ), .026 ] ); } B.tube( R, 6, bone( .9 ), still, false ); B.ball( S[ 0 ] + .5, S[ 1 ] + .13, S[ 2 ] + s * .165, .105, .1, .04, 6, 10, [ .02, .018, .015, 0 ] );
		for ( let i = 0; i < 26; i ++ ) { const t = .36 + i / 26 * .6, w = curve( prof, t )[ 1 ]; for ( const d of [ 1, - 1 ] ) B.tube( [ [ S[ 0 ] + .1 + t * 1.72, S[ 1 ] + ( d > 0 ? - .035 : .02 ), S[ 2 ] + s * w * .9, .011 ], [ S[ 0 ] + .1 + t * 1.72, S[ 1 ] + ( d > 0 ? .02 : - .035 ), S[ 2 ] + s * w * .95, .002 ] ], 4, bone( 1 ), still, false ); }
		paddle( B, [ 1.25, .42, s * .42 ], s, 1.35, .34, .55 ); paddle( B, [ - 1.9, .3, s * .22 ], s, .7, .18, .8 ); }
	return B.done();
}
export function plesiosaur() {
	J = rng( 57 ); BED = .37;
	const B = new Builder(), neck = 38, body = 24, tail = 24, all = neck + body + tail; const sp = i => { if ( i < neck ) { const t = 1 - i / neck; return [ 1.5 + t * 4.1, .62 - .25 * t + .55 * sin( t * 2.6 ) , 1.5 * t * t * sin( t * 1.6 ) ]; } const t = ( i - neck ) / ( body + tail ); return [ 1.5 - t * 5, .62 - .5 * pow( t, 1.6 ), - .3 * t * t ]; };
	for ( let i = 0; i < all; i ++ ) { const p = sp( i ), b = 1 - abs( i - neck - 8 ) / ( i < neck ? 60 : 42 ), r = .115 * max( .22, b ); p[ 1 ] = max( .06, p[ 1 ] ); vert( B, p, r, .098, .24 * max( .15, b ) ); if ( i >= neck && i < neck + body ) for ( const s of [ 1, - 1 ] ) rib( B, p, s, 1.45 * sin( PI * ( i - neck + 5 ) / ( body + 9 ) ), .036, .4 ); }
	const S = sp( 0 ), pr = [ [ 0, .1, .13 ], [ .3, .15, .15 ], [ .65, .085, .1 ], [ 1, .03, .045 ] ]; B.grid( 18, 14, ( u, v ) => { const [ h, w ] = curve( pr, u ), a = v * PI; return [ S[ 0 ] + .04 + u * .56, S[ 1 ] + h * sin( a ), S[ 2 ] + w * cos( a ) ]; }, bone( .75 ), still );
	for ( const s of [ 1, - 1 ] ) { B.tube( [ [ S[ 0 ] + .05, S[ 1 ] - .1, S[ 2 ] + s * .13, .03 ], [ S[ 0 ] + .3, S[ 1 ] - .09, S[ 2 ] + s * .13, .032 ], [ S[ 0 ] + .58, S[ 1 ] - .045, S[ 2 ] + s * .04, .02 ] ], 7, bone( .6 ), still ); B.ball( S[ 0 ] + .23, S[ 1 ] + .09, S[ 2 ] + s * .12, .05, .035, .03, 6, 8, [ .02, .018, .015, 0 ] ); for ( let i = 0; i < 11; i ++ ) { const t = .35 + i * .055, w = curve( pr, t )[ 1 ]; B.tube( [ [ S[ 0 ] + .04 + t * .56, S[ 1 ] + .01, S[ 2 ] + s * w, .008 ], [ S[ 0 ] + .06 + t * .56, S[ 1 ] - .07, S[ 2 ] + s * w * 1.25, .002 ] ], 4, bone( 1 ), still, false ); } paddle( B, [ 1.1, .32, s * .5 ], s, 2.0, .36, .45 ); paddle( B, [ - .95, .28, s * .42 ], s, 1.8, .33, .75 ); }
	return B.done();
}

// ---------- Land skeletons for the continent.
const long = ( B, a, b, r ) => { const P = [], q = J() * .3; for ( let i = 0; i <= 9; i ++ ) { const t = i / 9, e = abs( t * 2 - 1 ); P.push( [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t + r * .3 * sin( t * PI ), a[ 2 ] + ( b[ 2 ] - a[ 2 ] ) * t, r * ( .52 + .62 * pow( e, 3 ) - ( e > .99 ? .25 : 0 ) ) ] ); } B.tube( P, 10, t => mixc( bone( .5 + q ), bone( .25 ), pow( abs( t * 2 - 1 ), 6 ) ), still ); };
const bars = ( B, S, yaw, k, L ) => { // open-work skull from struts: [ from, to, thickness ], x forward, y up, z out
	const c = cos( yaw ), s = sin( yaw ), at = ( p, m ) => { const x = p[ 0 ] * k, z = p[ 2 ] * k * m; return [ S[ 0 ] + x * c + z * s, max( .02, S[ 1 ] + p[ 1 ] * k ), S[ 2 ] - x * s + z * c ]; }; for ( const m of [ 1, - 1 ] ) for ( const [ a, b, r ] of L ) { const p = at( a, m ), q = at( b, m ), P = []; for ( let i = 0; i <= 5; i ++ ) { const t = i / 5; P.push( [ p[ 0 ] + ( q[ 0 ] - p[ 0 ] ) * t, p[ 1 ] + ( q[ 1 ] - p[ 1 ] ) * t, p[ 2 ] + ( q[ 2 ] - p[ 2 ] ) * t, r * k * ( .8 + .35 * pow( abs( t * 2 - 1 ), 2 ) ) ] ); } B.tube( P, 7, bone( .62 ), still ); } return at;
};
export function sauropodBones() { // ribs still standing, neck and tail along the ground
	J = rng( 83 ); BED = .05; const B = new Builder(), N = 15, D = 12, T = 44, X = i => i < N ? [ 2.9 + ( N - i ) * .46, .28 + .91 * pow( i / N, 3 ), 1.9 * pow( ( N - i ) / N, 1.7 ) ] : i < N + D ? [ 2.9 - ( i - N ) * .36, 1.21 + .30 * sin( ( i - N ) / D * PI ), .05 * sin( i ) ] : ( t => [ - 1.45 - t * 9.2, max( .10 * ( 1 - t ) + .045, 1.2 * pow( max( 0, 1 - t * 3.6 ), 1.5 ) + .05 ), - 2.6 * t * t ] )( ( i - N - D ) / T );
	for ( let i = 0; i < N + D + T; i ++ ) { const p = X( i ), body = i >= N && i < N + D, t = ( i - N - D ) / T, r = body ? .17 : i < N ? .10 + .06 * i / N : .15 * pow( 1 - t, 1.15 ) + .018; vert( B, p, r, body ? .33 : i < N ? .42 : .20, body ? .52 : i < N ? .16 : .34 * pow( 1 - t, 2 ) ); if ( body ) for ( const s of [ 1, - 1 ] ) rib( B, [ p[ 0 ], p[ 1 ], p[ 2 ] ], s, 2.5 * sin( PI * ( i - N + 2.4 ) / ( D + 3.5 ) ), .052, .78 ); }
	const S = X( 0 ), at = bars( B, [ S[ 0 ] + .28, .20, S[ 2 ] + .1 ], - .5, .8, [ [ [ 0, .12, .12 ], [ .22, .36, .10 ], .045 ], [ [ .22, .36, .10 ], [ .48, .20, .09 ], .035 ], [ [ .48, .20, .09 ], [ .74, .02, .10 ], .04 ], [ [ 0, .12, .12 ], [ .34, .02, .15 ], .04 ], [ [ .34, .02, .15 ], [ .74, .02, .10 ], .05 ], [ [ .22, .36, .10 ], [ .30, .04, .15 ], .028 ], [ [ .48, .20, .09 ], [ .46, .03, .14 ], .026 ], [ [ 0, .02, .13 ], [ .72, - .10, .10 ], .045 ], [ [ .74, .02, .10 ], [ .78, .03, 0 ], .045 ] ] );
	for ( const m of [ 1, - 1 ] ) for ( let i = 0; i < 12; i ++ ) { const p = at( [ .42 + i * .03, .01, .14 - i * .003 ], m ); B.tube( [ [ ...p, .014 ], [ p[ 0 ], p[ 1 ] - .07, p[ 2 ], .007 ] ], 5, bone( .95 ), still, false ); }
	long( B, [ - 1.2, .16, 1.2 ], [ - 2.7, .14, 1.9 ], .17 ); long( B, [ - .9, .15, - 1.0 ], [ - 1.5, .15, - 2.6 ], .17 ); long( B, [ - 2.9, .12, 2.1 ], [ - 3.9, .1, 1.7 ], .12 ); long( B, [ 2.6, .15, 1.5 ], [ 3.5, .13, 2.7 ], .15 ); long( B, [ 2.3, .15, - 1.5 ], [ 1.4, .13, - 2.9 ], .15 ); long( B, [ 3.6, .1, 2.8 ], [ 3.2, .09, 3.7 ], .10 ); for ( let i = 0; i < 9; i ++ ) { const a = J() * TAU, r = 2.4 + J() * 2; seg( B, [ cos( a ) * r, .06, sin( a ) * r ], [ cos( a ) * r + .25 * cos( i ), .06, sin( a ) * r + .25 * sin( i ) ], .06, .05, 7 ); }
	for ( const s of [ 1, - 1 ] ) { // hip: a fan-shaped blade with a thick, wavy crest, a notched socket below, and the two bones that run down from it
		B.grid( 12, 20, ( u, v ) => { const a = v * TAU, w = .16 + .62 * pow( u, .62 ) * ( 1 - .55 * pow( u, 7 ) ), th = .055 + .05 * pow( u, 5 ) + .05 * pow( 1 - u, 3 ), y = .58 + u * .86 * ( 1 - .22 * pow( cos( a ), 2 ) * u ) + .03 * sin( cos( a ) * 9 ) * u; return [ - 1.05 + cos( a ) * w + .12 * u, y, s * ( .30 + .16 * u * u + .06 * cos( a ) ) + sin( a ) * th ]; }, ( u, v ) => mixc( bone( .62 ), bone( .22 ), pow( u, 5 ) * .7 + .3 * pow( 1 - u, 4 ) ), still, true );
		long( B, [ - .92, .68, s * .34 ], [ - .36, .06, s * .50 ], .13 ); long( B, [ - 1.20, .68, s * .34 ], [ - 1.95, .10, s * .34 ], .12 ); }
	return B.done();
}
export function allosaurBones() { // on its side, neck drawn back
	J = rng( 29 ); BED = .05; const B = new Builder(), N = 10, D = 14, T = 38, a0 = [], n = N + D + T; let x = 0, z = 0; for ( let i = 0; i < n; i ++ ) { const h = i < N ? 2.5 - i * .24 : i < N + D ? .1 + .03 * ( N + D - i ) : - .02 * ( i - N - D ), l = i < N ? .13 : i < N + D ? .135 : .115; a0.push( [ x, z ] ); x -= cos( h ) * l; z -= sin( h ) * l; }
	const o = a0[ N + D ]; for ( let i = 0; i < n; i ++ ) { const body = i >= N && i < N + D, t = ( i - N - D ) / T, p = [ a0[ i ][ 0 ] - o[ 0 ], ( body ? .34 : i < N ? .16 : .24 * ( 1 - t ) + .05 ), a0[ i ][ 1 ] - o[ 1 ] ], r = body ? .072 : i < N ? .06 : .062 * pow( 1 - t, .9 ) + .012; vert( B, p, r, body ? .125 : .115, body ? .20 : i < N ? .08 : .15 * pow( 1 - t, 1.6 ) ); if ( body ) for ( const s of [ 1, - 1 ] ) rib( B, p, s, 1.05 * sin( PI * ( i - N + 2.5 ) / ( D + 3 ) ), .022, .62 ); }
	const at = bars( B, [ a0[ 0 ][ 0 ] - o[ 0 ] - .1, .17, a0[ 0 ][ 1 ] - o[ 1 ] + .16 ], - 1.1, .98, [ [ [ 0, .20, .11 ], [ .10, .40, .10 ], .045 ], [ [ .10, .40, .10 ], [ .36, .44, .09 ], .042 ], [ [ .36, .44, .09 ], [ .40, .52, .10 ], .035 ], [ [ .36, .44, .09 ], [ .80, .30, .06 ], .036 ], [ [ .80, .30, .06 ], [ .96, .10, .05 ], .04 ], [ [ 0, .20, .11 ], [ - .02, .02, .14 ], .045 ], [ [ - .02, .02, .14 ], [ .34, .08, .14 ], .036 ], [ [ .34, .08, .14 ], [ .96, .10, .05 ], .058 ], [ [ .36, .44, .09 ], [ .33, .10, .14 ], .036 ], [ [ .60, .36, .08 ], [ .56, .10, .12 ], .038 ], [ [ .78, .30, .06 ], [ .74, .11, .09 ], .03 ], [ [ - .04, - .02, .14 ], [ .45, - .10, .12 ], .055 ], [ [ .45, - .10, .12 ], [ .92, - .02, .04 ], .042 ] ] );
	for ( const m of [ 1, - 1 ] ) for ( let i = 0; i < 15; i ++ ) { const t = i / 15, p = at( [ .40 + t * .54, .06, .135 - t * .085 ], m ), l = .075 * ( .7 + .5 * sin( t * PI ) ); B.tube( [ [ ...p, .017 ], [ p[ 0 ], p[ 1 ] - l * .6, p[ 2 ], .011 ], [ p[ 0 ] - .02, max( .01, p[ 1 ] - l ), p[ 2 ], .002 ] ], 6, bone( 1 ), still, false ); }
	long( B, [ 0, .20, .2 ], [ .62, .10, .75 ], .075 ); long( B, [ .62, .09, .78 ], [ - .02, .08, 1.18 ], .055 ); long( B, [ .1, .12, - .25 ], [ .75, .09, - .72 ], .075 ); long( B, [ .78, .09, - .74 ], [ .35, .08, - 1.30 ], .055 );
	for ( const [ X, Z, a ] of [ [ - .04, 1.2, 2.6 ], [ .33, - 1.34, - 2.2 ] ] ) for ( let k = - 1; k <= 1; k ++ ) { let u = X, v = Z, h = a + k * .16; for ( let i = 0; i < 5; i ++ ) { const l = i ? .11 : .36; seg( B, [ u, .05, v ], [ u + cos( h ) * l, .045, v + sin( h ) * l ], .028 - i * .003, .026 - i * .003, 7 ); u += cos( h ) * ( l + .01 ); v += sin( h ) * ( l + .01 ); h += k * .10; } B.tube( [ [ u, .05, v, .024 ], [ u + cos( h ) * .06, .06, v + sin( h ) * .06, .015 ], [ u + cos( h ) * .11, .02, v + sin( h ) * .11, .002 ] ], 6, [ .16, .12, .08, 0 ], still ); }
	for ( const s of [ 1, - 1 ] ) { long( B, [ 1.55, .12, s * .35 ], [ 1.85, .06, s * .66 ], .038 ); for ( let k = 0; k < 3; k ++ ) B.tube( [ [ 1.9 + k * .05, .05, s * ( .7 + k * .02 ), .016 ], [ 2.0 + k * .06, .06, s * ( .80 + k * .03 ), .012 ], [ 2.08 + k * .06, .02, s * ( .84 + k * .04 ), .002 ] ], 5, bone( .5 ), still ); }
	return B.done();
}
/** A block of ice with broken faces, one unit from the middle to each side: p, n. */
export function iceBlock() {
	const R = rng( 4177 ), F = []; for ( let i = 0; i < 26; i ++ ) { const y = 1 - 2 * ( i + .5 ) / 26, a = i * 2.39996, q = Math.sqrt( 1 - y * y ); F.push( [ q * Math.cos( a ), y, q * Math.sin( a ), .74 + .24 * R() ] ); }
	const at = d => { let r = 1.15; for ( const f of F ) { const c = d[ 0 ] * f[ 0 ] + d[ 1 ] * f[ 1 ] + d[ 2 ] * f[ 2 ]; if ( c > .05 ) r = Math.min( r, f[ 3 ] / c ); } return d.map( v => v * r ); }, P = [], N = [], M = 22;
	const dir = ( i, j ) => { const t = Math.PI * i / M, a = Math.PI * 2 * j / ( 2 * M ); return at( [ Math.sin( t ) * Math.cos( a ), Math.cos( t ), Math.sin( t ) * Math.sin( a ) ] ); };
	for ( let i = 0; i < M; i ++ ) for ( let j = 0; j < 2 * M; j ++ ) for ( const T of [ [ [ i, j ], [ i, j + 1 ], [ i + 1, j ] ], [ [ i, j + 1 ], [ i + 1, j + 1 ], [ i + 1, j ] ] ] ) { const [ a, b, c ] = T.map( q => dir( ...q ) ), u = b.map( ( v, k ) => v - a[ k ] ), w = c.map( ( v, k ) => v - a[ k ] ), n = [ u[ 1 ] * w[ 2 ] - u[ 2 ] * w[ 1 ], u[ 2 ] * w[ 0 ] - u[ 0 ] * w[ 2 ], u[ 0 ] * w[ 1 ] - u[ 1 ] * w[ 0 ] ], l = Math.hypot( ...n ); if ( l < 1e-9 ) continue; for ( const v of [ a, b, c ] ) { P.push( ...v ); N.push( ...n.map( q => q / l ) ); } }
	return { p: new Float32Array( P ), n: new Float32Array( N ) };
}

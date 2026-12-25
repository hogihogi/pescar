// The bright growth of the sea bed where light gets down: feathery red algae, frilled ribbons that shimmer, bottle brushes stiff with lime, and a low turf. All four are groups of algae that were there long before the Jurassic.
// q: 2 close up, 1.5 a step away, 1 middle distance, 0 far off. An odd seed is the second colouring. aux: along, depth inside, sway, shimmer.
import { leaflet, mixc, polar, pick } from './plants.js';
import { Builder } from './models.js';
import { rng } from './rng.js';
const TAU = Math.PI * 2, { sin, cos, min, abs, pow, PI, sqrt } = Math, UP = [ 0, 1, 0 ];
const ramp = ( C, t ) => t < .6 ? mixc( C[ 0 ], C[ 1 ], t / .6 ) : mixc( C[ 1 ], C[ 2 ], ( t - .6 ) / .4 );
const last = ( B, n, v ) => { const a = B.a; for ( let i = n * 4 + 3; i < a.length; i += 4 ) a[ i ] = v * a[ i - 3 ]; }; // leaflets carry no shimmer of their own

/** Plumes: magenta with pink tips, or violet running into blue. */
export function plume( q, seed ) {
	const R = rng( seed * 91 ), B = new Builder(), C = seed % 2 ? [ [ .022, .008, .085 ], [ .085, .040, .360 ], [ .070, .200, .640 ] ] : [ [ .055, .003, .022 ], [ .340, .010, .135 ], [ .680, .075, .290 ] ], n = pick( q, 4, 6, 6, 8 ), m = pick( q, 5, 8, 12, 19 );
	for ( let k = 0; k < n; k ++ ) { const a = k * 2.39996 + seed, o = .16 * sqrt( ( k + .2 ) / n ), H = R.range( .55, 1.15 ) * ( 1.1 - .35 * k / n ), le = R.range( .15, .55 ), f = R() * 9, x0 = cos( a ) * o, z0 = sin( a ) * o, at = t => { const r = le * H * t * t; return [ x0 + cos( a ) * r + .03 * sin( t * 6 + f ) * t, H * t * ( 1 - .16 * t ) - .04, z0 + sin( a ) * r + .03 * cos( t * 5 + f ) * t ]; };
		if ( q ) { const P = []; for ( let j = 0; j <= pick( q, 2, 2, 3, 6 ); j ++ ) { const t = j / pick( q, 2, 2, 3, 6 ); P.push( [ ...at( t ), ( q === 2 ? .007 : .010 ) * ( 1.15 - .8 * t ) ] ); } B.tube( P, q === 2 ? 5 : 3, t => ramp( C, t * .7 ), t => [ t, .4 * ( 1 - t ), t * H, .10 ], false ); }
		const b0 = B.count; for ( let i = 1; i <= m; i ++ ) { const t = .10 + .90 * i / m, p = at( t ), l = .24 * pow( sin( PI * min( .97, .12 + t * .80 ) ), .8 ) * ( .8 + .4 * R() ), g = a + PI / 2; for ( const s of i === m ? [ 0 ] : [ 1, - 1 ] ) { const d = s ? polar( g + ( s < 0 ? PI : 0 ) + s * .5 * t, .42 + .35 * t ) : polar( a, 1.1 ); leaflet( B, p, d, [ - cos( a ) * .6, .8, - sin( a ) * .6 ], l, pick( q, .105, .064, .046, .030 ), ramp( C, .15 + .55 * t ), ramp( C, .55 + .45 * t ), t * H, .5 * ( 1 - t ) );
			if ( q === 2 && s ) for ( const u of [ .35, .62 ] ) for ( const e of [ .7, - .7 ] ) { const c = [ p[ 0 ] + d[ 0 ] * l * u, p[ 1 ] + d[ 1 ] * l * u, p[ 2 ] + d[ 2 ] * l * u ]; leaflet( B, c, polar( Math.atan2( d[ 2 ], d[ 0 ] ) + e, .5 ), UP, l * .42, .016, ramp( C, .4 + .3 * t ), ramp( C, .75 + .25 * t ), t * H + .05, .2 ); } } } last( B, b0, .30 ); }
	return B.done();
}
/** Broad frilled ribbons, shimmering: emerald to turquoise, or amber to gold. */
export function frill( q, seed ) {
	const R = rng( seed * 97 ), B = new Builder(), C = seed % 2 ? [ [ .065, .014, .002 ], [ .380, .105, .005 ], [ .680, .300, .018 ] ] : [ [ .002, .030, .022 ], [ .005, .170, .100 ], [ .020, .480, .290 ] ], n = pick( q, 4, 7, 8, 11 );
	for ( let k = 0; k < n; k ++ ) { const a = k * 2.39996 + seed, o = .20 * sqrt( ( k + .2 ) / n ), H = R.range( .40, .95 ), w = R.range( .045, .085 ) * ( q ? 1 : 1.35 ), g = R() * TAU, le = R.range( .1, .55 ), f = R() * 9, S = [ cos( g ), sin( g ) ];
		B.grid( pick( q, 3, 5, 8, 18 ), pick( q, 1, 2, 2, 4 ), ( u, v ) => { const e = v * 2 - 1, h = w * pow( sin( PI * min( .97, .12 + u * .85 ) ), .55 ), r = le * H * u * u, rip = abs( e ) * h * .75 * sin( u * 21 + e * 1.4 + f ); return [ cos( a ) * ( o + r ) + S[ 0 ] * e * h - S[ 1 ] * rip, H * u * ( 1 - .15 * u ) - .04, sin( a ) * ( o + r ) + S[ 1 ] * e * h + S[ 0 ] * rip ]; }, ( u, v ) => ramp( C, min( 1, u * .75 + .25 * abs( v * 2 - 1 ) ) ), u => [ u, .5 * ( 1 - u ), H * u, .55 * u ] ); }
	return B.done();
}
/** Bottle brushes stiff with lime: mint with white tips, or coral red with peach ones. */
export function brush( q, seed ) {
	const R = rng( seed * 101 ), B = new Builder(), C = seed % 2 ? [ [ .120, .012, .008 ], [ .480, .050, .022 ], [ .760, .200, .075 ] ] : [ [ .010, .070, .060 ], [ .025, .270, .215 ], [ .260, .640, .500 ] ], n = pick( q, 5, 8, 9, 12 ), m = pick( q, 3, 5, 7, 10 ), w = pick( q, 3, 5, 6, 9 );
	for ( let k = 0; k < n; k ++ ) { const a = k * 2.39996 + seed, o = .30 * sqrt( ( k + .2 ) / n ), x = cos( a ) * o, z = sin( a ) * o, H = R.range( .16, .46 ), le = R.range( - .08, .08 ), at = t => [ x + le * t * t, H * t - .03, z + le * t ];
		if ( q ) B.tube( [ [ ...at( 0 ), .010 ], [ ...at( .5 ), .009 ], [ ...at( 1 ), .006 ] ], q === 2 ? 5 : 3, t => ramp( C, .3 + .3 * t ), t => [ t, .3, t * H * .5, .05 ], false );
		const b0 = B.count; for ( let j = 1; j <= m; j ++ ) { const t = j / m, p = at( t ), l = .070 * pow( sin( PI * min( 1, .22 + t * .66 ) ), .7 ); for ( let s = 0; s < w; s ++ ) leaflet( B, p, polar( s / w * TAU + j * .8, .30 + .75 * t * t ), UP, l * ( q ? 1 : 1.4 ), pick( q, .052, .028, .021, .013 ), ramp( C, .30 + .2 * t ), ramp( C, .75 + .25 * t ), t * H * .5, .3 * ( 1 - t ) ); } last( B, b0, .22 ); }
	return B.done();
}
/** A low turf that takes the bareness off the sand: lime green, or rose. */
export function tuft( q, seed ) {
	const R = rng( seed * 103 ), B = new Builder(), C = seed % 2 ? [ [ .080, .007, .020 ], [ .380, .035, .085 ], [ .620, .120, .170 ] ] : [ [ .014, .042, .003 ], [ .100, .270, .010 ], [ .320, .520, .035 ] ], n = pick( q, 14, 30, 38, 90 );
	for ( let k = 0; k < n; k ++ ) { const a = k * 2.39996, r = .34 * sqrt( ( k + .3 ) / n ) * ( 1 + .2 * sin( a * 3 + seed ) ), h = R.range( .07, .19 ) * ( 1.25 - r * 1.8 ), t = R(); leaflet( B, [ cos( a ) * r, - .02, sin( a ) * r ], polar( a + R.range( - .8, .8 ), R.range( .75, 1.35 ) ), [ cos( a ), .4, sin( a ) ], h * ( q ? 1 : 1.3 ), pick( q, .060, .034, .026, .013 ), ramp( C, .1 + .2 * t ), ramp( C, .55 + .45 * t ), h * .5, .4 ); }
	last( B, 0, .18 ); return B.done();
}
export const GARDEN = { plume, frill, brush, tuft };

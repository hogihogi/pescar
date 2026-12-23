// What the continent is made of, and what its rivers therefore carry. Beds of gray sandstone and dark mudstone make up most of the ground. A granite body has risen into them and baked them to hornfels all round; lava lies about the volcanoes;
// two belts run along the strike of the beds: one of chert, greenstone and limestone scraped off an ocean floor, one of crystalline schist and serpentinite along an old fault; young, loose beds cover the low country.
// A river gathers stones from the ground it has crossed so far and grinds them down, soft ones faster: dM/ds = g(s) - b M, for each kind of stone. Nothing from further downstream can turn up in it.
export const KINDS = [ 'granite', 'diorite', 'limestone', 'red chert', 'weathered sandstone', 'conglomerate', 'greenstone', 'crystalline schist', 'serpentinite', 'green chert', 'gray sandstone', 'mudstone', 'basalt', 'andesite', 'hornfels' ], NK = KINDS.length, GRAY = 10; // from GRAY on: gray to black
export const REACH = [ 420, 470, 170, 1000, 110, 190, 560, 150, 200, 1000, 380, 170, 640, 620, 800 ]; // metres in which each kind is worn to 1/e
const smooth = ( a, b, x ) => { const t = Math.max( 0, Math.min( 1, ( x - a ) / ( b - a ) ) ); return t * t * ( 3 - 2 * t ); };
//                 gran dior lime rche wsan cong gree schi serp gche gsan muds basa ande horn
const BEDS =     [ 0, 0, .020, .012, .050, .020, .010, 0, 0, .008, .48, .40, 0, 0, 0 ], PLUTON = [ .62, .38, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0 ], BAKED = [ .03, .03, 0, 0, 0, 0, 0, 0, 0, 0, .12, .06, 0, 0, .76 ], LAVAS = [ 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, .02, .54, .44, 0 ],
	OCEAN =      [ 0, 0, .15, .20, 0, 0, .19, 0, 0, .10, .16, .20, 0, 0, 0 ], FAULT = [ 0, 0, 0, 0, 0, 0, .10, .40, .19, 0, .17, .14, 0, 0, 0 ], YOUNG = [ 0, 0, 0, 0, .34, .24, 0, 0, 0, 0, .26, .16, 0, 0, 0 ];
export const BODY = [ - 326, - 262, 62 ]; // the granite: place and radius
/** Shares of the kinds of rock in the ground at a place, into o; o[ NK ] is how much quartz and calcite has been laid down in its cracks. */
export function geology( u, v, volcanoes, o ) {
	const b = v * .825 - u * .565, a = u * .825 + v * .565 + 20 * Math.sin( b * .017 ) + 8 * Math.sin( b * .047 + 1 ), d = Math.hypot( ( u - BODY[ 0 ] ) * .85, v - BODY[ 1 ] ) + 9 * Math.sin( Math.atan2( v - BODY[ 1 ], u - BODY[ 0 ] ) * 3 + .7 );
	const oc = .85 * smooth( 62, 40, Math.abs( a + 40 ) ), fa = .85 * smooth( 52, 32, Math.abs( a - 292 ) ), yo = .8 * smooth( 500, 560, Math.abs( a + 40 ) ), ba = smooth( BODY[ 2 ] + 78, BODY[ 2 ] + 30, d ), pl = smooth( BODY[ 2 ] + 7, BODY[ 2 ] - 7, d ); let hot = 0; for ( const V of volcanoes ) hot = Math.max( hot, smooth( 2.5, 1.35, Math.hypot( u - V.u, v - V.v ) / V.R ) );
	for ( let i = 0; i < NK; i ++ ) { let g = BEDS[ i ]; g += ( YOUNG[ i ] - g ) * yo; g += ( OCEAN[ i ] - g ) * oc; g += ( FAULT[ i ] - g ) * fa; g += ( BAKED[ i ] - g ) * ba; g += ( PLUTON[ i ] - g ) * pl; o[ i ] = g + ( LAVAS[ i ] - g ) * hot; }
	o[ NK ] = Math.max( .22, .75 * oc, .95 * fa, ba * ( 1 - .5 * pl ) ) * ( 1 - .8 * hot ); return o;
}
/** The stones on the bed at every point of a course: shares of the kinds, and the wealth of veins; rows of NK + 1. start: what the stream it splits from brings along; joins: [ point, load ] of the streams that run into it. */
export function carried( C, S, volcanoes, start = null, joins = [] ) {
	const n = C.length, W = NK + 1, out = new Float32Array( n * W ), M = new Float64Array( W ), g = new Float64Array( W ), t = new Float64Array( W ), at = ( u, v, w ) => { geology( u, v, volcanoes, t ); for ( let i = 0; i < W; i ++ ) g[ i ] += t[ i ] * w; };
	for ( let q = 0; q < 24; q ++ ) { const r = 18 + 26 * ( q % 3 ), w = q * .785 + ( q % 3 ) * .3; at( C[ 0 ][ 0 ] + Math.cos( w ) * r, C[ 0 ][ 1 ] + Math.sin( w ) * r, 1 / 24 ); } M.set( start ?? g.map( x => x * 55 ) ); // the slopes about the source
	for ( let j = 0; j < n; j ++ ) { if ( j ) { const p = C[ j - 1 ], q = C[ j ], l = S[ j ] - S[ j - 1 ] || 1, nx = - ( q[ 1 ] - p[ 1 ] ) / l, nz = ( q[ 0 ] - p[ 0 ] ) / l, m = Math.max( 1, Math.ceil( l / 4 ) ), ds = l / m;
			for ( let e = 0; e < m; e ++ ) { const f = ( e + .5 ) / m, u = p[ 0 ] + ( q[ 0 ] - p[ 0 ] ) * f, v = p[ 1 ] + ( q[ 1 ] - p[ 1 ] ) * f; g.fill( 0 ); for ( const [ side, w ] of [ [ 0, .4 ], [ - 38, .3 ], [ 38, .3 ] ] ) at( u + nx * side, v + nz * side, w ); for ( let i = 0; i < W; i ++ ) M[ i ] += ( g[ i ] - M[ i ] / ( REACH[ i ] ?? 400 ) ) * ds; } }
		for ( const [ q, B ] of joins ) if ( q === j ) for ( let i = 0; i < W; i ++ ) M[ i ] += B[ i ];
		let s = 0; for ( let i = 0; i < NK; i ++ ) s += M[ i ]; for ( let i = 0; i < W; i ++ ) out[ j * W + i ] = M[ i ] / s; }
	out.end = M; return out;
}

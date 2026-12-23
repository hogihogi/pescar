// What the rivers carry. A stone loses size and corners with every metre it is dragged: dD/ds = - a D, dP/ds = ( 1 - P ) / l, so great angular rocks lie at the source, rounded stones further on, then gravel, sand and mud (those are drawn by the ground, see GRAIN).
// Hard chert wears so slowly that some of it reaches the lower course with its corners on. Fast shallow riffles keep the large stones, still pools only what is fine.
import { rng } from './rng.js';
import { CC, RIVERS, riverAt, contY, freshAt, swampAt, marshAt, flowAt } from './continent.js';
export const WEAR = 3.2, ROUND = 2.6; // how many times e the size falls, and how fast the corners go, from source to mouth
export function bedload() {
	const R = rng( 81 ), gauss = () => Math.sqrt( - 2 * Math.log( 1 - R() ) ) * Math.cos( 6.2832 * R() ), P = [ 0, 0, 0, 0, 0, 0 ], out = [];
	const SHARE = [ .16, .12, .12, 0, .19, .08, .12, .14, .07, 0 ]; // of the kinds of stone, in the order of gfx.js; chert (3 red, 9 green) goes by itself
	RIVERS.forEach( ( V, k ) => { const D0 = Math.min( 1.25, .50 + .075 * V.w1 );
		for ( let s = 3; s < V.len - 6; ) { riverAt( k, s, P ); const [ u, v, dx, dz, w, r ] = P, a = s / V.len; s -= Math.log( 1 - R() ) / ( ( .22 + 1.9 * r * r ) * Math.min( 1.9, .75 + .16 * w ) * ( 1 - .45 * a ) );
			const hard = R() < .08, D = Math.min( .5 * w + .25, D0 * Math.exp( - a * ( hard ? 1.2 : WEAR ) ) * ( .34 + .80 * r ) * Math.exp( .42 * gauss() ) ), round = hard ? .1 : 1 - Math.exp( - a * ROUND ); if ( D < .085 ) continue;
			const off = ( R() + R() - 1 ) * w * ( a < .35 ? 1.45 : 1.1 ), U = u - dz * off, W = v + dx * off, x = CC[ 0 ] + U, z = CC[ 1 ] + W, h = contY( x, z ); if ( h > .7 || h < - 3.4 || swampAt( x, z ) + marshAt( x, z ) > 40 || h < 0 && ( freshAt( x, z ) < 100 || flowAt( x, z ) < 34 ) ) continue; // ponds and bogs hold mud
			out.push( { u: U, v: W, s: D, round, hard, kind: hard ? R() < .62 ? 3 : 9 : ( () => { let r = R(), e = 0; while ( e < 9 && r > SHARE[ e ] ) r -= SHARE[ e ++ ]; return e; } )(), k, at: a, riffle: r } ); } } );
	return { stones: out, R };
}

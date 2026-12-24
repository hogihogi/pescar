// The tide on the rocky stretches of the continent's shore, and the pools it leaves behind in their hollows. Numbers only.
// Two tides a day, squeezed into twelve minutes each; every 28.5 tides the sun and the moon pull together again. Away from the narrow bays the swing is spread over more water and dies out.
import { CC, TT, SITES } from './continent.js';
import { hypot } from './rng.js';
const { cos, acos, exp, max, min, floor, PI } = Math, TAU = PI * 2;
export const PERIOD = 720, NEAR = 56, FAR = 130, SWASH = .10; // seconds; full swing up to NEAR metres from the middle of a stretch, none beyond FAR; how much higher than the sea itself its waves run
/** now: height of the sea ( m ), phase ( 0 high water, PI low water ), middle and half the swing. ease: 0 while the sea is frozen. */
export const now = { eta: 0, phi: 0, mid: .22, half: .33, ease: 1 };
export function setTide( t ) { now.phi = ( t / PERIOD + .30 ) % 1 * TAU; now.half = .33 + .05 * cos( TAU * t / ( PERIOD * 28.5 ) ); now.eta = ( now.mid + now.half * cos( now.phi ) ) * now.ease; return now; }
export const MOST = .22 + .38 + SWASH;
const rel = d => d - TT * Math.round( d / TT );
/** Height of the sea at a place of the world. */
export function tideAt( x, z ) { const u = rel( x - CC[ 0 ] ), v = rel( z - CC[ 1 ] ); let m = 1e9; for ( const S of SITES ) m = min( m, hypot( u - S.u, v - S.v ) ); const f = max( 0, min( 1, ( FAR - m ) / ( FAR - NEAR ) ) ); return now.eta * f * f * ( 3 - 2 * f ); }
/** How far a pool has sunk below its brim: full when the sea last ran over it, then it seeps away. S: height of the brim, D: greatest depth. */
export function sunk( S, D ) { const c = ( S - now.mid - SWASH ) / now.half, last = c <= - 1 ? PI : c >= 1 ? 0 : acos( c ), a = now.phi > PI ? now.phi - TAU : now.phi, dry = c <= - 1 || Math.abs( a ) <= last ? 0 : ( a - last + TAU ) % TAU / TAU; return min( .34 * D, .11 ) * ( 1 - exp( - 3.2 * dry ) ); }

// Water stands in a hollow as high as the lowest gap in its rim. Starting from the open sea the ground is flooded cell by cell, always the lowest first ( priority flood ): each cell gets the level at which water leaves it.
export function brims( h, W, H, sea = - .1 ) {
	const n = W * H, S = new Float32Array( n ).fill( 1e9 ), LO = sea, B = 6000, STEP = .001, head = new Int32Array( B ).fill( - 1 ), next = new Int32Array( n ), cellOf = v => max( 0, min( B - 1, floor( ( v - LO ) / STEP ) ) ); let q = 0;
	const push = ( c, v ) => { S[ c ] = v; const b = cellOf( v ); next[ c ] = head[ b ]; head[ b ] = c; if ( b < q ) q = b; };
	for ( let c = 0; c < n; c ++ ) { const i = c % W, k = ( c - i ) / W; if ( i === 0 || k === 0 || i === W - 1 || k === H - 1 || h[ c ] < sea ) push( c, max( h[ c ], sea ) ); }
	for ( q = 0; q < B; ) { const c = head[ q ]; if ( c < 0 ) { q ++; continue; } head[ q ] = next[ c ]; const i = c % W, k = ( c - i ) / W; for ( let e = 0; e < 4; e ++ ) { const a = i + ( e === 0 ) - ( e === 1 ), b = k + ( e === 2 ) - ( e === 3 ); if ( a < 0 || b < 0 || a >= W || b >= H ) continue; const o = b * W + a; if ( S[ o ] < 1e8 ) continue; push( o, max( h[ o ], S[ c ] ) ); } }
	return S;
}
/** The pools of a stretch. F: { h, W, H, a, b, R }, heights on a grid of cells a by b metres round the middle. Returns pools [ { S, D, area, cells } ] and the number of the pool in every cell. */
export function pools( F ) {
	const { h, W, H, a, b, soil } = F, S = brims( h, W, H ), of = new Int16Array( W * H ).fill( - 1 ), list = [], seen = new Uint8Array( W * H );
	for ( let c0 = 0; c0 < h.length; c0 ++ ) { if ( seen[ c0 ] || S[ c0 ] - h[ c0 ] < .012 ) continue; const level = S[ c0 ], cells = [ c0 ]; seen[ c0 ] = 1; let D = 0; for ( let p = 0; p < cells.length; p ++ ) { const c = cells[ p ], i = c % W; D = max( D, level - h[ c ] ); for ( const o of [ i ? c - 1 : c, i < W - 1 ? c + 1 : c, c - W, c + W ] ) if ( o >= 0 && o < h.length && ! seen[ o ] && S[ o ] - h[ o ] >= .012 && Math.abs( S[ o ] - level ) < 1e-4 ) { seen[ o ] = 1; cells.push( o ); } }
		const area = cells.length * a * b; if ( D < .085 || area < .11 || level > MOST || level < - .02 || list.length > 32000 ) continue; let bare = 0; for ( const c of cells ) bare += soil[ c ]; if ( bare > .35 * cells.length ) continue; /* only hollows in the rock itself */ for ( const c of cells ) of[ c ] = list.length; list.push( { S: level, D, area, cells } ); }
	return { list, of };
}

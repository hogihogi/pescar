// The hidden spring: where ground water rises at the foot of a wooded slope. An uneven oval pool in a hollow, a shelf of gravel round a deep throat, and a small river that leads its water through the woods to the great lake.
import { pnoise, smooth, lerp } from './rng.js';
const hypot = Math.hypot, n = ( a, f, s ) => pnoise( Math.cos( a ) * f + 40, s, Math.sin( a ) * f + 40, 4096 );
// u, v: the middle; a: the way to the slope behind it; A, B: half its length and breadth; deep: how far down the throat goes.
export const SPRING = { u: 235, v: 4, a: [ - .981, - .194 ], A: 6.2, B: 4.6, deep: 5.6, throat: [ 1.2, - .2 ] };
const S = SPRING, RUN = [ [ 239, 5 ], [ 244, 8 ], [ 247.5, 14 ], [ 247, 21 ], [ 241.5, 26.5 ], [ 234, 29 ], [ 227, 31.5 ], [ 221, 36.5 ], [ 219.5, 43 ], [ 214, 48.5 ], [ 207, 51 ], [ 203, 57 ], [ 201.5, 64 ], [ 196, 70 ], [ 190, 78 ], [ 184, 86 ], [ 183, 91 ] ];
/** Along the axis towards the slope, and across it. */
export const along = ( u, v ) => { const x = u - S.u, z = v - S.v; return [ x * S.a[ 0 ] + z * S.a[ 1 ], z * S.a[ 0 ] - x * S.a[ 1 ] ]; };
export const place = ( x, y ) => [ S.u + x * S.a[ 0 ] - y * S.a[ 1 ], S.v + x * S.a[ 1 ] + y * S.a[ 0 ] ];
/** The places in the throat where the water comes up. */
export const VENTS = [ [ 1.5, - .4 ], [ .1, .9 ], [ 2.3, 1.2 ] ].map( p => place( ...p ) );
// Metres from the brink: above 0 in the pool. Rocks and roots make the oval uneven.
const brink = ( x, y ) => { const a = Math.atan2( y, x ), c = Math.cos( a ), s = Math.sin( a ); return ( 1 + .30 * n( a, 1.1, 5 ) + .20 * n( a, 2.6, 8 ) ) / hypot( c / S.A, s / S.B ) - hypot( x, y ); };
export const shore = ( u, v ) => brink( ...along( u, v ) );
const course = ( () => { const C = []; for ( let i = 0; i < RUN.length - 1; i ++ ) { const p = [ RUN[ Math.max( 0, i - 1 ) ], RUN[ i ], RUN[ i + 1 ], RUN[ Math.min( RUN.length - 1, i + 2 ) ] ]; for ( let q = 0; q < 3; q ++ ) { const t = q / 3; C.push( [ 0, 1 ].map( e => .5 * ( 2 * p[ 1 ][ e ] + ( p[ 2 ][ e ] - p[ 0 ][ e ] ) * t + ( 2 * p[ 0 ][ e ] - 5 * p[ 1 ][ e ] + 4 * p[ 2 ][ e ] - p[ 3 ][ e ] ) * t * t + ( 3 * p[ 1 ][ e ] - p[ 0 ][ e ] - 3 * p[ 2 ][ e ] + p[ 3 ][ e ] ) * t * t * t ) ) ); } } C.push( RUN[ RUN.length - 1 ] ); return C; } )();
/** The run: metres from the middle of its stream, how far down it one is ( 0 … 1 ), half its breadth there, and the way it goes. */
export const run = ( u, v ) => { let d = 1e9, at = 0, dx = 0, dz = 0; for ( let j = 0; j < course.length - 1; j ++ ) { const p = course[ j ], q = course[ j + 1 ], x = q[ 0 ] - p[ 0 ], z = q[ 1 ] - p[ 1 ], l = x * x + z * z, t = Math.max( 0, Math.min( 1, ( ( u - p[ 0 ] ) * x + ( v - p[ 1 ] ) * z ) / l ) ), e = hypot( u - p[ 0 ] - x * t, v - p[ 1 ] - z * t ); if ( e < d ) { d = e; at = ( j + t ) / ( course.length - 1 ); dx = x / Math.sqrt( l ); dz = z / Math.sqrt( l ); } } return [ d, at, WIDTH( at ), dx, dz ]; };
export const COURSE = course, WIDTH = t => Math.sqrt( 1.4 ** 2 + ( 2.8 ** 2 - 1.4 ** 2 ) * t ); // half its breadth, with the root of the water that joins it on the way
/** How thickly the woods close in on it: up to the shore of the lake. */
export const close = at => smooth( .80, .60, at );
export const BOX = [ 200, - 8, 250, 62 ];
/** Depth of the pool, i metres inside its brink: gravel first, gently, then the throat goes down. */
export const depth = ( u, v, i ) => { const [ x, y ] = along( u, v ), t = hypot( ( x - S.throat[ 0 ] ) / 4.5, ( y - S.throat[ 1 ] ) / 3.4 ), shelf = .10 + .19 * i; return Math.min( .10 + i * 2.7, Math.max( shelf, shelf + ( S.deep - .7 ) * smooth( 1.0, .22, t ) ) ); };
/** How high the ground may stand, w metres from the brink: a ledge to walk on, rock towards the slope, elsewhere a bank ferns can hold on to. */
export const bank = ( u, v, w, nz ) => { const [ x, y ] = along( u, v ), rock = smooth( .30, .72, x / ( hypot( x, y ) || 1 ) + .35 * nz ), ledge = lerp( 1.5, .35, rock ) + .5 * nz; return .05 + .10 * Math.min( w, ledge ) + lerp( .60, 4.2, rock ) * Math.max( 0, w - ledge ) + .012 * w * w; };
/** 1 in the pool, 0 some metres outside: how far its clear water reaches. The same in gfx.js. */
export const clearAt = ( u, v ) => { const [ x, y ] = along( u, v ); return smooth( 2.1, 1.2, hypot( x / S.A, y / S.B ) ); };

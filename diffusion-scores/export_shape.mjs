// What landscape.py starts from: the coast, the courses of the rivers, lakes, wetlands and volcanoes, and how high the ground is meant to stand in the large.
// node export_shape.mjs <folder>
import { writeFileSync, mkdirSync } from 'node:fs';
const SRC = process.env.SRC ?? new URL( '../src', import.meta.url ).pathname, OUT = process.argv[ 2 ]; mkdirSync( OUT, { recursive: true } );
// The courses the rivers are given, by a few points each: from the head to beyond the coast.
const STREAMS = [
	[ 2.8, 10, [ - 250, - 205 ], [ - 140, - 90 ], [ - 30, - 45 ], [ 60, 40 ], [ 150, 100 ], [ 300, 88 ], [ 400, 150 ], [ 520, 135 ], [ 640, 175 ], [ 800, 175 ] ],
	[ 1.0, 3.6, [ - 160, 20 ], [ - 150, 120 ], [ - 90, 212 ], [ - 115, 320 ], [ - 60, 420 ], [ - 40, 640 ] ], [ 1.0, 3.8, [ 60, - 118 ], [ 140, - 190 ], [ 190, - 280 ], [ 270, - 340 ], [ 300, - 460 ], [ 340, - 640 ] ],
	[ 1.0, 3.2, [ - 380, - 60 ], [ - 450, 0 ], [ - 540, 20 ], [ - 640, 60 ], [ - 800, 70 ] ], [ 1.2, 3.4, [ 232, 218 ], [ 270, 300 ], [ 340, 340 ], [ 360, 420 ], [ 430, 600 ] ],
	[ .9, 3.0, [ - 262, - 262 ], [ - 250, - 340 ], [ - 310, - 420 ], [ - 300, - 640 ] ], [ 1.0, 2.6, [ 332, - 62 ], [ 288, 12 ], [ 300, 88 ] ], [ .9, 2.4, [ 420, - 62 ], [ 500, - 110 ], [ 560, - 210 ], [ 720, - 270 ] ],
];
const C = await import( SRC + '/continent.js' ), { pnoise, smooth, hypot } = await import( SRC + '/rng.js' ), { CW, CS } = C, M = CS / 2, Q = CW / M;
const n2 = ( x, z, f, s ) => pnoise( x * f + 700, s, z * f + 700, 4096 ), fbm = ( x, z, f, s, o = 4 ) => { let a = .5, r = 0; for ( let i = 0; i < o; i ++ ) { r += a * n2( x, z, f, s + i * 7.3 ); f *= 2.07; a *= .5; } return r; }, ridge = ( x, z, f, s, o = 5 ) => { let a = .55, r = 0, w = 1; for ( let i = 0; i < o; i ++ ) { let q = 1 - Math.abs( n2( x, z, f, s + i * 5.1 ) ) * 2.3; q = Math.max( 0, q ); q *= q * w; w = Math.min( 1, q * 1.7 ); r += q * a; f *= 2.05; a *= .5; } return r; };
const { s0, c0 } = C.coastline(), plan = new Float32Array( M * M );
for ( let k = 0; k < M; k ++ ) for ( let i = 0; i < M; i ++ ) { const o = k * M + i, s = s0[ o ], u = ( i + .5 ) * Q - CW / 2, v = ( k + .5 ) * Q - CW / 2; if ( s <= 0 ) continue;
	let h = smooth( 14, 110, s ) * ( 4.4 + 7.5 * fbm( u, v, .011, 14, 3 ) ); const pl = n2( u, v, .0044, 52 ) + .22 * n2( u, v, .021, 53 ) + .10 * smooth( 100, 420, u ); h += smooth( 40, 130, s ) * ( 11 * smooth( .10, .155, pl ) + 9 * smooth( .22, .265, pl ) ); // high plains
	const md = hypot( ( u + 285 ) * .80, ( v + 135 ) + ( u + 285 ) * .22 ), mm = smooth( 300, 60, md + 90 * n2( u, v, .008, 22 ) ) * smooth( 30, 150, s ); if ( mm > 0 ) h += mm * mm * ( 34 + 105 * ridge( u, v, .0062, 40 ) ); plan[ o ] = h; } // the great range in the west
const save = ( n, a ) => writeFileSync( `${ OUT }/${ n }.bin`, Buffer.from( a.buffer, a.byteOffset, a.byteLength ) ); save( 'inland', s0 ); save( 'crag', c0 ); save( 'plan', plan );
writeFileSync( OUT + '/shape.json', JSON.stringify( { size: M, width: CW, rivers: STREAMS.map( ( [ , , ...P ] ) => ( { C: C.course( P ) } ) ), ponds: C.PONDS.slice( 0, 1 ), bogs: C.BOGS, volcanoes: C.VOLCANOES } ) ); process.exit( 0 );

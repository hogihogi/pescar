// Running water that lies higher than the sea: the brooks from their springs down, and the waterfalls into their pools. One mesh for all of it.
import * as THREE from 'three/webgpu';
import * as G from './gfx.js';
import { CC, TT, brooks, falls, contY } from './continent.js';
import { rng, smooth } from './rng.js';
const g = 9.8;
export function createFalls( { add, cam } ) {
	const pos = [], aux = [], ix = [], strip = ( rows, cols ) => { const o = pos.length / 3; return () => { for ( let i = 0; i < rows - 1; i ++ ) for ( let k = 0; k < cols - 1; k ++ ) { const a = o + i * cols + k; ix.push( a, a + cols, a + 1, a + 1, a + cols, a + cols + 1 ); } }; };
	// aux: seconds the water has been under way; metres to the side; how white it is, + 2 for falling water; - 1 … 1 from edge to edge. The pattern moves with the seconds, so it runs as fast as the water does and draws out where that speeds up.
	brooks.forEach( ( B, b ) => { const P = B.P, n = P.length, C = 5, done = strip( n, C ); let T = b * 7.3; P.forEach( ( p, i ) => { const a = P[ Math.max( 0, i - 1 ) ], c = P[ Math.min( n - 1, i + 1 ) ], l = Math.hypot( c.u - a.u, c.v - a.v ) || 1, dx = ( c.u - a.u ) / l, dz = ( c.v - a.v ) / l, slope = Math.max( 0, a.y - c.y ) / l, hw = p.w + .34; if ( i ) T += ( p.s - a.s || .01 ) / ( .45 + 2.6 * Math.sqrt( slope ) );
			const lift = slope > .3 ? Math.max( p.y, contY( CC[ 0 ] + p.u, CC[ 1 ] + p.v ) + .05 ) : p.y, white = smooth( .10, .62, slope ) + .10 * smooth( .03, .10, slope ); p.T = T; for ( let k = 0; k < C; k ++ ) { const e = k / ( C - 1 ) * 2 - 1; pos.push( CC[ 0 ] + p.u - dz * hw * e, lift, CC[ 1 ] + p.v + dx * hw * e ); aux.push( T, hw * e + b * 3.7, white, e ); } } ); done(); } );
	const mist = []; const R = rng( 83 );
	falls.forEach( ( f, j ) => { const { u, v, y } = f.lip, v0 = 2.4 + .04 * y, end = Math.sqrt( 2 * ( y + .06 ) / g ), dx = - f.a[ 0 ], dz = - f.a[ 1 ], ROWS = 30, C = 11; f.hit = [ u + dx * v0 * end, v + dz * v0 * end ];
		for ( let sheet = 0; sheet < 2; sheet ++ ) { const done = strip( ROWS, C ); for ( let i = 0; i < ROWS; i ++ ) { const t = end * i / ( ROWS - 1 ), hw = ( f.w + .25 + .30 * f.w * Math.min( 1.6, t ) ) * ( sheet ? .72 : 1 ), q = v0 * t * ( 1 - .10 * sheet ) + ( i ? .12 * sheet : 0 ); for ( let k = 0; k < C; k ++ ) { const e = k / ( C - 1 ) * 2 - 1, back = .10 * hw * e * e * Math.min( 1, t * 2 ) + .10 * Math.sin( e * 5 + j * 2 + sheet * 3 ) * Math.min( 1, t ); pos.push( CC[ 0 ] + u + dx * ( q - back ) - dz * hw * e, y - g * t * t / 2 + .02, CC[ 1 ] + v + dz * ( q - back ) + dx * hw * e ); aux.push( brooks.find( B => B.fall === j ).P.at( - 1 ).T + t + sheet * 5.1, hw * e * ( 1 + .2 * sheet ) + j * 5.9 + sheet * 2.7, 2 + Math.min( .98, t / 3 ), e ); } } done(); }
		for ( let n = 0; n < 5 + y * .5; n ++ ) mist.push( CC[ 0 ] + f.hit[ 0 ] + R.range( - 1, 1 ) * ( f.w + .8 ), .15, CC[ 1 ] + f.hit[ 1 ] + R.range( - 1, 1 ) * ( f.w + .8 ), 1.1 + .075 * y + R() ); } );
	const BA = ( a, n ) => new THREE.BufferAttribute( new Float32Array( a ), n ), e = new THREE.BufferGeometry(); e.setAttribute( 'position', BA( pos, 3 ) ); e.setAttribute( 'aux', BA( aux, 4 ) ); e.setIndex( new THREE.BufferAttribute( new Uint32Array( ix ), 1 ) );
	const m = new THREE.InstancedBufferGeometry(); m.setAttribute( 'position', BA( [ - 1, - 1, 0, 1, - 1, 0, 1, 1, 0, - 1, 1, 0 ], 3 ) ); m.setIndex( [ 0, 1, 2, 0, 2, 3 ] ); m.setAttribute( 'at', new THREE.InstancedBufferAttribute( new Float32Array( mist ), 4 ) ); m.instanceCount = mist.length / 4;
	G.uPools.array.forEach( ( p, i ) => falls[ i ] && p.set( falls[ i ].hit[ 0 ], falls[ i ].hit[ 1 ], falls[ i ].w + 1.2 + falls[ i ].y * .05, Math.min( 1, .5 + falls[ i ].y * .03 ) ) );
	const water = add( e, G.brookMaterial(), 5.5 ), spray = add( m, G.mistMaterial(), 6.5 );
	return { update( all ) { const x = cam.position.x - CC[ 0 ], z = cam.position.z - CC[ 1 ], ox = TT * Math.round( x / TT ), oz = TT * Math.round( z / TT ), near = Math.max( Math.abs( x - ox ), Math.abs( z - oz ) ) < 900 && cam.position.y > - 1.2; G.uTile.value.set( ox, oz ); water.visible = spray.visible = all || near; } };
}

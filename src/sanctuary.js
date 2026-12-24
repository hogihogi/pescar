// What moves at the hidden spring ( spring.js ): grains of sand carried up where the water wells out of the ground, strings of small bubbles, and motes that light up where the sun comes through the crowns.
import * as THREE from 'three/webgpu';
import * as G from './gfx.js';
import { CC, TT, contY } from './continent.js';
import { SPRING, VENTS, clearAt } from './spring.js';
import { rng } from './rng.js';
export function createSanctuary( { add, cam } ) {
	const R = rng( 87 ), at = [], how = []; // at: place, and what it is ( 0 sand, 1 bubble, 2 mote ); how: four numbers of its own
	const put = ( u, y, v, k ) => { at.push( CC[ 0 ] + u, y, CC[ 1 ] + v, k ); how.push( R(), R(), R(), R() ); }, bed = ( u, v ) => contY( CC[ 0 ] + u, CC[ 1 ] + v );
	VENTS.forEach( ( [ u, v ], i ) => { for ( let n = 0; n < 150 - 40 * i; n ++ ) put( u, bed( u, v ), v, 0 ); for ( let n = 0; n < 12 - 3 * i; n ++ ) { const a = u + R.range( - .5, .5 ), b = v + R.range( - .5, .5 ); put( a, bed( a, b ), b, 1 ); } } );
	for ( let n = 0; n < 420; n ++ ) { const a = R() * 6.2832, d = 14 * Math.sqrt( R() ); put( SPRING.u + Math.cos( a ) * d, .25 + 6.5 * R() ** 1.6, SPRING.v + Math.sin( a ) * d, 2 ); }
	const e = new THREE.InstancedBufferGeometry(); e.setAttribute( 'position', new THREE.BufferAttribute( new Float32Array( [ - 1, - 1, 0, 1, - 1, 0, 1, 1, 0, - 1, 1, 0 ] ), 3 ) ); e.setIndex( [ 0, 1, 2, 0, 2, 3 ] ); e.setAttribute( 'at', new THREE.InstancedBufferAttribute( new Float32Array( at ), 4 ) ); e.setAttribute( 'how', new THREE.InstancedBufferAttribute( new Float32Array( how ), 4 ) ); e.instanceCount = at.length / 4;
	const wet = add( e, G.wellMaterial( true ), 3.6 ), dry = add( e, G.wellMaterial( false ), 6.7 ), rel = x => x - TT * Math.round( x / TT );
	return { wet, dry,
		update( all ) { const u = rel( cam.position.x - CC[ 0 ] ), v = rel( cam.position.z - CC[ 1 ] ), d = Math.hypot( u - SPRING.u, v - SPRING.v ); G.uWell.value = all || d < 170 ? 1 : 0; wet.visible = all || d < 45; dry.visible = all || d < 60; },
		/** How much the water at x, z is that of the spring. */
		clear: ( x, z ) => { const u = rel( x - CC[ 0 ] ), v = rel( z - CC[ 1 ] ); return Math.abs( u - SPRING.u ) < 24 && Math.abs( v - SPRING.v ) < 24 ? clearAt( u, v ) : 0; } };
}

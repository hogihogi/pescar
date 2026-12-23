// Somebody who stands on the beach: turns the head after you, breathes, and waves when you come up. at: x, y, z, yaw.
import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import * as G from './gfx.js';
import { L, TAB } from './world.js';
const SPAN = L * TAB, all = []; // everybody on the beach: with two of them in reach, the one you face and who is closer is the one you talk to
export function createPerson( { add, cam, at, m } ) {
	const uAt = uniform( new THREE.Vector4( at.x, at.y, at.z, at.yaw ) ), uPose = uniform( new THREE.Vector3() ), g = new THREE.BufferGeometry(); for ( const [ k, a, n ] of [ [ 'position', m.p, 3 ], [ 'normal', m.n, 3 ], [ 'col', m.c, 4 ], [ 'aux', m.a, 4 ] ] ) g.setAttribute( k, new THREE.BufferAttribute( a, n ) ); g.setIndex( new THREE.BufferAttribute( m.i, 1 ) );
	const mesh = add( g, G.hombreMaterial( uAt, uPose ) ); let wave = 0, seen = false; const me = { mesh, within: false, pull: 1e9, far: 1e9, get near() { if ( ! this.within ) return false; for ( let i = 0; i < all.length; i ++ ) if ( all[ i ] !== this && all[ i ].within && all[ i ].pull < this.pull ) return false; return true; }, update( dt, time ) {
		const p = cam.position, x = at.x + SPAN * Math.round( ( p.x - at.x ) / SPAN ), z = at.z + SPAN * Math.round( ( p.z - at.z ) / SPAN ), dx = p.x - x, dz = p.z - z, d = Math.sqrt( dx * dx + dz * dz ), h = p.y - at.y - 1.62; uAt.value.x = x; uAt.value.z = z; mesh.visible = d < 520 && p.y > - 1.5; me.far = d;
		if ( d > 60 ) { me.within = false; return; } me.within = d < 3.4 && Math.abs( h ) < 1.6; const e = cam.matrixWorld.elements; me.pull = d * 1.5 - dx * e[ 8 ] - dz * e[ 10 ];
		let a = Math.atan2( dx, dz ) - at.yaw; a -= 6.28318 * Math.round( a / 6.28318 ); const on = d < 10 && Math.abs( a ) < 1.7, k = Math.min( 1, dt * 3.5 ), q = uPose.value;
		q.x += ( ( on ? Math.max( - 1.05, Math.min( 1.05, a ) ) : Math.sin( time * .21 + at.yaw ) * .35 ) - q.x ) * k; q.y += ( ( on ? Math.max( - .35, Math.min( .35, - Math.atan2( h, Math.max( d, .5 ) ) ) ) : .02 + Math.sin( time * .37 + at.yaw ) * .03 ) - q.y ) * k;
		if ( ! on ) seen = d < 14 && seen; else if ( ! seen && d < 8 ) { seen = true; wave = 2.6; } wave = Math.max( 0, wave - dt ); q.z += ( ( wave > .3 ? 1 : 0 ) - q.z ) * Math.min( 1, dt * 5 );
	} }; all.push( me ); return me;
}

// Pearls of oxygen. In sunlight algae give off more of it than the water will take, and it goes up in strings of small bubbles. They stand on a fixed grid of places on the bed, so that one finds them again; only those round the visitor are drawn.
import * as THREE from 'three/webgpu';
import * as G from './gfx.js';
const CELL = 2.9, REACH = 7, hash = ( i, k, n ) => { const s = Math.sin( i * 127.1 + k * 311.7 + n * 74.7 ) * 43758.5453; return s - Math.floor( s ); };
/** ground( x, z ): height of the bed. */
export function createFizz( { add, cam, ground } ) {
	const S = G.FIZZ, P = G.uFizz.array, g = new THREE.InstancedBufferGeometry(); g.setAttribute( 'position', new THREE.BufferAttribute( new Float32Array( [ - 1, - 1, 0, 1, - 1, 0, 1, 1, 0, - 1, 1, 0 ] ), 3 ) ); g.setIndex( [ 0, 1, 2, 0, 2, 3 ] ); g.instanceCount = S.strings * S.each;
	const mesh = add( g, G.fizzMaterial(), 6 ), near = []; for ( let k = - REACH; k <= REACH; k ++ ) for ( let i = - REACH; i <= REACH; i ++ ) if ( i * i + k * k <= REACH * REACH ) near.push( i, k ); let ci = 1e9, ck = 1e9, n = 0;
	const lay = () => { n = 0; for ( let q = 0; q < near.length && n < S.strings; q += 2 ) { const i = ci + near[ q ], k = ck + near[ q + 1 ]; if ( hash( i, k, 1 ) > .80 ) continue; const x = ( i + .15 + .7 * hash( i, k, 2 ) ) * CELL, z = ( k + .15 + .7 * hash( i, k, 3 ) ) * CELL, y = ground( x, z ); if ( y > - .7 || y < - 45 ) continue; P[ n ++ ].set( x, y, z, hash( i, k, 4 ) ); } g.instanceCount = Math.max( 1, n * S.each ); };
	return { mesh, get n() { return n; }, at: P,
		update( all ) { const { x, y, z } = cam.position; mesh.visible = all || y < .25; if ( ! mesh.visible || all ) return; const i = Math.floor( x / CELL ), k = Math.floor( z / CELL ); if ( i !== ci || k !== ck ) { ci = i; ck = k; lay(); } mesh.visible = n > 0; } };
}

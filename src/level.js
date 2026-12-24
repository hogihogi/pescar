// Fishing level on screen: the bar under the chart, and golden light when a level is gained.
import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import * as G from './gfx.js';
import { RODS } from './shop.js';
const $ = i => document.getElementById( i );
export function createLevel( { add, cam, purse } ) {
	const uAt = uniform( new THREE.Vector3() ), uAge = uniform( 9 ), N = 420, g = new THREE.InstancedBufferGeometry(); g.setAttribute( 'position', new THREE.BufferAttribute( new Float32Array( [ - 1, - 1, 0, 1, - 1, 0, 1, 1, 0, - 1, 1, 0 ] ), 3 ) ); g.setIndex( [ 0, 1, 2, 0, 2, 3 ] ); g.instanceCount = N;
	const p = new THREE.PlaneGeometry( 2, 2 ); p.rotateX( - Math.PI / 2 ); const motes = add( g, G.goldMaterial( uAt, uAge, N ), 11 ), ring = add( p, G.ringMaterial( uAt, uAge ), 10 ), v = new THREE.Vector3(); let hold = 0, seen = - 1, joy = 0, next = 0, still = false;
	const bar = () => { if ( purse.xp === seen ) return; const q = purse.progress; seen = purse.xp; $( 'lvn' ).textContent = `Lv.${ q.level }`; $( 'lvb' ).style.width = q.at / q.of * 100 + '%'; };
	return { all: [ motes, ring ], bar,
		// A big one is ashore: 大成功 over the scene, gold rising where it lies. A level gained by it is told afterwards.
		great( x, y, z ) { still = x !== undefined; if ( still ) uAt.value.set( x, y + 1.42, z ); const e = $( 'great' ); e.hidden = true; void e.offsetWidth; e.hidden = false; joy = 5; uAge.value = 0; },
		up( level ) { if ( joy > 0 ) { next = level; return; } still = false; const now = RODS.filter( r => r.price && r.lv <= level && r.lv > level - 1 ); $( 'lvnum' ).textContent = `Lv.${ level }`; $( 'lvnew' ).textContent = `スキルポイント +1（Kで使う）${ now.length ? `　${ now.map( r => r.name ).join( '、' ) }がhombreの店に並びました` : '' }`; const e = $( 'lvup' ); e.hidden = true; void e.offsetWidth; e.hidden = false; hold = 4.2; uAge.value = 0; },
		update( dt ) { bar(); if ( joy > 0 && ( joy -= dt ) <= 0 ) { $( 'great' ).hidden = true; if ( next ) { const l = next; next = 0; this.up( l ); } } if ( hold > 0 && ( hold -= dt ) <= 0 ) $( 'lvup' ).hidden = true; const on = uAge.value < 3.2; motes.visible = on; ring.visible = uAge.value < 1.4; if ( ! on ) return; uAge.value += dt; if ( still ) return; cam.getWorldDirection( v ); const l = Math.hypot( v.x, v.z ) || 1; uAt.value.set( cam.position.x + v.x / l * 2.6, cam.position.y, cam.position.z + v.z / l * 2.6 ); } };
}

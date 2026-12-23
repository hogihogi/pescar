// What the relics can do: carry you elsewhere, change the sky, lift you off the ground, and freeze the water under your feet. Keys 1 to 4, one for each relic that is owned.
import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import * as W from './world.js';
import * as G from './gfx.js';
import { CC, TT, PONDS, BOGS, VOLCANOES, RIVERS, falls } from './continent.js';
import { CLIMATES } from './weather.js';
import { RELICS, SKIES, LAST } from './relics.js';
import { createIce, TOP } from './ice.js';
import { hypot } from './rng.js';
const $ = i => document.getElementById( i ), el = ( t, c, s ) => { const e = document.createElement( t ); if ( c ) e.className = c; if ( s ) e.textContent = s; return e; }, clock = s => `${ Math.floor( s / 60 ) }:${ String( Math.floor( s % 60 ) ).padStart( 2, '0' ) }`;
const nearest = ( v, o ) => v - TT * Math.round( ( v - o ) / TT );
export function createPowers( { add, cam, purse, weather, fishing, panels, wet, rockAt, home, shift } ) { // wet( x, z ): is there open water; shift( pose ): puts the player there
	const ice = createIce(), uAt = uniform( new THREE.Vector2() ), n = 88, g = new THREE.PlaneGeometry( n, n, n, n ); g.rotateX( - Math.PI / 2 ); const sheet = add( g, G.iceMaterial( uAt ), - 6 ); sheet.visible = false;
	let flying = false, lift = 0, cold = 0, choosing = false, going = 0, goal = null, tick = 0, shown = '', warned = false, noteT = 0;
	const tell = ( s, t = 3 ) => { noteT = t; $( 'word' ).textContent = s; $( 'word' ).hidden = ! s; };
	// A dry and fairly level place to stand, as near to ( x, z ) as there is one within R metres.
	const stand = ( x, z, R ) => { for ( let r = 0; r <= R; r += 2 ) for ( let k = 0, m = Math.max( 1, Math.round( r * 1.6 ) ); k < m; k ++ ) { const a = k / m * 6.28318, X = x + Math.cos( a ) * r, Z = z + Math.sin( a ) * r, h = W.ground( X, Z ); if ( h < .3 || Math.max( Math.abs( W.ground( X + 1.2, Z ) - W.ground( X - 1.2, Z ) ), Math.abs( W.ground( X, Z + 1.2 ) - W.ground( X, Z - 1.2 ) ) ) > 1.3 || rockAt( X, Z, 1 ) || wet( X, Z ) ) continue; return [ X, h, Z ]; } return null; };
	const C = ( u, v ) => [ CC[ 0 ] + u, CC[ 1 ] + v ];
	// Places with a name. to: the thing itself; at: where to look for a footing, if that is not the same.
	const places = () => { const p = cam.position, out = [ { name: 'hombreとmujer', to: [ home[ 0 ], home[ 2 ] ], pose: home } ], end = RIVERS[ 0 ].C[ RIVERS[ 0 ].C.length - 1 ], i0 = W.tileOf( p.x, 0 ), j0 = W.tileOf( p.z, 1 );
		CLIMATES.forEach( ( c, k ) => { let best = null, far = 1e9; for ( let i = - 9; i <= 9; i ++ ) for ( let j = - 9; j <= 9; j ++ ) { const d = i * i + j * j; if ( d < far && W.isleAt( i0 + i, j0 + j ) === k ) { far = d; best = [ W.ISLE[ 0 ] + ( i0 + i ) * W.L, W.ISLE[ 1 ] + ( j0 + j ) * W.L ]; } } if ( best ) out.push( { name: c.name, isle: k, to: best, at: [ best[ 0 ], best[ 1 ] + 16 ] } ); } );
		if ( falls[ 0 ] ) { const f = falls[ 0 ]; out.push( { name: '大滝の滝つぼ', to: C( f.u, f.v ), at: C( f.u - f.a[ 0 ] * ( f.r + 6 ), f.v - f.a[ 1 ] * ( f.r + 6 ) ) } ); }
		out.push( { name: '大きな湖', to: C( PONDS[ 0 ][ 0 ], PONDS[ 0 ][ 1 ] ) }, { name: '大河の河口', to: C( end[ 0 ], end[ 1 ] ), at: C( end[ 0 ] - 30, end[ 1 ] ) }, { name: '湿地', to: C( BOGS[ 0 ][ 0 ], BOGS[ 0 ][ 1 ] ) }, { name: '沼', to: C( BOGS[ 2 ][ 0 ], BOGS[ 2 ][ 1 ] ) } );
		VOLCANOES.forEach( ( V, i ) => out.push( { name: i ? '小さな火山の火口' : '大きな火山の火口', to: C( V.u, V.v ), at: C( V.u + ( V.C + 1.5 ), V.v ), rim: true } ) ); return out; };
	const travel = q => { // q: a place, or { to } for a spot picked on the chart
		if ( going ) return; const p = cam.position, tx = nearest( q.to[ 0 ], p.x ), tz = nearest( q.to[ 1 ], p.z ), a = q.at ?? q.to, ax = nearest( a[ 0 ], p.x ), az = nearest( a[ 1 ], p.z );
		if ( q.pose ) goal = [ nearest( q.pose[ 0 ], p.x ), q.pose[ 1 ], nearest( q.pose[ 2 ], p.z ), q.pose[ 3 ], q.pose[ 4 ] ];
		else { const s = q.rim ? [ ax, W.ground( ax, az ), az ] : stand( ax, az, q.name ? 110 : 14 ), [ x, h, z ] = s ?? [ ax, 0, az ], y = s ? h + 1.55 : 1.2, d = hypot( tx - x, tz - z ); goal = [ x, y, z, d > 3 ? Math.atan2( x - tx, z - tz ) : Math.atan2( cam.matrixWorld.elements[ 8 ], cam.matrixWorld.elements[ 10 ] ), q.rim ? - .35 : 0 ]; }
		panels.shut(); going = 1e-3; flying = false; lift = 0; $( 'veil' ).classList.add( 'on' ); tell( `${ q.name ?? '選んだ場所' }へ……`, 1.6 ); };
	const sky = i => { choose( false ); weather.cast( i === null ? null : SKIES[ i ], LAST.sky ); tell( i === null ? '元の空に戻っていく' : `空が${ SKIES[ i ].name }に変わっていく` ); hud(); };
	const choose = o => { choosing = o; $( 'skies' ).hidden = ! o; if ( ! o ) return; const row = SKIES.map( ( s, i ) => { const b = el( 'button' ); b.append( el( 'kbd', '', String( i + 1 ) ), s.name ); b.onclick = () => sky( i ); return b; } ), back = el( 'button', 'q' ); back.append( el( 'kbd', '', '0' ), '元の空に戻す' ); back.disabled = ! weather.spell; back.onclick = () => sky( null ); $( 'skyrow' ).replaceChildren( ...row, back ); };
	const use = id => { if ( ! purse.hasRelic( id ) || going ) return false; fishing.shut();
		if ( id === 'ring' ) { panels.travel( places(), travel ); return true; }
		if ( id === 'disc' ) { choose( ! choosing ); return true; }
		if ( id === 'stone' ) { flying = ! flying; if ( flying ) lift = Math.max( lift, cam.position.y ); tell( flying ? '体が軽くなった。Spaceで上昇、Shiftで下降、Wで見ている方へ飛びます' : 'ゆっくり降りていく', flying ? 5 : 2.5 ); }
		else if ( cold > 0 ) { cold = 0; tell( '氷は少しずつ溶けていく' ); } else if ( cam.position.y < - .8 ) tell( '水の上に出てから使ってください' ); else { cold = LAST.ice; warned = false; tell( '足もとの水が凍っていく' ); } hud(); return true; };
	// The relics that are owned, under the other buttons on the right, with what is left of their time.
	const left = id => id === 'stone' ? flying ? '飛行中' : '' : id === 'wedge' ? cold > 0 ? clock( cold ) : '' : id === 'disc' && weather.spell ? clock( weather.spell.left ) : '';
	const hud = () => { const own = RELICS.filter( r => purse.hasRelic( r.id ) ), now = own.map( r => r.id + left( r.id ) ).join(); if ( now === shown ) return; shown = now; $( 'relbar' ).hidden = ! own.length; $( 'relbar' ).replaceChildren( ...own.map( r => { const t = left( r.id ), b = el( 'button', t ? 'on' : '' ); b.append( r.name, el( 'small', '', t ), el( 'kbd', '', String( RELICS.indexOf( r ) + 1 ) ) ); b.onclick = () => { b.blur(); if ( ! fishing.active ) use( r.id ); }; return b; } ) ); };
	const digit = c => /^(Digit|Numpad)[0-9]$/.test( c ) ? + c.slice( - 1 ) : - 1;
	const key = c => {
		if ( going ) return ! c.startsWith( 'Arrow' ); const d = digit( c );
		if ( choosing ) { if ( c === 'Escape' ) choose( false ); else if ( d === 0 ) { if ( weather.spell ) sky( null ); } else if ( d > 0 && d <= SKIES.length ) sky( d - 1 ); else if ( d < 0 && c && ! /^(Arrow|Key[WASD]|Space|Shift|Control)/.test( c ) ) { choose( false ); return false; } else return false; return true; }
		if ( d < 1 || d > RELICS.length || fishing.active ) return false; return use( RELICS[ d - 1 ].id ); };
	return { key, use, places, travel, ice, hud, all: [ sheet ], get flying() { return flying; }, get cold() { return cold; }, get choosing() { return choosing; }, get active() { return going > 0; },
		// How high the player may be, over ground of height h.
		roof( dt, y, h ) { lift = flying ? Math.max( 75, h + 55 ) : lift > 0 ? Math.max( 0, Math.min( lift, y + .4 ) - 8 * dt ) : 0; return lift; },
		// Ground height with the ice taken into account.
		floor: ( x, z, h ) => h < TOP && ice.bears( x, z ) ? TOP : h,
		stands: p => p.y > .8 && p.y < 2.6 && W.ground( p.x, p.z ) < TOP && ice.bears( p.x, p.z ),
		update( dt ) {
			const p = cam.position; if ( noteT > 0 && ( noteT -= dt ) <= 0 ) tell( '' );
			if ( going ) { going += dt; if ( goal && going > .45 ) { shift( goal ); goal = null; ice.clear(); cold = 0; } else if ( ! goal && going > .75 ) { going = 0; $( 'veil' ).classList.remove( 'on' ); } }
			if ( cold > 0 && ! fishing.active ) { cold -= dt; if ( cold < 8 && ! warned ) { warned = true; tell( '氷がゆるみ始めた。岸へ戻りましょう', 5 ); } if ( cold <= 0 ) cold = 0; } // time stands still while somebody fishes from the ice
			if ( ice.update( dt, p.x, p.z, cold > 0 && p.y > - 1.5 && p.y < 9 ) ) { G.iceTex.image.data.set( ice.data ); G.iceTex.needsUpdate = true; } sheet.visible = ice.some; G.uIce.value = ice.some ? 1 : 0; if ( ice.some ) uAt.value.set( Math.floor( p.x ), Math.floor( p.z ) );
			if ( ( tick -= dt ) < 0 ) { tick = .25; hud(); } } };
}

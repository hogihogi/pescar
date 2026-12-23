// hombre in the world: greets you, values your fish, sells rods.
import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import * as G from './gfx.js';
import { hombre } from './hombre.js';
import { L, TAB } from './world.js';
import { NAMES, RODS, grade, priceOf, rarity, stars, yen } from './shop.js';
const $ = i => document.getElementById( i ), el = ( t, c, s ) => { const e = document.createElement( t ); if ( c ) e.className = c; if ( s ) e.textContent = s; return e; };
const HOLA = [ '¡Hola! いい魚は釣れたか？', 'よう、来たな。獲物を見せてくれ。', '今日の海は機嫌がいい。釣れてるか？' ];
export function createTrader( { add, cam, hut, fishing, purse } ) {
	const uAt = uniform( new THREE.Vector4( hut.x, hut.y, hut.z, hut.yaw ) ), uPose = uniform( new THREE.Vector3() ), m = hombre( hut.lift ), g = new THREE.BufferGeometry(); for ( const [ k, a, n ] of [ [ 'position', m.p, 3 ], [ 'normal', m.n, 3 ], [ 'col', m.c, 4 ], [ 'aux', m.a, 4 ] ] ) g.setAttribute( k, new THREE.BufferAttribute( a, n ) ); g.setIndex( new THREE.BufferAttribute( m.i, 1 ) );
	const mesh = add( g, G.hombreMaterial( uAt, uPose ) ), span = L * TAB; let open = false, near = false, wave = 0, seen = false, hi = 0, last = '';
	const say = t => { $( 'say' ).textContent = t; };
	const list = () => {
		const bag = fishing.bag(), sum = bag.reduce( ( a, f ) => a + priceOf( f ), 0 ); $( 'cash' ).textContent = `${ yen( purse.money ) }　Lv.${ purse.level }`;
		$( 'give' ).replaceChildren( ...[ ...bag ].sort( ( a, b ) => priceOf( b ) - priceOf( a ) ).map( f => { const li = el( 'li' ), b = el( 'button', 'deal' ); b.append( el( 'b', '', NAMES[ f.k ] ), el( 'span', '', f.cm.toFixed( 1 ) + 'cm' ), el( 'span', 'st', stars( f.k ) ), el( 'span', '', grade( f.k, f.cm ).name ), el( 'span', 'pr', yen( priceOf( f ) ) ) ); b.setAttribute( 'aria-label', `${ NAMES[ f.k ] } ${ f.cm.toFixed( 1 ) }cm レア度${ rarity( f.k ) } ${ grade( f.k, f.cm ).name } ${ yen( priceOf( f ) ) }で渡す` ); b.onclick = () => sell( f ); li.append( b ); return li; } ) );
		$( 'none' ).hidden = bag.length > 0; $( 'gall' ).hidden = bag.length === 0; $( 'gsum' ).textContent = yen( sum );
		$( 'sale' ).replaceChildren( ...RODS.slice( 1 ).map( ( r, i ) => { const li = el( 'li' ), b = el( 'button', 'deal rod' ), have = purse.leftOf( r.id ); const shut = purse.level < r.lv; b.append( el( 'kbd', '', String( i + 1 ) ), el( 'b', '', r.name ), el( 'span', '', `耐久 ${ r.life }` ), el( 'span', shut ? 'lock' : '', shut ? `Lv.${ r.lv }で解禁` : have ? `所持 残り${ have }` : r.note ),  el( 'span', 'pr', yen( r.price ) ) ); b.classList.toggle( 'poor', shut || purse.money < r.price || have >= r.life ); b.onclick = () => buy( r ); li.append( b ); return li; } ) );
	};
	const sell = f => { const p = priceOf( f ), q = grade( f.k, f.cm ).name; if ( ! fishing.take( f ) ) return; purse.earn( p ); say( `${ NAMES[ f.k ] }、${ f.cm.toFixed( 1 ) }cmか。レア度は${ stars( f.k ) }、${ { 小さめ: '大きさは小さめだな', ふつう: '大きさはふつうだ', 大物: 'こいつは大物だ', 特大: 'こんな特大は見たことがない' }[ q ] }。${ yen( p ) }払おう！` ); list(); };
	const all = () => { const bag = [ ...fishing.bag() ]; if ( ! bag.length ) return; const top = bag.reduce( ( a, f ) => priceOf( f ) > priceOf( a ) ? f : a ), sum = bag.reduce( ( a, f ) => a + priceOf( f ), 0 ); for ( const f of bag ) fishing.take( f ); purse.earn( sum ); say( `${ bag.length }匹で${ yen( sum ) }だ。一番の獲物は${ stars( top.k ) }の${ NAMES[ top.k ] }、${ top.cm.toFixed( 1 ) }cmだな！` ); list(); };
	const buy = r => { const have = purse.leftOf( r.id ); if ( purse.level < r.lv ) say( `${ r.name }はLv.${ r.lv }になってからだ。いまはLv.${ purse.level }だな。釣りを続けて腕を上げてこい。` ); else if ( have >= r.life ) say( `${ r.name }なら、もう新品を持ってるじゃないか。` ); else if ( purse.money < r.price ) say( `あと${ yen( r.price - purse.money ) }足りないな。魚を持ってきてくれ。` ); else if ( purse.buy( r.id ) ) say( r.look[ 2 ] ? `ついに炎の竿だ！ これがあれば大陸の火口で釣れる。${ r.life }回は持つぞ。` : `まいど！ ${ r.name }だ。${ r.life }回は持つぞ。` ); list(); };
	const talk = o => { open = o; $( 'shop' ).hidden = ! o; if ( o ) { say( fishing.bag().length ? HOLA[ hi ++ % HOLA.length ] : purse.money >= RODS[ 1 ].price ? '竿を見ていくか？ いいのがそろってるぞ。' : '¡Hola! 魚を釣ったら持ってこい。レア度と大きさを見て、金を払うぞ。' ); list(); } };
	$( 'gall' ).onclick = all; $( 'bye' ).onclick = () => talk( false );
	const key = code => {
		if ( ! open ) { if ( code === 'KeyT' && near && ! fishing.active ) { talk( true ); return true; } return false; }
		if ( code === 'KeyT' || code === 'Escape' ) talk( false ); else if ( code === 'KeyA' ) all(); else if ( /^(Digit|Numpad)[1-6]$/.test( code ) ) buy( RODS[ + code.slice( - 1 ) ] );
		return ! code.startsWith( 'Arrow' );
	};
	const update = ( dt, time ) => {
		const p = cam.position, x = hut.x + span * Math.round( ( p.x - hut.x ) / span ), z = hut.z + span * Math.round( ( p.z - hut.z ) / span ), dx = p.x - x, dz = p.z - z, d = Math.sqrt( dx * dx + dz * dz ), h = p.y - hut.y - 1.62; uAt.value.x = x; uAt.value.z = z; mesh.visible = d < 520 && p.y > - 1.5;
		if ( d > 60 ) { near = false; return; } near = d < 3.4 && Math.abs( h ) < 1.6; if ( open && d > 5 ) talk( false );
		let a = Math.atan2( dx, dz ) - hut.yaw; a -= 6.28318 * Math.round( a / 6.28318 ); const on = d < 10 && Math.abs( a ) < 1.7, k = Math.min( 1, dt * 3.5 ), q = uPose.value;
		q.x += ( ( on ? Math.max( - 1.05, Math.min( 1.05, a ) ) : Math.sin( time * .21 ) * .35 ) - q.x ) * k; q.y += ( ( on ? Math.max( - .35, Math.min( .35, - Math.atan2( h, Math.max( d, .5 ) ) ) ) : .02 + Math.sin( time * .37 ) * .03 ) - q.y ) * k;
		if ( ! on ) seen = d < 14 && seen; else if ( ! seen && d < 8 ) { seen = true; wave = 2.6; } wave = Math.max( 0, wave - dt ); q.z += ( ( wave > .3 ? 1 : 0 ) - q.z ) * Math.min( 1, dt * 5 );
	};
	return { key, update, mesh, talk, get active() { return open; }, get near() { return near; } };
}

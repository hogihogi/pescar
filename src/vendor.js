// mujer in the world: greets you and sells bait.
import { mujer } from './mujer.js';
import { createPerson } from './person.js';
import { PLACES, BAITS, PACK, yen } from './shop.js';
const $ = i => document.getElementById( i ), el = ( t, c, s ) => { const e = document.createElement( t ); if ( c ) e.className = c; if ( s ) e.textContent = s; return e; };
const HOLA = [ '¡Hola! 今朝とれたばかりの餌だよ。', 'いらっしゃい。狙う魚で餌を変えるのがコツだよ。', '雨の日は魚がよく食うよ。餌は足りてる？' ];
export const watersOf = b => b.in.length > 5 ? '火口以外' : b.in.length === 5 ? '川・池・湿地・沼・滝つぼ' : b.in.map( k => PLACES[ k ] ).join( '・' );
export function createVendor( { add, cam, stand, fishing, purse } ) {
	const who = createPerson( { add, cam, at: stand, m: mujer( stand.lift ) } ); let open = false, hi = 0; const say = t => { $( 'msay' ).textContent = t; };
	const list = () => { $( 'mcash' ).textContent = yen( purse.money ); $( 'baits' ).replaceChildren( ...BAITS.map( ( b, i ) => { const li = el( 'li' ), q = el( 'button', 'deal bait' ), n = purse.baits( b.id ), c = purse.cost( b.price ); q.append( el( 'kbd', '', String( i + 1 ) ), el( 'b', '', b.name ), el( 'span', '', watersOf( b ) ), el( 'span', '', b.note ), el( 'span', '', n ? `所持 ${ n }` : '' ), el( 'span', 'pr', yen( c ) ) ); q.classList.toggle( 'poor', purse.money < c ); q.onclick = () => buy( b ); li.append( q ); return li; } ) ); };
	const buy = b => { const c = purse.cost( b.price ); if ( ! purse.buyBait( b.id ) ) say( `${ b.name }は${ PACK }個で${ yen( c ) }。あと${ yen( c - purse.money ) }足りないね。hombreに魚を売っておいで。` ); else say( `まいど！ ${ b.name }を${ PACK }個。${ purse.bait === b ? '竿に付けておいたよ。' : 'インベントリで付け替えてね。' }` ); list(); };
	const talk = o => { open = o; $( 'stall' ).hidden = ! o; if ( o ) { say( purse.money < BAITS[ 0 ].price ? '餌がなくても釣りはできるよ。まずは釣った魚をhombreに売ってきな。' : HOLA[ hi ++ % HOLA.length ] ); list(); } };
	$( 'mbye' ).onclick = () => talk( false );
	const key = code => { if ( ! open ) { if ( code === 'KeyT' && who.near && ! fishing.active ) { talk( true ); return true; } return false; } if ( code === 'KeyT' || code === 'Escape' ) talk( false ); else if ( /^(Digit|Numpad)[1-6]$/.test( code ) ) buy( BAITS[ + code.slice( - 1 ) - 1 ] ); return ! code.startsWith( 'Arrow' ); };
	return { key, talk, mesh: who.mesh, update( dt, time ) { who.update( dt, time ); if ( open && who.far > 5 ) talk( false ); }, get active() { return open; }, get near() { return who.near; } };
}

// hombre in the world: greets you, values your fish, sells rods.
import { hombre } from './hombre.js';
import { createPerson } from './person.js';
import { MOVES } from './battle.js';
import { titleOf } from './quests.js';
import { whereOf } from './panels.js';
import { GOLD_YEN, NAMES, RODS, grade, rarity, stars, yen } from './shop.js';
const $ = i => document.getElementById( i ), el = ( t, c, s ) => { const e = document.createElement( t ); if ( c ) e.className = c; if ( s ) e.textContent = s; return e; };
const HOLA = [ '¡Hola! いい魚は釣れたか？', 'よう、来たな。獲物を見せてくれ。', '今日の海は機嫌がいい。釣れてるか？' ];
const ASIDE = [ 'おっと、もう朝か。ここの夜は短いな。', 'お前さん、指は五本か。竿を握るにはちょうどいい数だ。', 'すまん、遠くの声を聞いていた。で、魚は？' ];
const RELIC = { ring: 'その環、どこで釣った？ ……いや、いい。持っていてくれ。昔なじみの道具に、よく似ていただけだ。', disc: 'さっきの空、その翅だな。匂いでわかる。昔は天気も、もう少し聞き分けがよかったもんだ。', stone: '浮き石か。降りるときは膝を曲げろよ。最初はみんな、そこで痛い目を見るんだ。', wedge: 'その結晶、冷たいだろう。売れとは言わんよ。値段のつけ方を、もう忘れちまった。', flower: 'その花、目を細めて見てみな。どこも裏返っちゃいない。……おれの見方が古いだけか。', rocker: '帳場に置くのはやめてくれ。起き上がるたびに、手を止めて見ちまう。', jar: 'その壺に酒は入れるなよ。前に一度やって、床まで飲ませちまったんだ。', grain: 'いい鋼だ。模様を目で追うのは、ほどほどにな。追いつけたやつの話は聞かない。' };
export function createTrader( { add, cam, hut, fishing, purse, quests, gain = () => {} } ) {
	const priceOf = f => purse.worth( f ), cost = r => purse.cost( r.price );
	const who = createPerson( { add, cam, at: hut, m: hombre( hut.lift ) } ); let open = false, hi = 0;
	const say = t => { $( 'say' ).textContent = t; };
	// The board of requests: what is wanted, where it lives, what it pays.
	const board = () => { $( 'askn' ).textContent = quests.done ? `達成 ${ quests.done }件` : ''; const bag = fishing.bag();
		$( 'asks' ).replaceChildren( ...quests.list.map( ( q, i ) => { const li = el( 'li', q.type ? '' : 'rest' ); if ( ! q.type ) { li.textContent = `次の依頼は、あと${ q.rest }回釣りをすると届きます`; return li; } const n = quests.chosen( q, bag ).length, d = el( 'div', 'do' ), a = el( 'button' ), r = el( 'button', 'q', '断る' ), first = quests.list.findIndex( o => quests.ready( o, bag ) ) === i;
			if ( first ) a.append( el( 'kbd', '', 'Q' ) ); a.append( '納品' ); a.disabled = n < q.n; a.onclick = () => hand( i ); r.onclick = () => { quests.refuse( i ); say( 'そうか、無理は言わん。別のを考えておくよ。' ); list(); }; d.append( a, r );
			li.append( el( 'b', '', titleOf( q ) ), el( 'span', 'pay', `${ yen( q.money ) }　経験値 ${ q.xp }` ), d, el( 'small', '', `${ q.type === 'kind' ? `すみか: ${ whereOf( q.k ) }　` : '' }${ q.word }` ), el( 'span', 'pay', `手持ち ${ n } / ${ q.n }` ) ); return li; } ) ); };
	const hand = i => { const q = quests.deliver( i, fishing.bag(), f => fishing.take( f ) ); if ( ! q ) return; say( `${ titleOf( q ).replace( 'を', '、' ) }、たしかに受け取った！ ${ yen( q.money ) }だ。経験値も${ q.xp }入ったな。` ); gain( q.xp ); list(); };
	const gold = () => { const n = purse.ingots, sum = purse.sellGold(); if ( ! sum ) { say( '金は持っていないようだな。' ); return; } say( `金のインゴットが${ n }本か。混じりけなし、${ yen( sum ) }で買い取ろう。……どこで手に入れたかは聞かないでおく。` ); list(); };
	const list = () => { board(); $( 'gold' ).hidden = ! purse.ingots; $( 'goldn' ).textContent = `${ purse.ingots }本売る　${ yen( purse.ingots * GOLD_YEN ) }`;
		const bag = fishing.bag(); $( 'cash' ).textContent = `${ yen( purse.money ) }　Lv.${ purse.level }`;
		$( 'give' ).replaceChildren( ...[ ...bag ].sort( ( a, b ) => priceOf( b ) - priceOf( a ) ).map( f => { const li = el( 'li' ), b = el( 'button', 'deal' ); b.append( el( 'b', '', NAMES[ f.k ] ), el( 'span', '', f.cm.toFixed( 1 ) + 'cm' ), el( 'span', 'st', stars( f.k ) ), el( 'span', '', grade( f.k, f.cm ).name ), el( 'span', 'pr', yen( priceOf( f ) ) ) ); b.setAttribute( 'aria-label', `${ NAMES[ f.k ] } ${ f.cm.toFixed( 1 ) }cm レア度${ rarity( f.k ) } ${ grade( f.k, f.cm ).name } ${ yen( priceOf( f ) ) }で渡す` ); b.onclick = () => sell( f ); li.append( b ); return li; } ) );
		$( 'none' ).hidden = bag.length > 0; { const keep = quests.reserved( bag ), rest = bag.filter( f => ! keep.has( f ) ); $( 'gall' ).hidden = rest.length === 0; $( 'gsum' ).textContent = yen( rest.reduce( ( a, f ) => a + priceOf( f ), 0 ) ) + ( keep.size ? '（依頼の魚は残します）' : '' ); }
		$( 'sale' ).replaceChildren( ...RODS.slice( 1 ).map( ( r, i ) => { const li = el( 'li' ), b = el( 'button', 'deal rod' ), have = purse.leftOf( r.id ); const shut = purse.level < r.lv; b.append( el( 'kbd', '', String( ( i + 1 ) % 10 ) ), el( 'b', '', r.name ), el( 'span', '', `耐久 ${ r.life }` ), el( 'span', shut ? 'lock' : '', shut ? `Lv.${ r.lv }で解禁` : have ? `所持 残り${ have }` : r.note ), el( 'small', 'move', `必殺技「${ MOVES[ r.move ].name }」　${ MOVES[ r.move ].note }` ),  el( 'span', 'pr', yen( cost( r ) ) ) ); b.classList.toggle( 'poor', shut || purse.money < cost( r ) || have >= r.life ); b.onclick = () => buy( r ); li.append( b ); return li; } ) );
	};
	const sell = f => { const p = priceOf( f ), q = grade( f.k, f.cm ).name; if ( ! fishing.take( f ) ) return; purse.earn( p ); say( `${ NAMES[ f.k ] }、${ f.cm.toFixed( 1 ) }cmか。レア度は${ stars( f.k ) }、${ { 小さめ: '大きさは小さめだな', ふつう: '大きさはふつうだ', 大物: 'こいつは大物だ', 特大: 'こんな特大は見たことがない' }[ q ] }。${ yen( p ) }払おう！` ); list(); };
	const all = () => { const keep = quests.reserved( fishing.bag() ), bag = fishing.bag().filter( f => ! keep.has( f ) ); if ( ! bag.length ) return; const top = bag.reduce( ( a, f ) => priceOf( f ) > priceOf( a ) ? f : a ), sum = bag.reduce( ( a, f ) => a + priceOf( f ), 0 ); for ( const f of bag ) fishing.take( f ); purse.earn( sum ); say( `${ bag.length }匹で${ yen( sum ) }だ。一番の獲物は${ stars( top.k ) }の${ NAMES[ top.k ] }、${ top.cm.toFixed( 1 ) }cmだな！` ); list(); };
	const buy = r => { const have = purse.leftOf( r.id ); if ( purse.level < r.lv ) say( `${ r.name }はLv.${ r.lv }になってからだ。いまはLv.${ purse.level }だな。釣りを続けて腕を上げてこい。` ); else if ( have >= r.life ) say( `${ r.name }なら、もう新品を持ってるじゃないか。` ); else if ( purse.money < cost( r ) ) say( `あと${ yen( cost( r ) - purse.money ) }足りないな。魚を持ってきてくれ。` ); else if ( purse.buy( r.id ) ) say( r.boss ? `大物竿だ。${ r.life }回は持つぞ。mujerの「泳がせ用の小魚」を付けて、主を釣ってこい！` : r.look[ 2 ] ? `ついに炎の竿だ！ これがあれば大陸の火口で釣れる。${ r.life }回は持つぞ。` : r.cry ? `${ r.name }だ。${ r.cry }${ r.life }回は持つ。` : `まいど！ ${ r.name }だ。${ r.life }回は持つぞ。` ); list(); };
	const talk = o => { open = o; $( 'shop' ).hidden = ! o; if ( o ) { const r = purse.tellRelic(); say( r ? RELIC[ r ] : quests.list.some( q => quests.ready( q, fishing.bag() ) ) ? 'おっ、頼んでいた魚を持ってきたな。見せてくれ。' : fishing.bag().length ? ++ hi === 2 ? '大陸の大きな湖の南岸、あの丘に洞窟が口を開けている。奥で何かが光っているらしいぞ。俺は入らんがね。' : hi % 8 ? HOLA[ ( hi - 1 ) % HOLA.length ] : ASIDE[ ( hi / 8 - 1 ) % ASIDE.length ] : purse.money >= RODS[ 1 ].price ? '竿を見ていくか？ いいのがそろってるぞ。' : '¡Hola! 魚を釣ったら持ってこい。レア度と大きさを見て、金を払うぞ。' ); list(); } };
	$( 'gall' ).onclick = all; $( 'goldb' ).onclick = gold; $( 'bye' ).onclick = () => talk( false );
	const key = code => {
		if ( ! open ) { if ( code === 'KeyT' && who.near && ! fishing.active ) { talk( true ); return true; } return false; }
		if ( code === 'KeyT' || code === 'Escape' ) talk( false ); else if ( code === 'KeyA' ) all(); else if ( code === 'KeyG' ) gold(); else if ( code === 'KeyQ' ) { const i = quests.list.findIndex( q => quests.ready( q, fishing.bag() ) ); if ( i >= 0 ) hand( i ); else say( '依頼の魚は、まだそろっていないようだな。' ); } else if ( /^(Digit|Numpad)[0-9]$/.test( code ) ) buy( RODS[ + code.slice( - 1 ) || 10 ] );
		return ! code.startsWith( 'Arrow' );
	};
	const update = ( dt, time ) => { who.update( dt, time ); if ( open && who.far > 5 ) talk( false ); };
	return { key, update, mesh: who.mesh, talk, get active() { return open; }, get near() { return who.near; } };
}

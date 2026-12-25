// What hombre asks for: three requests at a time, paid in money and experience. No drawing here, so it can be tested on its own.
import { NAMES, PLACES, WATERS, FISH_AT, chances, homeOf, placesOf, priceOf, rarity, sizeRange } from './shop.js';
const STORE = 'pescar.quests.v1', SLOTS = 3, AGAIN = 2, REFUSED = 4; // outings until the next request comes after one is met, or turned down
const WORDS = {
	kind: [ '煮込みに入れたい。ほかの魚じゃ、あの味は出ないんだ。', '骨の形を写しておきたいんでな。', '昔、誰かに頼まれたきりだった。いまさらだが、届けてやりたい。' ],
	water: [ 'たまには違う水の魚が食いたくてな。', 'あの水のにおいが好きなんだ。', '水が変わっていないか、魚を見ればわかる。' ],
	size: [ '大きいのを焼いて、mujerにも分けてやりたい。', '桟橋にぶら下げて、客を呼ぶんだ。', '皮を干して、小屋の屋根を直す。' ],
	star: [ '珍しいやつを見ると、腕が鳴るだろう？', '標本にして、遠くへ送るんだ。どこへって？ 遠くだよ。', '数を数えているんだ。まだ足りない。' ],
};
const pick = ( a, r ) => a[ Math.min( a.length - 1, Math.floor( r() * a.length ) ) ];
// Chance that a bite is a fish of at least so many centimetres ( drawSize in shop.js ).
const longer = ( W, cm ) => { let p = 0; for ( const k in W ) { const [ a, b ] = sizeRange( k ), u = ( cm / 100 - a ) / ( b - a ); p += W[ k ] / 100 * ( 1 - Math.pow( Math.max( 0, Math.min( 1, u ) ), 1 / 1.6 ) ); } return p; };
// The best chance in percent of one kind, wherever it lives.
export const bestChance = k => { const h = homeOf( k ); let p = h < 0 ? 0 : chances( 'sea', h )[ k ]; for ( const w of placesOf( k ) ) p = Math.max( p, WATERS[ w ][ k ] ?? 0 ); return p; };
const livesIn = ( k, w ) => placesOf( k ).includes( w ) || w === 'sea' && homeOf( k ) >= 0;

export const fits = ( q, f ) => q.type === 'kind' ? f.k === q.k : q.type === 'water' ? livesIn( f.k, q.w ) : q.type === 'size' ? f.cm >= q.cm : q.type === 'star' ? rarity( f.k ) >= q.star : false;
export const titleOf = q => q.type === 'kind' ? `${ NAMES[ q.k ] }を${ q.n }匹` : q.type === 'water' ? `${ PLACES[ q.w ] }にすむ魚を${ q.n }匹` : q.type === 'size' ? `${ q.cm }cm以上の魚を${ q.n }匹` : `★${ q.star }以上の魚を${ q.n }匹`;
/** A new request for an angler of that level. lava: whether they have a rod that stands it. not: the open ones, so that none is asked twice. */
export function ask( level, { lava = false, not = [], rnd = Math.random } = {} ) {
	for ( let t = 0; t < 60; t ++ ) { const r = rnd(), type = r < .42 ? 'kind' : r < .64 ? 'water' : r < .84 ? 'size' : 'star', q = { type }; let casts = 0, worth = 0; // casts: how many bites it will take, about
		if ( type === 'kind' ) { const least = Math.max( 1.6, 5.5 - level * .2 ), L = FISH_AT.filter( f => bestChance( f.name ) >= least && f.star <= 2 + level / 5 && ( lava || ! f.fire ) ); if ( ! L.length ) continue; q.k = pick( L, rnd ).name; const p = bestChance( q.k ); q.n = p > 12 ? 2 : 1; casts = q.n * 100 / p; const [ a, b ] = sizeRange( q.k ); worth = q.n * priceOf( { k: q.k, cm: ( a + ( b - a ) * .35 ) * 100 } ); }
		else if ( type === 'water' ) { q.w = pick( [ 'river', 'pond', 'marsh', 'swamp', 'plunge', ...lava ? [ 'lava' ] : [], ...level < 4 ? [ 'sea', 'sea', 'sea' ] : [] ], rnd ); q.n = 2 + Math.floor( rnd() * Math.min( 4, 1 + level / 4 ) ); casts = q.n * 1.25; worth = q.n * ( q.w === 'lava' ? 900 : 300 ); }
		else if ( type === 'size' ) { const p = Math.max( .045, .32 - level * .008 ) * ( .75 + .5 * rnd() ); let a = 20, b = 600; for ( let i = 0; i < 12; i ++ ) { const c = ( a + b ) / 2; if ( longer( WATERS.sea, c ) > p ) a = c; else b = c; } q.cm = Math.round( a / 10 ) * 10; q.n = 1; casts = 1 / p; worth = q.cm * 7; }
		else { q.star = level < 5 ? 2 : level < 14 ? 3 : 4; let p = 0; for ( const k in WATERS.sea ) if ( rarity( k ) >= q.star ) p += WATERS.sea[ k ] / 100; q.n = q.star < 3 ? 3 : q.star < 4 ? 2 : 1; casts = q.n / Math.max( .03, p ); worth = q.n * [ 0, 0, 350, 800, 2200 ][ q.star ]; }
		if ( casts > 40 || not.some( o => o.type === q.type && titleOf( o ) === titleOf( q ) ) ) continue;
		q.money = Math.round( ( worth * 1.35 + casts * ( 55 + 6 * Math.min( level, 40 ) ) ) / 50 ) * 50; q.xp = Math.round( 12 + casts * ( 7 + .35 * Math.min( level, 60 ) ) ); q.word = pick( WORDS[ type ], rnd ); return q; }
	return { type: 'water', w: 'sea', n: 3, money: 1500, xp: 40, word: WORDS.water[ 0 ] };
}
const upTo = ( v, top ) => Number.isInteger( v ) && v > 0 && v <= top, own = ( o, k ) => typeof k === 'string' && Object.hasOwn( o, k );
const sound = q => q && ( upTo( q.rest, REFUSED ) || upTo( q.n, 9 ) && upTo( q.money, 1e7 ) && upTo( q.xp, 1e6 ) && typeof q.word === 'string' && ( q.type === 'kind' ? own( NAMES, q.k ) : q.type === 'water' ? own( PLACES, q.w ) : q.type === 'size' ? upTo( q.cm, 600 ) : q.type === 'star' && upTo( q.star, 5 ) ) );
export function openQuests( store, purse, rnd = Math.random ) {
	let list = [], done = 0; try { const s = JSON.parse( store.getItem( STORE ) ); if ( Array.isArray( s?.list ) ) list = s.list.slice( 0, SLOTS ).filter( sound ); if ( s?.done > 0 && s.done < 1e12 ) done = Math.floor( s.done ); } catch { /* start afresh */ }
	const save = () => { try { store.setItem( STORE, JSON.stringify( { list, done } ) ); } catch { /* private mode: keep them for this visit only */ } }, fresh = () => ask( purse.level, { lava: purse.leftOf( 'flame' ) > 0, not: list.filter( q => q?.type ), rnd } );
	while ( list.length < SLOTS ) list.push( fresh() ); save();
	/** The fish that would be handed over: of those that will do, the least worth. */
	const chosen = ( q, bag ) => q.type ? bag.filter( f => fits( q, f ) ).sort( ( a, b ) => priceOf( a ) - priceOf( b ) ).slice( 0, q.n ) : [];
	return { get list() { return list; }, get done() { return done; }, chosen, ready: ( q, bag ) => !! q.type && chosen( q, bag ).length >= q.n,
		wants: f => list.some( q => q.type && fits( q, f ) ),
		/** Fish that open requests still ask for, so that they are not sold by mistake. */
		reserved( bag ) { const s = new Set(); for ( const q of list ) for ( const f of chosen( q, bag.filter( f => ! s.has( f ) ) ) ) s.add( f ); return s; },
		/** Hands over what a request asks for. take: removes a fish from the bag. Returns the request, or null. */
		deliver( i, bag, take ) { const q = list[ i ]; if ( ! q?.type ) return null; const F = chosen( q, bag ); if ( F.length < q.n ) return null; for ( const f of F ) take( f ); purse.earn( q.money ); list[ i ] = { rest: AGAIN }; done ++; save(); return { ...q, fish: F }; },
		refuse( i ) { if ( ! list[ i ]?.type ) return false; list[ i ] = { rest: REFUSED }; save(); return true; },
		/** One outing is over. Returns whether a new request has come. */
		outing() { let came = false; list = list.map( q => q.type ? q : q.rest > 1 ? { rest: q.rest - 1 } : ( came = true, null ) ); if ( came ) list = list.map( ( q, i ) => q ?? ( list[ i ] = ask( purse.level, { lava: purse.leftOf( 'flame' ) > 0, not: list.filter( o => o?.type ), rnd } ) ) ); save(); return came; } };
}

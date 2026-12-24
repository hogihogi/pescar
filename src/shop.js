// What hombre pays and sells. No drawing here, so it can be tested on its own.
import { FISH, FISH_BY } from './fishes.js';
import { letterOf } from './letters.js';
import { relicOf } from './relics.js';
import { levelOf, carryOver, CURVE } from './exp.js';
export { TOP, need, levelOf } from './exp.js';
export { FISH as FISH_AT };
export const NAMES = Object.fromEntries( FISH.map( f => [ f.name, f.jp ] ) );
const WEIGHT = [ 0, 10, 7, 4, 1.8, .6 ], HOME = { S: 'sea', r: 'river', p: 'pond', m: 'marsh', w: 'swamp', f: 'plunge', L: 'lava' }, table = ( f, sum ) => { const l = FISH.filter( f ), n = l.reduce( ( a, s ) => a + WEIGHT[ s.star ], 0 ); return Object.fromEntries( l.map( s => [ s.name, WEIGHT[ s.star ] / n * sum ] ) ); };
// Chance of each bite, in percent, by the kind of water: the rarer the fish, the seldomer.
export const WATERS = Object.fromEntries( Object.entries( HOME ).map( ( [ c, k ] ) => [ k, table( f => f.at.includes( c ), 100 ) ] ) ), ODDS = WATERS.sea; WATERS.lava = { Homura: 58, Magmadai: 32, Enryu: 10 };
const blend = parts => { const o = {}; for ( const [ k, w ] of Object.entries( parts ) ) for ( const [ f, c ] of Object.entries( WATERS[ k ] ) ) o[ f ] = ( o[ f ] ?? 0 ) + c * w; return o; }; WATERS.spring = blend( { plunge: .7, pond: .3 } ); WATERS.delta = blend( { river: .5, sea: .5 } ); // headwater fish in the spring; where river and sea meet, those of both
export const PLACES = { sea: '海', river: '川', pond: '池', marsh: '湿地', swamp: '沼', lava: '火口', plunge: '滝つぼ', spring: '湧き水の泉', delta: '河口' }, bitesIn = k => WATERS[ k ];
// Fish found round one kind of island and nowhere else in the sea, in the order of CLIMATES in weather.js: the fauna of one fossil site each. Six bites in ten there are theirs.
const OWN_SHARE = 62; export const ENDEMIC = [ ...'0123456' ].map( c => table( f => f.at.includes( c ) && ! f.at.includes( 'S' ), OWN_SHARE ) );
export const homeOf = k => ENDEMIC.findIndex( e => k in e ), placesOf = k => [ ...FISH_BY[ k ].at ].filter( c => HOME[ c ] ).map( c => HOME[ c ] );
// What mujer sells, ten to a pack. in: the waters where it works. quick: share of the usual wait. big, rare, local: how it shifts size, rare fish and fish of the island.
const FRESH = [ 'river', 'pond', 'marsh', 'swamp', 'plunge', 'spring', 'delta' ];
export const PACK = 10, BAITS = [
	{ id: 'worm', name: 'ミミズ', price: 120, in: FRESH, quick: .55, note: '真水の魚がすぐ食いつく' },
	{ id: 'shrimp', name: '小エビ', price: 150, in: [ 'sea', 'delta' ], quick: .55, note: '海の魚がすぐ食いつく' },
	{ id: 'strip', name: '魚の切り身', price: 320, in: [ 'sea', ...FRESH ], big: .8, note: '大きな魚がかかりやすい' },
	{ id: 'fruit', name: 'ソテツの実だんご', price: 420, in: [ 'sea' ], local: 3, note: 'その島だけの魚を呼ぶ' },
	{ id: 'squid', name: 'ベレムナイトの身', price: 480, in: [ 'sea', ...FRESH ], rare: 2.2, note: '珍しい魚がかかりやすい' },
	{ id: 'live', name: '泳がせ用の小魚', price: 800, in: [ 'sea', ...FRESH ], boss: 4, note: '大物専用の生き餌。大物がかかりやすい' },
	{ id: 'ember', name: '火の粉虫', price: 900, in: [ 'lava' ], quick: .6, rare: 1.6, note: '火口の魚が好む' },
];
export const baitOf = id => BAITS.find( b => b.id === id ) ?? null;
// Skills. One point for every level gained; need: a skill and the rank it must have first.
export const BRANCHES = [ '竿さばき', '魚を見る目', '釣り人の知恵' ], SKILLS = [
	{ id: 'pull', branch: 0, name: '引き寄せ', max: 3, say: r => `引く力 +${ r * 6 }%` },
	{ id: 'line', branch: 0, name: '糸さばき', max: 3, need: [ 'pull', 1 ], say: r => `糸の張り −${ r * 6 }%` },
	{ id: 'hook', branch: 0, name: '針合わせ', max: 3, need: [ 'line', 1 ], say: r => `針の外れやすさ −${ r * 8 }%` },
	{ id: 'finish', branch: 0, name: '一本釣り', max: 1, need: [ 'hook', 2 ], say: () => '疲れた魚を全力で引くとダメージ1.5倍' },
	{ id: 'quick', branch: 1, name: '早合わせ', max: 3, say: r => `アタリまでの時間 −${ r * 10 }%` },
	{ id: 'big', branch: 1, name: '大物狙い', max: 3, need: [ 'quick', 1 ], say: r => `大きな魚のかかりやすさ +${ r * 15 }%` },
	{ id: 'rare', branch: 1, name: '珍魚の勘', max: 3, need: [ 'big', 1 ], say: r => `★4以上の魚のかかりやすさ +${ r * 15 }%` },
	{ id: 'local', branch: 1, name: '島の友', max: 1, need: [ 'rare', 2 ], say: () => '島だけの魚のかかりやすさ 1.6倍' },
	{ id: 'care', branch: 2, name: '竿の手入れ', max: 3, say: r => `${ r * 12 }%の確率で竿が傷まない` },
	{ id: 'thrift', branch: 2, name: '餌じょうず', max: 3, need: [ 'care', 1 ], say: r => `${ r * 15 }%の確率で餌が減らない` },
	{ id: 'haggle', branch: 2, name: '値切り上手', max: 3, need: [ 'thrift', 1 ], say: r => `竿と餌の値段 −${ r * 5 }%` },
	{ id: 'eye', branch: 2, name: '目利き', max: 3, need: [ 'haggle', 2 ], say: r => `魚の売値 +${ r * 6 }%` },
];
const NONE = () => 0;
// Chances in percent of every fish at a place. isle: the island's kind or - 1; bait: what is on the hook, if it works here.
export function chances( place, isle = - 1, bait = null, rank = NONE ) {
	const own = place === 'sea' ? ENDEMIC[ isle ] ?? {} : {}, W = { ...bitesIn( place ) }; let sum = 0; if ( place === 'sea' && ENDEMIC[ isle ] ) { for ( const k in W ) W[ k ] *= 1 - OWN_SHARE / 100; Object.assign( W, own ); }
	for ( const k in W ) { if ( rarity( k ) >= 4 ) W[ k ] *= ( bait?.rare ?? 1 ) * ( 1 + .15 * rank( 'rare' ) ); if ( k in own ) W[ k ] *= ( bait?.local ?? 1 ) * ( rank( 'local' ) ? 1.6 : 1 ); sum += W[ k ]; }
	for ( const k in W ) W[ k ] *= 100 / sum; return W;
}
// The first rod never wears out. The ones hombre sells pull harder and are kinder to the line, but last a set number of outings, and he only sells them to anglers of that level.
// move: its special move, see battle.js. look: polished metal, radiance, fire. boss: made for the big ones, see below
export const RODS = [
	{ id: 'first', name: 'はじめの竿', lv: 1, life: Infinity, price: 0, power: 1, strain: 1, slip: 1, tint: [ .44, .31, .17 ], look: [ 0, 0, 0 ], move: 'brace', note: '壊れない' },
	{ id: 'ginkgo', name: 'イチョウの竿', lv: 1, life: 30, price: 1500, power: 1.25, strain: .88, slip: .78, tint: [ .68, .54, .32 ], look: [ 0, 0, 0 ], move: 'spring', note: 'しなやかで外れにくい' },
	{ id: 'araucaria', name: 'ナンヨウスギの竿', lv: 3, life: 45, price: 3500, power: 1.5, strain: .78, slip: .62, tint: [ .74, .50, .24 ], look: [ .10, .04, 0 ], move: 'timber', note: '大物を引ける強さ' },
	{ id: 'giant', name: '大物竿', lv: 4, life: 40, price: 6000, power: 1.6, strain: .74, slip: .55, boss: 3, tint: [ .30, .05, .04 ], look: [ .25, .03, 0 ], move: 'master', note: '大物専用。大物がかかりやすく、逃げられにくい' },
	{ id: 'bone', name: '魚竜の骨の竿', lv: 5, life: 60, price: 7000, power: 1.75, strain: .69, slip: .48, tint: [ .76, .74, .68 ], look: [ .35, .05, 0 ], move: 'wedge', note: '骨の粘りと軽さ' },
	{ id: 'silver', name: '白銀の竿', lv: 7, life: 80, price: 12000, power: 2, strain: .60, slip: .38, tint: [ .78, .82, .88 ], look: [ 1, .10, 0 ], move: 'dazzle', note: '磨きあげた銀' },
	{ id: 'gold', name: '黄金の竿', lv: 9, life: 100, price: 16000, power: 2.35, strain: .52, slip: .29, tint: [ 1, .66, .17 ], look: [ 1, .75, 0 ], move: 'gilt', note: '光を放つ金' },
	{ id: 'flame', name: '炎の竿', lv: 10, life: 60, price: 22000, power: 2.4, strain: .50, slip: .27, tint: [ .05, .04, .04 ], look: [ 0, 0, 1 ], move: 'blaze', note: '火口で釣れる唯一の竿' },
	{ id: 'ice', name: '氷の竿', lv: 11, life: 70, price: 25000, power: 2.5, strain: .48, slip: .26, tint: [ .50, .80, 1 ], look: [ .55, .30, 0 ], move: 'freeze', note: '魚を凍らせる', cry: '触ると指が貼りつくぞ。魚も同じ目にあう。' },
	{ id: 'sleep', name: '眠りの竿', lv: 12, life: 70, price: 29000, power: 2.6, strain: .46, slip: .25, tint: [ .34, .22, .70 ], look: [ .30, .55, 0 ], move: 'lull', note: '魚を眠らせる', cry: 'あまり長く見つめるなよ。お前さんまで寝ちまう。' },
	{ id: 'laser', name: 'レーザーの竿', lv: 14, life: 90, price: 45000, power: 3, strain: .72, slip: .22, beam: true, tint: [ .16, .18, .21 ], look: [ 1, .10, 0 ], move: 'focus', note: '糸がレーザー。効きめは魚しだい', cry: '糸はいらん、光で引く。電池の減りに気をつけろ。' },
];
// The big ones. Now and then one of the giants of a water takes the hook; the rod and the bait made for them bring it about far more often.
export const BIG = 1.5; // metres from which any fish is landed like one of them
const LURK = { pond: [ 'Ceratodus', 'Lepidotes' ], marsh: [ 'Ceratodus', 'Lepidotes' ], plunge: [ 'Lepidotes', 'Ceratodus' ], spring: [ 'Ceratodus', 'Lepidotes' ] }, longest = k => FISH_BY[ k ].size[ 1 ]; // these waters hold only small kinds of their own: what lurks there has strayed in
export const bosses = ( place, isle = - 1 ) => { if ( LURK[ place ] ) return LURK[ place ]; const L = Object.keys( { ...bitesIn( place ), ...place === 'sea' ? ENDEMIC[ isle ] ?? {} : {} } ).filter( k => longest( k ) <= 4.5 ).sort( ( a, b ) => longest( b ) - longest( a ) ); return L.filter( ( k, i ) => i < 5 && longest( k ) > .35 * longest( L[ 0 ] ) ); };
export const bossChance = ( bait = null, rod = null, rank = NONE ) => Math.min( .5, .015 * ( rod?.boss ?? 1 ) * ( bait?.boss ?? 1 ) * ( 1 + .15 * rank( 'big' ) ) );
export const bossSize = ( k, u ) => { const l = longest( k ); return l * ( l < 2 ? 1.2 + .4 * u : .95 + .2 * u ); };
export const rodOf = id => RODS.find( r => r.id === id ) ?? RODS[ 0 ];
// Light works on a fish by what it meets: hard, shining scales, plates of bone and the skin of the fire fish throw it back, bare skin takes it in.
export const LASER = { weak: { name: '弱い', k: 1.6 }, plain: { name: 'ふつう', k: 1 }, tough: { name: '強い', k: .55 } };
export const laserOn = k => { const f = FISH_BY[ k ]; return f.fire || /硬[くい][^。]*鱗|厚い[^。]*鱗|菱形の鱗|光る[^。]*鱗|装甲|鱗板|骨板|光沢/.test( f.note ) ? LASER.tough : f.bare || /サメ|エイ類|ウナギ/.test( f.group ) ? LASER.weak : LASER.plain; };
const PER_CM = [ 0, 2, 5, 9, 15, 40 ];
export const sizeRange = k => { const [ lo, hi ] = FISH_BY[ k ].size; return [ lo * .85, hi * 1.15 ]; };
export const drawSize = ( k, u ) => { const [ a, b ] = sizeRange( k ); return a + ( b - a ) * Math.pow( u, 1.6 ); }; // small ones are common
export const rarity = k => FISH_BY[ k ].star;
// Where this fish stands among its own kind.
export function grade( k, cm ) { const [ a, b ] = sizeRange( k ), u = Math.pow( Math.max( 0, Math.min( 1, ( cm / 100 - a ) / ( b - a ) ) ), 1 / 1.6 ); return u < .3 ? { name: '小さめ', k: .8 } : u < .75 ? { name: 'ふつう', k: 1 } : u < .94 ? { name: '大物', k: 1.35 } : { name: '特大', k: 1.9 }; }
export const priceOf = f => Math.max( 10, Math.round( PER_CM[ rarity( f.k ) ] * ( Math.min( f.cm, 300 ) + Math.max( 0, f.cm - 300 ) * .25 ) * grade( f.k, f.cm ).k * ( FISH_BY[ f.k ].fire ? 1.5 : 1 ) / 10 ) * 10 );
export const yen = n => n.toLocaleString( 'ja-JP' ) + '円', stars = k => '★'.repeat( rarity( k ) );

// Every outing teaches something; rare and big fish teach the most. What a level asks for: exp.js
export const lesson = ( k, cm ) => k ? Math.round( [ 0, 12, 18, 26, 40, 70 ][ rarity( k ) ] * grade( k, cm ).k ) : 4;

/** What the machine gives for a note, how many medals make a bar of gold, what hombre pays for it. */
export const LEND = { yen: 1000, medals: 50 }, BAR = 100, GOLD_YEN = 2000;
const STORE = 'pescar.purse.v1';
export function openPurse( store ) {
	const p = { money: 0, xp: 0, curve: CURVE, rods: {}, rod: 'first', best: {}, count: {}, baits: {}, bait: '', skills: {}, letters: [], relics: [], medals: 0, ingots: 0 };
	try { const s = JSON.parse( store.getItem( STORE ) ); if ( s && typeof s === 'object' ) { for ( const k of [ 'medals', 'ingots' ] ) if ( Number.isFinite( s[ k ] ) && s[ k ] > 0 ) p[ k ] = Math.floor( s[ k ] ); if ( Number.isFinite( s.money ) && s.money > 0 ) p.money = Math.floor( s.money ); if ( Number.isFinite( s.xp ) && s.xp > 0 ) p.xp = s.curve === CURVE ? Math.floor( s.xp ) : carryOver( Math.floor( s.xp ) ); for ( const r of RODS ) if ( s.rods?.[ r.id ] > 0 && r.price ) p.rods[ r.id ] = Math.min( r.life, Math.floor( s.rods[ r.id ] ) ); if ( p.rods[ s.rod ] ) p.rod = s.rod; for ( const k in NAMES ) if ( s.best?.[ k ] > 0 ) { p.best[ k ] = s.best[ k ]; p.count[ k ] = Math.max( 1, Math.floor( s.count?.[ k ] ) || 1 ); } for ( const b of BAITS ) if ( s.baits?.[ b.id ] > 0 ) p.baits[ b.id ] = Math.min( 999, Math.floor( s.baits[ b.id ] ) ); if ( p.baits[ s.bait ] ) p.bait = s.bait; for ( const k of SKILLS ) if ( s.skills?.[ k.id ] > 0 ) p.skills[ k.id ] = Math.min( k.max, Math.floor( s.skills[ k.id ] ) ); if ( Array.isArray( s.letters ) ) for ( const l of s.letters ) if ( letterOf( l?.id ) && ! p.letters.some( q => q.id === l.id ) ) p.letters.push( { id: l.id, read: !! l.read } ); if ( Array.isArray( s.relics ) ) for ( const r of s.relics ) if ( relicOf( r?.id ) && ! p.relics.some( q => q.id === r.id ) ) p.relics.push( { id: r.id, told: !! r.told } ); } } catch { /* start afresh */ }
	const save = () => { try { store.setItem( STORE, JSON.stringify( p ) ); } catch { /* private mode: keep it for this visit only */ } };
	const rank = id => p.skills[ id ] ?? 0, cost = n => Math.round( n * ( 1 - .05 * rank( 'haggle' ) ) / 10 ) * 10, spent = () => { let n = 0; for ( const k in p.skills ) n += p.skills[ k ]; return n; }, left = () => Math.max( 0, levelOf( p.xp ).level - 1 - spent() ), open = k => rank( k.id ) < k.max && ( ! k.need || rank( k.need[ 0 ] ) >= k.need[ 1 ] );
	return { rank, cost, worth: f => Math.round( priceOf( f ) * ( 1 + .06 * rank( 'eye' ) ) / 10 ) * 10,
		// Skill points
		get points() { return left(); }, canTrain: k => open( k ), train( k ) { if ( ! open( k ) || left() < 1 ) return false; p.skills[ k.id ] = rank( k.id ) + 1; save(); return true; }, forget() { p.skills = {}; save(); },
		// The rod in these hands: what the fight reckons with
		get grip() { return this.hold( false ); }, hold( big, fish ) { const r = rodOf( p.rod ), k = big && r.boss; return { move: r.move, beam: r.beam ? fish ? laserOn( fish ).k : 1 : 0, power: r.power * ( k ? 1.35 : 1 ) * ( 1 + .06 * rank( 'pull' ) ), strain: r.strain * ( k ? .78 : 1 ) * ( 1 - .06 * rank( 'line' ) ), slip: r.slip * ( k ? .5 : 1 ) * ( 1 - .08 * rank( 'hook' ) ), finish: rank( 'finish' ) ? 1.5 : 1 }; }, // big: one of the giants is on the hook
		// Letters out of bottles, in the order in which they were found
		get letters() { return p.letters; }, hasLetter: id => p.letters.some( l => l.id === id ), keepLetter( id ) { if ( ! letterOf( id ) || p.letters.some( l => l.id === id ) ) return false; p.letters.push( { id, read: false } ); save(); return true; }, readLetter( id ) { const l = p.letters.find( l => l.id === id ); if ( l && ! l.read ) { l.read = true; save(); } },
		// Relics, never lost or used up. told: whether somebody has remarked on it
		get relics() { return p.relics; }, hasRelic: id => p.relics.some( r => r.id === id ), keepRelic( id ) { if ( ! relicOf( id ) || p.relics.some( r => r.id === id ) ) return false; p.relics.push( { id, told: false } ); save(); return true; }, tellRelic() { const r = p.relics.find( q => ! q.told ); if ( ! r ) return ''; r.told = true; save(); return r.id; },
		// Bait
		get bait() { return baitOf( p.bait ); }, baits: id => p.baits[ id ] ?? 0, hang( id ) { p.bait = p.baits[ id ] > 0 ? id : ''; save(); },
		buyBait( id ) { const b = baitOf( id ); if ( ! b || p.money < cost( b.price ) ) return false; p.money -= cost( b.price ); p.baits[ id ] = ( p.baits[ id ] ?? 0 ) + PACK; if ( ! p.bait ) p.bait = id; save(); return true; },
		useBait() { if ( ! p.bait || Math.random() < .15 * rank( 'thrift' ) ) return; if ( -- p.baits[ p.bait ] < 1 ) { delete p.baits[ p.bait ]; p.bait = ''; } save(); },
		get money() { return p.money; }, get rod() { return rodOf( p.rod ); }, get left() { return p.rod === 'first' ? Infinity : p.rods[ p.rod ]; },
		leftOf: id => id === 'first' ? Infinity : p.rods[ id ] ?? 0, best: k => p.best[ k ] ?? 0,
		count: k => p.count[ k ] ?? 0, record( k, cm ) { p.count[ k ] = ( p.count[ k ] ?? 0 ) + 1; if ( cm > ( p.best[ k ] ?? 0 ) ) p.best[ k ] = cm; save(); },
		get xp() { return p.xp; }, get level() { return levelOf( p.xp ).level; }, get progress() { return levelOf( p.xp ); },
		// Returns the new level if this raised it, otherwise 0.
		learn( n ) { const a = levelOf( p.xp ).level; p.xp += n; save(); const b = levelOf( p.xp ).level; return b > a ? b : 0; },
		earn( n ) { p.money += n; save(); },
		// The machine in the cave: money goes in as medals, medals come out of the well as gold, and hombre pays for that.
		get medals() { return p.medals; }, set medals( n ) { p.medals = Math.max( 0, Math.floor( n ) ); save(); }, get ingots() { return p.ingots; },
		lend() { if ( p.money < LEND.yen ) return false; p.money -= LEND.yen; p.medals += LEND.medals; save(); return true; },
		sink( n = Math.floor( p.medals / BAR ) ) { n = Math.min( n, Math.floor( p.medals / BAR ) ); if ( n < 1 ) return 0; p.medals -= n * BAR; p.ingots += n; save(); return n; },
		sellGold( n = p.ingots ) { n = Math.min( n, p.ingots ); if ( n < 1 ) return 0; p.ingots -= n; p.money += n * GOLD_YEN; save(); return n * GOLD_YEN; },
		equip( id ) { if ( id === 'first' || p.rods[ id ] > 0 ) { p.rod = id; save(); } },
		buy( id ) { const r = rodOf( id ); if ( ! r.price || levelOf( p.xp ).level < r.lv || p.money < cost( r.price ) || p.rods[ id ] >= r.life ) return false; p.money -= cost( r.price ); p.rods[ id ] = r.life; p.rod = id; save(); return true; },
		// One outing is over: the rod loses a point. Returns the rod if that broke it.
		wear() { if ( p.rod === 'first' || Math.random() < .12 * rank( 'care' ) ) return null; const r = rodOf( p.rod ); if ( -- p.rods[ p.rod ] > 0 ) { save(); return null; } delete p.rods[ p.rod ]; p.rod = 'first'; save(); return r; },
	};
}

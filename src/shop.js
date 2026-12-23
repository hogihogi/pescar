// What hombre pays and sells. No drawing here, so it can be tested on its own.
import { SPECIES } from './models.js';
export const NAMES = { Pholidophorus: 'フォリドフォルス', Leptolepis: 'レプトレピス', Dapedium: 'ダペディウム', Lepidotes: 'レピドテス', Hypsocormus: 'ヒプソコルムス', Aspidorhynchus: 'アスピドリンクス', Holophagus: 'ホロファグス', Hybodus: 'ヒボドゥス', Coccolepis: 'コッコレピス', Ceratodus: 'ケラトドゥス', Homura: 'ホムラウオ', Magmadai: 'マグマダイ', Enryu: 'エンリュウ' };
// Chance of each bite, in percent, by the kind of water.
export const WATERS = {
	sea: { Pholidophorus: 26, Leptolepis: 24, Dapedium: 16, Lepidotes: 10, Aspidorhynchus: 10, Hypsocormus: 7, Holophagus: 5, Hybodus: 2 },
	clear: { Leptolepis: 32, Coccolepis: 28, Pholidophorus: 14, Lepidotes: 15, Ceratodus: 9, Hybodus: 2 },
	swamp: { Coccolepis: 38, Ceratodus: 28, Lepidotes: 22, Leptolepis: 12 },
	lava: { Homura: 58, Magmadai: 32, Enryu: 10 },
}, ODDS = WATERS.sea;
export const PLACES = { sea: '海', river: '川', pond: '池', marsh: '湿地', swamp: '沼', lava: '火口' }, bitesIn = k => WATERS[ k === 'sea' || k === 'lava' || k === 'swamp' ? k : 'clear' ];
const STARS = { Pholidophorus: 1, Leptolepis: 1, Coccolepis: 1, Dapedium: 2, Lepidotes: 3, Aspidorhynchus: 3, Homura: 3, Hypsocormus: 4, Holophagus: 4, Ceratodus: 4, Magmadai: 4, Hybodus: 5, Enryu: 5 }, FIRE = { Homura: 1, Magmadai: 1, Enryu: 1 };
// The first rod never wears out. The ones hombre sells pull harder and are kinder to the line, but last a set number of outings, and he only sells them to anglers of that level.
// look: polished metal, radiance, fire
export const RODS = [
	{ id: 'first', name: 'はじめの竿', lv: 1, life: Infinity, price: 0, power: 1, strain: 1, slip: 1, tint: [ .44, .31, .17 ], look: [ 0, 0, 0 ], note: '壊れない' },
	{ id: 'ginkgo', name: 'イチョウの竿', lv: 1, life: 30, price: 1500, power: 1.25, strain: .88, slip: .78, tint: [ .68, .54, .32 ], look: [ 0, 0, 0 ], note: 'しなやかで外れにくい' },
	{ id: 'araucaria', name: 'ナンヨウスギの竿', lv: 3, life: 45, price: 3500, power: 1.5, strain: .78, slip: .62, tint: [ .74, .50, .24 ], look: [ .10, .04, 0 ], note: '大物を引ける強さ' },
	{ id: 'bone', name: '魚竜の骨の竿', lv: 5, life: 60, price: 7000, power: 1.75, strain: .69, slip: .48, tint: [ .76, .74, .68 ], look: [ .35, .05, 0 ], note: '骨の粘りと軽さ' },
	{ id: 'silver', name: '白銀の竿', lv: 7, life: 80, price: 12000, power: 2, strain: .60, slip: .38, tint: [ .78, .82, .88 ], look: [ 1, .10, 0 ], note: '磨きあげた銀' },
	{ id: 'gold', name: '黄金の竿', lv: 9, life: 100, price: 16000, power: 2.35, strain: .52, slip: .29, tint: [ 1, .66, .17 ], look: [ 1, .75, 0 ], note: '光を放つ金' },
	{ id: 'flame', name: '炎の竿', lv: 10, life: 60, price: 22000, power: 2.4, strain: .50, slip: .27, tint: [ .05, .04, .04 ], look: [ 0, 0, 1 ], note: '火口で釣れる唯一の竿' },
];
export const rodOf = id => RODS.find( r => r.id === id ) ?? RODS[ 0 ];
const KIND = Object.fromEntries( SPECIES.map( s => [ s.name, s ] ) ), PER_CM = [ 0, 2, 5, 9, 15, 40 ];
export const sizeRange = k => { const [ lo, hi ] = KIND[ k ].size; return [ lo * .85, hi * 1.15 ]; };
export const drawSize = ( k, u ) => { const [ a, b ] = sizeRange( k ); return a + ( b - a ) * Math.pow( u, 1.6 ); }; // small ones are common
export const rarity = k => STARS[ k ];
// Where this fish stands among its own kind.
export function grade( k, cm ) { const [ a, b ] = sizeRange( k ), u = Math.pow( Math.max( 0, Math.min( 1, ( cm / 100 - a ) / ( b - a ) ) ), 1 / 1.6 ); return u < .3 ? { name: '小さめ', k: .8 } : u < .75 ? { name: 'ふつう', k: 1 } : u < .94 ? { name: '大物', k: 1.35 } : { name: '特大', k: 1.9 }; }
export const priceOf = f => Math.max( 10, Math.round( PER_CM[ rarity( f.k ) ] * f.cm * grade( f.k, f.cm ).k * ( FIRE[ f.k ] ? 1.5 : 1 ) / 10 ) * 10 );
export const yen = n => n.toLocaleString( 'ja-JP' ) + '円', stars = k => '★'.repeat( rarity( k ) );

// Fishing level. Every outing teaches something; rare and big fish teach the most.
export const TOP = 50, need = l => 30 + 22 * ( l - 1 ); // experience from level l to the next
export const lesson = ( k, cm ) => k ? Math.round( [ 0, 12, 18, 26, 40, 70 ][ rarity( k ) ] * grade( k, cm ).k ) : 4;
export const levelOf = xp => { let l = 1; while ( l < TOP && xp >= need( l ) ) xp -= need( l ++ ); return { level: l, at: l < TOP ? xp : need( l ), of: need( l ) }; };

const STORE = 'pescar.purse.v1';
export function openPurse( store ) {
	const p = { money: 0, xp: 0, rods: {}, rod: 'first', best: {} };
	try { const s = JSON.parse( store.getItem( STORE ) ); if ( s && typeof s === 'object' ) { if ( Number.isFinite( s.money ) && s.money > 0 ) p.money = Math.floor( s.money ); if ( Number.isFinite( s.xp ) && s.xp > 0 ) p.xp = Math.floor( s.xp ); for ( const r of RODS ) if ( s.rods?.[ r.id ] > 0 && r.price ) p.rods[ r.id ] = Math.min( r.life, Math.floor( s.rods[ r.id ] ) ); if ( p.rods[ s.rod ] ) p.rod = s.rod; for ( const k in NAMES ) if ( s.best?.[ k ] > 0 ) p.best[ k ] = s.best[ k ]; } } catch { /* start afresh */ }
	const save = () => { try { store.setItem( STORE, JSON.stringify( p ) ); } catch { /* private mode: keep it for this visit only */ } };
	return { get money() { return p.money; }, get rod() { return rodOf( p.rod ); }, get left() { return p.rod === 'first' ? Infinity : p.rods[ p.rod ]; },
		leftOf: id => id === 'first' ? Infinity : p.rods[ id ] ?? 0, best: k => p.best[ k ] ?? 0,
		record( k, cm ) { if ( cm > ( p.best[ k ] ?? 0 ) ) { p.best[ k ] = cm; save(); } },
		get xp() { return p.xp; }, get level() { return levelOf( p.xp ).level; }, get progress() { return levelOf( p.xp ); },
		// Returns the new level if this raised it, otherwise 0.
		learn( n ) { const a = levelOf( p.xp ).level; p.xp += n; save(); const b = levelOf( p.xp ).level; return b > a ? b : 0; },
		earn( n ) { p.money += n; save(); },
		equip( id ) { if ( id === 'first' || p.rods[ id ] > 0 ) { p.rod = id; save(); } },
		buy( id ) { const r = rodOf( id ); if ( ! r.price || levelOf( p.xp ).level < r.lv || p.money < r.price || p.rods[ id ] >= r.life ) return false; p.money -= r.price; p.rods[ id ] = r.life; p.rod = id; save(); return true; },
		// One outing is over: the rod loses a point. Returns the rod if that broke it.
		wear() { if ( p.rod === 'first' ) return null; const r = rodOf( p.rod ); if ( -- p.rods[ p.rod ] > 0 ) { save(); return null; } delete p.rods[ p.rod ]; p.rod = 'first'; save(); return r; },
	};
}

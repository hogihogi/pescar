// Every fish that can be caught: the 200 of the list in species.js, and five that are not in it. The first thirteen keep the order they have always had.
import { SPECIES } from './models.js';
import { LIST } from './species.js';
const MORE = {
	Holophagus: { jp: 'ホロファグス', at: 'S', star: 4, note: '肉質のヒレを持つシーラカンスの仲間。体の後ろに2つ目の背ビレ', group: 'シーラカンス類', age: 'ジュラ紀' }, Ceratodus: { jp: 'ケラトドゥス', at: 'wm', star: 4, note: '肺でも呼吸する肺魚の仲間。水のよどむ沼にも耐える', group: '肺魚類', age: '三畳紀〜ジュラ紀' },
	Homura: { jp: 'ホムラウオ', at: 'L', star: 3, note: '火口の溶岩を泳ぐ、燃えるヒレの魚' }, Magmadai: { jp: 'マグマダイ', at: 'L', star: 4, note: '溶岩の色をまとった平たい大魚' }, Enryu: { jp: 'エンリュウ', at: 'L', star: 5, note: '火口の主。長い体から炎を引く' },
}, known = new Map( LIST.map( f => [ f.name, f ] ) );
const old = SPECIES.filter( s => s.name !== 'Leedsichthys' ).map( s => ( { ...s, ...known.get( s.name ) ?? MORE[ s.name ] } ) ), have = new Set( old.map( s => s.name ) );
export const FISH = [ ...old, ...LIST.filter( f => ! have.has( f.name ) ) ], FISH_BY = Object.fromEntries( FISH.map( f => [ f.name, f ] ) );

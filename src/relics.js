// Relics: things of unknown origin which the hook finds very rarely. Four have a power, which is never used up; the others are only there to be looked at. No drawing here, so it can be tested on its own.
import { FORMS, paint } from './forms.js';
// form: the body it has, see forms.js. Those without act do nothing but be looked at.
export const RELICS = [
	{ id: 'ring', name: '渡りの環', stuff: '未知の金属', form: 'hopf', glow: [ .25, .85, 1 ], note: '輪は二十四本。どの二本を取っても一度だけ絡んでいて、ほどく順番が見つからない。行ったことのない場所の風のにおいがする。', power: '地図で選んだ場所へ、ひと息で移る', act: '行き先を選ぶ' },
	{ id: 'disc', name: '空もようの翅', stuff: '未知の光', form: 'lorenz', glow: [ 1, .72, .28 ], note: '一本の線が、羽の形をいつまでも描いている。同じ所は二度と通らない。どちらの羽へ移るかは、空のように読めない。', power: '天気を変える。5分たつと元の空に戻る', act: '空を選ぶ' },
	{ id: 'stone', name: '浮き石', stuff: '未知の石', form: 'gyroid', glow: [ .62, .45, 1 ], note: '穴だらけの石。穴は二すじあって、どこまでたどっても出会わない。手をはなしても落ちない。', power: '空を飛ぶ。もう一度使うと、ゆっくり降りる', act: '飛ぶ' },
	{ id: 'wedge', name: '凍てる結晶', stuff: '未知の光', form: 'cell120', glow: [ .45, .95, 1 ], note: '十二面の小部屋が百二十、向こう側へ折りたたまれている。数えているあいだに、指先が冷たくなる。', power: '足もとの水を2分間凍らせる。氷の上は歩けて、釣りもできる', act: '凍らせる' },
	{ id: 'flower', name: '裏返る花', stuff: '未知の石', form: 'calabi', glow: [ 1, .5, .8 ], note: '花びらは二十五枚。見ているうちに内側が外側になり、色は渦を巻いて、いつのまにか元の花に戻っている。', power: '眺めるためのもの' },
	{ id: 'rocker', name: '起き上がり石', stuff: '未知の石', form: 'gomboc', glow: [ .9, .85, .8 ], note: 'どう置いても、同じ姿勢に起き上がる。重りは入っていない。形だけが、そうさせている。', power: '眺めるためのもの' },
	{ id: 'jar', name: '内のない壺', stuff: '未知の粘りもの', form: 'klein', glow: [ .5, 1, .4 ], note: '注いだ水が、いつのまにか外側を流れている。表と裏のさかい目はどこにもない。拭いても拭いても、ぬめりが取れない。', power: '眺めるためのもの' },
	{ id: 'grain', name: '繰り返さない鋼', stuff: '未知の金属', form: 'quasi', glow: [ .8, .85, 1 ], note: '模様はどこも整っている。けれど、同じ並びは二度と出てこない。', power: '眺めるためのもの' },
], POWERS = RELICS.filter( r => r.act );
const BY = Object.fromEntries( RELICS.map( r => [ r.id, r ] ) ); export const relicOf = id => typeof id === 'string' && Object.hasOwn( BY, id ) ? BY[ id ] : null;
// Chance that the hook finds a relic, by the kind of water: they collect where water has dug deepest, and where the earth is open.
export const FIND = { sea: .010, river: .010, pond: .010, marsh: .010, swamp: .010, plunge: .020, spring: .020, delta: .010, lava: .020 };
/** The next relic: one that is not owned yet, or null when all of them are. */
export function nextRelic( has, rnd = Math.random ) { const left = RELICS.filter( r => ! has( r.id ) ); return left.length ? left[ Math.min( left.length - 1, Math.floor( rnd() * left.length ) ) ] : null; }
// The skies the disc can call up. t: degrees, so that it rains and does not snow, or the other way round.
export const SKIES = [
	{ name: '晴れ', cloud: .05, rain: 0, fog: 0 }, { name: 'くもり', cloud: .85, rain: 0, fog: .04 }, { name: '雨', cloud: .92, rain: .5, fog: .08, t: 14, flood: 1.25 },
	{ name: '雷雨', cloud: 1, rain: .95, fog: .12, t: 17, wind: 2, flood: 1.45, storm: true }, { name: '霧', cloud: .45, rain: 0, fog: .85, wind: .4 }, { name: '雪', cloud: .85, rain: .6, fog: .1, t: - 4 },
];
export const LAST = { sky: 300, ice: 120 }; // seconds

/** A small picture of a relic at time t, on a canvas of any size. */
export const sketch = ( c, r, t = 1.2 ) => paint( c, r.form, r.glow, t ), formOf = r => FORMS[ r.form ];

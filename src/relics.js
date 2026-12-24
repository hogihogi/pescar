// Relics: things of unknown stone and unknown metal which the hook finds very rarely. Each has a power of its own and is never used up. No drawing here, so it can be tested on its own.
export const RELICS = [
	{ id: 'ring', name: '渡りの環', stuff: '未知の金属', glow: [ .25, .85, 1 ], note: '指輪には大きく、腕輪には小さい。内側の刻みに触れると、行ったことのない場所の風のにおいがする。', power: '地図で選んだ場所へ、ひと息で移る', act: '行き先を選ぶ' },
	{ id: 'disc', name: '空もようの円盤', stuff: '未知の金属', glow: [ 1, .72, .28 ], note: '五つのくぼみに、五つの空が映っている。どれも、いまの空ではない。', power: '天気を変える。5分たつと元の空に戻る', act: '空を選ぶ' },
	{ id: 'stone', name: '浮き石', stuff: '未知の石', glow: [ .62, .45, 1 ], note: '手をはなしても落ちない。重さというものを、いちども教わらなかった石。', power: '空を飛ぶ。もう一度使うと、ゆっくり降りる', act: '飛ぶ' },
	{ id: 'wedge', name: '凍てる楔', stuff: '未知の石', glow: [ .45, .95, 1 ], note: '火のそばに置いても冷たい。水に近づけると、水のほうが先に黙る。', power: '足もとの水を2分間凍らせる。氷の上は歩けて、釣りもできる', act: '凍らせる' },
];
const BY = Object.fromEntries( RELICS.map( r => [ r.id, r ] ) ); export const relicOf = id => BY[ id ] ?? null;
// Chance that the hook finds a relic, by the kind of water: they collect where water has dug deepest, and where the earth is open.
export const FIND = { sea: .006, river: .006, pond: .006, marsh: .006, swamp: .006, plunge: .012, spring: .012, delta: .006, lava: .012 };
/** The next relic: one that is not owned yet, or null when all of them are. */
export function nextRelic( has, rnd = Math.random ) { const left = RELICS.filter( r => ! has( r.id ) ); return left.length ? left[ Math.min( left.length - 1, Math.floor( rnd() * left.length ) ) ] : null; }
// The skies the disc can call up. t: degrees, so that it rains and does not snow, or the other way round.
export const SKIES = [
	{ name: '晴れ', cloud: .05, rain: 0, fog: 0 }, { name: 'くもり', cloud: .85, rain: 0, fog: .04 }, { name: '雨', cloud: .92, rain: .5, fog: .08, t: 14, flood: 1.25 },
	{ name: '雷雨', cloud: 1, rain: .95, fog: .12, t: 17, wind: 2, flood: 1.45, storm: true }, { name: '霧', cloud: .45, rain: 0, fog: .85, wind: .4 }, { name: '雪', cloud: .85, rain: .6, fog: .1, t: - 4 },
];
export const LAST = { sky: 300, ice: 120 }; // seconds

/** Ink drawing of a relic for the inventory, on a canvas of any size. */
export function sketch( c, r ) {
	const x = c.getContext( '2d' ), w = c.width, h = c.height, s = Math.min( w, h ) / 2, T = Math.PI * 2, glow = `rgb(${ r.glow.map( v => Math.round( 255 * Math.min( 1, v * .8 + .2 ) ) ).join( ',' ) })`, metal = r.stuff.endsWith( '金属' ); x.clearRect( 0, 0, w, h ); x.save(); x.translate( w / 2, h / 2 ); x.scale( s, s ); x.lineCap = x.lineJoin = 'round';
	const g = x.createLinearGradient( - .7, - .8, .7, .8 ); for ( const [ o, k ] of metal ? [ [ 0, '#cfd8dc' ], [ .32, '#6d7f9b' ], [ .5, '#b9a6c9' ], [ .68, '#4b6a72' ], [ 1, '#d8cfa9' ] ] : [ [ 0, '#5d6670' ], [ .45, '#2b3038' ], [ 1, '#171a20' ] ] ) g.addColorStop( o, k ); x.fillStyle = g; x.strokeStyle = glow; x.shadowColor = glow;
	const lit = ( n, f ) => { x.shadowBlur = s * .16; x.lineWidth = n; x.beginPath(); f(); x.stroke(); x.shadowBlur = 0; };
	if ( r.id === 'ring' ) { x.beginPath(); x.arc( 0, 0, .82, 0, T ); x.arc( 0, 0, .56, 0, T, true ); x.fill(); lit( .035, () => { for ( let i = 0; i < 12; i ++ ) { const a = i / 12 * T, q = i % 3 ? .66 : .61; x.moveTo( Math.cos( a ) * q, Math.sin( a ) * q ); x.lineTo( Math.cos( a ) * .74, Math.sin( a ) * .74 ); } } ); lit( .04, () => x.ellipse( 0, 0, .40, .15, - .5, 0, T ) ); }
	else if ( r.id === 'disc' ) { x.beginPath(); x.arc( 0, 0, .84, 0, T ); x.fill(); x.strokeStyle = '#0a1a22aa'; x.lineWidth = .018; for ( const q of [ .77, .70, .30, .25 ] ) { x.beginPath(); x.arc( 0, 0, q, 0, T ); x.stroke(); } for ( let i = 0; i < 5; i ++ ) { const a = i / 5 * T - T / 4, X = Math.cos( a ) * .5, Y = Math.sin( a ) * .5, k = x.createRadialGradient( X, Y - .05, .02, X, Y, .14 ); k.addColorStop( 0, '#fff6d8' ); k.addColorStop( .5, glow ); k.addColorStop( 1, '#3a2a12' ); x.fillStyle = k; x.beginPath(); x.arc( X, Y, .14, 0, T ); x.fill(); } }
	else if ( r.id === 'stone' ) { x.beginPath(); x.moveTo( 0, - .84 ); x.bezierCurveTo( .50, - .80, .66, - .16, .56, .28 ); x.bezierCurveTo( .48, .70, .22, .84, 0, .84 ); x.bezierCurveTo( - .30, .84, - .56, .62, - .58, .20 ); x.bezierCurveTo( - .62, - .30, - .44, - .80, 0, - .84 ); x.fill(); lit( .05, () => { for ( let i = 0; i <= 80; i ++ ) { const t = i / 80, a = t * T * 2.6 + .4, q = .03 + t * .43; x[ i ? 'lineTo' : 'moveTo' ]( Math.cos( a ) * q, Math.sin( a ) * q * 1.25 ); } } ); }
	else { const P = [ [ - .10, - .88 ], [ .30, - .70 ], [ .34, .02 ], [ .04, .88 ], [ - .30, .04 ], [ - .36, - .62 ] ]; const fill = ( q, k ) => { x.fillStyle = k; x.beginPath(); q.forEach( ( p, i ) => x[ i ? 'lineTo' : 'moveTo' ]( ...p ) ); x.closePath(); x.fill(); }; fill( P, '#1d2a35' ); fill( [ P[ 0 ], P[ 1 ], [ .02, - .52 ], P[ 5 ] ], '#7f97a6' ); fill( [ P[ 5 ], [ .02, - .52 ], P[ 3 ], P[ 4 ] ], '#3d5363' ); lit( .035, () => { for ( const [ a, b, d ] of [ [ - .20, - .30, .16 ], [ - .16, - .06, .13 ], [ - .10, .18, .10 ] ] ) { x.moveTo( a - d / 2, b ); x.lineTo( a, b + .09 ); x.lineTo( a + d / 2, b + .02 ); } x.moveTo( .02, - .52 ); x.lineTo( .04, .80 ); } ); }
	x.restore();
}

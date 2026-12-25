// Turn rules of the fishing fight. No drawing here, so it can be tested on its own.
export const PULL = 0, EASE = 1, FULL = 2, MOVE = 3; // FULL and MOVE, the special move of the rod, can be played once in a fight
export const CALM = 0, WILD = 1, TIRED = 2, FROZEN = 3, ASLEEP = 4;
// By mood: how well a pull tells, and how much it strains the line. Frozen, the fish lies still but is heavy with ice; asleep, it does not hold against the line at all.
const DMG = [ 11, 0, 54 ], STRAIN = [ 13, - 40, 42 ], HIT = [ 1, .5, 1.7, .6, 1.3 ], PULLS = [ 1, 1.75, .45, .55, .3 ];
// How easily the hook comes out per share of HP taken, by [mood][command]. A careful fight averages about 1.
const SLIP = [ [ 1.12, 0, 1.3 ], [ 6, 0, 6 ], [ .55, 0, .5 ], [ .2, 0, .3 ], [ .3, 0, .4 ] ];
// The battery of the laser rod: the beam costs much the same whatever the fish does.
const DRAIN = [ 1, 1.25, .8, .8, .7 ];
export const hpFor = size => Math.max( 1, Math.round( size * 100 ) ); // 1 HP per cm
// Chance of landing the fish when it is played sensibly: 90% up to 20 cm, falling to 50% at 150 cm and beyond.
export const oddsFor = size => .92 - .42 * Math.min( 1, Math.max( 0, ( size - .2 ) / 1.3 ) );

const hold = ( b, mood, n ) => { b.mood = mood; b.held = n; };
// The special moves. does: what it changes at once; hit: damage before the rod and the mood of the fish are reckoned in; clean: such a hit neither strains the line nor frees the hook.
export const MOVES = {
	brace: { name: 'ふんばり', note: '糸の張りを0に戻し、2ターンのあいだ針が外れない', cry: '足を踏んばった！ 糸の張りが0に戻った。', does: b => { b.tension = 0; b.barbed = 2; } },
	spring: { name: 'しなり返し', note: '4ターンのあいだ、糸の張りは4分の1しか増えず、針も外れにくい', cry: '竿が大きくしなって、力を受け止めている！', does: b => { b.limber = 4; } },
	timber: { name: '大木引き', note: '糸を張らずに大ダメージ。針も外れない', cry: '大木のような一本引き！', hit: 45, clean: true },
	master: { name: '主おとし', note: '1.5m以上の大物の残りHPを4割けずる。小さい魚には効きめが薄い', cry: '主おとしが決まった！', hit: 24, clean: true, big: .4 },
	wedge: { name: '骨のくさび', note: '5ターンのあいだ、針が絶対に外れない', cry: '骨のくさびが針をとめた！', does: b => { b.barbed = 5; } },
	dazzle: { name: '銀の目くらまし', note: '魚が3ターンのあいだ疲れる', cry: '銀の光に魚の目がくらんだ！', does: b => hold( b, TIRED, 3 ) },
	gilt: { name: '黄金のひと振り', note: '次の3回の引きのダメージが2倍になり、針も外れにくい', cry: '竿が金色に輝いた！ 引く力がみなぎっている。', does: b => { b.gilt = 3; } },
	blaze: { name: '火炎巻き', note: '4ターンのあいだ、毎ターン最大HPの7%のダメージ', cry: '炎が糸を伝って魚に巻きついた！', does: b => { b.burn = 4; } },
	freeze: { name: '氷結', note: '魚が凍って4ターン動けない。重くなるので、引く力は弱まる', cry: '魚が凍りついた！ 動けないが、氷のぶん重い。', does: b => hold( b, FROZEN, 4 ) },
	lull: { name: '眠り糸', note: '魚が2ターン必ず眠る。3ターン目からは、毎ターン2分の1で目を覚ます', cry: '魚が眠りに落ちた！', does: b => hold( b, ASLEEP, 2 ) },
	focus: { name: '集束レーザー', note: '電池を使わずに、魚を一気に引き寄せる。効きめは魚しだい', cry: '集束レーザー、照射！', hit: 60, clean: true },
};
const PLAIN = { power: 1, strain: 1, slip: 1 };
/** rod: what purse.hold() gives. beam: only with the laser rod, how well its light works on this fish; b.tension is then the charge that is spent. */
export function begin( b, size, rod = PLAIN ) {
	b.rod = rod; b.max = b.hp = hpFor( size ); b.haul = Math.pow( Math.max( 1, b.max / 300 ), .75 ); // beyond 3 m a fish tires by its own weight, or a fight with a giant would never end
	b.size = size; b.tension = rod.beam ? 0 : 30; b.mood = CALM; b.turn = b.slack = b.damage = b.scorch = 0; b.result = ''; b.woke = '';
	b.held = b.limber = b.barbed = b.gilt = b.burn = 0; b.used = [ false, false, false, false ]; return b;
}
/** Whether a command can still be played. */
export const ready = ( b, c ) => ! b.result && ! b.used[ c ] && ( c !== MOVE || !! MOVES[ b.rod.move ] );
const still = b => b.mood === FROZEN || b.mood === ASLEEP;
// Plays one command. b.result becomes 'caught', 'snapped', 'unhooked' or 'escaped' when the fight ends. A command that is spent changes nothing.
export function command( b, c, rnd = Math.random ) {
	if ( ! ready( b, c ) ) return b;
	const move = c === MOVE ? MOVES[ b.rod.move ] : null; if ( c === FULL || c === MOVE ) b.used[ c ] = true;
	b.turn ++; b.damage = b.scorch = 0; b.woke = ''; let slip = 0;
	if ( c === EASE ) {
		b.tension = Math.max( 0, b.tension + STRAIN[ EASE ] * ( b.mood === WILD && ! b.rod.beam ? .7 : 1 ) ); b.slack ++;
		if ( ! still( b ) ) { b.damage = - Math.min( b.max - b.hp, Math.round( Math.min( b.max, 300 ) * .03 * b.haul ) ); if ( b.slack > 2 && b.tension === 0 && rnd() < .4 ) b.result = 'escaped'; }
	} else if ( ! move || move.hit ) {
		b.slack = 0; const own = b.haul * b.rod.power * ( b.rod.beam || 1 ) * HIT[ b.mood ] * ( b.gilt ? 2 : 1 ) * ( c === FULL && b.mood === TIRED ? b.rod.finish ?? 1 : 1 );
		b.damage = Math.max( 1, Math.round( ( move ? move.hit : DMG[ c ] ) * own * ( .85 + rnd() * .3 ) ) ); if ( move?.big && b.size >= 1.5 ) b.damage = Math.max( b.damage, Math.ceil( b.hp * move.big ) );
		if ( ! move?.clean ) {
			b.tension += b.rod.strain * STRAIN[ c ] * ( b.rod.beam ? DRAIN : PULLS )[ b.mood ] * ( b.limber ? .25 : 1 ) * ( .9 + rnd() * .2 ) * ( .88 + Math.min( 1, b.size / 2.4 ) * .3 );
			// The risk follows the share of HP taken, so a long fight is not punished twice for its length.
			if ( ! b.barbed ) slip = 1 - Math.pow( oddsFor( b.size ), Math.min( b.damage, b.hp ) / b.max * SLIP[ b.mood ][ c ] * b.rod.slip * ( b.limber || b.gilt ? .4 : 1 ) / ( b.rod.beam || 1 ) ); // light slides off a hard fish
		}
	} else b.slack = 0;
	if ( slip && rnd() < slip ) { b.damage = 0; b.tension = Math.min( 100, b.tension ); b.result = 'unhooked'; return b; }
	b.hp = Math.max( 0, Math.min( b.max, b.hp - b.damage ) );
	if ( b.burn && b.hp ) { b.burn --; b.scorch = Math.min( b.hp, Math.max( 1, Math.round( b.max * .07 ) ) ); b.hp -= b.scorch; }
	if ( b.limber ) b.limber --; if ( b.barbed ) b.barbed --; if ( b.gilt && c !== EASE ) b.gilt --;
	move?.does?.( b );
	if ( b.hp === 0 ) b.result = 'caught'; else if ( b.tension >= 100 ) b.result = 'snapped'; b.tension = Math.min( 100, b.tension );
	if ( b.result || move && b.held ) return b; // it has only just been frozen, put to sleep or blinded
	// What holds the fish wears off: ice and blindness after their turns; sleep, once its sure turns are over, by the toss of a coin each turn.
	if ( b.held || b.mood === ASLEEP ) { if ( b.held ) b.held --; if ( b.held || b.mood === ASLEEP && rnd() < .5 ) return b; b.woke = b.mood === FROZEN ? '氷が溶けた。' : b.mood === ASLEEP ? '魚が目を覚ました！' : ''; b.mood = CALM; }
	const r = rnd(), weak = b.hp / b.max < .4 ? .12 : 0, from = b.mood;
	b.mood = from === CALM ? ( r < .36 ? WILD : r < .56 + weak ? TIRED : CALM ) : from === WILD ? ( r < .34 ? WILD : r < .62 + weak ? TIRED : CALM ) : ( r < .3 ? WILD : r < .42 + weak ? TIRED : CALM );
	return b;
}

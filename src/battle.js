// Turn rules of the fishing fight. No drawing here, so it can be tested on its own.
export const PULL = 0, EASE = 1, FULL = 2, CALM = 0, WILD = 1, TIRED = 2;
const DMG = [ 10, 0, 21 ], STRAIN = [ 13, - 40, 33 ], HIT = [ 1, .5, 1.7 ], PULLS = [ 1, 1.75, .45 ];
// How easily the hook comes out per share of HP taken, by [mood][command]. A careful fight averages about 1.
const SLIP = [ [ 1.12, 0, 1.6 ], [ 6, 0, 6 ], [ .55, 0, .5 ] ];
export const hpFor = size => Math.max( 1, Math.round( size * 100 ) ); // 1 HP per cm
// Chance of landing the fish when it is played sensibly: 90% up to 20 cm, falling to 50% at 150 cm and beyond.
export const oddsFor = size => .92 - .42 * Math.min( 1, Math.max( 0, ( size - .2 ) / 1.3 ) );
const PLAIN = { power: 1, strain: 1, slip: 1 };
// haul: beyond 3 m a fish tires by its own weight, or a fight with a giant would never end.
export function begin( b, size, rod = PLAIN ) { b.rod = rod; b.max = b.hp = hpFor( size ); b.haul = Math.pow( Math.max( 1, b.max / 300 ), .75 ); b.size = size; b.tension = 30; b.mood = CALM; b.turn = 0; b.slack = 0; b.damage = 0; b.result = ''; return b; }
// Plays one command. b.result becomes 'caught', 'snapped', 'unhooked' or 'escaped' when the fight ends.
export function command( b, c, rnd = Math.random ) {
	if ( b.result ) return b;
	b.turn ++; b.damage = 0; let slip = 0;
	if ( c === EASE ) {
		b.tension = Math.max( 0, b.tension + STRAIN[ EASE ] * ( b.mood === WILD ? .7 : 1 ) ); b.slack ++;
		b.damage = - Math.min( b.max - b.hp, Math.round( Math.min( b.max, 300 ) * .03 * b.haul ) );
		if ( b.slack > 2 && b.tension === 0 && rnd() < .4 ) b.result = 'escaped';
	} else {
		b.slack = 0; b.damage = Math.max( 1, Math.round( DMG[ c ] * b.haul * b.rod.power * ( c === FULL && b.mood === TIRED ? b.rod.finish ?? 1 : 1 ) * HIT[ b.mood ] * ( .85 + rnd() * .3 ) ) );
		b.tension += b.rod.strain * STRAIN[ c ] * PULLS[ b.mood ] * ( .9 + rnd() * .2 ) * ( .88 + Math.min( 1, b.size / 2.4 ) * .3 );
		// The risk follows the share of HP taken, so a long fight is not punished twice for its length.
		slip = 1 - Math.pow( oddsFor( b.size ), Math.min( b.damage, b.hp ) / b.max * SLIP[ b.mood ][ c ] * b.rod.slip );
	}
	if ( slip && rnd() < slip ) { b.damage = 0; b.result = 'unhooked'; return b; }
	b.hp = Math.max( 0, Math.min( b.max, b.hp - b.damage ) );
	if ( b.hp === 0 ) b.result = 'caught'; else if ( b.tension >= 100 ) { b.tension = 100; b.result = 'snapped'; }
	if ( ! b.result ) { const r = rnd(), weak = b.hp / b.max < .4 ? .12 : 0; b.mood = b.mood === CALM ? ( r < .36 ? WILD : r < .56 + weak ? TIRED : CALM ) : b.mood === WILD ? ( r < .34 ? WILD : r < .62 + weak ? TIRED : CALM ) : ( r < .3 ? WILD : r < .42 + weak ? TIRED : CALM ); }
	return b;
}

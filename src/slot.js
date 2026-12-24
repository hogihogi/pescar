// The machine at the bottom of the cave: its lottery, its reels and what it pays. No drawing here, so it can be tested on its own.
// Figures of a sixth-generation Juggler on setting 6: BIG 1/255.0, REG 1/255.0, together 1/127.5; grapes 1/5.78, cherries 1/35.7, replay 1/7.3, bell and clown 1/1092.
export const SEVEN = 0, BAR = 1, GRAPE = 2, CHERRY = 3, BELL = 4, CLOWN = 5, REPLAY = 6;
export const MARKS = [ '7', 'BAR', 'ぶどう', 'チェリー', 'ベル', 'ピエロ', 'リプレイ' ], PAY = { [ GRAPE ]: 8, [ CHERRY ]: 2, [ BELL ]: 14, [ CLOWN ]: 10, [ REPLAY ]: 0 }, JAC = 14, BET = 3, BONUS_BET = 2;
export const STOPS = 21, SLIP = 4, TURN = 60 / 80; // 80 turns a minute
const strip = s => Uint8Array.from( [ ...s ].map( c => '7BGCLPR'.indexOf( c ) ) );
/** The reels from the bottom up, 21 marks each. The order was searched for: whenever and in whatever order the buttons are pressed, grapes and replays are never missed. */
export const REELS = [ strip( 'GR7GRGCBGRBG7RCGLRGRP' ), strip( 'RGGRG7LRGCRCBGRPBRGCL' ), strip( 'GRLGPR7GRBGRBGRPGRLCL' ) ];
// Tickets out of 65536. A bonus comes alone or together with a cherry.
export const BIG = 1, REG = 2, ODDS = [ { n: 173, bonus: BIG }, { n: 84, bonus: BIG, mark: CHERRY }, { n: 180, bonus: REG }, { n: 77, bonus: REG, mark: CHERRY }, { n: 11338, mark: GRAPE }, { n: 1834, mark: CHERRY }, { n: 8977, mark: REPLAY }, { n: 60, mark: BELL }, { n: 60, mark: CLOWN } ];
const NONE = { mark: - 1, bonus: 0 };
export const drawTicket = rnd => { let t = Math.floor( rnd() * 65536 ); for ( const o of ODDS ) if ( ( t -= o.n ) < 0 ) return { mark: o.mark ?? - 1, bonus: o.bonus ?? 0 }; return NONE; };
// The five lines, as rows of the three reels: 0 below, 1 middle, 2 above.
export const LINES = [ [ 1, 1, 1 ], [ 2, 2, 2 ], [ 0, 0, 0 ], [ 0, 1, 2 ], [ 2, 1, 0 ] ];
/** Mark on a reel that stands with stop p in the middle row. */
export const at = ( reel, p, row ) => REELS[ reel ][ ( p + row - 1 + STOPS * 2 ) % STOPS ];
// What a finished line means: a mark that pays, BIG or REG as 10 and 11, or - 1.
const meaning = ( a, b, c ) => a === SEVEN && b === SEVEN ? c === SEVEN ? 10 : c === BAR ? 11 : - 1 : a === b && b === c && a >= GRAPE && a !== CHERRY ? a : - 1;
const aims = ( mark, bonus ) => bonus ? [ SEVEN, SEVEN, bonus === BIG ? SEVEN : BAR ] : [ mark, mark, mark ];
/** All that shows when the reels stand at P: [ meaning, line ] for each line that pays, a cherry on the left reel with line - 1. */
export function shows( P ) { const o = []; LINES.forEach( ( L, i ) => { const m = meaning( ...L.map( ( r, k ) => at( k, P[ k ], r ) ) ); if ( m >= 0 ) o.push( [ m, i ] ); } ); for ( let r = 0; r < 3; r ++ ) if ( at( 0, P[ 0 ], r ) === CHERRY ) { o.push( [ CHERRY, - 1 ] ); break; } return o; }
const allowed = ( m, want ) => m === want.mark || want.bonus && m === 9 + want.bonus;
// Whether the reels that still turn can be stopped, whenever the button is pressed, without showing what was not drawn.
const safe = ( P, want ) => { const k = P.indexOf( - 1 ); if ( k < 0 ) return shows( P ).every( ( [ m ] ) => allowed( m, want ) ); const good = []; for ( let p = 0; p < STOPS; p ++ ) { const Q = [ ...P ]; Q[ k ] = p; good.push( safe( Q, want ) ); } for ( let p = 0; p < STOPS; p ++ ) { let any = false; for ( let s = 0; s <= SLIP; s ++ ) any ||= good[ ( p + s ) % STOPS ]; if ( ! any ) return false; } return true; };
const known = new Map(), sure = ( P, want ) => { const key = `${ P },${ want.mark },${ want.bonus }`; let v = known.get( key ); if ( v === undefined ) known.set( key, v = safe( P, want ) ); return v; };
// Whether what was drawn is certain to be lined up from here, whenever and in whatever order the other buttons are pressed.
const reached = new Map(), certain = ( P, want ) => { const key = `${ P },${ want.mark }`; let v = reached.get( key ); if ( v !== undefined ) return v; const open = [ 0, 1, 2 ].filter( k => P[ k ] < 0 ); if ( ! open.length ) v = shows( P ).some( q => q[ 0 ] === want.mark ) && sure( P, { mark: want.mark, bonus: 0 } );
	else v = open.every( k => { const good = []; for ( let p = 0; p < STOPS; p ++ ) { const Q = [ ...P ]; Q[ k ] = p; good.push( certain( Q, want ) ); } return good.every( ( _, p ) => { for ( let s = 0; s <= SLIP; s ++ ) if ( good[ ( p + s ) % STOPS ] ) return true; return false; } ); } ); reached.set( key, v ); return v; };
/** Where a reel comes to rest when its button is pressed with stop p in the middle: it may slip on by up to four marks to show what was drawn, or to hide what was not.
 *  P: the stops of the reels, - 1 while they turn. want: { mark, bonus }: the mark drawn in this game, or, if there is none, a bonus that waits. */
export function rest( reel, p, P, want ) {
	const aim = want.mark >= 0 ? aims( want.mark, 0 ) : want.bonus ? aims( - 1, want.bonus ) : null; let best = 0, top = - 1e9;
	for ( let s = 0; s <= SLIP; s ++ ) { const Q = [ ...P ]; Q[ reel ] = ( p + s ) % STOPS; if ( ! sure( Q, want ) ) continue; let v = - s * .01;
		if ( want.mark === CHERRY ) { if ( reel === 0 ) for ( let r = 0; r < 3; r ++ ) if ( at( 0, Q[ 0 ], r ) === CHERRY ) v += r === 1 ? 3 : 4; } // it counts on the left reel alone
		else if ( aim ) for ( const L of LINES ) { let n = 0, ok = true; L.forEach( ( r, k ) => { if ( Q[ k ] < 0 ) return; if ( at( k, Q[ k ], r ) === aim[ k ] ) n ++; else ok = false; } ); if ( ok ) v += 10 ** n; }
		if ( ( want.mark === GRAPE || want.mark === REPLAY ) && certain( Q, want ) ) v += 1e5;
		if ( v > top ) { top = v; best = s; } }
	return ( p + best ) % STOPS;
}
/** Whether a press at stop p would bring in what is wanted on this reel, for those who let the machine help them aim. */
export function hits( reel, p, P, want ) { if ( want.mark === CHERRY && reel ) return true; const aim = want.mark >= 0 ? aims( want.mark, 0 ) : want.bonus ? aims( - 1, want.bonus ) : null; if ( ! aim ) return true; const Q = [ ...P ]; Q[ reel ] = rest( reel, p, P, want );
	if ( want.mark === CHERRY ) return [ 0, 1, 2 ].some( r => at( 0, Q[ 0 ], r ) === CHERRY ); return LINES.some( L => L.every( ( r, k ) => Q[ k ] < 0 || at( k, Q[ k ], r ) === aim[ k ] ) ); }

/** One machine. It counts medals that belong to the player: m.medals. */
export function openSlot( { medals = 0, rnd = Math.random, P = [ 2, 5, 6 ], held = 0, lamp = false, left = 0, kind = 0 } = {} ) {
	const m = { medals, P: [ ...P ], ticket: NONE, held /* a bonus that waits to be lined up */, lamp /* tells of it */, late: false, left /* games of the bonus still to come */, kind, free: false /* after a replay */, turning: false, paid: 0, games: 0, since: 0 /* games since the last bonus */, won: null };
	const want = () => m.left ? { mark: GRAPE, bonus: 0 } : { mark: m.ticket.mark, bonus: m.held };
	return Object.defineProperties( m, Object.getOwnPropertyDescriptors( { want, // not Object.assign: that would read the getters once and for all
		get bet() { return m.left ? BONUS_BET : BET; }, get ready() { return ! m.turning && ( m.free || m.medals >= m.bet ); },
		/** Bet and lever. Returns whether the reels turn. early: the lamp tells at once. */
		start() { if ( ! m.ready ) return false; if ( ! m.free ) m.medals -= m.bet; m.free = false; m.turning = true; m.paid = 0; m.won = null; m.P = [ - 1, - 1, - 1 ]; m.games ++; m.late = false;
			if ( m.left ) m.ticket = NONE; else { m.since ++; m.ticket = drawTicket( rnd ); if ( m.ticket.bonus && ! m.held ) { m.held = m.ticket.bonus; if ( rnd() < .25 ) m.lamp = true; else m.late = true; } } return true; }, // one time in four it tells when the lever is pulled, else when the third button is let go
		stop( reel, p ) { if ( ! m.turning || m.P[ reel ] >= 0 ) return - 1; m.P[ reel ] = rest( reel, ( ( p % STOPS ) + STOPS ) % STOPS, m.P, want() ); if ( m.P.every( q => q >= 0 ) ) settle(); return m.P[ reel ]; } } ) );
	function settle() { m.turning = false; const S = shows( m.P ); if ( m.late ) { m.lamp = true; m.late = false; }
		if ( m.left ) { m.paid = S.some( q => q[ 0 ] === GRAPE ) ? JAC : 0; m.left --; m.won = { mark: GRAPE, lines: S.filter( q => q[ 0 ] === GRAPE ).map( q => q[ 1 ] ), bonus: 0, over: m.left === 0 }; m.medals += m.paid; if ( ! m.left ) m.kind = 0; return; }
		const b = S.find( q => q[ 0 ] >= 10 ); if ( b ) { m.kind = b[ 0 ] - 9; m.left = m.kind === BIG ? 21 : 8; m.held = 0; m.lamp = false; m.since = 0; m.won = { mark: SEVEN, lines: [ b[ 1 ] ], bonus: m.kind }; return; } // 21 games of 14 for 2: 252 medals; 8 of them: 96
		const w = S.find( q => q[ 0 ] === m.ticket.mark ); if ( ! w ) return; m.paid = PAY[ w[ 0 ] ]; m.free = w[ 0 ] === REPLAY; m.medals += m.paid; m.won = { mark: w[ 0 ], lines: S.filter( q => q[ 0 ] === w[ 0 ] ).map( q => q[ 1 ] ), bonus: 0 }; }
}

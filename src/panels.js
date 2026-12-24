// The three books an angler carries: skills ( K ), the encyclopedia of fish and other creatures of the sea ( Z ) and the chart of the whole world ( M ).
import { FISH } from './fishes.js';
import { SITES } from './species.js';
import { laserOn, PLACES, SKILLS, BRANCHES, homeOf, placesOf, stars } from './shop.js';
import { portrait } from './fishing.js';
import { FAUNA, TRIBES, drawing } from './bestiary.js';
import { CLIMATES } from './weather.js';
const $ = i => document.getElementById( i ), el = ( t, c, s ) => { const e = document.createElement( t ); if ( c ) e.className = c; if ( s ) e.textContent = s; return e; };
export const whereOf = k => { const h = homeOf( k ), p = placesOf( k ).map( q => PLACES[ q ] ); return [ ...h < 0 ? [] : [ `${ CLIMATES[ h ].name }の海` ], ...p ].join( '・' ); };
const PAGES = [ [ 'S', '外海と磯' ], ...CLIMATES.map( ( C, i ) => [ String( i ), C.name ] ), [ 'r', '川' ], [ 'p', '池' ], [ 'm', '湿地' ], [ 'w', '沼' ], [ 'f', '滝つぼ' ], [ 'L', '火口' ] ];
export function createPanels( { fishing, purse, atlas, here = () => '0' } ) {
	const cards = new Map(); let open = '', page = '0', tick = 0;
	// Pages about what is not a fish: open from the first, for none of it can be caught.
	const others = t => { const L = FAUNA.filter( f => f.k === t[ 0 ] ); $( 'site' ).textContent = t[ 2 ]; $( 'pages' ).replaceChildren( ...L.map( s => { const li = el( 'li' ), d = el( 'div' ); let c = cards.get( s.sci ); if ( ! c ) { c = document.createElement( 'canvas' ); c.width = 300; c.height = 156; drawing( c, s ); cards.set( s.sci, c ); } d.append( el( 'b', '', s.jp ), el( 'i', '', s.sci ), el( 'span', 'at', s.here ), el( 'p', '', s.note + '。' ), el( 'span', 'age', `${ s.group }　${ s.age }　${ s.long }` ) ); li.append( c, d ); return li; } ) ); };
	const book = () => { const tribe = TRIBES.find( t => t[ 0 ] === page );
		const here = FISH.filter( f => f.at.includes( page ) ).sort( ( a, b ) => ( a.no ?? 999 ) - ( b.no ?? 999 ) ), all = FISH.filter( f => purse.count( f.name ) ).length;
		$( 'tabs' ).replaceChildren( ...PAGES.map( ( [ c, t ] ) => { const l = FISH.filter( f => f.at.includes( c ) ), u = el( 'button', c === page ? 'on' : '' ); u.append( el( 'span', '', t ), el( 'small', '', `${ l.filter( f => purse.count( f.name ) ).length }/${ l.length }` ) ); u.setAttribute( 'aria-pressed', c === page ); u.onclick = () => { page = c; book(); }; return u; } ), el( 'h3', '', '魚のほかの生きもの' ), ...TRIBES.map( ( [ c, t ] ) => { const u = el( 'button', c === page ? 'on' : '' ); u.append( el( 'span', '', t ), el( 'small', '', String( FAUNA.filter( f => f.k === c ).length ) ) ); u.setAttribute( 'aria-pressed', c === page ); u.onclick = () => { page = c; book(); }; return u; } ) );
		$( 'found' ).textContent = `魚 ${ all } / ${ FISH.length }種`; if ( tribe ) { others( tribe ); $( 'pages' ).scrollTop = 0; return; }
		$( 'site' ).textContent = page >= '0' && page <= '6' ? `${ CLIMATES[ page ].note }。ここの海には「${ SITES[ page ] }」で化石が見つかる魚がすんでいます。` : '';
		$( 'pages' ).replaceChildren( ...here.map( s => { const k = s.name, got = purse.count( k ), li = el( 'li', got ? '' : 'unseen' ), d = el( 'div' ); let c = cards.get( k ); if ( ! c ) { c = document.createElement( 'canvas' ); c.width = 300; c.height = 156; portrait( c, s ); cards.set( k, c ); }
			d.append( el( 'span', 'no', s.no ? `No.${ String( s.no ).padStart( 3, '0' ) }` : '番外' ), el( 'span', 'st', stars( k ) ), el( 'b', '', got ? s.jp : '？？？' ), el( 'i', '', got ? s.sci ?? '' : '' ), el( 'span', 'at', whereOf( k ) ), el( 'p', '', got ? s.note + '。' : 'まだ釣っていません' ), el( 'span', 'best', got ? `最大 ${ purse.best( k ).toFixed( 1 ) }cm　${ got }匹　レーザーに${ laserOn( k ).name }` : '' ), el( 'span', 'age', got && s.group ? `${ s.group }　${ s.age }${ s.long ? `　全長 ${ s.long }` : '' }` : '' ) ); li.append( c, d ); return li; } ) );
		$( 'pages' ).scrollTop = 0;
	};
	const tree = () => {
		$( 'points' ).textContent = `残り ${ purse.points } ポイント　Lv.${ purse.level }`; $( 'forget' ).disabled = ! SKILLS.some( k => purse.rank( k.id ) );
		$( 'boughs' ).replaceChildren( ...BRANCHES.map( ( t, b ) => { const col = el( 'div', 'bough' ), ol = el( 'ol' ); for ( const k of SKILLS.filter( q => q.branch === b ) ) { const r = purse.rank( k.id ), li = el( 'li' ), u = el( 'button', 'skill' ), can = purse.canTrain( k ), shut = k.need && purse.rank( k.need[ 0 ] ) < k.need[ 1 ], dots = el( 'span', 'dots' ); for ( let i = 0; i < k.max; i ++ ) dots.append( el( 'i', i < r ? 'on' : '' ) );
			u.append( el( 'b', '', k.name ), dots, el( 'span', 'does', k.say( Math.max( 1, r ) ) ), el( 'span', 'next', shut ? `${ SKILLS.find( q => q.id === k.need[ 0 ] ).name } ${ k.need[ 1 ] }が必要` : r === k.max ? '習得済み' : r ? `次: ${ k.say( r + 1 ) }` : '1ポイントで習得' ) ); u.classList.toggle( 'has', r > 0 ); u.classList.toggle( 'shut', !! shut ); u.disabled = ! can || purse.points < 1; u.setAttribute( 'aria-label', `${ k.name } ${ r } / ${ k.max }。${ k.say( Math.max( 1, r ) ) }` ); u.onclick = () => { if ( purse.train( k ) ) { tree(); $( 'boughs' ).querySelectorAll( 'button:not(:disabled)' )[ 0 ]?.blur(); } }; li.append( u ); ol.append( li ); } col.append( el( 'h3', '', t ), ol ); return col; } ) );
	};
	const ALL = { KeyK: [ 'tree', tree ], KeyZ: [ 'book', () => { page = here(); book(); } ], KeyM: [ 'atlas', () => atlas.open() ] };
	const show = id => { open = id; if ( id !== 'atlas' ) atlas.choose( null ); for ( const [ n ] of Object.values( ALL ) ) $( n ).hidden = n !== id; document.body.classList.toggle( 'reading', !! id ); };
	const key = code => { const t = ALL[ code ]; if ( t && ( open || ! fishing.active || fishing.state === 'caught' || fishing.state === 'lost' ) ) { if ( open === t[ 0 ] ) show( '' ); else { fishing.shut(); show( t[ 0 ] ); t[ 1 ](); } return true; } if ( ! open ) return false; if ( code === 'Escape' ) show( '' ); else if ( open === 'atlas' ) atlas.key( code ); return ! /^Control/.test( code ); };
	$( 'forget' ).onclick = () => { purse.forget(); tree(); }; for ( const e of document.querySelectorAll( '.shut-panel' ) ) e.onclick = () => show( '' ); for ( const [ code, id ] of [ [ 'KeyM', 'goM' ], [ 'KeyZ', 'goZ' ], [ 'KeyK', 'goK' ] ] ) $( id ).onclick = e => { e.currentTarget.blur(); key( code ); };
	return { key, get active() { return open; }, shut() { show( '' ); }, travel( places, go ) { fishing.shut(); show( 'atlas' ); atlas.choose( go, places ); atlas.open(); }, update( dt ) { if ( open === 'atlas' ) atlas.update( dt ); if ( ( tick -= dt ) < 0 ) { tick = .5; $( 'goK' ).classList.toggle( 'due', purse.points > 0 ); } } };
}

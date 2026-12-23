// Fishing from the bank, in the sea, in fresh water and, with the right rod, in a crater: cast, wait, then fight the fish with A / S / D.
import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import * as G from './gfx.js';
import * as M from './models.js';
import { ground } from './world.js';
import { hypot } from './rng.js';
import { contY, freshAt, flowAt, swampAt, marshAt, lx, lz, VOLCANOES, BOGS } from './continent.js';
import { NAMES, PLACES, RODS, bitesIn, drawSize, lesson, yen } from './shop.js';
import { begin, command, CALM, WILD, TIRED } from './battle.js';
const MOOD = [ '魚は様子をうかがっている', '魚が暴れている！ 今引くと針が外れやすい', '魚は疲れている。今がチャンス！' ], STORE = 'pescar.catch.v1', $ = i => document.getElementById( i ), cm = v => v.toFixed( 1 ) + 'cm';

// Side view drawn from the same profile curves as the 3D model.
export function portrait( c, S ) {
	const x = c.getContext( '2d' ), w = c.width, h = c.height, k = w * .84, ox = w * .06, oy = h * .5, P = S.prof, end = P[ P.length - 1 ], rgb = a => `rgb(${ a.slice( 0, 3 ).map( v => Math.round( 255 * Math.pow( v, 1 / 2.2 ) ) ).join( ',' ) })`, X = s => ox + s * k, Y = v => oy - v * k;
	x.clearRect( 0, 0, w, h ); x.fillStyle = rgb( S.stripe );
	const fin = ( p, d ) => { if ( ! p ) return; const at = P.find( q => q[ 0 ] >= p[ 0 ] ) ?? end; x.beginPath(); x.moveTo( X( p[ 0 ] ), Y( d * at[ 1 ] * .7 ) ); x.lineTo( X( p[ 0 ] + p[ 1 ] * .6 ), Y( d * ( at[ 1 ] + p[ 1 ] ) ) ); x.lineTo( X( p[ 0 ] + p[ 2 ] ), Y( d * at[ 1 ] * .5 ) ); x.fill(); };
	fin( S.dorsal, 1 ); fin( S.dorsal2, 1 ); fin( S.anal, - 1 );
	x.beginPath(); x.moveTo( X( end[ 0 ] - .04 ), Y( end[ 1 ] ) ); x.lineTo( X( end[ 0 ] + S.tail[ 0 ] ), Y( S.tail[ 1 ] ) ); x.lineTo( X( end[ 0 ] + S.tail[ 0 ] * ( 1 - S.tail[ 2 ] ) ), Y( 0 ) ); x.lineTo( X( end[ 0 ] + S.tail[ 0 ] ), Y( - S.tail[ 1 ] * ( S.tail[ 3 ] === 2 ? .5 : 1 ) ) ); x.lineTo( X( end[ 0 ] - .04 ), Y( - end[ 1 ] ) ); x.fill();
	const g = x.createLinearGradient( 0, Y( .16 ), 0, Y( - .16 ) ); g.addColorStop( 0, rgb( S.back ) ); g.addColorStop( .45, rgb( S.side ) ); g.addColorStop( 1, rgb( S.belly ) ); x.fillStyle = g; x.beginPath(); x.moveTo( X( 0 ), Y( P[ 0 ][ 3 ] ) );
	const side = ( L, d ) => { for ( let i = 1; i < L.length; i ++ ) { const a = L[ i - 1 ], b = L[ i ]; x.quadraticCurveTo( X( a[ 0 ] ), Y( a[ 3 ] + d * a[ 1 ] ), X( ( a[ 0 ] + b[ 0 ] ) / 2 ), Y( ( a[ 3 ] + b[ 3 ] + d * ( a[ 1 ] + b[ 1 ] ) ) / 2 ) ); } }; side( P, 1 ); x.lineTo( X( end[ 0 ] ), Y( end[ 1 ] ) ); x.lineTo( X( end[ 0 ] ), Y( - end[ 1 ] ) ); side( [ ...P ].reverse(), - 1 ); x.closePath(); x.fill();
	const e = S.eyeAt ?? .1; x.fillStyle = '#e8c36a'; x.beginPath(); x.arc( X( e ), Y( .03 ), k * S.eye * 1.1, 0, 7 ); x.fill(); x.fillStyle = '#050608'; x.beginPath(); x.arc( X( e ), Y( .03 ), k * S.eye * .6, 0, 7 ); x.fill();
}

// What there is to fish in at a place: kind of water and the height of its surface.
const at = { k: '', y: 0 };
export function waterAt( x, z ) { // pools on the fringe of a bog belong to it
	const u = lx( x ), v = lz( z ); for ( const V of VOLCANOES ) { const d = hypot( u - V.u, v - V.v ); if ( d < V.C * .80 ) { at.k = 'lava'; at.y = V.top; return at; } if ( d < V.R ) return null; }
	const g = ground( x, z ), f = freshAt( x, z ); at.y = 0; if ( f > 90 ) { if ( g > - .20 ) return null; at.k = swampAt( x, z ) > 90 ? 'swamp' : marshAt( x, z ) > 90 ? 'marsh' : flowAt( x, z ) > 45 ? 'river' : 'pond'; if ( at.k === 'pond' ) for ( const B of BOGS ) if ( hypot( u - B[ 0 ], v - B[ 1 ] ) < B[ 2 ] ) at.k = B[ 3 ] ? 'swamp' : 'marsh'; return at; } if ( g < - 1 ) { at.k = 'sea'; return at; } return null;
}
export function createFishing( { add, cam, species, waveY, purse, rockAt = () => null, deck = () => false, celebrate = () => {} } ) {
	const list = species.filter( s => NAMES[ s.name ] ), calmed = k => k === 'sea' ? .5 : k === 'lava' ? 0 : k === 'river' ? .08 : .02;
	const uRod = uniform( new THREE.Matrix4() ), uTint = uniform( new THREE.Vector3( 1, 1, 1 ) ), uLook = uniform( new THREE.Vector3() ), uBend = uniform( 0 ), uSpl = uniform( new THREE.Vector4() ), uHot = uniform( 0 ), uA = uniform( new THREE.Vector3() ), uB = uniform( new THREE.Vector3() ), uSag = uniform( 0 ), uFl = uniform( new THREE.Vector3() ), uAge = uniform( 2 );
	const own = { pos: uniform( new THREE.Vector4() ), dir: uniform( new THREE.Vector4( 1, 0, 0, 0 ) ), aux: uniform( new THREE.Vector4( 0, 1, 0, 0 ) ), meta: uniform( new THREE.Vector4( 0, 0, 0, 1 ) ) };
	const geo = m => { const g = new THREE.BufferGeometry(); g.setAttribute( 'position', new THREE.BufferAttribute( m.p, 3 ) ); g.setAttribute( 'normal', new THREE.BufferAttribute( m.n, 3 ) ); g.setAttribute( 'col', new THREE.BufferAttribute( m.c, 4 ) ); g.setAttribute( 'aux', new THREE.BufferAttribute( m.a, 4 ) ); g.setIndex( new THREE.BufferAttribute( m.i, 1 ) ); return g; };
	const rod = add( geo( M.rod() ), G.rodMaterial( uRod, uBend, uTint, uLook ), 8 ), bob = add( geo( M.float_() ), G.floatMaterial( uFl ), 8 );
	const lg = new THREE.BufferGeometry(), lp = [], li = []; for ( let i = 0; i <= 40; i ++ ) { lp.push( i / 40, - 1, 0, i / 40, 1, 0 ); if ( i < 40 ) { const a = i * 2; li.push( a, a + 1, a + 2, a + 1, a + 3, a + 2 ); } } lg.setAttribute( 'position', new THREE.BufferAttribute( new Float32Array( lp ), 3 ) ); lg.setIndex( li );
	const line = add( lg, G.lineMaterial( uA, uB, uSag ), 8 ), sg = new THREE.PlaneGeometry( 2, 2 ); sg.rotateX( - Math.PI / 2 ); const splash = add( sg, G.splashMaterial( uSpl, uAge, uHot ), 9 );
	const fg = new THREE.InstancedBufferGeometry(); fg.setAttribute( 'position', new THREE.BufferAttribute( new Float32Array( [ - 1, - 1, 0, 1, - 1, 0, 1, 1, 0, - 1, 1, 0 ] ), 3 ) ); fg.setIndex( [ 0, 1, 2, 0, 2, 3 ] ); fg.instanceCount = 64; const flames = add( fg, G.flameMaterial( uRod, uBend, 64 ), 9 );
	const ND = 200, at = new Float32Array( ND * 4 ), dv = new Float32Array( ND * 4 ), dg = new THREE.InstancedBufferGeometry(), dA = new THREE.InstancedBufferAttribute( at, 4 ), dV = new THREE.InstancedBufferAttribute( dv, 4 ); dg.setAttribute( 'position', fg.getAttribute( 'position' ) ); dg.setIndex( [ 0, 1, 2, 0, 2, 3 ] ); dA.setUsage( THREE.DynamicDrawUsage ); dV.setUsage( THREE.DynamicDrawUsage ); dg.setAttribute( 'at', dA ); dg.setAttribute( 'vel', dV ); dg.instanceCount = ND; const drips = add( dg, G.dripMaterial(), 9 );
	const models = list.map( s => add( geo( M.fishModel( s, true ) ), G.fishMaterial( null, 0, s, true, own ), 8 ) );
	const all = [ rod, bob, line, splash, flames, ...models, drips ], pend = { q: 0, v: 0, l: 0, w: 0, kick: 0, wet: 0, due: 0, n: 0 }, b = {}, tip = new THREE.Vector3(), target = new THREE.Vector3(), from = new THREE.Vector3(), v = new THREE.Vector3(), loc = new THREE.Matrix4(), rot = new THREE.Matrix4(), eul = new THREE.Euler();
	let state = 'off', t = 0, wait = 0, bend = 0, bendTo = 0, swing = 0, aside = 0, busy = 0, kind = 0, size = 0, near = '', afloat = false, look = 0, place = 'sea', surf = 0, bag = [];
	try { bag = JSON.parse( localStorage.getItem( STORE ) ) ?? []; if ( ! Array.isArray( bag ) ) bag = []; } catch { bag = []; }
	const save = () => { try { localStorage.setItem( STORE, JSON.stringify( bag ) ); } catch { /* private mode: keep the catch for this visit only */ } };
	const say = s => { $( 'fmsg' ).textContent = s; }, S = () => list[ kind ];
	const bars = () => { const h = b.hp / b.max, q = b.tension; $( 'hp' ).style.width = h * 100 + '%'; $( 'hpn' ).textContent = `${ b.hp } / ${ b.max }`; $( 'tn' ).style.width = q + '%'; $( 'tnn' ).textContent = Math.round( q ) + '%'; $( 'tn' ).className = q > 75 ? 'bad' : q > 50 ? 'warn' : ''; };
	const ui = () => { $( 'fish' ).hidden = state === 'off'; $( 'fight' ).hidden = state !== 'fight'; $( 'card' ).hidden = state !== 'caught'; $( 'again' ).hidden = state !== 'caught' && state !== 'lost'; $( 'row' ).hidden = $( 'quit' ).hidden = state === 'fight'; };
	const show = () => { const f = state !== 'off'; rod.visible = line.visible = f; flames.visible = f && purse.rod.look[ 2 ] > 0; bob.visible = f && state !== 'caught'; splash.visible = f && uAge.value < 1; drips.visible = state === 'caught' && place !== 'lava'; for ( let i = 0; i < models.length; i ++ ) models[ i ].visible = i === kind && ( state === 'fight' || state === 'caught' ); };
	const tackle = () => { const r = purse.rod; uTint.value.set( ...r.tint ); uLook.value.set( ...r.look ); $( 'rodn' ).textContent = `${ r.name }　耐久 ${ purse.left === Infinity ? '∞' : `${ purse.left } / ${ r.life }` }`; };
	const go = s => { state = s; t = 0; ui(); show(); };
	const cast = () => {
		cam.getWorldDirection( v ); const l = hypot( v.x, v.z ) || 1, dx = v.x / l, dz = v.z / l, X = d => cam.position.x + dx * d, Z = d => cam.position.z + dz * d; let hit = 0, k = '';
		for ( let d = 2.5; d < 17; d += .5 ) { const w = waterAt( X( d ), Z( d ) ); if ( ! w || w.k === 'sea' && d < 5 || rockAt( X( d ), Z( d ), .6 ) ) { if ( hit ) break; continue; } if ( hit && w.k !== k ) break; k = w.k; surf = w.y; hit = d; const far = k === 'sea' ? 1.5 : k === 'lava' ? 3 : 2.5; let e = d; for ( let q = d; q <= d + far; q += .5 ) { const n = waterAt( X( q ), Z( q ) ); if ( ! n || n.k !== k || rockAt( X( q ), Z( q ), .6 ) ) break; if ( k === 'sea' || k === 'lava' || ground( X( q ), Z( q ) ) <= ground( X( e ), Z( e ) ) ) e = q; } hit = e; break; }
		if ( ! hit ) { if ( state === 'off' ) toast( '水面のほうを向いてください' ); else say( '水面のほうを向いて、もう一度投げてください' ); return; }
		if ( k === 'lava' && ! purse.rod.look[ 2 ] ) { const t = purse.leftOf( 'flame' ) > 0 ? '溶岩に耐えられるのは炎の竿だけです。Eを押して持ち替えてください' : `溶岩に耐えられるのは炎の竿だけです。Lv.${ RODS.find( r => r.id === 'flame' ).lv }でhombreから買えます`; if ( state === 'off' ) toast( t ); else say( t ); return; }
		place = k; uHot.value = k === 'lava' ? 1 : 0;
		target.set( X( hit ), surf, Z( hit ) ); uSpl.value.set( target.x, 0, target.z, surf ); wait = 2.5 + Math.random() * 4.5; uAge.value = 2; bendTo = 0; tackle(); say( `${ PLACES[ k ] }に投げた！` ); $( 'xp' ).textContent = ''; go( 'cast' );
	};
	let toastT = 0; const toast = s => { $( 'hint' ).textContent = s; $( 'hint' ).hidden = false; toastT = 2.2; };
	const bite = () => { const W = bitesIn( place ); let r = Math.random() * 100; kind = list.findIndex( s => s.name === Object.keys( W )[ 0 ] ); for ( let i = 0; i < list.length; i ++ ) { r -= W[ list[ i ].name ] ?? 0; if ( r < 0 ) { kind = i; break; } } size = drawSize( S().name, Math.random() ); begin( b, size, purse.rod ); bendTo = .5; uAge.value = 0; busy = .6; say( 'かかった！ ' + MOOD[ CALM ] ); bars(); go( 'fight' ); };
	const finish = () => {
		if ( b.result === 'caught' ) { const n = Math.round( size * 1000 ) / 10, best = Math.max( purse.best( S().name ), bag.reduce( ( m, f ) => f.k === S().name ? Math.max( m, f.cm ) : m, 0 ) ); purse.record( S().name, n ); bag.push( { k: S().name, cm: n, t: Date.now() } ); save(); $( 'cname' ).textContent = NAMES[ S().name ]; $( 'csize' ).textContent = cm( n ); $( 'cnote' ).textContent = best === 0 ? 'はじめて釣った魚です' : n > best ? `自己最大を更新（これまで ${ cm( best ) }）` : `自己最大は ${ cm( best ) }`; say( '釣り上げた！ インベントリに入れました' ); bendTo = .28; pend.q = .15; pend.v = 0; pend.l = 0; pend.w = 0; pend.kick = .25; pend.wet = 1; pend.due = 0; at.fill( 0 ); go( 'caught' ); }
		else { say( b.result === 'snapped' ? '糸が切れた……' : b.result === 'unhooked' ? '針が外れて逃げられた……' : '糸を緩めすぎて逃げられた……' ); bendTo = 0; go( 'lost' ); }
		const xp = b.result === 'caught' ? lesson( S().name, Math.round( size * 1000 ) / 10 ) : lesson(), up = purse.learn( xp ); $( 'xp' ).textContent = `経験値 +${ xp }`; if ( up ) celebrate( up );
		const broke = purse.wear(); $( 'rodn' ).textContent = broke ? `${ broke.name }が壊れました。はじめの竿に持ち替えます。新しい竿はhombreから買えます。` : ''; if ( ! broke ) tackle();
	};
	const act = c => { if ( state !== 'fight' || busy > 0 || b.result ) return; command( b, c ); bars(); busy = b.result ? 1.0 : .75; bendTo = [ .62, .22, .95 ][ c ] + ( b.mood === WILD ? .08 : 0 ); uAge.value = c === 1 ? uAge.value : 0; const n = b.damage; say( b.result === 'unhooked' ? ( c === 2 ? '全力で引いた' : '引いた' ) + '瞬間、針が外れた！' : ( c === 1 ? ( n < 0 ? `糸を緩めた。魚が${ - n }回復した。` : '糸を緩めた。' ) : ( c === 2 ? '全力で引いた！ ' : '引いた。' ) + `${ n }のダメージ。` ) + ( b.result ? '' : ' ' + MOOD[ b.mood ] ) ); $( 'cmds' ).classList.add( 'busy' ); };
	const stop = () => { go( 'off' ); uBend.value = bend = 0; };
	const openBag = o => {
		const p = $( 'bag' ); p.hidden = ! o; if ( ! o ) return; $( 'money' ).textContent = yen( purse.money );
		$( 'rods' ).replaceChildren( ...RODS.filter( r => purse.leftOf( r.id ) > 0 ).map( r => { const li = document.createElement( 'li' ), n = document.createElement( 'b' ), q = document.createElement( 'span' ), u = document.createElement( 'button' ), on = purse.rod === r, l = purse.leftOf( r.id ); n.textContent = r.name; q.textContent = l === Infinity ? '耐久 ∞' : `耐久 ${ l } / ${ r.life }`; u.textContent = on ? '使用中' : '使う'; u.disabled = on || state === 'fight'; u.onclick = () => { purse.equip( r.id ); if ( state !== 'off' ) tackle(); openBag( true ); }; li.append( n, q, u ); return li; } ) ); const g = $( 'items' ); g.replaceChildren(); $( 'bagn' ).textContent = bag.length ? `${ bag.length }匹` : ''; $( 'empty' ).hidden = bag.length > 0;
		for ( const s of list ) { const f = bag.filter( q => q.k === s.name ).sort( ( x, y ) => y.cm - x.cm ); if ( ! f.length ) continue; const li = document.createElement( 'li' ), c = document.createElement( 'canvas' ), d = document.createElement( 'div' ), n = document.createElement( 'b' ), q = document.createElement( 'span' ), z = document.createElement( 'p' ); c.width = 240; c.height = 130; portrait( c, s ); n.textContent = NAMES[ s.name ]; q.textContent = `${ f.length }匹・最大 ${ cm( f[ 0 ].cm ) }`; z.textContent = f.slice( 0, 12 ).map( e => cm( e.cm ) ).join( '、' ) + ( f.length > 12 ? ' ほか' : '' ); d.append( n, q, z ); li.append( c, d ); g.append( li ); }
	};
	$( 'cA' ).onclick = () => act( 0 ); $( 'cS' ).onclick = () => act( 1 ); $( 'cD' ).onclick = () => act( 2 ); $( 'again' ).onclick = () => cast(); $( 'quit' ).onclick = () => stop(); $( 'bagx' ).onclick = () => openBag( false );
	// Returns true when the key belongs to fishing.
	const key = code => {
		if ( code === 'KeyE' ) { openBag( $( 'bag' ).hidden ); return true; } if ( code === 'Escape' && ! $( 'bag' ).hidden ) { openBag( false ); return true; }
		if ( state === 'off' ) { if ( code === 'KeyF' ) { if ( near ) cast(); else toast( '水辺の陸地か流木の上に立つと釣りができます' ); return true; } return false; }
		if ( code === 'KeyA' ) act( 0 ); else if ( code === 'KeyS' ) act( 1 ); else if ( code === 'KeyD' ) act( 2 ); else if ( code === 'KeyF' && ( state === 'caught' || state === 'lost' ) ) cast(); else if ( code === 'Escape' && state !== 'fight' ) stop();
		return ! code.startsWith( 'Arrow' );
	};
	let hinted = '';
	// The catch hangs from its mouth: a stiff spring bends it under its own weight, now and then it thrashes.
	const hang = ( dt, time ) => {
		const q0 = .62 + .55 * Math.min( 1, size / 1.3 ), n = Math.max( 1, Math.ceil( dt / .012 ) ), h = Math.min( dt, .1 ) / n; if ( ( pend.kick -= dt ) < 0 ) { const m = t < 1.8 ? 1 : .55; pend.v -= ( 5.5 + Math.random() * 3 ) * m; pend.w += ( Math.random() < .5 ? - 1 : 1 ) * ( 4 + Math.random() * 3 ) * m; pend.kick = t < 1.8 ? .22 + Math.random() * .2 : 2.2 + Math.random() * 2.8; }
		for ( let i = 0; i < n; i ++ ) { pend.v += ( - 62 * ( pend.q - q0 ) - 4.2 * pend.v ) * h; pend.q += pend.v * h; pend.w += ( - 46 * pend.l - 3.2 * pend.w ) * h; pend.l += pend.w * h; } pend.q = Math.max( - .35, Math.min( 1.9, pend.q ) ); pend.l = Math.max( - 1.1, Math.min( 1.1, pend.l ) );
	};
	// Where the backbone is at distance s behind the mouth, in body lengths; the same curve as sagAt in gfx.js.
	const sag = s => { const u = Math.max( 0, Math.min( 1, ( s - .80 ) / .35 ) ); return pend.q * ( s * s * .75 + s * .35 + u * u * ( 3 - 2 * u ) * .38 ); };
	// Water runs down the body and leaves from the tail and the belly, more of it when the tail whips, and with the tail's own speed.
	const drip = ( dt, time ) => {
		if ( place === 'lava' ) return; const D = own.dir.value, O = own.pos.value, hl = hypot( D.x, D.z ) || 1, zx = - D.z / hl, zz = D.x / hl, ux = - D.x * D.y / hl, uy = hl, uz = - D.z * D.y / hl, whip = Math.min( 1, ( Math.abs( pend.v ) + Math.abs( pend.w ) * .8 ) / 5 );
		pend.wet = Math.max( .14, pend.wet - dt * .065 ); pend.due += dt * ( t < .15 ? 0 : pend.wet * ( 90 + 120 * whip ) ); const y0 = Math.max( ground( O.x, O.z ), 0 );
		while ( pend.due >= 1 ) { pend.due --; const r = Math.random(), s = r < .62 ? .97 + Math.random() * .14 : r < .92 ? .25 + Math.random() * .6 : .02 + Math.random() * .1; let bx = .5, by = 0; for ( let i = 0; i < 6; i ++ ) { const a = sag( s * ( i + .5 ) / 6 ); bx -= Math.cos( a ) * s / 6; by -= Math.sin( a ) * s / 6; }
			const a = sag( s ), low = s > .9 ? ( Math.random() - .5 ) * .10 : - .09 * Math.sin( Math.min( 1, s * 1.25 ) * 3.14 ); bx -= Math.sin( a ) * low; by += Math.cos( a ) * low; const side = pend.l * ( s - .25 ) * ( s - .25 ) * .55, sp = s * s * size, vn = - pend.v * sp * .09, vz = pend.w * sp * .07, j = pend.n * 4, vb = vn * - Math.sin( a ), vu = vn * Math.cos( a ); pend.n = ( pend.n + 1 ) % ND;
			at[ j ] = O.x + ( D.x * bx + ux * by + zx * side ) * size; at[ j + 1 ] = O.y + ( D.y * bx + uy * by ) * size; at[ j + 2 ] = O.z + ( D.z * bx + uz * by + zz * side ) * size; at[ j + 3 ] = ( .0034 + Math.random() * .0050 ) * Math.min( 1.7, .8 + size * .5 );
			dv[ j ] = D.x * vb + ux * vu + zx * vz + ( Math.random() - .5 ) * .10; dv[ j + 1 ] = D.y * vb + uy * vu; dv[ j + 2 ] = D.z * vb + uz * vu + zz * vz + ( Math.random() - .5 ) * .16; }
		for ( let j = 0; j < ND * 4; j += 4 ) { if ( at[ j + 3 ] === 0 ) continue; dv[ j + 1 ] -= 9.8 * dt; at[ j ] += dv[ j ] * dt; at[ j + 1 ] += dv[ j + 1 ] * dt; at[ j + 2 ] += dv[ j + 2 ] * dt; if ( at[ j + 1 ] < y0 ) at[ j + 3 ] = 0; }
		dA.needsUpdate = dV.needsUpdate = true;
	};
	const update = ( dt, time, talk = false ) => {
		const p = cam.position; if ( ( look -= dt ) < 0 ) { look = .25; near = ''; const g = ground( p.x, p.z ), f = freshAt( p.x, p.z ) > 90; afloat = deck( p, time ); if ( afloat || p.y > .4 && g > ( f ? - .55 : - .25 ) ) for ( let a = 0; a < 12 && ! near; a ++ ) for ( let d = 3; d < 16; d += 3 ) { const w = waterAt( p.x + Math.cos( a * .5236 ) * d, p.z + Math.sin( a * .5236 ) * d ); if ( w && ( w.k !== 'sea' || d > 5 ) && ( w.k !== 'lava' || p.y > w.y ) ) { near = w.k; break; } } } // standing on land with water within a cast
		if ( toastT > 0 ) toastT -= dt; else { const h = state !== 'off' ? '' : talk ? 'T hombreと話す　　F 釣りをする' : near === 'lava' ? 'F 火口で釣る' : near && afloat ? `F 流木の上から${ PLACES[ near ] }で釣る` : near ? `F ${ PLACES[ near ] }で釣る` : ''; if ( h !== hinted || toastT < 0 ) { hinted = h; toastT = 0; $( 'hint' ).textContent = h; $( 'hint' ).hidden = ! h; } }
		if ( state === 'off' ) return; t += dt; uAge.value += dt * .9; splash.visible = uAge.value < 1;
		if ( busy > 0 ) { busy -= dt; if ( busy <= 0 ) { $( 'cmds' ).classList.remove( 'busy' ); if ( state === 'fight' && b.result ) finish(); } }
		const wild = state === 'fight' && b.mood === WILD, shake = state === 'fight' ? Math.sin( time * ( wild ? 17 : 7 ) ) * ( wild ? .07 : .025 ) : 0; bend += ( bendTo - bend ) * Math.min( 1, dt * 7 ); uBend.value = bend + shake;
		swing = state === 'cast' ? ( t < .35 ? Math.sin( t / .35 * 1.57 ) * 1.1 : 1.1 - Math.min( 1, ( t - .35 ) / .22 ) * 1.35 ) : swing + ( 0 - swing ) * Math.min( 1, dt * 6 );
		aside += ( ( state === 'caught' ? 1 : 0 ) - aside ) * Math.min( 1, dt * 5 ); eul.set( .52 + swing + ( state === 'fight' ? bend * .22 : 0 ) + aside * .25, .10 - aside * .62, 0, 'YXZ' ); loc.makeRotationFromEuler( eul ); loc.setPosition( .30, - .30, - .52 ); rot.multiplyMatrices( cam.matrixWorld, loc ); uRod.value.copy( rot );
		const q = uBend.value; tip.set( 0, - q * .85, - 2.1 + q * .55 ).applyMatrix4( rot ); uA.value.copy( tip );
		const wy = surf + waveY( target.x, target.z, time ) * calmed( place ), hot = place === 'lava', F = uFl.value;
		if ( state === 'cast' ) { if ( t < .5 ) { F.copy( tip ); F.y -= .35; from.copy( F ); uSag.value = 0; } else { const k = Math.min( 1, ( t - .5 ) / .9 ); F.lerpVectors( from, target, k ); F.y += Math.sin( k * Math.PI ) * 2.2; uSag.value = k * .3; if ( k >= 1 ) { uAge.value = 0; say( 'アタリを待っています……' ); go( 'wait' ); } } }
		else if ( state === 'wait' ) { const nib = t > wait - .9 ? Math.max( 0, Math.sin( time * 11 ) ) * .10 : 0; F.set( target.x, wy - nib, target.z ); uSag.value = .45; if ( t > wait ) bite(); }
		else if ( state === 'fight' ) { const r = ( wild ? 1.1 : .45 ) * ( .6 + .4 * Math.sin( time * .7 ) ), w = time * ( wild ? 2.6 : 1.1 ), cl = 1 - b.hp / b.max, tx = target.x + ( p.x - target.x ) * cl * .35, tz = target.z + ( p.z - target.z ) * cl * .35; v.set( tx + Math.cos( w ) * r, wy - .14 - ( wild ? Math.abs( Math.sin( time * 6 ) ) * .22 : .04 ), tz + Math.sin( w ) * r ); F.lerp( v, Math.min( 1, dt * 5 ) ); uSag.value = Math.max( 0, .28 - b.tension * .004 ); own.pos.value.set( F.x, hot ? wy + .03 + Math.max( 0, Math.sin( time * 3.1 ) ) * ( wild ? .28 : .06 ) : Math.max( F.y - .22 - size * .16, ground( F.x, F.z ) + size * .12 ), F.z, 0 ); own.dir.value.set( - Math.sin( w ), - .12, Math.cos( w ), own.dir.value.w + dt * ( wild ? 24 : 11 ) ); own.aux.value.set( wild ? .35 : .15, wild ? 1.6 : 1, 0, 0 ); own.meta.value.w = size; if ( wild && uAge.value > .7 ) uAge.value = 0; }
		else if ( state === 'caught' ) { const d = Math.max( .95, size * 1.28 ), k = 1 - Math.pow( 1 - Math.min( 1, t / .7 ), 3 ), e = cam.matrixWorld.elements; v.set( p.x - e[ 8 ] * d + e[ 4 ] * d * .10, p.y - e[ 9 ] * d + e[ 5 ] * d * .10, p.z - e[ 10 ] * d + e[ 6 ] * d * .10 ); from.set( target.x, surf + ( hot ? 0 : - .4 ), target.z ).lerp( v, k ); from.y += Math.sin( k * Math.PI ) * .8; hang( dt, time ); const a = Math.sin( time * .9 ) * .16 + pend.l * .25, ca = Math.cos( a ), sa = Math.sin( a ), hx = e[ 0 ] * ca + e[ 8 ] * sa, hz = e[ 2 ] * ca + e[ 10 ] * sa, hl = hypot( hx, hz ) || 1, up = .42 * Math.min( 1, t / .5 ), n = Math.sqrt( 1 + up * up ); own.dir.value.set( hx / hl / n, up / n, hz / hl / n, own.dir.value.w + dt * ( t < 1.8 ? 17 : 3 ) ); own.aux.value.set( pend.l, t < 1.8 ? .8 : .12, pend.q, 1 ); own.meta.value.w = size; own.pos.value.set( from.x, from.y + size * ( .05 + pend.q * .11 ), from.z, 0 ); const D = own.dir.value, O = own.pos.value; F.set( O.x + D.x * size * .5, O.y + D.y * size * .5, O.z + D.z * size * .5 ); uSag.value = .02; drip( dt, time ); }
		else { F.copy( tip ); F.y -= .6; F.x += Math.sin( time * 2 ) * .05; uSag.value = 0; }
		uB.value.copy( F ); if ( state !== 'caught' ) uB.value.y += .1;
	};
	ui(); show();
	const take = f => { const i = bag.indexOf( f ); if ( i < 0 ) return false; bag.splice( i, 1 ); save(); return true; };
	return { key, update, all, show, act, take, get place() { return place; }, get spot() { return near; }, get near() { return near; }, get active() { return state !== 'off'; }, get state() { return state; }, battle: b, bag: () => bag, debug: { waterAt, pend, at, own, cast, bite, setPlace( k, y = 0 ) { place = k; surf = y; }, set( k, s ) { kind = k; size = s; begin( b, s, purse.rod ); bars(); }, finish, openBag, setBusy( x ) { busy = x; } } };
}

// The round of the water: it rises from the sea as vapour, drifts with the wind, turns to cloud where the air is lifted or cold, falls as rain or snow, runs off through rivers and springs and is back in the sea.
//   dq/dt = - w.grad q + D lap q + E - C        vapour;    E: from sea and wet ground,  C = ( q - qs )+ / tc - b c ( qs - q )+ : in dry air a cloud dissolves again
//   dc/dt = - w.grad c + D lap c + C - P        cloud;     P: once a cloud is heavy enough it rains until it is spent
//   ds/dt = - s / tr, s = 1 while it rains      the rain chills the air below, which stops rising and warms again slowly: qs = lerp( qs0, 1.15, s ). So the sky opens after a shower.
//   dg/dt = P - g / tg                          what fell on land;  g / tg is what the rivers carry to the sea
// No water is made or lost: see total. Each kind of island has a climate of its own, which sets how much rises there, how much the air is lifted, and how cold it is.
import * as G from './gfx.js';
import { CC, CW, TT, contY } from './continent.js';
import { RAIN } from './headwaters.js';
import { L, ISLE, TAB, isleAt, tileOf } from './world.js';
import { smooth } from './rng.js';
export const CLIMATES = [
	{ name: '常夏島', note: '一年じゅう晴れて暑い', wet: .92, lift: .04, t: 30, fog: 0, wind: .8 },
	{ name: '雨宿島', note: '毎日のように激しい雨と雷', wet: 1.22, lift: .85, t: 26, fog: .10, wind: 1.2, storm: 1 },
	{ name: '霧隠島', note: '海霧に包まれ、霧雨が降る', wet: 1.10, lift: .42, t: 16, fog: .85, wind: .4 },
	{ name: '日照島', note: '乾いた風が吹き、雨は降らない', wet: .62, lift: - .25, t: 34, fog: .05, wind: 1 },
	{ name: '風吹島', note: '風が強く、天気が変わりやすい', wet: 1.14, lift: .55, t: 21, fog: 0, wind: 2.6 },
	{ name: '凪の環礁', note: 'おだやかで、ときどき通り雨', wet: 1.04, lift: .35, t: 28, fog: 0, wind: .3 },
	{ name: '雪待島', note: '冷たい海に浮かぶ、雪の降る島', wet: 1.20, lift: .70, t: - 2, fog: .16, wind: 1.1 },
], LANDMASS = { name: '大陸', note: '風上の山に雨が多く、泉と川を養う', t: 23, fog: 0, wind: 1 };
const M = 40, NN = M * M, DX = TT / M, WX = .8 * .22, WZ = .6 * .22, D = 3, STEP = .5, TC = 18, TP = 45, TG = 110, FULL = .36, SPENT = .07, FADE = .6, REST = 160, CHILL = 1.15;
const wrap = v => ( v % M + M ) % M;
export function createWeather( { cam } ) {
	const f = () => new Float32Array( NN ), q = f(), c = f(), q2 = f(), c2 = f(), rain = f(), wetness = f(), cap = f(), dry = f(), land = f(), cool = f(), fall = new Uint8Array( NN ), kind = new Int8Array( NN ), X0 = CC[ 0 ] - TT / 2, Z0 = CC[ 1 ] - TT / 2;
	let sea = 0, ground = 0, part = 0; const seaCells = [];
	for ( let k = 0; k < M; k ++ ) for ( let i = 0; i < M; i ++ ) { const o = k * M + i, x = X0 + ( i + .5 ) * DX, z = Z0 + ( k + .5 ) * DX, u = x - CC[ 0 ], v = z - CC[ 1 ], a = Math.floor( ( u + CW / 2 ) / CW * 32 ), b = Math.floor( ( v + CW / 2 ) / CW * 32 ), y = contY( x, z ), tile = isleAt( tileOf( x, 0 ), tileOf( z, 1 ) ), C = CLIMATES[ tile ];
		let lift = .06, w = .95; kind[ o ] = - 1; if ( y > - 4 ) { land[ o ] = 1; kind[ o ] = 100; w = .99; lift = Math.max( 0, Math.min( .8, ( RAIN[ b * 32 + a ] - .92 ) * .85 ) ); } else if ( C && Math.hypot( u, v ) > 760 ) { kind[ o ] = tile; const dx = x - ISLE[ 0 ], dz = z - ISLE[ 1 ], e = Math.hypot( dx - L * Math.round( dx / L ), dz - L * Math.round( dz / L ) ), m = smooth( 92, 40, e ); lift += ( C.lift - lift ) * m; w += ( C.wet - w ) * m; }
		wetness[ o ] = w; cap[ o ] = 1 - .42 * lift; q[ o ] = Math.min( cap[ o ], w ) * .97; c[ o ] = FULL * ( ( o * .618034 ) % 1 ) * smooth( .02, .14, w - cap[ o ] ); dry[ o ] = land[ o ] ? .8 : 1; if ( ! land[ o ] ) seaCells.push( o ); }
	const step = () => { let rose = 0, home = 0; for ( let k = 0; k < M; k ++ ) { const kn = ( k ? k - 1 : M - 1 ) * M, ks = ( k < M - 1 ? k + 1 : 0 ) * M, km = k * M; for ( let i = 0; i < M; i ++ ) { const o = km + i, l = km + ( i ? i - 1 : M - 1 ), r = km + ( i < M - 1 ? i + 1 : 0 ), n = kn + i, s = ks + i, e = D / ( DX * DX );
			const move = A => ( WX * ( A[ l ] - A[ o ] ) + WZ * ( A[ n ] - A[ o ] ) ) / DX + e * ( A[ l ] + A[ r ] + A[ n ] + A[ s ] - 4 * A[ o ] ), up = Math.max( 0, wetness[ o ] - q[ o ] ) / 260 * dry[ o ], s0 = cool[ o ] = fall[ o ] ? 1 : cool[ o ] * ( 1 - STEP / REST ), dryer = ( fall[ o ] ? cap[ o ] : cap[ o ] + ( CHILL - cap[ o ] ) * s0 ) - q[ o ], cond = dryer > 0 ? - c[ o ] * Math.min( .5, FADE * dryer ) : fall[ o ] ? 0 : - dryer / TC; if ( c[ o ] > FULL ) fall[ o ] = 1; else if ( c[ o ] < SPENT ) fall[ o ] = 0; const P = fall[ o ] ? c[ o ] / TP : 0;
			q2[ o ] = q[ o ] + STEP * ( move( q ) + up - cond ); c2[ o ] = c[ o ] + STEP * ( move( c ) + cond - P ); rain[ o ] = P; rose += up; if ( land[ o ] ) home += P; else sea += STEP * P; } }
		q.set( q2 ); c.set( c2 ); const run = ground / TG; ground += STEP * ( home - run ); sea += STEP * ( run - rose ); };
	for ( let i = 0; i < 3000; i ++ ) step(); const usual = ground; // some twenty-five minutes have passed before anybody looks
	const at = ( A, x, z ) => { const a = wrap( ( x - X0 ) / DX - .5 ), b = wrap( ( z - Z0 ) / DX - .5 ), i = Math.floor( a ), k = Math.floor( b ), s = a - i, t = b - k, i1 = i + 1 === M ? 0 : i + 1, k1 = k + 1 === M ? 0 : k + 1; return ( A[ k * M + i ] * ( 1 - s ) + A[ k * M + i1 ] * s ) * ( 1 - t ) + ( A[ k1 * M + i ] * ( 1 - s ) + A[ k1 * M + i1 ] * s ) * t; };
	const now = { cloud: 0, rain: 0, fog: 0, snow: 0, wet: 0, wind: 1, t: 25, flash: 0, place: LANDMASS, text: '晴れ' }, el = document.getElementById( 'wx' ); let clock = 0, spark = 9, shown = '', first = true;
	const place = ( x, z ) => { const u = x - CC[ 0 ] - TT * Math.round( ( x - CC[ 0 ] ) / TT ), v = z - CC[ 1 ] - TT * Math.round( ( z - CC[ 1 ] ) / TT ); return contY( x, z ) > - 6 && Math.hypot( u, v ) < 800 ? LANDMASS : CLIMATES[ isleAt( tileOf( x, 0 ), tileOf( z, 1 ) ) ] ?? LANDMASS; };
	const names = () => { const n = now; return n.fog > .5 ? n.rain > .12 ? '霧雨' : '霧' : n.snow > .10 ? n.snow > .55 ? '大雪' : '雪' : n.rain > .10 ? ( n.place.storm || n.storm ) && n.rain > .4 ? '雷雨' : n.rain > .55 ? '大雨' : '雨' : n.cloud > .62 ? 'くもり' : n.cloud > .28 ? '晴れ時々くもり' : '晴れ'; };
	return { now, place, step, force: null, spell: null, cast( sky, left ) { this.spell = sky ? { ...sky, left } : null; }, // a sky called up by hand, for so many seconds
		 M, rain, cloud: c, kind, X0, Z0, DX, get flood() { return ground / usual; }, get stocks() { let a = 0, b = 0; for ( let i = 0; i < NN; i ++ ) { a += q[ i ]; b += c[ i ]; } return [ a, b, ground, sea ]; }, // vapour, cloud, on land, and what the sea has gained or given
		get total() { return this.stocks.reduce( ( a, b ) => a + b ); },
		update( dt ) {
			for ( part += dt; part >= STEP; part -= STEP ) step(); clock += dt; const p = cam.position, C = place( p.x, p.z ), k = first ? 1 : Math.min( 1, dt * .45 ), n = now, F = this.force ?? this.spell; first = false; if ( this.spell && ( this.spell.left -= dt ) <= 0 ) this.spell = null; n.place = C;
			const w = F ? F.rain ?? 0 : Math.min( 1, at( rain, p.x, p.z ) * 150 ), cl = F ? F.cloud ?? 0 : Math.max( smooth( .10, .40, at( c, p.x, p.z ) ), .85 * smooth( 0, .35, w ) ), temp = F?.t ?? C.t - Math.max( 0, p.y ) * ( C === LANDMASS ? .16 : 0 ), cold = temp < 1 ? 1 : 0, dim = dt === 0 ? 1 : k;
			n.t += ( temp - n.t ) * dim; n.rain += ( w * ( 1 - cold ) - n.rain ) * dim; n.snow += ( w * cold - n.snow ) * dim; n.cloud += ( Math.max( cl, this.spell ? 0 : C.fog * .55 ) - n.cloud ) * dim; n.fog += ( ( F?.fog ?? C.fog * ( .72 + .28 * Math.sin( clock * .02 + 1 ) ) + .10 * w ) - n.fog ) * dim; n.wind += ( ( F?.wind ?? C.wind ) * ( 1 + .5 * w ) - n.wind ) * dim;
			n.wet += ( ( n.rain > .06 ? 1 : 0 ) - n.wet ) * Math.min( 1, this.force ? 1 : dt * ( n.rain > .06 ? .12 : .018 ) );
			if ( ( C.storm || F?.storm ) && n.rain > .4 && ( spark -= dt ) < 0 ) { spark = 5 + ( clock * 7.31 ) % 11; n.flash = 1; } n.flash = Math.max( 0, n.flash - dt * 3.2 );
			G.uSky.value.set( n.cloud, n.rain, n.fog, n.snow ); G.uWetG.value = n.wet; G.uFlash.value = n.flash * n.flash * ( .6 + .4 * Math.sin( clock * 90 ) ); G.uWind.value = n.wind; G.uFlood.value = F ? F.flood ?? 1 : Math.max( .55, Math.min( 1.5, .55 + .45 * ground / usual ) );
			n.storm = !! F?.storm; const s = names(); if ( s !== n.text || C.name !== shown ) { n.text = s; shown = C.name; if ( el ) el.textContent = `${ C.name }　${ s }　${ Math.round( F?.t ?? C.t ) }℃`; }
		} };
}

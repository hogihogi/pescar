// Writes the world's layout to files for score.py. No scoring here: the world is made by JavaScript, so only JavaScript can hand it over.
// node export_world.mjs <folder>      SRC=/path/to/src takes another copy of the sources (it must be able to find the package "three").
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'; import { pathToFileURL } from 'node:url'; import { createHash } from 'node:crypto';
const HERE = new URL( '.', import.meta.url ).pathname, SRC = process.env.SRC ?? HERE + '../src', OUT = process.argv[ 2 ], load = f => import( pathToFileURL( SRC + '/' + f ).href );
mkdirSync( OUT, { recursive: true } ); globalThis.self ??= globalThis;
const save = ( name, a ) => writeFileSync( `${ OUT }/${ name }.bin`, Buffer.from( a.buffer, a.byteOffset, a.byteLength ) ), f32 = a => Float32Array.from( a );

const C = await load( 'continent.js' ); C.buildContinent(); const { CW, CC } = C;
save( 'H', C.H ); for ( const k of [ 'CONE', 'FRESH', 'WET', 'COVER', 'SWAMP', 'MARSH', 'SHORE', 'LAVA', 'MURK', 'FLOW' ] ) save( k, C[ k ] ); // the ground as it is before skeletons are laid out

// The visitor stands far out at sea, so that no animal minds him.
const cam = { position: { x: CC[ 0 ] + 1200, y: 2, z: CC[ 1 ] } }, add = ( geometry, material ) => ( { geometry, material, visible: true, userData: {} } );
const land = ( await load( 'land.js' ) ).createLand( { add, cam } ), T = land.trees, u = x => x - CC[ 0 ], v = z => z - CC[ 1 ];
save( 'trees', f32( Array.from( T.X, ( x, i ) => [ u( x ), v( T.Z[ i ] ), T.Sc[ i ], T.Mo[ i ] >> 1 ] ).flat() ) ); // east, south, size, kind
const O = land.kinds, ashore = O ? r => r.m < O.SPATTER || r.m >= O.ODD && r.m < O.BENCH : r => r.m < 6; // not the blocks on the crater rims, not the benches
save( 'rocks', f32( land.rocks.filter( ashore ).flatMap( r => [ u( r.x ), v( r.z ), r.r, r.m ] ) ) ); // east, south, radius, shape
const bed = existsSync( SRC + '/river.js' ) ? ( await load( 'river.js' ) ).bedload().stones : []; // stones of the rivers: place, radius, wear 0 broken … 2 round, which river, how far down it (0 source … 1 mouth), speed of the water
save( 'stones', f32( bed.flatMap( b => [ b.u, b.v, b.s, b.round < .36 ? 0 : b.round < .72 ? 1 : 2, b.k, b.at, C.flowAt( CC[ 0 ] + b.u, CC[ 1 ] + b.v ) / 125 ] ) ) );

// What the ground is made of, on a square grid, and the kind of every river stone: older sources have neither.
let rock = null; if ( existsSync( SRC + '/geology.js' ) ) { const Ge = await load( 'geology.js' ), n = 192, o = new Float32Array( Ge.NK + 1 ), g = new Float32Array( n * n * Ge.NK ); for ( let k = 0; k < n; k ++ ) for ( let i = 0; i < n; i ++ ) { Ge.geology( ( ( i + .5 ) / n - .5 ) * CW, ( ( k + .5 ) / n - .5 ) * CW, C.VOLCANOES, o ); g.set( o.subarray( 0, Ge.NK ), ( k * n + i ) * Ge.NK ); }
	save( 'ground', g ); save( 'kinds', f32( bed.map( b => b.kind ) ) ); rock = { grid: n, kinds: Ge.KINDS, gray: Ge.GRAY, reach: Ge.REACH }; }

// Three hours of the herds' life, noted every 5 s.
const herds = ( await load( 'herds.js' ) ).createHerds( { add, cam, land, tracks: null } ), walk = [], bare = []; let t = 0;
for ( let q = 0; q < 108000; q ++ ) { herds.step( .1, t += .1 ); if ( q % 50 === 0 ) for ( let j = 0; j < herds.N; j ++ ) walk.push( u( herds.x[ j ] ), v( herds.z[ j ] ) ); if ( herds.grazed && q % 36000 === 35999 ) for ( let k = 0; k < 128; k ++ ) for ( let i = 0; i < 128; i ++ ) bare.push( herds.grazed( CC[ 0 ] + ( ( i + .5 ) / 128 - .5 ) * CW, CC[ 1 ] + ( ( k + .5 ) / 128 - .5 ) * CW ) ); }
if ( bare.length ) save( 'grazed', f32( bare ) ); // the share of the low plants missing after each hour
save( 'walk', f32( walk ) );

// The river courses: points and half widths from source to mouth. Older sources keep them to themselves; there they are read from the text.
const courses = () => { const code = readFileSync( SRC + '/continent.js', 'utf8' ), cut = ( a, b ) => code.slice( code.indexOf( a ), code.indexOf( b ) ), { STREAMS, course } = new Function( 'const ' + cut( 'STREAMS = [', 'export const PONDS' ) + cut( 'const course = ', 'export function buildContinent' ) + 'return { STREAMS, course };' )(); return STREAMS.map( ( [ w0, w1, ...P ] ) => ( { C: course( P ), w0, w1 } ) ); };
const rivers = ( C.RIVERS ?? courses() ).map( V => V.C.map( ( p, j, L ) => [ p[ 0 ], p[ 1 ], V.W ? V.W[ j ] : V.w0 + ( V.w1 - V.w0 ) * j / ( L.length - 1 ) ] ) );
// The whole way of each river: the brook that ends at its head comes first ( last number 1 ), then the river itself.
const whole = rivers.map( R => { const [ u0, v0 ] = R[ 0 ], up = ( C.brooks ?? [] ).filter( B => { const e = B.P.at( - 1 ); return Math.hypot( e.u - u0, e.v - v0 ) < 25; } ).sort( ( a, b ) => b.P.at( - 1 ).s - a.P.at( - 1 ).s )[ 0 ]; return [ ...( up ? up.P.filter( ( _, i ) => i % 4 === 0 ).map( p => [ p.u, p.v, p.w, 1 ] ) : [] ), ...R.map( p => [ ...p, 0 ] ) ]; } );

// Half an hour of weather: every 2 s the water in each store, and every 2 s how hard it rains in each cell.
let weather = null; if ( existsSync( SRC + '/weather.js' ) ) { globalThis.document ??= { getElementById: () => null }; const W = await load( 'weather.js' ), w = W.createWeather( { cam } ), store = [], rain = [], shower = [], drift = [], fixed = [ w.X0 - ( w.drift?.[ 0 ] ?? 0 ), w.Z0 - ( w.drift?.[ 1 ] ?? 0 ) ], air = w.vapour ? { vapour: [], cloud: [], chill: [] } : {}; for ( let i = 0; i <= 3600; i ++ ) { if ( i % 4 === 0 ) { store.push( ...w.stocks ); for ( let o = 0; o < w.rain.length; o ++ ) rain.push( w.drift ? w.at( w.rain, fixed[ 0 ] + ( o % w.M + .5 ) * w.DX, fixed[ 1 ] + ( Math.floor( o / w.M ) + .5 ) * w.DX ) : w.rain[ o ] ); shower.push( ...w.rain ); drift.push( ...w.drift ?? [ 0, 0 ] ); for ( const k in air ) air[ k ].push( ...w[ k ] ); } w.step(); }
	save( 'store', Float64Array.from( store ) ); save( 'rain', f32( rain ) ); save( 'shower', f32( shower ) ); save( 'drift', f32( drift ) ); for ( const k in air ) save( k, f32( air[ k ] ) ); // rain over each piece of ground; in each cell of the air, and how far the cells have drifted
	const Wo = await load( 'world.js' ), isles = existsSync( SRC + '/isles.js' ) ? await load( 'isles.js' ) : null, n = 160, side = w.M * w.DX, warm = new Float32Array( n * n * 3 ); for ( let k = 0; k < n; k ++ ) for ( let i = 0; i < n; i ++ ) { const x = fixed[ 0 ] + ( i + .5 ) * side / n, z = fixed[ 1 ] + ( k + .5 ) * side / n, y = C.contY( x, z ), P = w.place( x, z ), main = P === W.LANDMASS, isle = isles ? isles.nearest( x, z ).shore < 12 : Math.hypot( ...[ x - Wo.ISLE[ 0 ], z - Wo.ISLE[ 1 ] ].map( q => q - Wo.L * Math.round( q / Wo.L ) ) ) < 40; warm.set( [ ( w.warmth?.( x, z ) ?? P.t ) - ( main ? .16 * Math.max( 0, y ) : 0 ), main ? y > 0 ? 1 : 0 : isle ? 1 : 0, W.LANDMASS.t ], ( k * n + i ) * 3 ); }
	save( 'warmth', warm ); // temperature, whether there is ground, temperature of the open sea
	weather = { AIR: W.AIR, warmth: n, side, grid: w.M, every: 2, kind: Array.from( w.kind ), climates: W.CLIMATES.map( c => c.name ) }; }

const kinds = existsSync( SRC + '/species.js' ) ? ( await load( 'species.js' ) ).LIST : [], skins = kinds.map( S => ( { name: S.name, back: S.back, side: S.side, belly: S.belly, stripe: S.stripe, pat: S.pat ?? null, ink: S.ink ?? null } ) ); // what the fish wear: colours, and the pattern the shader draws over them (kind, how many to a body length, strength)
const hash = createHash( 'sha256' ); for ( const f of [ 'continent.js', 'land.js', 'herds.js', 'fauna.js', 'models.js', 'plants.js', 'rocks.js', 'rng.js', 'coast.js', 'river.js', 'geology.js', 'headwaters.js', 'weather.js', 'relief.js', 'flora.js' ] ) if ( existsSync( SRC + '/' + f ) ) hash.update( readFileSync( SRC + '/' + f ) );
writeFileSync( `${ OUT }/world.json`, JSON.stringify( { sources: hash.digest( 'hex' ).slice( 0, 10 ), size: C.CS, width: CW, rock, weather, ponds: C.PONDS, rivers, whole, brooks: ( C.brooks ?? [] ).map( B => B.P.map( p => [ p.u, p.v ] ) ), arms: ( C.RIVERS ?? [] ).flatMap( ( V, k ) => V.from === undefined ? [] : [ k ] ), mouths: ( C.RIVERS ?? [] ).flatMap( V => V.end < V.C.length - 1 ? [ [ ...V.C[ V.end ], ...V.C[ V.end + 1 ] ] ] : [] ) /* where a river reaches the sea, and the way it goes on */, skins, animals: { count: herds.N, kind: Array.from( herds.kind ), names: herds.names, every: 5 }, wind: [ .8, .6 ] } ) ); // wind: the way the chief waves run (gfx.js), the only wind the world has
console.log( `${ T.X.length } trees and shrubs, ${ land.rocks.filter( ashore ).length } rocks of the shore, ${ bed.length } river stones, ${ herds.N } large animals` ); process.exit( 0 );

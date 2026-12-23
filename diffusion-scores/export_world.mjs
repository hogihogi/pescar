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

// An hour of the herds' life, noted every 5 s.
const herds = ( await load( 'herds.js' ) ).createHerds( { add, cam, land, tracks: null } ), walk = []; let t = 0;
for ( let q = 0; q < 36000; q ++ ) { herds.step( .1, t += .1 ); if ( q % 50 === 0 ) for ( let j = 0; j < herds.N; j ++ ) walk.push( u( herds.x[ j ] ), v( herds.z[ j ] ) ); }
save( 'walk', f32( walk ) );

// The river courses: points and half widths from source to mouth. Older sources keep them to themselves; there they are read from the text.
const courses = () => { const code = readFileSync( SRC + '/continent.js', 'utf8' ), cut = ( a, b ) => code.slice( code.indexOf( a ), code.indexOf( b ) ), { STREAMS, course } = new Function( 'const ' + cut( 'STREAMS = [', 'export const PONDS' ) + cut( 'const course = ', 'export function buildContinent' ) + 'return { STREAMS, course };' )(); return STREAMS.map( ( [ w0, w1, ...P ] ) => ( { C: course( P ), w0, w1 } ) ); };
const rivers = ( C.RIVERS ?? courses() ).map( V => V.C.map( ( p, j, L ) => [ p[ 0 ], p[ 1 ], V.W ? V.W[ j ] : V.w0 + ( V.w1 - V.w0 ) * j / ( L.length - 1 ) ] ) );
// The whole way of each river: the brook that ends at its head comes first ( last number 1 ), then the river itself.
const whole = rivers.map( R => { const [ u0, v0 ] = R[ 0 ], up = ( C.brooks ?? [] ).filter( B => { const e = B.P.at( - 1 ); return Math.hypot( e.u - u0, e.v - v0 ) < 25; } ).sort( ( a, b ) => b.P.at( - 1 ).s - a.P.at( - 1 ).s )[ 0 ]; return [ ...( up ? up.P.filter( ( _, i ) => i % 4 === 0 ).map( p => [ p.u, p.v, p.w, 1 ] ) : [] ), ...R.map( p => [ ...p, 0 ] ) ]; } );

// Half an hour of weather: every 2 s the water in each store, and every 2 s how hard it rains in each cell.
let weather = null; if ( existsSync( SRC + '/weather.js' ) ) { globalThis.document ??= { getElementById: () => null }; const W = await load( 'weather.js' ), w = W.createWeather( { cam } ), store = [], rain = []; for ( let i = 0; i <= 3600; i ++ ) { if ( i % 4 === 0 ) { store.push( ...w.stocks ); rain.push( ...w.rain ); } w.step(); }
	save( 'store', Float64Array.from( store ) ); save( 'rain', f32( rain ) ); weather = { grid: w.M, every: 2, kind: Array.from( w.kind ), climates: W.CLIMATES.map( c => c.name ) }; }

const M = await load( 'models.js' ), skins = M.SPECIES.map( S => { const small = S.size[ 1 ] < .4, nu = small ? 22 : 44, nv = small ? 12 : 22; return { name: S.name, nu, nv, c: Array.from( M.fishModel( S, true ).c.slice( 0, ( nu + 1 ) * ( nv + 1 ) * 4 ), x => Math.round( x * 1e4 ) / 1e4 ) }; } ); // colours of the body, nose to tail and round
const hash = createHash( 'sha256' ); for ( const f of [ 'continent.js', 'land.js', 'herds.js', 'fauna.js', 'models.js', 'plants.js', 'rocks.js', 'rng.js', 'coast.js', 'river.js', 'geology.js', 'headwaters.js', 'weather.js', 'relief.js', 'flora.js' ] ) if ( existsSync( SRC + '/' + f ) ) hash.update( readFileSync( SRC + '/' + f ) );
writeFileSync( `${ OUT }/world.json`, JSON.stringify( { sources: hash.digest( 'hex' ).slice( 0, 10 ), size: C.CS, width: CW, rock, weather, ponds: C.PONDS, rivers, whole, arms: ( C.RIVERS ?? [] ).flatMap( ( V, k ) => V.from === undefined ? [] : [ k ] ), skins, animals: { count: herds.N, kind: Array.from( herds.kind ), names: herds.names, every: 5 }, wind: [ .8, .6 ] } ) ); // wind: the way the chief waves run (gfx.js), the only wind the world has
console.log( `${ T.X.length } trees and shrubs, ${ land.rocks.filter( ashore ).length } rocks of the shore, ${ bed.length } river stones, ${ herds.N } large animals` ); process.exit( 0 );

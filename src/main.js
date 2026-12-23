import * as THREE from 'three/webgpu';
import { Fn, vec2, vec3, vec4, float, uint, texture, uniform, uniformArray, instancedArray, instanceIndex, Loop, If, max, min, abs, sin, cos, normalize, length, floor, mix, clamp, smoothstep, fract, select, dot, exp, storage, atomicAdd, atomicStore } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import * as W from './world.js';
import * as M from './models.js';
import * as G from './gfx.js';
import { PLANTS, WEEDS } from './plants.js';
import { createFishing, portrait } from './fishing.js';
import { createTrader } from './trader.js';
import { createMap } from './map.js';
import { createLand, thin } from './land.js';
import { createFalls } from './falls.js';
import { createWeather } from './weather.js';
import { createVendor } from './vendor.js';
import { STALL } from './mujer.js';
import { createPanels } from './panels.js';
import { createAtlas } from './atlas.js';
import { FISH } from './fishes.js';
import { createHerds } from './herds.js';
import { createTracks } from './tracks.js';
import { createLevel } from './level.js';
import { createWood } from './wood.js';
import { openPurse } from './shop.js';
import { contY, swampAt, freshAt, murkAt, falls, brooks, H, CS, CP, CC, CW, TT } from './continent.js';
import { rng, pnoise, smooth, hypot } from './rng.js';
const { L } = W, q = new URLSearchParams( location.search ), $ = i => document.getElementById( i );
const say = async t => { $( 'msg' ).textContent = t; await new Promise( r => setTimeout( r, 0 ) ); };

async function main() {
	if ( ! navigator.gpu || ! await navigator.gpu.requestAdapter() ) throw new Error( 'WebGPUが使えません。パソコン版の最新のChromeで、ハードウェア アクセラレーションをオンにして開いてください。' );
	await say( '海底をつくっています' );
	W.buildDensity(); const terr = W.buildTerrain(), sh = W.buildShadow();
	const isles = []; for ( let k = 0; k < W.ISLES; k ++ ) { await say( `島をつくっています（${ k + 1 } / ${ W.ISLES }）` ); isles.push( W.buildIsle( k ) ); } W.tidy();
	const half = THREE.DataUtils.toHalfFloat;
	for ( let i = 0; i < W.den.length; i ++ ) G.sdfTex.image.data[ i ] = Math.round( ( W.den[ i ] + 6 ) / 12 * 255 );
	for ( let k = 0, o = 0; k < W.BN; k ++ ) for ( let j = 0; j < W.NY; j ++ ) for ( let i = 0; i < W.BN; i ++, o ++ ) G.sdfTex.image.data[ ( ( k + W.BK + W.N ) % W.N * W.NY + j ) * W.N + ( i + W.BI ) % W.N ] = W.union[ o ]; G.sdfTex.needsUpdate = true;
	for ( let k = 0; k < W.ISLES; k ++ ) G.heightIsle.image.data.set( Uint16Array.from( W.isleTop( k ), half ), k * W.BN * W.BN ); G.heightIsle.needsUpdate = true;
	for ( let i = 0; i < W.topY.length; i ++ ) G.heightTex.image.data[ i ] = THREE.DataUtils.toHalfFloat( W.topY[ i ] ); G.heightTex.needsUpdate = true;

	const canvas = $( 'c' ), renderer = new THREE.WebGPURenderer( { canvas, antialias: false, powerPreference: 'high-performance' } );
	renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; await renderer.init(); G.stoneMips( renderer );
	const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera( 62, 1, .08, 4000 ); cam.rotation.order = 'YXZ';
	// Solid things are drawn from near to far and the sky last, so little is shaded that something else will cover. -9: close by; -7: further off; -5: ground; -4: distant islands; -3: sky.
	const add = ( g, m, order = 0 ) => { const o = new THREE.Mesh( g, m ); o.frustumCulled = false; o.renderOrder = order; o.matrixAutoUpdate = false; scene.add( o ); return o; };
	const BA = ( a, n ) => new THREE.BufferAttribute( a, n );

	// The seabed in 6 x 6 fields. Each row of fields is at most two draws: the fields in sight, without the widest gap between them.
	const FN = 6, FW = L / FN, fields = [], rows = []; {
		const n = terr.idx.length / 3, of = new Uint8Array( n ), ix = new Uint32Array( n * 3 ), y0 = new Float32Array( FN * FN ).fill( 99 ), y1 = new Float32Array( FN * FN ).fill( - 99 ), num = new Uint32Array( FN * FN + 1 );
		for ( let t = 0; t < n; t ++ ) { const v = terr.idx[ t * 3 ], f = Math.floor( ( terr.ctr[ v * 2 + 1 ] / L - Math.floor( terr.ctr[ v * 2 + 1 ] / L ) ) * FN ) * FN + Math.floor( ( terr.ctr[ v * 2 ] / L - Math.floor( terr.ctr[ v * 2 ] / L ) ) * FN ), y = terr.pos[ v * 3 + 1 ]; of[ t ] = f; num[ f + 1 ] ++; y0[ f ] = Math.min( y0[ f ], y ); y1[ f ] = Math.max( y1[ f ], y ); }
		for ( let f = 0; f < FN * FN; f ++ ) num[ f + 1 ] += num[ f ]; for ( let f = 0; f < FN * FN; f ++ ) { const h = ( y1[ f ] - y0[ f ] ) / 2 + .5; fields.push( { x: ( f % FN + .5 ) * FW, y: ( y0[ f ] + y1[ f ] ) / 2, z: ( Math.floor( f / FN ) + .5 ) * FW, top: Math.min( y1[ f ], - .3 ), r: hypot( FW / 2 + .5, h, FW / 2 + .5 ), from: num[ f ] * 3, to: num[ f + 1 ] * 3 } ); }
		const w = num.slice(); for ( let t = 0; t < n; t ++ ) { const o = w[ of[ t ] ] ++ * 3; ix[ o ] = terr.idx[ t * 3 ]; ix[ o + 1 ] = terr.idx[ t * 3 + 1 ]; ix[ o + 2 ] = terr.idx[ t * 3 + 2 ]; }
		const at = [ [ 'position', BA( terr.pos, 3 ) ], [ 'normal', BA( terr.nor, 3 ) ], [ 'ctr', BA( terr.ctr, 2 ) ], [ 'ao', BA( terr.ao, 1 ) ] ], ia = BA( ix, 1 ), mat = G.terrainMaterial(); for ( let i = 0; i < FN * 2; i ++ ) { const g = new THREE.BufferGeometry(); for ( const [ k, a ] of at ) g.setAttribute( k, a ); g.setIndex( ia ); g.setDrawRange( 0, 3 ); rows.push( add( g, mat, - 5 ) ); }
	}
	// Islands: the nearest one in full, the others out to the hazy horizon with only the part above the water, so none pops in or out.
	const ball = ( ...sets ) => { const a = [ 1e9, 1e9, 1e9 ], b = [ - 1e9, - 1e9, - 1e9 ]; for ( const p of sets ) for ( let i = 0; i < p.length; i ++ ) { const k = i % 3; if ( p[ i ] < a[ k ] ) a[ k ] = p[ i ]; if ( p[ i ] > b[ k ] ) b[ k ] = p[ i ]; } return { x: ( a[ 0 ] + b[ 0 ] ) / 2, y: ( a[ 1 ] + b[ 1 ] ) / 2, z: ( a[ 2 ] + b[ 2 ] ) / 2, r: hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ) / 2 + .5, top: b[ 1 ], w: Math.max( b[ 0 ] - a[ 0 ], b[ 2 ] - a[ 2 ] ) / 2 }; }; // a sphere around everything
	const isleMat = G.terrainMaterial( true ), FAR = 49, land = isles.map( m => {
		const at = [ [ 'position', BA( m.pos, 3 ) ], [ 'normal', BA( m.nor, 3 ) ], [ 'ao', BA( m.ao, 1 ) ] ], ix = [], y = i => m.pos[ i * 3 + 1 ]; for ( let t = 0; t < m.idx.length; t += 3 ) if ( Math.max( y( m.idx[ t ] ), y( m.idx[ t + 1 ] ), y( m.idx[ t + 2 ] ) ) > - .6 ) ix.push( m.idx[ t ], m.idx[ t + 1 ], m.idx[ t + 2 ] );
		const mk = ( n, index, order ) => { const g = new THREE.InstancedBufferGeometry(), off = new THREE.InstancedBufferAttribute( new Float32Array( n * 2 ), 2 ); off.setUsage( THREE.DynamicDrawUsage ); for ( const [ k, a ] of at ) g.setAttribute( k, a ); g.setAttribute( 'ioff', off ); g.setIndex( BA( index, 1 ) ); g.instanceCount = 1; return { g, off, mesh: add( g, isleMat, order ) }; };
		return { near: mk( 1, m.idx, - 5 ), far: mk( FAR, new Uint32Array( ix ), - 4 ), plants: null, n: 0, at: new Float32Array( FAR * 2 ), full: ball( m.pos ), top: null };
	} );
	let warmup = true, ti = 1e9, tj = 1e9, here = 0; // current tile and the island it carries
	const tiles = () => {
		const i = W.tileOf( cam.position.x, 0 ), j = W.tileOf( cam.position.z, 1 ); if ( i !== ti || j !== tj ) {
			ti = i; tj = j; here = W.isleAt( i, j ); for ( let k = 0; k < land.length; k ++ ) land[ k ].n = 0;
			for ( let a = - 3; a <= 3; a ++ ) for ( let b = - 3; b <= 3; b ++ ) { if ( ! a && ! b ) continue; const d = land[ W.isleAt( i + a, j + b ) ], o = d.at; o[ d.n * 2 ] = ( i + a ) * L; o[ d.n * 2 + 1 ] = ( j + b ) * L; d.n ++; }
			for ( let k = 0; k < land.length; k ++ ) { const d = land[ k ]; d.near.off.needsUpdate = true; d.near.off.array[ 0 ] = i * L; d.near.off.array[ 1 ] = j * L; } }
	};
	const pl = new Float64Array( 20 ), P4 = new Float64Array( 4 ), seen = () => { const x = P4[ 0 ], y = P4[ 1 ], z = P4[ 2 ], r = - P4[ 3 ]; for ( let k = 0; k < 16; k += 4 ) if ( pl[ k ] * x + pl[ k + 1 ] * y + pl[ k + 2 ] * z + pl[ k + 3 ] < r ) return false; return true; }; // is the sphere P4 inside the view?
	const lands = () => {
		const up = cam.position.y > - .8;
		for ( let k = 0; k < land.length; k ++ ) {
			const d = land[ k ], F = d.full, T = d.top, o = d.far.off.array, a = d.at; P4[ 0 ] = F.x + ti * L; P4[ 1 ] = F.y; P4[ 2 ] = F.z + tj * L; P4[ 3 ] = F.r; d.near.mesh.visible = warmup || k === here && ( up || ( P4[ 0 ] - cam.position.x ) ** 2 + ( P4[ 2 ] - cam.position.z ) ** 2 < ( 71 + F.r ) ** 2 ) && seen(); if ( ! warmup && d.near.mesh.visible ) { P4[ 1 ] = F.top + .5; P4[ 3 ] = F.w; d.near.mesh.visible = ! lid(); }
			let n = 0, moved = false; if ( k < land.length - 1 && ( warmup || up ) ) for ( let i = 0; i < d.n; i ++ ) { const x = a[ i * 2 ], z = a[ i * 2 + 1 ]; P4[ 0 ] = T.x + x; P4[ 1 ] = T.y; P4[ 2 ] = T.z + z; P4[ 3 ] = T.r; if ( ! warmup && ! seen() ) continue; if ( o[ n * 2 ] !== x || o[ n * 2 + 1 ] !== z ) { o[ n * 2 ] = x; o[ n * 2 + 1 ] = z; moved = true; } n ++; }
			if ( moved ) d.far.off.needsUpdate = true; d.far.g.instanceCount = d.plants.g.instanceCount = n; d.far.mesh.visible = d.plants.mesh.visible = n > 0;
		}
	};
	// The seabed runs on beneath the continent. lid: is the continent's ground higher than P4[ 1 ] all over the square of half width P4[ 3 ]?
	const lid = () => { const r = P4[ 3 ], y = P4[ 1 ]; let u = P4[ 0 ] - CC[ 0 ], v = P4[ 2 ] - CC[ 1 ]; u += CW / 2 - Math.floor( u / TT + .5 ) * TT; v += CW / 2 - Math.floor( v / TT + .5 ) * TT; const i0 = Math.floor( ( u - r ) / CP ), i1 = Math.ceil( ( u + r ) / CP ), k0 = Math.floor( ( v - r ) / CP ), k1 = Math.ceil( ( v + r ) / CP ); if ( i0 < 0 || k0 < 0 || i1 >= CS || k1 >= CS ) return false; const st = i1 - i0 > 6 ? 2 : 1; for ( let k = k0; k <= k1; k += st ) for ( let i = i0; i <= i1; i += st ) if ( H[ k * CS + i ] < y ) return false; return true; };
	const bed = ( hide, dim ) => { const cx = cam.position.x, cy = cam.position.y, cz = cam.position.z;
		for ( let j = 0; j < FN; j ++ ) {
			let a = - 1, b = - 1, gap = 0, g0 = 0, g1 = 0; // first and last field in sight, and the widest gap between
			if ( ! hide ) for ( let i = 0; i < FN; i ++ ) {
				const f = fields[ j * FN + i ]; if ( f.to === f.from ) continue; let X = f.x - cx, Z = f.z - cz; X -= Math.floor( X / L + .5 ) * L; Z -= Math.floor( Z / L + .5 ) * L; const Y = f.y - cy, nx = Math.abs( X ) > L / 2 - FW / 2 ? 2 : 1, nz = Math.abs( Z ) > L / 2 - FW / 2 ? 2 : 1; let on = warmup; // at the seam a field shows up on both sides
				for ( let q = 0; q < nx * nz && ! on; q ++ ) { const x = X - ( q % nx ? Math.sign( X ) * L : 0 ), z = Z - ( q >= nx ? Math.sign( Z ) * L : 0 ), w = f.r + ( dim ? dim * ( cy - f.top ) / - f.top : 71 ); if ( x * x + Y * Y + z * z > w * w ) continue; P4[ 0 ] = cx + x; P4[ 1 ] = f.y; P4[ 2 ] = cz + z; P4[ 3 ] = f.r; on = seen(); if ( on && nx * nz === 1 ) { P4[ 1 ] = f.top + 1; P4[ 3 ] = FW / 2 + 1; on = ! lid(); } }
				if ( ! on ) continue; if ( a < 0 ) a = i; else if ( i - b > gap ) { gap = i - b; g0 = b; g1 = i; } b = i;
			}
			const p = rows[ j * 2 ], q = rows[ j * 2 + 1 ], o = j * FN; p.visible = a >= 0; q.visible = warmup || a >= 0 && gap > 1; if ( a < 0 ) continue;
			const cut = gap > 1, pe = cut ? g0 : b; p.geometry.drawRange.start = fields[ o + a ].from; p.geometry.drawRange.count = fields[ o + pe ].to - fields[ o + a ].from; if ( cut ) { q.geometry.drawRange.start = fields[ o + g1 ].from; q.geometry.drawRange.count = fields[ o + b ].to - fields[ o + g1 ].from; }
		}
	};

	const POSES = [ [ 6.3, - 3.6, - 1.2, .1, - .05 ], [ 8.4, - 21.7, 8.1, 5.07, - .10 ], [ 105, - 12.5, 88, - 1.02, - .02 ], [ 141, 1.6, 26, .72, .05 ], [ 9, - 10, - 3, .25, .72 ], [ 91, - 15.5, 107, - 1.57, - .2 ] ]; // fixed review cameras: x, y, z, yaw, pitch
	// ---- Scripted 60 s flight: waypoints pushed clear of the rock, then smoothed.
	const PN = 900, path = new Float32Array( PN * 3 ), wp = [ [ 0, - 7, - 2 ], [ 9, - 5, - 9 ], [ 24, - 17, - 12 ], [ 34, - 15, 6 ], [ 30, - 6, 19 ], [ 22, - 20, 4 ], [ 6, - 21, 14 ], [ 4, - 14, 34 ], [ 30, - 13, 46 ], [ 56, - 5, 56 ], [ 63, 2.2, 65 ], [ 69, 2.6, 72 ], [ 76, 2.2, 81 ], [ 83, - 4, 93 ], [ 93, - 12, 97 ], [ 104, - 12, 92 ], [ 105, - 10, 76 ], [ 111, - 8.5, 63 ], [ 126, - 7, 60 ], [ 138, - 8, 52 ], [ 141, - 5, 40 ], [ 142, 1.4, 30 ], [ 143, 2.4, 20 ], [ 144.5, 2.2, 8 ] ];
	{ const c = new THREE.CatmullRomCurve3( wp.map( p => new THREE.Vector3( ...p ) ), false, 'centripetal' ), v = new THREE.Vector3(); for ( let i = 0; i < PN; i ++ ) { c.getPointAt( i / ( PN - 1 ), v ); path.set( [ v.x, v.y, v.z ], i * 3 ); }
		for ( let it = 0; it < 260; it ++ ) { for ( let i = 1; i < PN - 1; i ++ ) { const o = i * 3, x = path[ o ], y = path[ o + 1 ], z = path[ o + 2 ]; if ( y > - 1 ) continue; const s = W.sample( x, y, z ); if ( s > - 2.1 ) { const e = .8; let a = W.sample( x - e, y, z ) - W.sample( x + e, y, z ), b = W.sample( x, y - e, z ) - W.sample( x, y + e, z ), g = W.sample( x, y, z - e ) - W.sample( x, y, z + e ); const l = hypot( a, b, g ) || 1; path[ o ] += a / l * .22; path[ o + 1 ] += b / l * .22; path[ o + 2 ] += g / l * .22; } } for ( let k = 0; k < 3; k ++ ) for ( let i = 3; i < PN * 3 - 3; i ++ ) path[ i ] = path[ i ] * .5 + ( path[ i - 3 ] + path[ i + 3 ] ) * .25; } }
	for ( let i = 0; i < PN; i ++ ) path[ i * 3 + 1 ] = Math.min( 1.9, path[ i * 3 + 1 ] );
	const eyes = POSES.map( p => p.slice( 0, 3 ) ); for ( let i = 0; i < PN; i += 6 ) eyes.push( [ path[ i * 3 ], path[ i * 3 + 1 ], path[ i * 3 + 2 ] ] );
	const inWay = ( x, y, z, r ) => eyes.some( p => { const X = W.wrapd( x - p[ 0 ] ), Y = y - p[ 1 ], Z = W.wrapd( z - p[ 2 ] ); return X * X + Y * Y + Z * Z < r * r; } );

	// ---- Placement
	await say( 'ウミユリとサンゴを育てています' );
	const R = rng( 2024 ), groups = [], data = [], vt = []; let count = 0;
	const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), up = new THREE.Vector3( 0, 1, 0 ), nv = new THREE.Vector3();
	const inst = ( list, x, y, z, s, quat, tint, o = {} ) => { vt.push( o.v ?? - 1 ); data.push( x, y, z, s, quat.x, quat.y, quat.z, quat.w, tint[ 0 ], tint[ 1 ], tint[ 2 ], R(), o.cx ?? x, o.cz ?? z, o.st ?? 1, o.ao ?? 1 ); list.push( count ++ ); };
	const group = ( kind, hi, lo, dist, radius, max = 0, more = [] ) => { const g = { kind, hi, lo, lv: [ [ hi, dist ], ...lo ? [ [ lo, 1e9 ] ] : [], ...more ].sort( ( a, b ) => a[ 1 ] - b[ 1 ] ), radius, max: max * max, ids: [] }; groups.push( g ); return g; };
	const V2 = ( f, d, r, a = [ 1, 2 ], far = 0 ) => a.map( s => far ? group( 'flora', f( true, s ), f( false, s, true ), d, r, 0, [ [ f( false, s ), far ] ] ) : group( 'flora', f( true, s ), f( false, s ), d, r ) );
	const flora = { staghorn: V2( M.staghorn, 15, 1, [ 1, 2 ], 30 ), vase: V2( M.vase, 15, 1 ), tubes: V2( M.tubes, 15, 1, [ 1, 2 ], 32 ), fan: V2( M.fan, 15, 1.4, [ 1, 2 ], 27 ), dome: V2( M.dome, 14, .8 ), plates: V2( M.plates, 15, 1, [ 1, 2, 5, 7 ], 30 ), frond: V2( M.frond, 14, 1 ), anemone: V2( M.anemone, 13, .8, [ 1, 2 ], 28 ) };
	const shells = [ group( 'shell', M.ammonite( true ), M.ammonite( false ), 9, .6 ), group( 'shell', M.bivalve( true, 1 ), M.bivalve( false, 1 ), 7, .6 ), group( 'shell', M.bivalve( true, 2 ), M.bivalve( false, 2 ), 7, .6 ), group( 'shell', M.belemnite( true ), M.belemnite( false ), 7, .6 ) ];
	const tints = [ [ 1.1, .9, .95 ], [ 1.3, .7, 1.0 ], [ .75, .6, 1.3 ], [ 1.4, .62, .72 ], [ 1.35, 1.0, .7 ], [ 1.2, .5, 1.1 ] ];
	const nearSpot = ( x, z ) => W.SPOTS.some( s => hypot( W.wrapd( x - s[ 0 ] ), W.wrapd( z - s[ 1 ] ) ) < s[ 2 ] * .62 );
	const orient = ( nx, ny, nz, align, yaw ) => { nv.set( nx * align, ny * align + ( 1 - align ), nz * align ).normalize(); qa.setFromUnitVectors( up, nv ); qb.setFromAxisAngle( up, yaw ); return qa.multiply( qb ); };
	const names = Object.keys( flora );
	// Dark patches where things touch the ground: strength and the height it belongs to.
	const contactMap = ( n, ox, oz, wrap ) => { const a = new Float32Array( n * n ), h = new Float32Array( n * n ), sc = G.CM / L; return { a, h, blot( x, y, z, r, k, tight ) { const u = x * sc - ox, v = z * sc - oz, q = r * sc; for ( let cj = Math.floor( ( v - q ) / 4 ); cj * 4 <= v + q; cj ++ ) for ( let ci = Math.floor( ( u - q ) / 4 ); ci * 4 <= u + q; ci ++ ) { const X = ( ci * 4 + 2 + ox ) / sc, Z = ( cj * 4 + 2 + oz ) / sc; if ( W.sample( X, y - 1.1, Z ) < 0 || W.sample( X, y + 1.1, Z ) > 0 ) continue; for ( let j = Math.max( cj * 4, Math.floor( v - q ) ); j < cj * 4 + 4 && j <= v + q; j ++ ) for ( let i = Math.max( ci * 4, Math.floor( u - q ) ); i < ci * 4 + 4 && i <= u + q; i ++ ) { let I = i, J = j; if ( wrap ) { I = ( i % n + n ) % n; J = ( j % n + n ) % n; } else if ( i < 0 || j < 0 || i >= n || j >= n ) continue; const w = k * smooth( q + .5, q * ( tight || .25 ), hypot( i + .5 - u, j + .5 - v ) ), o = J * n + I; if ( w > a[ o ] ) { a[ o ] = w; h[ o ] = y; } } } }, store( d, at, base ) { if ( base ) for ( let j = 0; j < n; j ++ ) for ( let i = 0; i < n; i ++ ) { const N = G.CM, q = ( ( j + oz ) % N + N ) % N * N + ( ( i + ox ) % N + N ) % N, o = j * n + i; if ( base.a[ q ] > a[ o ] ) { a[ o ] = base.a[ q ]; h[ o ] = base.h[ q ]; } } for ( let i = 0; i < a.length; i ++ ) { d[ ( at + i ) * 2 ] = half( a[ i ] ); d[ ( at + i ) * 2 + 1 ] = half( a[ i ] * h[ i ] ); } } }; };
	const weeds = Object.values( WEEDS ).map( f => [ 1, 2 ].map( s => group( 'weed', f( 1, s ), f( 0, s ), 9, 1, 34 ) ) ), WT = [ [ [ .9, 1.1, .8 ], [ 1.3, 1.0, .6 ], [ .7, 1.0, 1.2 ] ], [ [ 1, 1, 1 ], [ .8, 1.1, 1.0 ] ], [ [ 1, .8, 1.1 ], [ 1.2, .7, 1.6 ], [ .8, .8, .9 ] ] ];
	const SPAN = { staghorn: [ 1, .42 ], vase: [ .9, .40 ], tubes: [ 1, .30 ], fan: [ 1, .34 ], dome: [ .5, .50 ], plates: [ .8, .46 ], frond: [ 1, .26 ], anemone: [ .4, .32 ] }; // height and half width for scale 1
	const FOOT = { dome: .92, tubes: .60, vase: .35, staghorn: .45, plates: .35 }, t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), seated = ( x, y, z, nx, ny, nz, r, most = 2 ) => { nv.set( nx, ny, nz ); t1.set( Math.abs( ny ) > .9 ? 1 : 0, Math.abs( ny ) > .9 ? 0 : 1, 0 ).cross( nv ).normalize(); t2.crossVectors( nv, t1 ); let miss = 0; for ( let i = 0; i < 6; i ++ ) { const a = i * 1.0472, c = Math.cos( a ) * r, s = Math.sin( a ) * r, h = r * .34 + .05; if ( W.sample( x + t1.x * c + t2.x * s - nx * h, y + t1.y * c + t2.y * s - ny * h, z + t1.z * c + t2.z * s - nz * h ) < 0 ) miss ++; } return miss < most; };
	const soil = ( terr, at ) => { // shade where growth meets a wall, kept in the rock's own vertices: x, y, z, radius, strength
		const n = terr.pos.length / 3, H = 1 << 16, key = ( a, b, c ) => ( Math.imul( a, 73856093 ) ^ Math.imul( b, 19349663 ) ^ Math.imul( c, 83492791 ) ) & ( H - 1 ), head = new Int32Array( H ).fill( - 1 ), next = new Int32Array( n ), p = terr.pos, f = Math.floor;
		for ( let i = 0; i < n; i ++ ) { const q = key( f( p[ i * 3 ] ), f( p[ i * 3 + 1 ] ), f( p[ i * 3 + 2 ] ) ); next[ i ] = head[ q ]; head[ q ] = i; }
		for ( let s = 0; s < at.length; s += 5 ) { const x = at[ s ], y = at[ s + 1 ], z = at[ s + 2 ], r = at[ s + 3 ]; for ( let a = f( x - r ); a <= x + r; a ++ ) for ( let b = f( y - r ); b <= y + r; b ++ ) for ( let c = f( z - r ); c <= z + r; c ++ ) for ( let i = head[ key( a, b, c ) ]; i >= 0; i = next[ i ] ) { if ( f( p[ i * 3 ] ) !== a || f( p[ i * 3 + 1 ] ) !== b || f( p[ i * 3 + 2 ] ) !== c ) continue; const d = hypot( p[ i * 3 ] - x, p[ i * 3 + 1 ] - y, p[ i * 3 + 2 ] - z ); if ( d < r ) terr.ao[ i ] *= 1 - at[ s + 4 ] * smooth( r, r * .3, d ); } }
	};
	const brink = ( v, x, z, r ) => v >= 0 && ( x - r < W.BI * W.V || z - r < W.BK * W.V || x + r > ( W.BI + W.BN ) * W.V || z + r > ( W.BK + W.BN ) * W.V );
	const reef = ( terr, goal, tries, v, C, S ) => { const nVerts = terr.pos.length / 3, on = v < 0 ? {} : { v, cx: W.ISLE[ 0 ], cz: W.ISLE[ 1 ] }, stains = [], hard = new Map(), onWall = new Map(), cellOf = ( x, z ) => Math.floor( x / 2.5 ) * 4096 + Math.floor( z / 2.5 );
	const crowded = ( x, y, z, r ) => { for ( let a = - 1; a < 2; a ++ ) for ( let b = - 1; b < 2; b ++ ) for ( const o of hard.get( cellOf( x + a * 2.5, z + b * 2.5 ) ) || [] ) if ( hypot( x - o[ 0 ], y - o[ 1 ], z - o[ 2 ] ) < ( r + o[ 3 ] ) * .72 ) return true; const c = cellOf( x, z ); hard.has( c ) || hard.set( c, [] ); hard.get( c ).push( [ x, y, z, r ] ); return false; }; // stony corals do not grow through each other
	for ( let t = 0, placed = 0; t < tries && placed < goal; t ++ ) {
		const i = R.int( nVerts ), x = terr.pos[ i * 3 ], y = terr.pos[ i * 3 + 1 ], z = terr.pos[ i * 3 + 2 ], nx = terr.nor[ i * 3 ], ny = terr.nor[ i * 3 + 1 ], nz = terr.nor[ i * 3 + 2 ], ao = terr.ao[ i ];
		if ( ny < - .25 || y > - 2.5 || nearSpot( x, z ) || hypot( W.wrapd( x - W.VOLC[ 0 ] ), W.wrapd( z - W.VOLC[ 1 ] ) ) < 12.5 + R() * 5 ) continue;
		const cl = pnoise( x * 18 / L, 4.4, z * 18 / L, 18 ) + .5 * pnoise( x * 41 / L, 8.1, z * 41 / L, 41 ), rock = ny < .8 || y > - 20;
		if ( cl < ( rock ? - .30 : .12 ) + R.range( - .1, .15 ) ) continue;
		const kindN = pnoise( x * 13 / L, 1.7 + y * .06, z * 13 / L, 13 ) * 1.4 + .5 + R.range( - .24, .24 ), k = ny < .35 ? [ 'fan', 'plates', 'tubes', 'anemone', 'fan', 'dome', 'staghorn' ][ R.int( 7 ) ] : names[ Math.max( 0, Math.min( 7, Math.floor( kindN * 8 ) ) ) ];
		const g = flora[ k ][ R.int( flora[ k ].length ) ], big = R() ** 2.4 * ( cl > .25 ? 1.5 : 1 ); let s = { staghorn: .5 + big * 1.3, vase: .4 + big * 1.5, tubes: .5 + big * 1.4, fan: .55 + big * 1.2, dome: .4 + big * 1.9, plates: .5 + big * 1.4, frond: .6 + big * 1.6, anemone: .3 + big * .6 }[ k ];
		if ( inWay( x, y + s * .3, z, s * .75 + .7 ) ) continue;
		const quat = orient( nx, ny, nz, ny < .4 ? ( k === 'plates' || k === 'vase' ? .4 : k === 'staghorn' ? .94 : .75 ) : k === 'dome' ? .8 : .35, R() * 6.28 ), [ ht, wd ] = SPAN[ k ]; if ( FOOT[ k ] ) { let fit = false; for ( let q = 0; q < 4 && ! ( fit = seated( x, y, z, nx, ny, nz, s * wd * FOOT[ k ] ) ); q ++ ) s *= .74; if ( ! fit ) continue; } if ( brink( v, x, z, s * wd * 1.5 + .1 ) ) continue; // no overhanging edges: smaller until the rock carries it
		const T = tints[ R.int( tints.length ) ], b = R.range( .8, 1.2 ); if ( FOOT[ k ] && crowded( x, y, z, s * wd ) ) { placed ++; continue; }
		if ( ny < .4 && k !== 'fan' && k !== 'anemone' && k !== 'frond' ) { const l = onWall.get( cellOf( x, z ) ) || []; if ( l.some( o => hypot( x - o[ 0 ], y - o[ 1 ], z - o[ 2 ] ) < ( s * wd + o[ 3 ] ) * 1.15 ) ) { R(); placed ++; continue; } l.push( [ x, y, z, s * wd ] ); onWall.set( cellOf( x, z ), l ); if ( FOOT[ k ] ) for ( let q = 0; q < 5 && ! seated( x, y, z, nx, ny, nz, s * wd * FOOT[ k ] * 1.15, 1 ); q ++ ) s *= .82; } // the number of random draws stays as it was, and with it the rest of the reef
		const dip = .03 + ( k === 'staghorn' ? ny < .4 ? .035 : .10 : .05 ) * s; inst( g.ids, x - nx * dip, y - ny * dip, z - nz * dip, s, quat, [ T[ 0 ] * b, T[ 1 ] * b, T[ 2 ] * b ], { ao: .35 + .65 * ao, ...on } ); placed ++; if ( ny > .3 ) C.blot( x, y, z, s * wd * ( k === 'fan' ? .9 : k === 'dome' ? 1.35 : 1.5 ), k === 'fan' || k === 'frond' ? .55 : .95, k === 'dome' ? .62 : .25 ); if ( ny < .8 ) stains.push( x, y, z, k === 'fan' ? .38 : s * wd * ( k === 'dome' ? 1.35 : 1.15 ) + .24, k === 'fan' || k === 'frond' ? .5 : .82 ); S.put( x, y + s * ht * .55 + .30, z, s * wd * .75 );
	}
	for ( let t = 0, placed = 0; t < tries / 9 && placed < goal / 9; t ++ ) { const i = R.int( nVerts ), y = terr.pos[ i * 3 + 1 ], ny = terr.nor[ i * 3 + 1 ]; if ( ny < .85 || y > - 21 || hypot( W.wrapd( terr.pos[ i * 3 ] - W.VOLC[ 0 ] ), W.wrapd( terr.pos[ i * 3 + 2 ] - W.VOLC[ 1 ] ) ) < 15 ) continue; const x = terr.pos[ i * 3 ] + R.range( - .3, .3 ), z = terr.pos[ i * 3 + 2 ] + R.range( - .3, .3 ), k = [ 0, 0, 1, 1, 1, 2, 2, 3 ][ R.int( 8 ) ], s = [ R.range( .22, .7 ), R.range( .14, .32 ), R.range( .16, .32 ), R.range( .15, .32 ) ][ k ]; if ( pnoise( x * 24 / L, 3, z * 24 / L, 24 ) < - .05 && ! nearSpot( x, z ) || brink( v, x, z, .8 ) ) continue; const c = R.range( .8, 1.2 ); inst( shells[ k ].ids, x, floorY( x, z ) - .10 * s, z, s, orient( terr.nor[ i * 3 ] + R.range( - .3, .3 ), ny, terr.nor[ i * 3 + 2 ] + R.range( - .3, .3 ), 1, R() * 6.28 ), [ c, c * R.range( .85, 1.05 ), c * R.range( .8, 1.1 ) ], { ao: .5 + .5 * terr.ao[ i ], ...on } ); C.blot( x, y, z, s * .85, .95 ); placed ++; }
	// Algal turf: meadows on sand and ledges, thinning out into the dark.
	for ( let t = 0, placed = 0; t < tries * .6 && placed < goal * 1.15; t ++ ) { const i = R.int( nVerts ), ny = terr.nor[ i * 3 + 1 ], x = terr.pos[ i * 3 ] + R.range( - .2, .2 ) * ny, y = terr.pos[ i * 3 + 1 ], z = terr.pos[ i * 3 + 2 ] + R.range( - .2, .2 ) * ny; if ( ny < .45 || y > - .7 || brink( v, x, z, 1 ) || nearSpot( x, z ) || hypot( W.wrapd( x - W.VOLC[ 0 ] ), W.wrapd( z - W.VOLC[ 1 ] ) ) < 14 ) continue;
		const m = pnoise( x * 11 / L, 6.6, z * 11 / L, 11 ) + .6 * pnoise( x * 29 / L, 2.4, z * 29 / L, 29 ); if ( m < - .02 + R.range( - .12, .12 ) - ( y > - 9 ? .22 : 0 ) ) continue; const k = pnoise( x * 21 / L, 12.2, z * 21 / L, 21 ) + R.range( - .2, .2 ), w = k > .12 ? 2 : k < - .16 ? 1 : 0, s = R.range( .65, 1.25 ) * ( 1 + Math.max( 0, m ) * .5 ), c = WT[ w ][ R.int( WT[ w ].length ) ], b = R.range( .8, 1.2 ); if ( inWay( x, y, z, .9 ) ) continue;
		inst( weeds[ w ][ R.int( 2 ) ].ids, x, y - .03, z, s, orient( terr.nor[ i * 3 ], ny, terr.nor[ i * 3 + 2 ], .92, R() * 6.28 ), [ c[ 0 ] * b, c[ 1 ] * b, c[ 2 ] * b ], { ao: .45 + .55 * terr.ao[ i ], ...on } ); placed ++; C.blot( x, y, z, s * .62, .42 ); }
	soil( terr, stains ); };
	function floorY( x, z ) { let y = - 14; while ( W.sample( x, y, z ) < 0 && y > - 32 ) y -= .25; let a = y, b = y + .25; for ( let i = 0; i < 7; i ++ ) { const m = ( a + b ) / 2; W.sample( x, m, z ) > 0 ? a = m : b = m; } return a; }
	const cmap = contactMap( G.CM, 0, 0, true ); reef( terr, 12000, 230000, - 1, cmap, sh );
	// Skeletons
	W.SPOTS.forEach( ( [ x, z ], i ) => { const m = i % 2 ? M.plesiosaur() : M.ichthyosaur(), s = [ 1.25, 1.2, .95, 1.3 ][ i ], g = group( 'bone', m, null, 1e9, 9 ); const e = 2.2, h = floorY( x, z ), sx = ( floorY( x + e, z ) - floorY( x - e, z ) ) / ( 2 * e ), sz = ( floorY( x, z + e ) - floorY( x, z - e ) ) / ( 2 * e ), l = hypot( sx, 1, sz ); inst( g.ids, x, h - .36 * s, z, s, orient( - sx / l, 1 / l, - sz / l, 1, [ .5, 2.2, 4.1, 5.4 ][ i ] ), [ 1, 1, 1 ] ); for ( let t = 0; t < m.p.length; t += 9 ) if ( m.p[ t + 1 ] < .62 && m.p[ t + 1 ] > .27 ) { nv.set( m.p[ t ], m.p[ t + 1 ], m.p[ t + 2 ] ).multiplyScalar( s ).applyQuaternion( qa ); cmap.blot( x + nv.x, h, z + nv.z, .16 * s, .85 ); if ( m.p[ t + 1 ] > .46 ) sh.put( x + nv.x + W.SUN[ 0 ] / W.SUN[ 1 ] * .3, h - .36 * s + nv.y + .3, z + nv.z + W.SUN[ 2 ] / W.SUN[ 1 ] * .3, .05 ); } } );
	// Driftwood with crinoids hanging below
	const crin = [ 1, 2, 3 ].map( s => group( 'crinoid', M.crinoid( true, s ), M.crinoid( false, s ), 11, 1 ) ), specks = [], spines = [];
	const inHang = ( x, y0, y1, z ) => { for ( let i = 0; i < PN; i ++ ) { const o = i * 3, X = W.wrapd( x - path[ o ] ), Z = W.wrapd( z - path[ o + 2 ] ); if ( path[ o + 1 ] > y0 - .6 && path[ o + 1 ] < y1 + .6 && X * X + Z * Z < 1.7 ) return true; } return false; }; // the scripted flight does not brush through the stems
	const under = ( m, x, z, y0 ) => { let y = 1e9; const p = m.p, I = m.i; for ( let k = 0; k < I.length; k += 3 ) { const a = I[ k ] * 3, b = I[ k + 1 ] * 3, c = I[ k + 2 ] * 3, ex = p[ b ] - p[ a ], ez = p[ b + 2 ] - p[ a + 2 ], fx = p[ c ] - p[ a ], fz = p[ c + 2 ] - p[ a + 2 ], D = ex * fz - ez * fx; if ( ! D ) continue; const qx = x - p[ a ], qz = z - p[ a + 2 ], u = ( qx * fz - qz * fx ) / D, v = ( ex * qz - ez * qx ) / D; if ( u >= 0 && v >= 0 && u + v <= 1 ) y = Math.min( y, p[ a + 1 ] + u * ( p[ b + 1 ] - p[ a + 1 ] ) + v * ( p[ c + 1 ] - p[ a + 1 ] ) ); } return y < 1e8 ? y : y0; }; // where the wood ends straight above
	for ( const g of W.LOGS ) {
		const m = M.log( g ), gr = group( 'wood', m, null, 1e9, g.len * .6 ); spines.push( m.spine ); qb.setFromAxisAngle( up, g.yaw ); inst( gr.ids, g.x, g.y, g.z, 1, qb, [ 1, 1, 1 ], { cx: g.x, cz: g.z } );
		const c = Math.cos( g.yaw ), s = Math.sin( g.yaw ), n = Math.round( g.len * 9 );
		for ( let i = 0; i < n; i ++ ) { const t = R.range( .03, .97 ), p = m.path( t ), off = R.range( - 1, 1 ) * m.rad( t ) * .52, lx = p[ 0 ], lz = p[ 2 ] + off, x = g.x + lx * c + lz * s, z = g.z - lx * s + lz * c, y = g.y + under( m, lx, lz, p[ 1 ] - Math.sqrt( Math.max( 0, m.rad( t ) ** 2 - off * off ) ) ), sc = R.range( 1.5, 3.1 ), len = R() ** 1.5 * 5.2 + 2; let st = len / sc; const fy = y - sc * st; if ( W.sample( x, fy + .3, z ) > - .6 ) st = Math.max( .8, st * .5 );
			qb.setFromAxisAngle( up, R() * 6.28 ); const b = R.range( .8, 1.25 ), pick = R.int( 3 ), tint = [ b * R.range( .8, 1.2 ), b, b * R.range( .7, 1.1 ) ]; if ( inHang( x, y - sc * st * 1.1, y, z ) ) continue; inst( crin[ pick ].ids, x, y, z, sc, qb, tint, { cx: g.x, cz: g.z, st: Math.min( st, 3.2 ) } );
			for ( let k = 0; k < 7; k ++ ) specks.push( x + R.range( - .7, .7 ), y - R() * sc * st * 1.15, z + R.range( - .7, .7 ), 0 ); }
		for ( let i = 0; i < 90; i ++ ) { const p = m.path( i / 89 ), r = m.rad( i / 89 ); sh.put( g.x + p[ 0 ] * c + p[ 2 ] * s, g.y + p[ 1 ], g.z - p[ 0 ] * s + p[ 2 ] * c, r ); }
	}
	for ( let i = 0; i < sh.h.length; i ++ ) G.shadowTex.image.data[ i ] = half( sh.h[ i ] ); G.shadowTex.needsUpdate = true; cmap.store( G.contactTex.image.data, 0 ); G.contactTex.needsUpdate = true;
	// Each island: reef on its flanks, plants on its land. [ kind, how many, spacing, lowest, highest ground, steepest slope, scale from, to ]
	await say( '島に木を植えています' );
	const TREES = { araucaria: [ 1.9, 1.3, 9.5, .9, .75, 1.15 ], ginkgo: [ 1.9, 1.2, 7.5, .8, .8, 1.15 ], cheirolepid: [ 1.6, .85, 2.9, .8, .7, 1.15 ], treefern: [ 1.15, 1.4, 8.6, 1.0, .75, 1.15 ], cycad: [ .95, 1.05, 9.5, 1.3, .7, 1.2 ], williamsonia: [ .9, .95, 6, .9, .75, 1.2 ], fern: [ .34, 1.0, 10, 1.5, .6, 1.25 ], umbrella: [ .36, 1.1, 9.5, 1.3, .7, 1.3 ], horsetail: [ .42, .42, 1.7, .5, .7, 1.25 ], moss: [ .2, .75, 10, 1.05, .7, 1.7 ] };
	const MIX = [ [ 9, 3, 5, 9, 14, 10, 760, 260, 30, 900 ], [ 3, 0, 15, 0, 10, 11, 420, 90, 34, 500 ], [ 10, 3, 3, 5, 9, 9, 560, 180, 18, 700 ], [ 3, 6, 5, 12, 8, 6, 560, 240, 26, 650 ], [ 5, 1, 5, 3, 20, 5, 330, 160, 0, 500 ], [ 12, 3, 6, 12, 15, 9, 950, 330, 26, 1100 ], [ 1, 0, 17, 0, 6, 9, 330, 60, 36, 400 ] ];
	const LEAST = { fern: .5, umbrella: 0, horsetail: 0, moss: 0 }, MIDDLE = { araucaria: 32, ginkgo: 26, cheirolepid: 24, treefern: 22, fern: 7.5, horsetail: 10 }, FAIR = { moss: 26, umbrella: 20 }, farMat = G.instMaterial( null, 0, 'landfar' ), kinds = Object.keys( PLANTS ), plant = kinds.map( k => [ 1, 2 ].map( v => ( { g: group( kinds.indexOf( k ) < 6 ? 'land' : k === 'moss' ? 'turf' : 'cover', PLANTS[ k ]( 2, v ), PLANTS[ k ]( LEAST[ k ] ?? 1, v ), { araucaria: 11, ginkgo: 10, cheirolepid: 9, treefern: 7, cycad: 18, williamsonia: 16, fern: 3.6, umbrella: 9, horsetail: 4, moss: 5 }[ k ], { araucaria: 8, ginkgo: 5, cheirolepid: 4, treefern: 4 }[ k ] ?? 2.3, kinds.indexOf( k ) < 6 ? 0 : 44, [ ...MIDDLE[ k ] ? [ [ PLANTS[ k ]( 1.5, v ), MIDDLE[ k ] ] ] : [], ...k in LEAST ? [ [ PLANTS[ k ]( 1, v ), FAIR[ k ] ?? 15 ] ] : [] ] ), far: kinds.indexOf( k ) < 6 ? thin( k, PLANTS[ k ]( 0, v ) ) : null } ) ) ), tq = new THREE.Quaternion(), tv = new THREE.Vector3();
	const hut = { x: 0, y: 0, z: 0, yaw: 0 }; { W.use( 0 ); const a = .42; let q = 16; while ( W.ground( W.ISLE[ 0 ] + Math.cos( a ) * q, W.ISLE[ 1 ] + Math.sin( a ) * q ) < .85 ) q -= .1; hut.x = W.ISLE[ 0 ] + Math.cos( a ) * q; hut.z = W.ISLE[ 1 ] + Math.sin( a ) * q; hut.y = W.ground( hut.x, hut.z ); hut.yaw = Math.PI / 2 - a - .5; const c = Math.cos( hut.yaw ), s = Math.sin( hut.yaw ); hut.at = ( x, z ) => [ hut.x + x * c + z * s, hut.z - x * s + z * c ]; hut.lift = [ [ .62, - .28, .30 ], [ - .78, - .30, .16 ], [ - 1.29, - .14, .04 ] ].map( ( [ x, z, r ] ) => Math.min( ...[ [ - r, - r ], [ r, - r ], [ - r, r ], [ r, r ], [ 0, 0 ] ].map( ( [ i, j ] ) => W.ground( ...hut.at( x + i, z + j ) ) ) ) - hut.y - .012 ); } // where hombre stands, looking out to sea
	const stand = { x: 0, y: 0, z: 0, yaw: 0 }, home = [ 0, 0, 0, 0, 0 ], aside = ( x, z, p ) => { const a = p.x - home[ 0 ], b = p.z - home[ 2 ], t = Math.max( 0, Math.min( 1, ( ( x - home[ 0 ] ) * a + ( z - home[ 2 ] ) * b ) / ( a * a + b * b ) ) ); return hypot( x - home[ 0 ] - a * t, z - home[ 2 ] - b * t ); }; { // mujer: a few steps along the beach, where the sand is most level under her stall
		W.use( 0 ); let best = 1e9; const a0 = Math.atan2( hut.z - W.ISLE[ 1 ], hut.x - W.ISLE[ 0 ] ); for ( const d of [ - 1, 1 ] ) for ( let o = .27; o < .78; o += .03 ) { const a = a0 + d * o; let q = 18; while ( q > 6 && W.ground( W.ISLE[ 0 ] + Math.cos( a ) * q, W.ISLE[ 1 ] + Math.sin( a ) * q ) < .95 ) q -= .1; const x = W.ISLE[ 0 ] + Math.cos( a ) * q, z = W.ISLE[ 1 ] + Math.sin( a ) * q, far = hypot( x - hut.x, z - hut.z ), yaw = Math.PI / 2 - a + d * .35, c = Math.cos( yaw ), s = Math.sin( yaw ); if ( far < 3.9 || far > 8.5 ) continue;
			const at = ( u, v ) => [ x + u * c + v * s, z - u * s + v * c ], y = W.ground( x, z ), h = [ ...STALL, [ 1.5, .2, 0 ], [ .5, - .3, 0 ], [ 0, 1.6, 0 ] ].map( p => W.ground( ...at( p[ 0 ], p[ 1 ] ) ) - y ), bad = Math.max( ...h ) - Math.min( ...h ) + ( Math.min( ...h ) + y < .35 ? 2 : 0 ) + far * .07; if ( bad < best ) { best = bad; Object.assign( stand, { x, y, z, yaw, at, lift: STALL.map( ( p, i ) => h[ i ] - ( i ? .02 : .01 ) ) } ); } }
		// You begin on the sand before the two of them, and nothing tall grows in between.
		const mx = ( hut.x + stand.x ) / 2, mz = ( hut.z + stand.z ) / 2, ox = mx - W.ISLE[ 0 ], oz = mz - W.ISLE[ 1 ], l = hypot( ox, oz ); let r = 5.2; while ( r > 1.5 && W.ground( mx + ox / l * r, mz + oz / l * r ) < .12 ) r -= .1; const x = mx + ox / l * r, z = mz + oz / l * r; home.splice( 0, 5, x, W.ground( x, z ) + 1.55, z, Math.atan2( x - mx, z - mz ), .03 ); }
	for ( let v = 0; v < W.ISLES; v ++ ) {
		W.use( v ); const S = W.isleShadow( sh.h, v ), C = contactMap( G.CN, W.BI * W.V * G.CM / L, W.BK * W.V * G.CM / L, false ), far = { p: [], n: [], c: [], i: [] }, trunks = v ? [] : [ [ hut.x, hut.z, 2.3 ] ];
		reef( isles[ v ], 2700, 60000, v, C, S );
		if ( MIX[ v ] ) kinds.forEach( ( k, ki ) => { const [ sep, lo, hi, slope, s0, s1 ] = TREES[ k ], big = ki < 6; for ( let t = 0, c = 0; t < 14000 && c < MIX[ v ][ ki ]; t ++ ) {
			const a = R() * 6.283, d = Math.sqrt( R() ) * 23, x = W.ISLE[ 0 ] + Math.cos( a ) * d, z = W.ISLE[ 1 ] + Math.sin( a ) * d, y = W.ground( x, z ); if ( y < lo || y > hi || W.sample( x, y - .5, z ) < .05 ) continue;
			if ( ! big && pnoise( x * 40 / L, 3.1 + ki, z * 40 / L, 40 ) < ( k === 'horsetail' ? .06 : k === 'umbrella' ? - .02 : - .34 ) ) continue; if ( v === 0 && hypot( x - W.ISLE[ 0 ], z - W.ISLE[ 1 ] ) < 3 ) continue;
			const gx = ( W.ground( x + .4, z ) - W.ground( x - .4, z ) ) / .8, gz = ( W.ground( x, z + .4 ) - W.ground( x, z - .4 ) ) / .8; if ( hypot( gx, gz ) > slope || trunks.some( q => hypot( q[ 0 ] - x, q[ 1 ] - z ) < ( big ? ( sep + q[ 2 ] ) * .5 : q[ 2 ] > 2 ? 1.5 : k === 'moss' ? .1 : .25 ) ) ) continue; if ( big ) trunks.push( [ x, z, sep ] ); const clear = v === 0 && ( hypot( x - stand.x, z - stand.z ) < ( big ? 2.7 : 1.7 ) || ( k === 'horsetail' || big ) && Math.min( aside( x, z, hut ), aside( x, z, stand ) ) < 1.1 );
			const s = R.range( s0, s1 ), m = plant[ ki ][ R.int( 2 ) ], b = R.range( .82, 1.18 ), tint = [ b * R.range( .9, 1.15 ), b, b * R.range( .85, 1.1 ) ]; qa.setFromUnitVectors( up, nv.set( - gx * ( big ? .10 : 0 ) + R.range( - .05, .05 ), 1, - gz * ( big ? .10 : 0 ) + R.range( - .05, .05 ) ).normalize() ); tq.copy( qa ).multiply( qb.setFromAxisAngle( up, R() * 6.283 ) ); if ( clear ) { c ++; continue; } inst( m.g.ids, x, y - .04, z, s, tq, tint, { cx: W.ISLE[ 0 ], cz: W.ISLE[ 1 ], v } ); c ++;
			if ( k !== 'moss' ) C.blot( x, y, z, big ? .75 * s : .5 * s, big ? .8 : .6 ); if ( ! big ) continue;
			const f = m.far, o = far.p.length / 3; for ( let i = 0; i < f.p.length; i += 3 ) { tv.set( f.p[ i ], f.p[ i + 1 ], f.p[ i + 2 ] ).multiplyScalar( s ).applyQuaternion( tq ); far.p.push( tv.x + x, tv.y + y - .04, tv.z + z ); tv.set( f.n[ i ], f.n[ i + 1 ], f.n[ i + 2 ] ).applyQuaternion( tq ); far.n.push( tv.x, tv.y, tv.z ); const j = i / 3 * 4; far.c.push( f.c[ j ] * tint[ 0 ], f.c[ j + 1 ] * tint[ 1 ], f.c[ j + 2 ] * tint[ 2 ], 0 ); } for ( const i of f.i ) far.i.push( i + o );
			const w = m.g.lo, st = Math.max( 1, Math.floor( w.p.length / 3 / 260 ) ) * 3; for ( let i = 0; i < w.p.length; i += st ) { tv.set( w.p[ i ], w.p[ i + 1 ], w.p[ i + 2 ] ).multiplyScalar( s ).applyQuaternion( tq ); if ( tv.y > .3 ) S.put( tv.x + x, tv.y + y, tv.z + z, .15 ); }
		} } );
		if ( v === 0 ) { C.blot( hut.x, hut.y, hut.z, .75, .9 ); [ [ .62, - .28, .52 ], [ - .78, - .30, .36 ], [ - 1.29, - .14, .17 ] ].forEach( ( [ x, z, r ], i ) => C.blot( hut.at( x, z )[ 0 ], hut.y + hut.lift[ i ], hut.at( x, z )[ 1 ], r, 1, .5 ) ); for ( let i = 0; i < 9; i ++ ) S.put( hut.x, hut.y + .3 + i * .17, hut.z, i > 7 ? .3 : .2 );
			C.blot( stand.x, stand.y, stand.z, .52, .6 ); STALL.forEach( ( p, i ) => C.blot( stand.at( p[ 0 ], p[ 1 ] )[ 0 ], stand.y + stand.lift[ i ], stand.at( p[ 0 ], p[ 1 ] )[ 1 ], i ? .15 : .50, i ? .8 : .45, .5 ) ); for ( let i = 0; i < 9; i ++ ) S.put( stand.x, stand.y + .2 + i * .18, stand.z, i < 5 ? .26 : .17 ); for ( let i = 0; i < 6; i ++ ) for ( let k = 0; k < 4; k ++ ) { const [ x, z ] = stand.at( .55 + i * .17, - .30 + k * .18 ); S.put( x, stand.y + stand.lift[ 0 ] + 1.9 - k * .07, z, .12 ); } }
		for ( let i = 0; i < S.h.length; i ++ ) G.shadowIsle.image.data[ v * W.SN * W.SN + i ] = half( S.h[ i ] ); C.store( G.contactIsle.image.data, v * G.CN * G.CN, cmap );
		const g = new THREE.InstancedBufferGeometry(); g.setAttribute( 'position', BA( new Float32Array( far.p ), 3 ) ); g.setAttribute( 'normal', BA( new Float32Array( far.n ), 3 ) ); g.setAttribute( 'col', BA( new Float32Array( far.c ), 4 ) ); g.setAttribute( 'ioff', land[ v ].far.off ); g.setIndex( far.i ); g.instanceCount = 1; land[ v ].plants = { g, mesh: add( g, farMat, - 4.5 ) }; { const e = land[ v ].far.g, p = e.attributes.position.array, q = []; for ( const i of e.index.array ) q.push( p[ i * 3 ], p[ i * 3 + 1 ], p[ i * 3 + 2 ] ); land[ v ].top = ball( q, far.p ); }
	}
	W.use( - 1 ); G.shadowIsle.needsUpdate = G.contactIsle.needsUpdate = true;

	const D = new Float32Array( data ), VT = Int8Array.from( vt ), sbuf = new THREE.StorageBufferAttribute( D, 4 ), mats = {}, draws = [];
	// What grows is kept by squares of 12 m, so that a whole square out of sight is passed over at once: SQ x SQ of them for the sea, which repeats, then SI x SI around the middle of each island.
	const CELL = 12, SQ = L / CELL, SI = 8, CN = SQ * SQ + W.ISLES * SI * SI, box = new Float32Array( CN * 6 ).map( ( _, i ) => i % 6 < 3 ? 1e9 : - 1e9 ), mid = new Float32Array( CN * 3 ), wide = new Float32Array( CN ), near = new Int32Array( CN ), away = new Float64Array( CN );
	const squareOf = i => { const o = i * 16, v = VT[ i ], f = Math.floor; if ( v < 0 ) return f( ( D[ o + 13 ] / L - f( D[ o + 13 ] / L ) ) * SQ ) % SQ * SQ + f( ( D[ o + 12 ] / L - f( D[ o + 12 ] / L ) ) * SQ ) % SQ; const c = k => Math.max( 0, Math.min( SI - 1, f( ( D[ o + k * 2 ] - D[ o + 12 + k ] ) / CELL + SI / 2 ) ) ); return SQ * SQ + ( v * SI + c( 1 ) ) * SI + c( 0 ); };
	const settle = g => { const n = g.ids.length, at = Uint16Array.from( g.ids, squareOf ), ord = Uint32Array.from( { length: n }, ( _, i ) => i ).sort( ( a, b ) => at[ a ] - at[ b ] || a - b ), from = new Uint32Array( CN + 1 ), hang = g.kind === 'crinoid'; for ( let i = 0; i < n; i ++ ) { from[ at[ i ] + 1 ] ++; const o = g.ids[ i ] * 16, s = D[ o + 3 ], len = s * D[ o + 14 ], r = hang ? len * .62 + .4 : s * g.radius, sea = VT[ g.ids[ i ] ] < 0, c = [ sea ? D[ o ] - Math.floor( D[ o + 12 ] / L ) * L : D[ o ], D[ o + 1 ] - ( hang ? len * .5 : - s * .4 * ( g.radius < 2 ? 1 : 0 ) ), sea ? D[ o + 2 ] - Math.floor( D[ o + 13 ] / L ) * L : D[ o + 2 ] ], b = at[ i ] * 6; for ( let k = 0; k < 3; k ++ ) { box[ b + k ] = Math.min( box[ b + k ], c[ k ] - r ); box[ b + 3 + k ] = Math.max( box[ b + 3 + k ], c[ k ] + r ); } } for ( let c = 0; c < CN; c ++ ) from[ c + 1 ] += from[ c ]; g.ids = g.ids.map( ( _, i ) => g.ids[ ord[ i ] ] ); return from; };
	for ( const g of groups ) {
		const n = g.ids.length; if ( ! n ) continue; g.ids = new Uint32Array( g.ids ); const from = settle( g ); mats[ g.kind ] ??= G.instMaterial( sbuf, count, g.kind );
		const mk = ( m, order ) => { const e = new THREE.InstancedBufferGeometry(); e.setAttribute( 'position', BA( m.p, 3 ) ); e.setAttribute( 'normal', BA( m.n, 3 ) ); e.setAttribute( 'col', BA( m.c, 4 ) ); e.setAttribute( 'aux', BA( m.a, 4 ) ); e.setIndex( BA( m.i, 1 ) ); const ia = new THREE.InstancedBufferAttribute( new Uint32Array( n ), 1 ); ia.setUsage( THREE.DynamicDrawUsage ); e.setAttribute( 'iid', ia ); e.instanceCount = 0; return { ia, I: ia.array, e, mesh: add( e, mats[ g.kind ], order ), n: 0 }; };
		draws.push( { ids: g.ids, from, far: g.max ? Math.sqrt( g.max ) : 200, r: g.radius, hang: g.kind === 'crinoid' ? 1 : 0, max: g.max || ( g.kind === 'land' ? 10500 : 0 ), lv: g.lv.map( ( [ m, to ], i ) => ( { ...mk( m, i - 9 ), d2: to * to } ) ) } );
	}

	for ( let c = 0; c < CN; c ++ ) { let s = 0; for ( let k = 0; k < 3; k ++ ) { mid[ c * 3 + k ] = ( box[ c * 6 + k ] + box[ c * 6 + 3 + k ] ) / 2; s += ( box[ c * 6 + 3 + k ] - box[ c * 6 + k ] ) ** 2; } wide[ c ] = box[ c * 6 ] > box[ c * 6 + 3 ] ? - 1 : Math.sqrt( s ) / 2; }

	await say( '大陸をつくっています' ); const cont = createLand( { add, cam } ), torrents = createFalls( { add, cam } ), weather = createWeather( { cam } ); await say( '恐竜を放しています' ); const tracks = createTracks( { cam } ), herds = createHerds( { add, cam, land: cont, tracks } );

	// ---- Fish
	await say( '魚を放しています' );
	const fish = [], sp = M.SPECIES, F = rng( 31 ); let nf = 0;
	const open = ( y0, y1, r ) => { for ( let t = 0; t < 900; t ++ ) { const x = F() * L, z = F() * L, y = F.range( y0, y1 ); if ( W.blocked( x, y, z ) < - r ) return [ x, y, z ]; } return [ 0, y1, 0 ]; };
	const fp = [], fd = [], fm = [], fs = [];
	sp.forEach( ( s, k ) => { s.base = nf; for ( let c = 0; c < s.schools; c ++ ) { const o = open( s.y[ 0 ], s.y[ 1 ], s.size[ 1 ] > 4 ? 5 : 2.2 ), a = F() * 6.28, st = nf, rad = Math.cbrt( s.n ) * s.size[ 1 ] * .9; for ( let i = 0; i < s.n; i ++ ) { const size = F.range( ...s.size ); fp.push( o[ 0 ] + F.range( - 1, 1 ) * rad, Math.min( - 1.2, o[ 1 ] + F.range( - .5, .5 ) * rad ), o[ 2 ] + F.range( - 1, 1 ) * rad, 0 ); fd.push( Math.cos( a ), 0, Math.sin( a ), F() * 6.28 ); fm.push( st, s.n, k, size ); nf ++; } } s.count = nf - s.base; } );
	const sim = { pos: instancedArray( new Float32Array( fp ), 'vec4' ), dir: instancedArray( new Float32Array( fd ), 'vec4' ), aux: instancedArray( new Float32Array( nf * 4 ), 'vec4' ), meta: instancedArray( new Float32Array( fm ), 'vec4' ) };
	const uDt = uniform( .016 ), sprm = uniformArray( sp.map( s => new THREE.Vector4( s.speed, s.y[ 0 ], s.y[ 1 ], s.size[ 1 ] ) ), 'vec4' );
	const step = Fn( () => {
		const P = sim.pos.element( instanceIndex ), Dn = sim.dir.element( instanceIndex ), A = sim.aux.element( instanceIndex ), Me = sim.meta.element( instanceIndex ).toVar(), p = P.xyz.toVar(), d = Dn.xyz.toVar(), S = sprm.element( uint( Me.z ) ).toVar(), s0 = uint( Me.x ).toVar(), n = uint( Me.y ).toVar(), sz = Me.w.toVar();
		const coh = vec3( 0 ).toVar(), ali = vec3( 0 ).toVar(), sep = vec3( 0 ).toVar(), w = float( 0 ).toVar(), sr = sz.mul( 1.35 ).add( .05 ).toVar();
		Loop( { start: uint( 0 ), end: n, type: 'uint', condition: '<' }, ( { i } ) => {
			const j = s0.add( i ); If( j.notEqual( instanceIndex ), () => {
				const e = sim.pos.element( j ).xyz.sub( p ).toVar(); e.assign( vec3( e.x.sub( floor( e.x.div( L ).add( .5 ) ).mul( L ) ), e.y, e.z.sub( floor( e.z.div( L ).add( .5 ) ).mul( L ) ) ) ); const r = length( e ).max( .0005 ).toVar();
				coh.addAssign( e ); const k = exp( r.div( sz.mul( 3 ) ).negate() ); ali.addAssign( sim.dir.element( j ).xyz.mul( k ) ); w.addAssign( k ); sep.subAssign( e.div( r ).mul( max( sr.sub( r ), 0 ).div( sr ) ) ); } ); } );
		const h = fract( Me.x.mul( .61803 ).add( Me.z.mul( .377 ) ) ).toVar(), solo = fract( float( instanceIndex ).mul( .7548 ) ).toVar();
		const th = h.mul( 6.283 ).add( sin( G.uT.mul( .047 ).add( h.mul( 40 ) ) ).mul( 2.1 ) ).add( sin( G.uT.mul( .11 ).add( h.mul( 90 ) ) ).mul( .7 ) ), goal = vec3( cos( th ), 0, sin( th ) );
		const yT = mix( S.y, S.z, sin( G.uT.mul( .05 ).add( h.mul( 70 ) ) ).mul( .5 ).add( .5 ) );
		const c = coh.div( max( float( n ).sub( 1 ), 1 ) ).toVar(), cl = length( c );
		const want = goal.mul( .75 ).add( vec3( 0, clamp( yT.sub( p.y ).mul( .10 ), - .35, .35 ), 0 ) ).toVar();
		want.addAssign( c.div( cl.add( .001 ) ).mul( smoothstep( sz.mul( 1.5 ), sz.mul( 9 ).add( .8 ), cl ) ).mul( 1.5 ) ); want.addAssign( ali.div( w.add( .001 ) ).mul( .9 ) ); want.addAssign( sep.mul( 1.5 ) );
		want.addAssign( vec3( sin( G.uT.mul( .9 ).add( solo.mul( 90 ) ) ), sin( G.uT.mul( .7 ).add( solo.mul( 50 ) ) ).mul( .4 ), cos( G.uT.mul( .8 ).add( solo.mul( 70 ) ) ) ).mul( .13 ) );
		// Rock, surface and visitor avoidance.
		const look = p.add( d.mul( sz.mul( .7 ).add( 1.4 ) ) ).toVar(), e = .7, dn = max( G.sdf( look ), G.sdf( p ) ).toVar(), gr = vec3( G.sdf( look.add( vec3( e, 0, 0 ) ) ).sub( G.sdf( look.sub( vec3( e, 0, 0 ) ) ) ), G.sdf( look.add( vec3( 0, e, 0 ) ) ).sub( G.sdf( look.sub( vec3( 0, e, 0 ) ) ) ), G.sdf( look.add( vec3( 0, 0, e ) ) ).sub( G.sdf( look.sub( vec3( 0, 0, e ) ) ) ) );
		const clr = min( sz.mul( .45 ).add( 1.1 ), 4.6 ), av = smoothstep( clr.negate(), clr.negate().mul( .2 ), dn ).toVar(); want.subAssign( gr.div( length( gr ).add( .01 ) ).mul( av ).mul( 4.2 ) );
		want.y.subAssign( smoothstep( sz.mul( - .35 ).sub( 1.6 ), sz.mul( - .3 ).sub( .5 ), p.y ).mul( 3 ) );
		const cv = p.sub( G.uCam ).toVar(); cv.assign( vec3( cv.x.sub( floor( cv.x.div( L ).add( .5 ) ).mul( L ) ), cv.y, cv.z.sub( floor( cv.z.div( L ).add( .5 ) ).mul( L ) ) ) ); const cd = length( cv ), fear = smoothstep( sz.mul( 1.05 ).add( 1.6 ), sz.mul( .55 ).add( .5 ), cd ).toVar(); want.addAssign( cv.div( cd.add( .01 ) ).mul( fear ).mul( 3.5 ) );
		want.y.mulAssign( .75 ); const wn = normalize( want.add( d.mul( .25 ) ) ), rate = clamp( uDt.mul( float( 2.6 ).div( sz.mul( .55 ).add( .75 ) ).mul( av.add( fear ).mul( 1.4 ).add( 1 ) ) ), 0, .5 ), nd = normalize( mix( d, wn, rate ) ).toVar();
		nd.y.assign( clamp( nd.y, - .6, .6 ) ); nd.assign( normalize( nd ) );
		const turn = d.x.mul( nd.z ).sub( d.z.mul( nd.x ) ).div( uDt.max( .001 ) ), burst = sin( G.uT.mul( .8 ).add( solo.mul( 60 ) ) ).mul( .14 ).add( 1 ), sv = S.x.mul( burst ).mul( clamp( dot( c, d ).div( sz.mul( 10 ).add( 1 ) ), - .35, .6 ).add( 1 ) ).mul( fear.mul( 1.3 ).add( 1 ) ), v = mix( P.w, sv, clamp( uDt.mul( 1.8 ), 0, 1 ) ).toVar();
		p.addAssign( nd.mul( v ).mul( uDt ) ); p.y.assign( min( p.y, - .35 ) );
		P.assign( vec4( p.x.sub( floor( p.x.div( L ) ).mul( L ) ), p.y, p.z.sub( floor( p.z.div( L ) ).mul( L ) ), v ) );
		Dn.assign( vec4( nd, Dn.w.add( v.div( sz.mul( .62 ) ).mul( 5.4 ).add( .8 ).mul( uDt ) ) ) );
		A.assign( vec4( mix( A.x, clamp( turn.mul( .38 ), - 1, 1 ), clamp( uDt.mul( 3.5 ), 0, 1 ) ), v.div( S.x ).mul( .55 ).add( .45 ), 0, 0 ) );
	} )().compute( nf );
	// The GPU sorts the fish each frame: those in sight go into a list per species and level of detail, and each list is drawn with as many copies as it holds.
	const shoals = []; sp.forEach( ( s, k ) => { const big = s.size[ 1 ]; s.near = big > 5 ? 999 : big > 1 ? 24 : 9 + big * 10; s.slot = shoals.length; for ( const hi of [ true, false ] ) if ( s.count && ( hi || big < 5 ) ) shoals.push( { s, hi, m: M.fishModel( s, hi ), base: s.base * 2 + ( hi ? 0 : s.count ) } ); } );
	const fishArgs = new THREE.IndirectStorageBufferAttribute( new Uint32Array( shoals.flatMap( d => [ d.m.i.length, 0, 0, 0, 0 ] ) ), 5 ), fishN = storage( fishArgs, 'uint', shoals.length * 5 ).toAtomic(), uSide = uniformArray( [ 0, 1, 2, 3 ].map( () => new THREE.Vector4() ), 'vec4' ), shoalOf = uniformArray( sp.map( s => new THREE.Vector4( s.near, s.slot, s.base * 2, s.count ) ), 'vec4' ); sim.seen = instancedArray( nf * 2, 'uint' );
	const sortFish = [ Fn( () => { atomicStore( fishN.element( instanceIndex.mul( 5 ).add( 1 ) ), uint( 0 ) ); } )().compute( shoals.length ), Fn( () => {
		const c = sim.pos.element( instanceIndex ).xyz.toVar(), Me = sim.meta.element( instanceIndex ).toVar(), S = shoalOf.element( uint( Me.z ) ).toVar(), o = G.wrapOff( c.xz ).toVar(); c.assign( vec3( c.x.add( o.x ), c.y, c.z.add( o.y ) ) );
		const d = length( c.sub( G.uCam ) ).toVar(), above = G.uCam.y.greaterThan( 0 ), r = Me.w.mul( .62 ).add( max( Me.w.mul( .95 ).add( .2 ).sub( d ), 0 ) ).add( select( above, 2.6, .1 ) ).toVar(), wet = select( above, d.mul( c.y.negate() ).div( G.uCam.y.sub( c.y ).max( .01 ) ), d ); // metres of water in between: past these limits nothing shows
		let on = wet.lessThan( select( above, float( 26 ), float( 71 ) ).add( r ) ).and( G.contH( c.xz ).lessThan( c.y.sub( Me.w.mul( .3 ) ).sub( .1 ) ) ); for ( let i = 0; i < 4; i ++ ) { const p = uSide.element( i ); on = on.and( dot( p.xyz, c ).add( p.w ).greaterThan( r.negate() ) ); }
		If( on, () => { const lo = select( d.lessThan( S.x ), uint( 0 ), uint( 1 ) ).toVar(), n = atomicAdd( fishN.element( uint( S.y ).add( lo ).mul( 5 ).add( 1 ) ), uint( 1 ) ); sim.seen.element( uint( S.z ).add( lo.mul( uint( S.w ) ) ).add( n ) ).assign( instanceIndex ); } );
	} )().compute( nf ) ];
	shoals.forEach( ( { s, hi, m, base }, i ) => { const e = new THREE.InstancedBufferGeometry(); e.setAttribute( 'position', BA( m.p, 3 ) ); e.setAttribute( 'normal', BA( m.n, 3 ) ); e.setAttribute( 'col', BA( m.c, 4 ) ); e.setAttribute( 'aux', BA( m.a, 4 ) ); e.setIndex( BA( m.i, 1 ) ); e.instanceCount = s.count; e.setIndirect( fishArgs, i * 20 ); add( e, G.fishMaterial( sim, base, s, hi ), hi ? - 8 : - 6 ); } );

	// ---- Water, sky, particles
	add( new THREE.SphereGeometry( 1, 32, 24 ), G.skyMaterial(), - 3 );
	{ const nr = 190, na = 220, p = [], ix = []; for ( let i = 0; i <= nr; i ++ ) { const r = i === 0 ? 0 : .12 * i + Math.pow( i / nr, 7 ) * 2600; for ( let j = 0; j < na; j ++ ) { const a = ( j + ( i % 2 ) * .5 ) / na * 6.28318; p.push( Math.cos( a ) * r, 0, Math.sin( a ) * r ); } } for ( let i = 0; i < nr; i ++ ) for ( let j = 0; j < na; j ++ ) { const a = i * na + j, b = i * na + ( j + 1 ) % na; ix.push( a, a + na, b, b, a + na, b + na ); } const g = new THREE.BufferGeometry(); g.setAttribute( 'position', BA( new Float32Array( p ), 3 ) ); g.setIndex( ix ); add( g, G.waterMaterial(), 5 ); }
	const quads = n => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute( 'position', BA( new Float32Array( [ - 1, - 1, 0, 1, - 1, 0, 1, 1, 0, - 1, 1, 0 ] ), 3 ) ); g.setIndex( [ 0, 1, 2, 0, 2, 3 ] ); g.instanceCount = n; return g; }, wet = [], pts = ( kind, n, buf ) => { wet.push( add( quads( n ), typeof kind === 'string' ? G.pointMaterial( kind, buf, n ) : kind, 6 ) ); };
	const drops = add( quads( 2600 ), G.rainMaterial( false ), 6.8 ), flakes = add( quads( 2200 ), G.rainMaterial( true ), 6.8 ), veils = add( quads( 34 ), G.vapourMaterial(), 5.8 ); { const w = q.get( 'weather' ); if ( w ) { const [ cloud, rain, fog, t ] = w.split( ',' ).map( Number ); weather.force = { cloud, rain, fog, t }; } else if ( q.has( 'still' ) ) weather.force = { cloud: 0, rain: 0, fog: 0 }; }
	const fallout = all => { const n = weather.now, up = cam.position.y > 0, a = Math.ceil( 2600 * Math.min( 1, n.rain * 1.1 ) ), b = Math.ceil( 2200 * Math.min( 1, n.snow * 1.3 ) ); drops.visible = all || up && n.rain > .015; flakes.visible = all || up && n.snow > .015; veils.visible = all || up && n.rain + n.snow < .1; if ( a ) drops.geometry.instanceCount = a; if ( b ) flakes.geometry.instanceCount = b; };
	add( quads( 128 ), G.ventMaterial( true, 128 ), 6 ); add( quads( 240 ), G.ventMaterial( false, 240 ), 6 );
	pts( G.plumeMaterial( true, 46 ), 46 ); wet.pop(); pts( G.plumeMaterial( false, 150 ), 150 ); pts( 'ember', 340 ); pts( 'snow', 5200 ); pts( 'speck', specks.length / 4, new THREE.StorageBufferAttribute( new Float32Array( specks ), 4 ) );
	{ const b = []; for ( let k = 0; k < 26; k ++ ) { let i; do i = R.int( terr.pos.length / 3 ); while ( terr.nor[ i * 3 + 1 ] < .6 ); for ( let j = 0; j < 46; j ++ ) b.push( terr.pos[ i * 3 ], terr.pos[ i * 3 + 1 ], terr.pos[ i * 3 + 2 ], 0 ); } pts( 'bubble', b.length / 4, new THREE.StorageBufferAttribute( new Float32Array( b ), 4 ) ); }

	// ---- Render chain
	const rt = new THREE.RenderTarget( 4, 4, { type: THREE.HalfFloatType, samples: 4 } ), opt = { type: THREE.HalfFloatType, depthBuffer: false }, r1 = new THREE.RenderTarget( 4, 4, opt ), r2 = new THREE.RenderTarget( 4, 4, opt ), r3 = new THREE.RenderTarget( 4, 4, opt ), inv = uniform( cam.projectionMatrixInverse ), cw = uniform( cam.matrixWorld ), dx = uniform( new THREE.Vector2() ), dy = uniform( new THREE.Vector2() );
	const qGod = G.quad( G.godrays( rt.texture, inv, cw ) ), qX = G.quad( G.rayBlur( r1.texture, dx ) ), qY = G.quad( G.rayBlur( r2.texture, dy ) ), qEnd = G.quad( G.finish( rt.texture, r1.texture, bloom( texture( rt.texture ), .26, .55, 1.0 ), dx, dy ) ), qAA = G.quad( G.dithered( fxaa( texture( r3.texture ) ) ) );
	const resize = () => { const w = innerWidth, h = innerHeight, pr = devicePixelRatio; renderer.setPixelRatio( pr ); renderer.setSize( w, h, false ); const W2 = Math.floor( w * pr ), H2 = Math.floor( h * pr ); rt.setSize( W2, H2 ); r3.setSize( W2, H2 ); r1.setSize( W2 >> 1, H2 >> 1 ); r2.setSize( W2 >> 1, H2 >> 1 ); dx.value.set( 2 / W2, 0 ); dy.value.set( 0, 2 / H2 ); cam.aspect = w / h; cam.updateProjectionMatrix(); G.uPix.value = 2 * Math.tan( cam.fov * Math.PI / 360 ) / H2; };
	addEventListener( 'resize', resize ); resize();

	// The squares in sight, nearest first, so that what is in front is drawn first. Returns how many.
	const squares = () => {
		const cx = cam.position.x, cy = cam.position.y, cz = cam.position.z, a = SQ * SQ + here * SI * SI, b = a + SI * SI; let n = 0;
		for ( let c = 0; c < CN; c ++ ) { if ( c === SQ * SQ ) c = a; if ( c >= b ) break; const w = wide[ c ]; if ( w < 0 ) continue; const isle = c >= a, X = mid[ c * 3 ], Z = mid[ c * 3 + 2 ], x = X + Math.floor( ( cx - ( isle ? W.ISLE[ 0 ] : X ) ) / L + .5 ) * L, z = Z + Math.floor( ( cz - ( isle ? W.ISLE[ 1 ] : Z ) ) / L + .5 ) * L, dx = x - cx, dz = z - cz, e = dx * dx + dz * dz, far = ( isle ? 103 : 72 ) + w; if ( e > far * far ) continue;
			P4[ 0 ] = x; P4[ 1 ] = mid[ c * 3 + 1 ]; P4[ 2 ] = z; P4[ 3 ] = w; if ( ( isle || Math.max( Math.abs( dx ), Math.abs( dz ) ) < L / 2 - w - 10 ) && ! seen() ) continue; // at the seam of the sea a square may show on either side
			let i = n ++; for ( ; i > 0 && away[ i - 1 ] > e; i -- ) { away[ i ] = away[ i - 1 ]; near[ i ] = near[ i - 1 ]; } away[ i ] = e; near[ i ] = c; }
		return n;
	};
	// Frustum and level-of-detail culling into fixed buffers. No allocation.
	const pm = new THREE.Matrix4();
	const cull = () => {
		const m = pm.multiplyMatrices( cam.projectionMatrix, cam.matrixWorldInverse ).elements;
		for ( let i = 0; i < 4; i ++ ) { const s = i & 1 ? - 1 : 1, r = i >> 1; let a = m[ 3 ] + s * m[ r ], b = m[ 7 ] + s * m[ 4 + r ], c = m[ 11 ] + s * m[ 8 + r ], d = m[ 15 ] + s * m[ 12 + r ]; const l = Math.sqrt( a * a + b * b + c * c ); pl[ i * 4 ] = a / l; pl[ i * 4 + 1 ] = b / l; pl[ i * 4 + 2 ] = c / l; pl[ i * 4 + 3 ] = d / l; }
		lands(); cont.update( pl, warmup ); torrents.update( warmup ); weather.update( q.has( 'still' ) ? 0 : uDt.value ); fallout( warmup ); herds.fill( pl, warmup ); const cx = cam.position.x, cy = cam.position.y, cz = cam.position.z; let inland = 0; for ( let i = 0; i < 8; i ++ ) if ( contY( cx + Math.cos( i * .785 ) * 72, cz + Math.sin( i * .785 ) * 72 ) > - 3 && contY( cx + Math.cos( i * .785 ) * 36, cz + Math.sin( i * .785 ) * 36 ) > - 3 ) inland ++;
		const dim = cy > 0 ? 26 : 0; bed( ! warmup && inland === 8, dim ); // from above, whatever lies behind more water than this is lost in it
		const sights = inland === 8 ? 0 : squares();
		for ( let g = 0; g < draws.length; g ++ ) {
			const d = draws[ g ], ids = d.ids, from = d.from, lv = d.lv, last = lv.length - 1; for ( let l = 0; l <= last; l ++ ) lv[ l ].n = 0;
			for ( let h = 0; h < sights; h ++ ) { const c = near[ h ], end = from[ c + 1 ], w = d.far + wide[ c ]; if ( away[ h ] < w * w ) for ( let i = from[ c ]; i < end; i ++ ) {
				const v = VT[ ids[ i ] ], o = ids[ i ] * 16, s = D[ o + 3 ], len = s * D[ o + 14 ], ox = Math.floor( ( cx - D[ o + 12 ] ) / L + .5 ) * L, oz = Math.floor( ( cz - D[ o + 13 ] ) / L + .5 ) * L, x = D[ o ] + ox, y = D[ o + 1 ] - ( d.hang ? len * .5 : - s * .4 * ( d.r < 2 ? 1 : 0 ) ), z = D[ o + 2 ] + oz, r = d.hang ? len * .62 + .4 : s * d.r, X = x - cx, Y = y - cy, Z = z - cz, e = X * X + Y * Y + Z * Z;
				if ( e > ( d.max || 3900 + r * 130 ) ) continue; if ( dim && y + r < 0 ) { const w = ( 17 + r ) * ( cy - y ) / - y; if ( e > w * w ) continue; } let k = 0; for ( ; k < 16; k += 4 ) if ( pl[ k ] * x + pl[ k + 1 ] * y + pl[ k + 2 ] * z + pl[ k + 3 ] < - r ) break; if ( k < 16 ) continue;
				if ( y + r < 0 && v < 0 ) { P4[ 0 ] = x; P4[ 1 ] = y + r + .3; P4[ 2 ] = z; P4[ 3 ] = Math.min( r, 2 ); if ( lid() ) continue; } const f = ( s > 1 ? s * s : 1 ) * ( dim ? .25 : 1 ); let l = 0; while ( l < last && e >= lv[ l ].d2 * f ) l ++; const q = lv[ l ]; q.I[ q.n ++ ] = ids[ i ];
			} }
			for ( let l = 0; l <= last; l ++ ) { const q = lv[ l ]; q.e.instanceCount = q.n; q.mesh.visible = warmup || q.n > 0; if ( q.n ) G.send( q.ia, q.n ); }
		}
	};

	const wood = createWood( { spines, contY } ), purse = openPurse( { getItem: k => localStorage.getItem( k ), setItem: ( k, v ) => localStorage.setItem( k, v ) } ), level = createLevel( { add, cam, purse } ), fishing = createFishing( { add, cam, waveY: G.waveY, purse, rain: () => weather.now.rain + weather.now.snow, rockAt: ( x, z, r ) => cont.rockAt( x, z, r ) || wood.over( x, z, r ), deck: wood.stands, celebrate: l => level.up( l ) } ), trader = createTrader( { add, cam, hut, fishing, purse } ), vendor = createVendor( { add, cam, stand, fishing, purse } ), chart = createMap( { cam, hut, stand, wood } ), panels = createPanels( { fishing, purse, atlas: createAtlas( { cam, hut, stand, chart, weather, purse } ), here: () => ( { river: 'r', pond: 'p', marsh: 'm', swamp: 'w', plunge: 'f', lava: 'L' }[ fishing.near ] ?? ( v => v < 0 ? 'S' : String( v ) )( W.isleNear( cam.position.x, cam.position.z ) ) ) } ), busy = () => fishing.active || trader.active || vendor.active || panels.active;

	// ---- Controls
	const key = Object.create( null ), codes = [ 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight' ]; for ( const c of codes ) key[ c ] = 0;
	let boost = false, yaw = 0, pitch = 0, vyaw = 0, vpit = 0, time = 40, mode = 0, mud = 0; const vel = new THREE.Vector3(), pos = cam.position;
	addEventListener( 'keydown', e => { if ( ( e.code === 'Tab' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space' ) && e.target.tagName === 'BUTTON' && e.target.closest( 'section,aside' ) ) return; const c1 = e.repeat && ! e.code.startsWith( 'Arrow' ) ? '' : e.code, c0 = e.repeat ? '' : e.code; if ( mode === 0 && ! e.ctrlKey && ! e.metaKey && ! e.altKey && ( trader.key( c0 ) || vendor.key( c0 ) || panels.key( c1 ) || fishing.key( c0 ) ) ) { e.preventDefault(); for ( const c of codes ) if ( ! c.startsWith( 'Arrow' ) ) key[ c ] = 0; $( 'help' ).classList.add( 'off' ); return; } if ( e.code in key ) { key[ e.code ] = 1; e.preventDefault(); $( 'help' ).classList.add( 'off' ); } if ( ( e.code === 'ControlLeft' || e.code === 'ControlRight' ) && ! e.repeat ) { boost = ! boost; $( 'boost' ).classList.toggle( 'on', boost ); } if ( e.code === 'KeyH' ) $( 'help' ).classList.toggle( 'off' ); if ( e.code === 'KeyB' && mode === 0 ) bench(); if ( e.code === 'Escape' ) { $( 'rep' ).hidden = true; if ( mode === 1 ) endBench( true ); } } );
	addEventListener( 'keyup', e => { if ( e.code in key ) key[ e.code ] = 0; } ); addEventListener( 'blur', () => { for ( const c of codes ) key[ c ] = 0; } );
	const collide = dt => { for ( let i = 0; i < 4; i ++ ) { const x = pos.x, y = pos.y, z = pos.z, s = W.sample( x, y, z ); if ( s < - .55 || y > - .9 ) break; const e = .4; let a = W.sample( x - e, y, z ) - W.sample( x + e, y, z ), b = W.sample( x, y - e, z ) - W.sample( x, y + e, z ), c = W.sample( x, y, z - e ) - W.sample( x, y, z + e ); const l = Math.sqrt( a * a + b * b + c * c ) || 1, k = ( s + .55 ) * .6; pos.x += a / l * k; pos.y += b / l * k; pos.z += c / l * k; } if ( pos.y > - .9 ) for ( let i = 0; i < 3; i ++ ) { const x = pos.x, y = pos.y - .5, z = pos.z, s = W.sample( x, y, z ); if ( s < - .25 ) break; const a = W.sample( x - .5, y, z ) - W.sample( x + .5, y, z ), c = W.sample( x, y, z - .5 ) - W.sample( x, y, z + .5 ), l = Math.sqrt( a * a + c * c ) || 1; pos.x += a / l * ( s + .25 ) * .8; pos.z += c / l * ( s + .25 ) * .8; } // cliffs on land
		const g = W.ground( pos.x, pos.z ); if ( g > - 2.2 && pos.y > g - 1 ) { const c = .5 + 1.05 * smooth( - 1.6, .3, g ) - mud * ( .30 + .05 * Math.sin( time * 2.1 ) ); if ( pos.y < g + c ) pos.y += ( g + c - pos.y ) * Math.min( 1, dt * 12 ); } const top = Math.max( wood.on ? 3.2 : 2, g + 1.95 ); if ( pos.y > top ) pos.y += ( top - pos.y ) * Math.min( 1, dt * 12 ); if ( pos.y < - 30 ) pos.y = - 30; };
	const move = dt => {
		const k = 1 - Math.exp( - dt * 7 ), kt = 1 - Math.exp( - dt * 9 ); vyaw += ( ( key.ArrowLeft - key.ArrowRight ) * 1.35 - vyaw ) * kt; vpit += ( ( key.ArrowUp - key.ArrowDown ) * 1.05 - vpit ) * kt; yaw += vyaw * dt; pitch = Math.max( - 1.5, Math.min( 1.5, pitch + vpit * dt ) );
		if ( busy() ) { vel.set( 0, 0, 0 ); wood.update( pos, dt, time ); return; } // no walking with the rod out or while talking
		const gh = W.ground( pos.x, pos.z ); mud += ( ( pos.y < gh + 2.4 || pos.y < 2.4 ? smooth( .25, .7, swampAt( pos.x, pos.z ) / 255 ) * smooth( .60, .25, gh ) : 0 ) - mud ) * Math.min( 1, dt * 3 ); // swamp mud holds the feet
		const f = key.KeyW - key.KeyS, r = key.KeyD - key.KeyA, u = key.Space - Math.max( key.ShiftLeft, key.ShiftRight ), sp = ( boost ? 13 : 4 ) * ( 1 - .68 * mud ), cp = Math.cos( pitch ), sy = Math.sin( yaw ), cy = Math.cos( yaw ); let x = - sy * cp * f + cy * r, y = Math.sin( pitch ) * f + u, z = - cy * cp * f - sy * r; const l = Math.sqrt( x * x + y * y + z * z ); if ( l > 1 ) { x /= l; y /= l; z /= l; }
		vel.x += ( x * sp - vel.x ) * k * .55; vel.y += ( y * sp - vel.y ) * k * .55; vel.z += ( z * sp - vel.z ) * k * .55; pos.x += vel.x * dt; pos.y += vel.y * dt; pos.z += vel.z * dt; collide( dt ); herds.keepOut( pos ); cont.keepOut( pos ); wood.update( pos, dt, time, key.Space > 0 );
	};

	const at = ( u, o ) => { const f = Math.max( 0, Math.min( 1, u ) ) * ( PN - 1 ), i = Math.min( PN - 2, Math.floor( f ) ), t = f - i; return path[ i * 3 + o ] * ( 1 - t ) + path[ i * 3 + 3 + o ] * t; };
	const fly = u => { pos.set( at( u, 0 ), at( u, 1 ), at( u, 2 ) ); const a = Math.min( 1, u + .035 ), b = u + .035 > 1 ? 1 - .035 : u, x = at( a, 0 ) - at( b, 0 ), y = at( a, 1 ) - at( b, 1 ), z = at( a, 2 ) - at( b, 2 ); yaw = Math.atan2( - x, - z ); pitch = Math.atan2( y, hypot( x, z ) ) * .7; glance( W.VOLC, W.LAVA_Y + 1.5, 27, pos.y < - 1 ); glance( W.ISLE, 2.5, 34, pos.y > 0 ); };
	const glance = ( c, h, r, on ) => { if ( ! on ) return; const x = W.wrapd( c[ 0 ] - pos.x ), z = W.wrapd( c[ 1 ] - pos.z ), d = hypot( x, z ), w = smooth( r, r * .6, d ) * .8; let a = Math.atan2( - x, - z ) - yaw; a -= 6.28318 * Math.round( a / 6.28318 ); yaw += a * w; pitch += ( Math.atan2( h - pos.y, d ) - pitch ) * w; };

	const LOGN = 60 * 400, fl = new Float32Array( LOGN ), gl = new Float32Array( LOGN ); let fn = 0, gn = 0, t0 = 0, heap0 = 0, last = 0, warm = 0; const timer = new THREE.GPUTimer( renderer ), gotGPU = r => { if ( r && gn < LOGN ) gl[ gn ++ ] = r.delta; };
	const bench = () => { if ( busy() ) return; mode = 1; fn = gn = 0; time = 40; warm = 2.5; $( 'help' ).classList.add( 'off' ); $( 'rep' ).hidden = true; };
	const stat = ( a, n ) => { const s = Array.from( a.subarray( 0, n ) ).sort( ( x, y ) => x - y ), p = f => s[ Math.min( n - 1, Math.floor( f * n ) ) ]; return n ? { average: s.reduce( ( x, y ) => x + y, 0 ) / n, p99: p( .99 ), max: s[ n - 1 ], samples: n } : null; };
	let report = null;
	const endBench = ( stop ) => { mode = 0; if ( stop ) return; const f = stat( fl, fn ), g = stat( gl, gn ), heap = performance.memory ? ( performance.memory.usedJSHeapSize - heap0 ) / 1048576 : null, info = renderer.backend.device.adapterInfo ?? {}; report = { date: new Date().toISOString(), resolution: [ canvas.width, canvas.height ], adapter: [ info.vendor, info.architecture, info.description ].filter( Boolean ).join( ' ' ), browser: navigator.userAgent, frameMs: f, gpuMs: g, framesOver16_7ms: Array.from( fl.subarray( 0, fn ) ).filter( x => x > 16.7 ).length, heapGrowthMB: heap, target: { gpuAverageUnder11ms: !! g && g.average <= 11, noFrameOver16_7ms: f.max <= 16.7 } };
		const r = x => x ? `平均 ${ x.average.toFixed( 2 ) } ms、99パーセンタイル ${ x.p99.toFixed( 2 ) } ms、最大 ${ x.max.toFixed( 2 ) } ms(${ x.samples }件)` : '取得できませんでした'; $( 'out' ).textContent = `${ report.adapter }\n${ canvas.width} × ${ canvas.height }\nGPU時間: ${ r( g ) }\nフレーム時間: ${ r( f ) }\n16.7 msを超えたフレーム: ${ report.framesOver16_7ms }`; $( 'rep' ).hidden = false; };
	$( 'save' ).onclick = () => { const a = document.createElement( 'a' ); a.href = URL.createObjectURL( new Blob( [ JSON.stringify( { ...report, frameLogMs: Array.from( fl.subarray( 0, fn ), x => + x.toFixed( 2 ) ), gpuLogMs: Array.from( gl.subarray( 0, gn ), x => + x.toFixed( 2 ) ) } ) ], { type: 'application/json' } ) ); a.download = 'perf-report.json'; a.click(); };

	let out = q.has( 'still' ) ? new THREE.RenderTarget( canvas.width, canvas.height, { depthBuffer: false } ) : null; if ( out ) addEventListener( 'resize', () => out.setSize( canvas.width, canvas.height ) ); // off-screen output for renders without a display
	const draw = () => {
		G.uT.value = time; cam.rotation.set( pitch, yaw, 0 ); cam.updateMatrixWorld(); G.uCam.value.copy( pos ); { const c = Math.cos( pitch ), y = Math.sin( pitch ), m = y * W.SUN[ 1 ] - c * ( Math.sin( yaw ) * W.SUN[ 0 ] + Math.cos( yaw ) * W.SUN[ 2 ] ); G.uExpo.value = 1 - .46 * smooth( .15, - .6, pos.y ) * ( .55 * smooth( .12, .85, y ) + .45 * smooth( .35, .98, m ) ) * ( 1 - G.uFresh.value * .5 ); } tiles(); cull(); for ( let i = 0; i < 4; i ++ ) uSide.array[ i ].set( pl[ i * 4 ], pl[ i * 4 + 1 ], pl[ i * 4 + 2 ], pl[ i * 4 + 3 ] ); renderer.compute( sortFish ); const wo = pos.y < 0 ? 7 : 4; for ( let i = 0; i < wet.length; i ++ ) wet[ i ].renderOrder = wo;
		const er = Math.max( 0, Math.sin( time * .57 ) ); G.uLava.value = 1 + .14 * Math.sin( time * 1.7 ) + .08 * Math.sin( time * 4.3 ) + er * er * er * er * .8; if ( ! warmup ) { trader.update( uDt.value, time ); vendor.update( uDt.value, time ); panels.update( uDt.value ); fishing.update( uDt.value, time, trader.near ? 'hombre' : vendor.near ? 'mujer' : '' ); chart.update( yaw ); level.update( uDt.value ); }
		{ const k = q.has( 'still' ) || warmup ? 1 : Math.min( 1, uDt.value * 2.5 ), f = freshAt( pos.x, pos.z ) / 255; G.uFresh.value += ( f - G.uFresh.value ) * k; G.uMurk.value += ( murkAt( pos.x, pos.z ) / 255 - G.uMurk.value ) * k; } // the water the eye is in
		if ( tracks.update() || warmup ) { renderer.setRenderTarget( G.trackRT ); renderer.render( tracks.scene, cam ); }
		renderer.setRenderTarget( G.causticRT ); G.causticQuad.render( renderer );
		if ( G.uHerd.value.z > 0 || warmup ) { renderer.setRenderTarget( G.herdRT ); renderer.render( herds.shade, cam ); }
		if ( cont.shaded ) { renderer.setRenderTarget( G.lowRT ); renderer.render( cont.shade, cam ); }
		renderer.setRenderTarget( rt ); renderer.render( scene, cam );
		renderer.setRenderTarget( r1 ); qGod.render( renderer ); renderer.setRenderTarget( r2 ); qX.render( renderer ); renderer.setRenderTarget( r1 ); qY.render( renderer );
		renderer.setRenderTarget( r3 ); qEnd.render( renderer ); renderer.setRenderTarget( out ); qAA.render( renderer );
	};
	const setPose = p => { pos.set( p[ 0 ], p[ 1 ], p[ 2 ] ); yaw = p[ 3 ]; pitch = p[ 4 ]; };
	const simulate = ( n, dt ) => { uDt.value = dt; for ( let i = 0; i < n; i ++ ) { time += dt; G.uT.value = time; G.uCam.value.copy( pos ); renderer.compute( step ); herds.step( dt, time ); } };
	const capture = async () => { draw(); const w = canvas.width, h = canvas.height, d = await renderer.readRenderTargetPixelsAsync( out, 0, 0, w, h ), row = Math.ceil( w * 4 / 256 ) * 256, c = new OffscreenCanvas( w, h ), im = new ImageData( w, h ), st = d.length >= row * ( h - 1 ) + w * 4 ? row : w * 4; for ( let y = 0; y < h; y ++ ) im.data.set( d.subarray( y * st, y * st + w * 4 ), y * w * 4 ); c.getContext( '2d' ).putImageData( im, 0, 0 ); const b = new Uint8Array( await ( await c.convertToBlob( { type: 'image/png' } ) ).arrayBuffer() ); let t = ''; for ( let i = 0; i < b.length; i += 32768 ) t += String.fromCharCode( ...b.subarray( i, i + 32768 ) ); return btoa( t ); };
	const start = q.has( 'view' ) ? q.get( 'view' ).split( ',' ).map( Number ) : home; setPose( start );
	window.app = { fish: FISH, portrait, isleNear: W.isleNear, contAt: ( u, v ) => [ CC[ 0 ] + u, CC[ 1 ] + v ], falls, brooks, weather, low: G.lowRT, lowU: G.uLow.value, wood, chart, tracks, level, get mud() { return mud; }, key, cont, contY, herds, fishing, trader, vendor, panels, purse, hut, stand, home, move, uDt, draws, scene, sim, sp, cam, draw, capture, setPose, simulate, fly, POSES, renderer, pos, W, set time( t ) { time = t; }, get time() { return time; }, count, nf };
	for ( const m of [ ...fishing.all, ...level.all ] ) m.visible = true; draw(); warmup = false; fishing.show(); await renderer.backend.device.queue.onSubmittedWorkDone(); $( 'load' ).classList.add( 'off' ); 
	window.ready = true; if ( q.has( 'still' ) ) return;
	if ( q.has( 'bench' ) ) bench();
	renderer.setAnimationLoop( now => {
		const ms = last ? now - last : 16; last = now; const dt = Math.min( ms / 1000, .05 ); time += dt;
		if ( mode === 1 ) { if ( warm > 0 ) { warm -= dt; fly( 0 ); if ( warm <= 0 ) { t0 = now; heap0 = performance.memory ? performance.memory.usedJSHeapSize : 0; } } else { const u = ( now - t0 ) / 60000; if ( fn < LOGN ) fl[ fn ++ ] = ms; if ( u >= 1 ) endBench( false ); else fly( u ); } } else move( dt ); herds.step( dt, time );
		const timing = mode === 1 && warm <= 0; if ( timing ) timer.begin(); uDt.value = dt; G.uCam.value.copy( pos ); G.uT.value = time; renderer.compute( step ); draw(); if ( timing ) timer.end().then( gotGPU );
	} );
}
main().catch( e => { console.error( e ); window.failed = String( e.stack || e ); $( 'msg' ).textContent = e.message; $( 'load' ).classList.add( 'err' ); } );

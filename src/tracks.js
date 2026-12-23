// Footprints. Old trackways lie along the trails and the waterside; animals near the visitor press new ones as they walk.
// Everything round the visitor is drawn into one chart (gfx trackRT), which the ground reads.
import * as THREE from 'three/webgpu';
import * as G from './gfx.js';
import { CC, CW, TT, contY, treeAt, coverAt, wetAt, coneAt, freshAt, shoreAt, swampAt } from './continent.js';
import { rng, pnoise, smooth, hypot } from './rng.js';
const { sin, cos, abs, atan2, floor, max, min, sqrt, PI } = Math;
// Half width of the print's square and kind, for hind and fore feet: brachiosaurus, diplodocus, allosaurus, stegosaurus.
const PES = [ .86, .70, .74, .46 ], MAN = [ .50, .40, 0, .30 ], PK = [ 0, 0, 2, 3 ], STRIDE = [ 2.9, 2.5, 2.7, 1.8 ], GAUGE = [ .86, .68, .20, .42 ], AHEAD = [ 1.15, .95, 0, .72 ];
export function createTracks( { cam } ) {
	const R = rng( 818 ), rows = [], CE = 24, NC = CW / CE, HW = CW / 2;
	const steep = ( x, z ) => { const h = contY( x, z ); return max( abs( contY( x + 1, z ) - h ), abs( contY( x, z + 1 ) - h ) ); }, bad = ( x, z ) => { const h = contY( x, z ); return coverAt( x, z ) / 255 * 1.5 + treeAt( x, z ) / 255 * 1.6 + steep( x, z ) * 4 + ( h < .16 ? 5 : 0 ) + ( coneAt( x, z ) > .02 ? 6 : 0 ) + shoreAt( x, z ) / 255 * 3; };
	const print = ( x, z, a, s, k, f ) => { if ( contY( x, z ) > .1 ) rows.push( [ x, z, a, s, k, f ] ); };
	for ( let t = 0, n = 0; t < 14000 && n < 210; t ++ ) {
		const u = R.range( - 620, 620 ), v = R.range( - 560, 560 ); let x = CC[ 0 ] + u, z = CC[ 1 ] + v; const h = contY( x, z ), shore = wetAt( x, z ) > 40 && h < 1.4; if ( h < .25 || h > 34 || bad( x, z ) > ( shore ? 1.2 : .55 ) || n % 3 === 0 && ! shore ) continue;
		n ++; const sp = [ 0, 1, 1, 2, 2, 3, 3 ][ R.int( 7 ) ], s = R.range( .75, 1.12 ), len = R.range( 30, 120 ), old = R.range( .62, 1 ); let a = R() * 6.283, d = 0, m = R.int( 2 );
		while ( d < len ) { let best = 1e9, pick = a; for ( let c = - 4; c <= 4; c ++ ) { const b = a + c * .09; let e = abs( c ) * .035; for ( const r of [ 3, 7 ] ) e += bad( x + cos( b ) * r, z + sin( b ) * r ) * .5; if ( e < best ) { best = e; pick = b; } } if ( best > 2.6 ) break; a = pick; const st = STRIDE[ sp ] * s * .5; x += cos( a ) * st; z += sin( a ) * st; d += st; m ^= 1;
			const sd = m ? 1 : - 1, g = GAUGE[ sp ] * s * sd, j = () => R.range( - .06, .06 ) * s, f = old * R.range( .7, 1 ); if ( R() > .05 ) print( x - sin( a ) * g + j(), z + cos( a ) * g + j(), a - sd * ( sp === 2 ? - .06 : .16 ) + j(), PES[ sp ] * s, PK[ sp ], f ); if ( MAN[ sp ] && R() > .08 ) print( x + cos( a ) * AHEAD[ sp ] * s - sin( a ) * g * 1.06 + j(), z + sin( a ) * AHEAD[ sp ] * s + cos( a ) * g * 1.06 + j(), a + sd * .22 + j(), MAN[ sp ] * s, 1, f * .92 ); }
	}
	const cell = ( x, z ) => floor( ( z - CC[ 1 ] + HW ) / CE ) * NC + floor( ( x - CC[ 0 ] + HW ) / CE ); rows.sort( ( a, b ) => cell( a[ 0 ], a[ 1 ] ) - cell( b[ 0 ], b[ 1 ] ) );
	const N = rows.length, D = new Float32Array( N * 6 ), start = new Int32Array( NC * NC + 1 ); rows.forEach( ( r, i ) => { D.set( r, i * 6 ); start[ cell( r[ 0 ], r[ 1 ] ) + 1 ] ++; } ); for ( let i = 0; i < NC * NC; i ++ ) start[ i + 1 ] += start[ i ]; rows.length = 0;
	const RN = 1200, ring = new Float32Array( RN * 6 ), CAP = 7000; let rn = 0, dirty = true, lx = 1e9, lz = 1e9;
	const g = new THREE.InstancedBufferGeometry(), at = new THREE.InstancedBufferAttribute( new Float32Array( CAP * 4 ), 4 ), ki = new THREE.InstancedBufferAttribute( new Float32Array( CAP * 2 ), 2 ), A = at.array, K = ki.array; at.setUsage( THREE.DynamicDrawUsage ); ki.setUsage( THREE.DynamicDrawUsage );
	g.setAttribute( 'position', new THREE.BufferAttribute( new Float32Array( [ - 1, - 1, 0, 1, - 1, 0, 1, 1, 0, - 1, 1, 0 ] ), 3 ) ); g.setIndex( [ 0, 1, 2, 0, 2, 3 ] ); g.setAttribute( 'at', at ); g.setAttribute( 'ki', ki ); g.instanceCount = 0;
	const scene = new THREE.Scene(), mesh = new THREE.Mesh( g, G.trackMaterial() ); mesh.frustumCulled = false; scene.add( mesh );
	let n = 0; const put = ( B, o, ox, oz ) => { if ( n >= CAP ) return; A[ n * 4 ] = B[ o ] + ox; A[ n * 4 + 1 ] = B[ o + 1 ] + oz; A[ n * 4 + 2 ] = B[ o + 2 ]; A[ n * 4 + 3 ] = B[ o + 3 ]; K[ n * 2 ] = B[ o + 4 ]; K[ n * 2 + 1 ] = B[ o + 5 ]; n ++; };
	return { count: N, get live() { return rn; }, scene, D,
		// An animal puts a foot down: kind of animal, hind or fore, place, heading, size.
		stamp( sp, hind, x, z, a, s ) { const h = contY( x, z ); if ( h < .1 || h > 60 || coneAt( x, z ) > .1 || shoreAt( x, z ) > 120 ) return; const o = rn ++ % RN * 6; ring[ o ] = x; ring[ o + 1 ] = z; ring[ o + 2 ] = a; ring[ o + 3 ] = ( hind ? PES : MAN )[ sp ] * s; ring[ o + 4 ] = hind ? PK[ sp ] : 1; ring[ o + 5 ] = .72 + .28 * smooth( 2.2, .5, h ); dirty = true; },
		// Refresh the chart when the visitor has moved on or a new print was made. True if it has to be drawn.
		update() {
			const p = cam.position, ox = TT * Math.round( ( p.x - CC[ 0 ] ) / TT ), oz = TT * Math.round( ( p.z - CC[ 1 ] ) / TT ), on = hypot( p.x - ox - CC[ 0 ], p.z - oz - CC[ 1 ] ) < 760; G.uTrack.value.z = on ? 1 : 0; if ( ! on ) return false;
			const cx = Math.round( p.x / 6 ) * 6, cz = Math.round( p.z / 6 ) * 6; if ( cx === lx && cz === lz && ! dirty ) return false; lx = cx; lz = cz; dirty = false; G.uTrack.value.x = cx; G.uTrack.value.y = cz; n = 0;
			const ux = cx - ox - CC[ 0 ] + HW, uz = cz - oz - CC[ 1 ] + HW, r = G.TS / 2 + 1, i0 = max( 0, floor( ( ux - r ) / CE ) ), i1 = min( NC - 1, floor( ( ux + r ) / CE ) ), k0 = max( 0, floor( ( uz - r ) / CE ) ), k1 = min( NC - 1, floor( ( uz + r ) / CE ) );
			for ( let k = k0; k <= k1; k ++ ) for ( let i = i0; i <= i1; i ++ ) for ( let j = start[ k * NC + i ]; j < start[ k * NC + i + 1 ]; j ++ ) put( D, j * 6, ox, oz );
			for ( let j = 0; j < min( rn, RN ); j ++ ) if ( abs( ring[ j * 6 ] + ox - cx ) < r && abs( ring[ j * 6 + 1 ] + oz - cz ) < r ) put( ring, j * 6, ox, oz );
			g.instanceCount = n; at.needsUpdate = ki.needsUpdate = true; return true; },
		get shown() { return n; } };
}

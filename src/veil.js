// What the hills hide. For each direction from the eye: how high the ground stands up against the sky, out to each distance.
// A thing whose top stays below that line, over its whole width, cannot be seen and need not be drawn.
// The ground is taken at its lowest round each point, so nothing is passed over that could still show.
const AZ = 512, ST = 60, Q = AZ / 4, D = new Float64Array( ST ), DX = new Float64Array( AZ ), DZ = new Float64Array( AZ );
for ( let k = 0; k < ST; k ++ ) D[ k ] = 5 * 1.1 ** k; // 5 m to 1.4 km
// Directions are counted round a square standing on its corner: no angles to work out, and no step wider than 2 / Q.
for ( let b = 0; b < AZ; b ++ ) { const u = ( b + .5 ) / Q, q = Math.floor( u ), f = u - q, x = [ 1 - f, - f, f - 1, f ][ q ], z = [ f, 1 - f, - f, f - 1 ][ q ], l = Math.hypot( x, z ); DX[ b ] = x / l; DZ[ b ] = z / l; }

// mm: lowest and highest ground in squares of S0 * 2 ^ level metres; W: width of the land.
export function makeVeil( mm, S0, W ) {
	const V = new Float64Array( 4 ), rim = new Float64Array( AZ * ST ), made = new Int32Array( AZ ).fill( - 1 ), E = new Float64Array( 5 ).fill( 1e9 ), G0 = 1 / Math.log( 1.1 ), LV = Array.from( D, d => { let l = 0; while ( S0 * ( 1 << l ) < d * 2.1 / Q && l < mm.length - 1 ) l ++; return l; } ); let stamp = 0, open = true;
	const ray = b => { let m = - 1e9; const x = E[ 0 ], z = E[ 2 ], y = E[ 1 ]; made[ b ] = stamp;
		for ( let k = 0; k < ST; k ++ ) { const d = D[ k ], l = LV[ k ], s = S0 * ( 1 << l ), n = W / s, u = ( x + DX[ b ] * d ) / s - .5, v = ( z + DZ[ b ] * d ) / s - .5, i = Math.floor( u ), j = Math.floor( v );
			if ( i >= 0 && j >= 0 && i < n - 1 && j < n - 1 ) { const a = mm[ l ], o = ( j * n + i ) * 2, h = Math.min( a[ o ], a[ o + 2 ], a[ o + n * 2 ], a[ o + n * 2 + 2 ] ), t = ( h - .2 - d * .002 - y ) / d; if ( t > m ) m = t; }
			rim[ b * ST + k ] = m; } };
	return { V, D, rim,
		// x, z: the eye, counted from the corner of the land
		look( x, y, z ) { if ( x === E[ 0 ] && y === E[ 1 ] && z === E[ 2 ] ) return; E[ 0 ] = x; E[ 1 ] = y; E[ 2 ] = z; stamp ++; open = y < .3; }, // seen through the surface things stand elsewhere
		// V: 0, 1 place, counted like the eye; 2 half width; 3 top
		hidden() { if ( open ) return false; const x = V[ 0 ] - E[ 0 ], z = V[ 1 ] - E[ 2 ], r = V[ 2 ], w = Math.sqrt( x * x + z * z ), near = w - r; if ( near < 6 || r > w * .7 ) return false;
			const k = Math.min( ST - 1, Math.floor( Math.log( near / 5 ) * G0 ) ), h = V[ 3 ] - E[ 1 ], t = h / ( h > 0 ? near : w + r ), a = Math.abs( x ) + Math.abs( z ), f = z >= 0 ? x >= 0 ? z / a : 1 - x / a : x < 0 ? 2 - z / a : 3 + x / a, c = Math.floor( f * Q ), n = Math.ceil( r / w * Q * 1.45 ) + 1;
			for ( let i = 0; i <= n; i ++ ) { const p = c + i & AZ - 1, q = c - i & AZ - 1; if ( made[ p ] !== stamp ) ray( p ); if ( t >= rim[ p * ST + k ] ) return false; if ( made[ q ] !== stamp ) ray( q ); if ( t >= rim[ q * ST + k ] ) return false; }
			return true; } };
}

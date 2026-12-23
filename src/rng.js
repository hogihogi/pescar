// Deterministic random numbers and periodic gradient noise.
export function rng( seed ) {
	let a = seed >>> 0;
	const f = () => { a = ( a + 0x6D2B79F5 ) | 0; let t = Math.imul( a ^ ( a >>> 15 ), 1 | a ); t = ( t + Math.imul( t ^ ( t >>> 7 ), 61 | t ) ) ^ t; return ( ( t ^ ( t >>> 14 ) ) >>> 0 ) / 4294967296; };
	f.range = ( lo, hi ) => lo + ( hi - lo ) * f();
	f.int = ( n ) => Math.floor( f() * n );
	f.skip = n => { a = ( a + Math.imul( 0x6D2B79F5, n ) ) | 0; }; // as if n numbers had been drawn
	return f;
}
const P = new Uint8Array( 512 );
{ const r = rng( 9176 ); for ( let i = 0; i < 256; i ++ ) P[ i ] = i; for ( let i = 255; i > 0; i -- ) { const j = r.int( i + 1 ), t = P[ i ]; P[ i ] = P[ j ]; P[ j ] = t; } for ( let i = 0; i < 256; i ++ ) P[ i + 256 ] = P[ i ]; }
const G = [ 1, 1, 0, - 1, 1, 0, 1, - 1, 0, - 1, - 1, 0, 1, 0, 1, - 1, 0, 1, 1, 0, - 1, - 1, 0, - 1, 0, 1, 1, 0, - 1, 1, 0, 1, - 1, 0, - 1, - 1, 1, 1, 0, - 1, 1, 0, 0, - 1, 1, 0, - 1, - 1 ];
const GX = new Float64Array( 512 ), GY = new Float64Array( 512 ), GZ = new Float64Array( 512 ); for ( let i = 0; i < 512; i ++ ) { const h = ( P[ i ] & 15 ) * 3; GX[ i ] = G[ h ]; GY[ i ] = G[ h + 1 ]; GZ[ i ] = G[ h + 2 ]; } // the gradient behind each hash
// Perlin noise, periodic in x and z with integer period n (in lattice cells). Range about -1..1. Building the world calls it tens of millions of times.
export function pnoise( x, y, z, n ) {
	const xf = Math.floor( x ), yf = Math.floor( y ), zf = Math.floor( z ), fx = x - xf, fy = y - yf, fz = z - zf, gx = fx - 1, gy = fy - 1, gz = fz - 1, p = n | 0;
	let xi = ( xf | 0 ) % p; if ( xi < 0 ) xi = xi + p | 0; let zi = ( zf | 0 ) % p; if ( zi < 0 ) zi = zi + p | 0;
	const a = P[ xi & 255 ], b = P[ xi + 1 === p ? 0 : xi + 1 & 255 ], z0 = zi & 255, z1 = zi + 1 === p ? 0 : zi + 1 & 255, y0 = yf & 255, y1 = y0 + 1 & 255;
	const u = fx * fx * fx * ( fx * ( fx * 6 - 15 ) + 10 ), v = fy * fy * fy * ( fy * ( fy * 6 - 15 ) + 10 ), w = fz * fz * fz * ( fz * ( fz * 6 - 15 ) + 10 );
	const aa = P[ a + y0 ], ab = P[ a + y1 ], ba = P[ b + y0 ], bb = P[ b + y1 ];
	let i = aa + z0, k = ba + z0, s = GX[ i ] * fx + GY[ i ] * fy + GZ[ i ] * fz, t = GX[ k ] * gx + GY[ k ] * fy + GZ[ k ] * fz; const c0 = s + ( t - s ) * u;
	i = ab + z0; k = bb + z0; s = GX[ i ] * fx + GY[ i ] * gy + GZ[ i ] * fz; t = GX[ k ] * gx + GY[ k ] * gy + GZ[ k ] * fz; const c1 = s + ( t - s ) * u, d0 = c0 + ( c1 - c0 ) * v;
	i = aa + z1; k = ba + z1; s = GX[ i ] * fx + GY[ i ] * fy + GZ[ i ] * gz; t = GX[ k ] * gx + GY[ k ] * fy + GZ[ k ] * gz; const c2 = s + ( t - s ) * u;
	i = ab + z1; k = bb + z1; s = GX[ i ] * fx + GY[ i ] * gy + GZ[ i ] * gz; t = GX[ k ] * gx + GY[ k ] * gy + GZ[ k ] * gz; const c3 = s + ( t - s ) * u, d1 = c2 + ( c3 - c2 ) * v;
	return d0 + ( d1 - d0 ) * w;
}
export const smooth = ( a, b, x ) => { x = Math.min( 1, Math.max( 0, ( x - a ) / ( b - a ) ) ); return x * x * ( 3 - 2 * x ); };
export const lerp = ( a, b, t ) => a + ( b - a ) * t;
export const hypot = ( a, b, c = 0 ) => Math.sqrt( a * a + b * b + c * c ); // Math.hypot makes garbage

// Driftwood you can bump into, climb and fish from. Each log is a row of circles along its bent trunk, repeated with the sea's tiles.
import { L, LOGS, aground } from './world.js';
import { uRide } from './gfx.js';
import { tideAt } from './tide.js';
export const EYE = 1.55;
const NS = 40, floor = Math.floor, sqrt = Math.sqrt;
export function createWood( { spines } ) { // spines: per log, [ height, sideways, radius ] at 41 places along it
	const all = LOGS.map( ( g, i ) => ( { ...g, c: Math.cos( g.yaw ), s: Math.sin( g.yaw ), S: spines[ i ] } ) ), hit = { log: null, x: 0, z: 0, off: 0, along: 0, y: 0, r: 0, top: 0 };
	const bob = ( g, t ) => Math.sin( t * .5 + g.x ) * .10 + Math.sin( t * .83 + g.z ) * .06; // the same as in the shader
	let dip = 0, dv = 0, on = false, lx = 1e6, lz = 1e6;
	// The log at ( x, z ), widened by m metres: fills hit and returns it, or null.
	const find = ( x, z, m, t ) => {
		for ( let i = 0; i < all.length; i ++ ) { const g = all[ i ], ox = L * floor( ( x - g.x ) / L + .5 ), oz = L * floor( ( z - g.z ) / L + .5 ), dx = x - g.x - ox, dz = z - g.z - oz, h = g.len / 2 + m; if ( dx * dx + dz * dz > h * h ) continue;
			const a = dx * g.c - dz * g.s, b = dx * g.s + dz * g.c; if ( Math.abs( a ) > h ) continue; const f = Math.max( 0, Math.min( .9999, a / g.len + .5 ) ) * NS, k = floor( f ), u = f - k, S = g.S, o = k * 3, py = S[ o ] + ( S[ o + 3 ] - S[ o ] ) * u, pz = S[ o + 1 ] + ( S[ o + 4 ] - S[ o + 1 ] ) * u, r = S[ o + 2 ] + ( S[ o + 5 ] - S[ o + 2 ] ) * u, off = b - pz;
			if ( Math.abs( off ) > r + m || aground( g.x + ox, g.z + oz ) ) continue; // no logs over shallow ground, as in the shader
			hit.log = g; hit.x = g.x + ox; hit.z = g.z + oz; hit.off = off; hit.along = a; hit.r = r; hit.y = g.y + py + bob( g, t ) + tideAt( hit.x, hit.z ) - ( hit.x === lx && hit.z === lz ? dip : 0 ); hit.top = hit.y + sqrt( Math.max( r * r - off * off, r * r * .30 ) ); return hit; }
		return null;
	};
	return { all, bob, find, get on() { return on; },
		over: ( x, z, m = 0 ) => find( x, z, m, 0 ) !== null,
		stands: ( p, t ) => { const h = find( p.x, p.z, .12, t ); return h !== null && p.y > h.top + .8 && p.y < h.top + 2.2; },
		// Keeps the swimmer out of the trunk, lifts them onto it from the surface and carries them with it. rise: Space held.
		update( p, dt, t, rise = false ) {
			const h = find( p.x, p.z, .40, t ), e = Math.min( 1, dt * 7 ); let stand = false;
			if ( h ) { const top = h.top, foot = Math.abs( h.off ) < h.r + .12;
				if ( foot && p.y > top + .75 ) { if ( p.y < top + EYE ) p.y += ( top + EYE - p.y ) * Math.min( 1, dt * 12 ); else if ( ! rise && p.y < top + 2.6 ) p.y += ( top + EYE - p.y ) * Math.min( 1, dt * 5 ); stand = p.y < top + 1.95; }
				else if ( Math.abs( h.off ) < h.r + .34 && p.y > - .55 ) { p.y += Math.min( 3.6 * dt, top + EYE - p.y ); const vy = p.y - h.y, w = ( h.r + .16 ) * ( h.r + .16 ) - vy * vy, k = w > 0 ? sqrt( w ) - Math.abs( h.off ) : 0; if ( k > 0 ) { const q = h.off < 0 ? - k : k, g = h.log; p.x += q * g.s; p.z += q * g.c; } } // climbing out, along the bark and not through it
				else { const vy = p.y - h.y, d = sqrt( h.off * h.off + vy * vy ) || .001, need = h.r + .40; if ( d < need ) { const g = h.log, end = g.len / 2 + .40 - Math.abs( h.along ); if ( end < need - d ) { const k = h.along < 0 ? - end : end; p.x += k * g.c; p.z -= k * g.s; } else { const k = ( need - d ) / d; p.x += h.off * k * g.s; p.z += h.off * k * g.c; p.y += vy * k; } } } // whichever way out is shorter
				if ( stand ) { if ( ! on ) dv += .32; lx = h.x; lz = h.z; } }
			on = stand; dv += ( ( on ? .055 : 0 ) - dip ) * 26 * dt - dv * 3.2 * dt; dip += dv * dt; if ( ! on && Math.abs( dip ) < .002 && Math.abs( dv ) < .01 ) { dip = dv = 0; if ( h === null ) lx = lz = 1e6; }
			uRide.value.set( lx, lz, dip ); return on;
		} };
}

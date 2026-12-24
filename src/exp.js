// Fishing level: how much experience each level asks for. Edit the table to change the pace; nothing else has to be touched.
export const TOP = 99;
// The first number leads from Lv.1 to Lv.2, the last from Lv.98 to Lv.99. A usual outing brings 18 to 22.
export const EXP = [
	  60,  140,  225,  315,  415,  520,  620,  730,  840,  950, // Lv.1 to 11: 4,815 in all
	1070, 1180, 1300, 1420, 1550, 1670, 1800, 1930, 2050, 2200, // Lv.11 to 21: 20,985 in all
	2300, 2450, 2600, 2700, 2850, 3000, 3150, 3250, 3400, 3550, // Lv.21 to 31: 50,235 in all
	3700, 3850, 4000, 4150, 4300, 4400, 4550, 4700, 4850, 5000, // Lv.31 to 41: 93,735 in all
	5150, 5300, 5450, 5650, 5800, 5950, 6100, 6250, 6400, 6550, // Lv.41 to 51: 152,335 in all
	6700, 6900, 7050, 7200, 7350, 7500, 7700, 7850, 8000, 8150, // Lv.51 to 61: 226,735 in all
	8350, 8500, 8650, 8800, 9000, 9150, 9300, 9500, 9650, 9800, // Lv.61 to 71: 317,435 in all
	10000, 10150, 10350, 10500, 10650, 10850, 11000, 11200, 11350, 11550, // Lv.71 to 81: 425,035 in all
	11700, 11900, 12050, 12250, 12400, 12600, 12750, 12950, 13100, 13300, // Lv.81 to 91: 550,035 in all
	13450, 13650, 13800, 14000, 14150, 14350, 14550, 14700, // Lv.91 to 99: 662,685 in all
];
export const need = l => EXP[ l - 1 ] ?? 0; // from level l to the next; 0 at the top
// The level reached with so much experience, and how far it is to the next one.
export const levelOf = xp => { let l = 1; while ( l < TOP && xp >= need( l ) ) xp -= need( l ++ ); return l < TOP ? { level: l, at: xp, of: need( l ) } : { level: TOP, at: 1, of: 1 }; };
const totalOf = l => { let s = 0; for ( let i = 1; i < l; i ++ ) s += need( i ); return s; };
// Purses filled under the first, quicker rule ( 30 + 22 a level, up to Lv.50 ) keep their level and their share of the way to the next.
export const CURVE = 2, carryOver = xp => { let l = 1; const was = l => 30 + 22 * ( l - 1 ); while ( l < 50 && xp >= was( l ) ) xp -= was( l ++ ); return totalOf( l ) + ( l < 50 ? Math.floor( xp / was( l ) * need( l ) ) : 0 ); };

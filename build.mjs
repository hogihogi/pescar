// Bundles src/ and three.js into one self-contained index.html.
import { build } from 'esbuild'; import { readFileSync, writeFileSync } from 'node:fs'; import { gzipSync } from 'node:zlib';
const at = p => new URL( p, import.meta.url ).pathname;
const r = await build( { entryPoints: [ at( 'src/main.js' ) ], bundle: true, minify: true, format: 'esm', target: 'es2022', write: false, legalComments: 'none' } );
const js = r.outputFiles[ 0 ].text.replace( /<\/script/gi, '<\\/script' ), page = readFileSync( at( 'src/page.html' ), 'utf8' ).replace( '/*APP*/', () => js );
const html = page.replace( '<!DOCTYPE html>', d => `${ d }\n<!-- Contains three.js 0.188.0, https://threejs.org\n${ readFileSync( new URL( '../LICENSE', import.meta.resolve( 'three' ) ), 'utf8' ).trim() }\n-->` ); // the MIT licence asks for this notice in every copy
writeFileSync( at( 'index.html' ), html ); console.log( `index.html ${ ( html.length / 1024 ).toFixed( 0 ) } KB minified, ${ ( gzipSync( html ).length / 1024 ).toFixed( 0 ) } KB gzipped` );

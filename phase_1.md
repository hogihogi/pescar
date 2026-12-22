Build a real-time fantasy underwater scene that runs in the browser. It only needs to look beautiful and let me fly a free camera through it.

REQUIREMENTS (must always be met)
- All fish must be procedurally generated (no pre-made models)

PRIORITIES (in this order when they conflict)
1. Visual quality
2. Stable frame pacing at the target spec
3. Natural fish movement and behavior

CONSTRAINTS
- Use Three.js/TSL.js or other engines.
- WebGPU rendered.
- Everything procedural: no texture/model files. Deliverable is a single self-contained index.html. Report minified size.
- Zero per-frame JS allocations (no GC stutter). Preallocate all buffers.

TARGET
- Windows 11 25H2, Chrome 157, RTX 5070 Ti, Ryzen 7800X3D, 180 Hz monitor
- 2560×1440 at full resolution. GPU frame time ≤ 11 ms average, no frame > 16.7 ms during a scripted 60 s fly-through.

SCENE
- Dense crinoids hanging from floating driftwood, swaying, with sparkling green/gold specks
- Strong depth fog/absorption: cyan near the surface → deep blue in the distance
- God rays, animated caustics, wavy surface visible from below
- Rock canyons, arches and overhangs; floating boulders
- Jurassic marine flora, sponges and corals in iridescent purple/pink and magenta
- Animated life: Jurassic fish only, fish schools, rising bubbles, drifting particles
- Set pieces: skeletons of Jurassic marine animals, scattered seashells
- World bounds: solid seabed, horizontal limits never visible
- Above water: camera rises up to ~2 m, open sky, ocean to the horizon

CONTROLS
WASD move, Arrow keys look around (no pointer lock), Space/Shift up/down, Ctrl to toggle acceleration (tap on/off)

VERIFICATION
- Visual critic: a separate subagent that sees ONLY the your renders, never your code or reasoning. Give it 6 fixed camera poses, rendered at 2560×1440 in GPU-accelerated Chrome, plus a short recording of the fly-through to catch shimmer, aliasing, popping and banding. It returns prioritized, concrete defects. Iterate until it reports nothing above "minor".
- Performance: GPU timestamp queries plus a frame-time log from the scripted fly-through. Report average, 99th percentile and max.

DONE WHEN: both verification gates pass. Deliver index.html, the perf report and the critic's final review.
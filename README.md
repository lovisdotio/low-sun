# Low Sun

Drive a sea-green coupé through four worlds, from the coast at golden hour to the wet streets of Neon Bay. Weave through traffic in free drive or line up a chain reaction in one of eight crash junctions.

**[Play Low Sun](https://low-sun-five.vercel.app/?demo=0)** · [Night drive](https://low-sun-five.vercel.app/?demo=0&monde=neon) · [Junction map](https://low-sun-five.vercel.app/?mode=carrefour)

[![Low Sun gameplay trailer narrated by Murphy](media/low-sun-cover.jpg)](https://low-sun-five.vercel.app/trailer.html)

[Watch the gameplay trailer](https://low-sun-five.vercel.app/trailer.html) · [MP4 at 1080p60](media/low-sun-trailer.mp4) · [English captions](media/murphy.en.vtt)

Murphy narrates this 31.5-second trip through all four worlds, with *Twelve Inch Sunrise* and *Getaway Groove* on the radio. [Open the main menu](https://low-sun-five.vercel.app/) to pick a mode.

## Where to drive

- **Low Sun Coast** has cafés, piers and a seafront boulevard in the evening sun.
- **Neon Bay** takes you under the skyway, past lit shopfronts reflected on wet asphalt.
- **Iron Docks** winds through the harbour, between container stacks, cranes and wire fences.
- **Red Mesa** crosses desert canyons on bridges lined with breakable guardrails.

The eight junctions are Rush Hour, Gate Queue, Bridge Jam, Work Zone, Dockside Ring, Night Line, Switchback T and Night Convoy. Earn bronze to open the next junction. Records and medals stay in your browser.

## Controls

| | |
|---|---|
| Steer | Arrows, WASD or ZQSD · left stick |
| Accelerate | Up · RT |
| Brake / drift | Space or Down · LT |
| Roll in mid-air | Left / Right |
| Crash junctions | J |
| Worlds | Tab |
| Watch the demo from the title screen | V |
| Profile / leaderboard | P / L |
| Next radio track / mute | R / M |
| Phone | tilt or swipe to steer, one finger to accelerate, two to brake |

From the title screen, use the arrow keys and Enter, a gamepad or the buttons on screen. In demo mode, touch a control to take over. For a direct start, use `?demo=0` for free drive, `?mode=carrefour` for the map, `?demo=1&monde=neon` for the night demo or `?mode=normal` for assisted driving.

## Run locally

Serve the repository root over HTTP.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open http://127.0.0.1:8000/ in a WebGL 2 browser. The game includes a ready-to-use engine bundle. The hosted version uses Focal, a commercial typeface. To use a licensed copy, put `Focal-Upright-VF_wght.ttf` next to `index.html`. Otherwise the browser uses a system font.

## Work on the game

- Open `http://127.0.0.1:8000/?demo=0&source=1` to use the ES modules in `src/` directly.
- After editing the engine or the mesh packs in `decor/`, run `python3 atelier/horizon/assembler.py` from the repository root. Use esbuild 0.28.2 on your PATH or point `ESBUILD_BINARY_PATH` at it. Commit the refreshed `pilotage.js` and `index.html` together.
- With Node 26, run `node tests/check.mjs` for the offline checks. Add `--glsl` to compile shaders with `glslc`.
- See [the French technical notes](NOTES-fr.md) and [the capture tools](capture/README.md) for more detail.

## Rendering and simulation

The simulation runs at 120 Hz. WebGL 2 draws the street with instanced geometry and loads the detailed props for the active world. The player car is a mesh. Nearby traffic uses signed distance fields. Both share the same shader functions for creases, roof collapse and bent panels. Detached panels keep the shape they had at impact. Roadside barriers break into sections.

The title art and interface graphics were made with Nano Banana 3. The audio includes engine and impact samples, radio tracks and Murphy’s voice.

## Licence

MIT

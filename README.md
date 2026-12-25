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

## Optional phone wheel

For a single driver on a shared screen, serve the [Controller+ SDK](https://github.com/controller-plus/sdk/tree/ae799eefe9eb24729b8b618383e7f55287abbe8f) alongside the game. From the repository root, with a free sibling directory named `sdk`, run

```sh
git clone --depth 1 --branch v0.40.2 https://github.com/controller-plus/sdk.git ../sdk
rev=ae799eefe9eb24729b8b618383e7f55287abbe8f
test "$(git -C ../sdk rev-parse HEAD)" = "$rev" &&
  mkdir -p wheel/sdk &&
  git -C ../sdk archive "$rev" src LICENSE.md | tar -x -C wheel/sdk
python3 -m http.server 47341 --bind 127.0.0.1
```

Open http://127.0.0.1:47341/wheel/ and choose **Phone wheel**. **Connect** opens one room. Scan the code on the computer with your phone camera and tap **Join in your browser**, then **Play** or **Skip**. You can also use **Enter Code** on controller.plus. No app or account is needed.

- Turn the phone sideways. Use **Up**, **Down** and **Start** for the highlighted title choice. Check for **P1 Phone** on both screens.
- Drag the wheel or tap **Tilt** and centre the phone. Steer in the air to roll. Use the right pedal for gas and the left to brake. Brake and turn to drift. The **Gas** and **Brake** keys also work with the stick in Gamepad mode.
- **Skip** advances the intro or crash. **Start** retries. **Select** opens worlds or junctions. **Pause** offers more routes, profile and audio controls. Use the result keys to retry or move on.
- A drop releases the controls and pauses the game. Return in the same phone tab or choose **Disconnect** on the game screen to keep playing locally. Pairing disables local Top 100 and crash record writes for that drive page. Local profile progress and medals still work.

Only **Connect** or **Retry** imports the local `wheel/sdk/src/relay-host.mjs` and its relative modules. It posts the game ID and name and one seat to `https://controller.plus/relay/api/rooms` and uses the returned Controller+ WebSocket for pairing, input and private control layouts. No relay discovery or direct peer link is used by the game. The service sees network and session details, controller input and any phone nickname. Scores, profiles and game assets stay on the computer.

The phone opens the current controller from controller.plus. Its [usage counts](https://github.com/controller-plus/sdk/blob/ae799eefe9eb24729b8b618383e7f55287abbe8f/docs/shipping.md) cover first open, join method, minutes, mode and look changes with a random browser ID, subject to Do Not Track and Global Privacy Control. Keep `wheel/sdk/LICENSE.md` and the SDK notices with any enabled copy (Controller+ SDK Integration License 0.1). To disable, omit `wheel/` and use the usual root URL. The root needs no SDK.

Run `node tests/wheel.mjs` offline. For the optional sandboxed Chromium test, keep the server above running, install only the sibling SDK's test prerequisites with `(cd ../sdk && npm ci --ignore-scripts --omit=dev --no-audit --no-fund)`, then run `node tests/wheel-browser.mjs`. The test substitutes a loopback fixture for room creation and joins it with a simulated browser phone.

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

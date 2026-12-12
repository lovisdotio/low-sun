# Low Sun

A driving and crash game that runs in a browser tab. Raw WebGL2, no engine, no build step.
A '70s sea-green coupé, five worlds at golden hour and at night, eight crash junctions, and slow-motion pile-ups that you can steer in mid-air.

**Play it: https://low-sun-five.vercel.app**

![Low Sun](media/title.jpg)

**Watch the best crashes:** [media/low-sun-best-crashes.mp4](media/low-sun-best-crashes.mp4)

## What's in it

- **Crash junctions**: eight challenges (Rush Hour, Gate Queue, Bridge Jam, Work Zone, Tulip Ring, Night Line, Switchback T, Head-On Dike). Hit the traffic as hard as you can. Bronze, silver and gold medals, and each medal unlocks the next junction.
- **Free drive** with collisions, drifts, jumps and air control. Drift metres, flight metres and full rotations score points.
- **Five worlds**: Low Sun Coast, Neon Bay, Iron Docks, Red Mesa and Tulip Polder.
- **Crashes**: a small rigid-body solver with crumple zones, roofs that flatten on landing, detachable parts and a camera director that picks a new angle for each impact.
- **Sound**: sampled engine and impacts, a funk and disco car radio, and Murphy, the on-board voice, with subtitles.
- **Demo mode**: the game plays itself until you touch a control.
- Plays on a computer, with a gamepad or on a phone (tilt to steer).

## Controls

| | |
|---|---|
| Steer | Arrows, WASD or ZQSD · left stick |
| Accelerate | Up · RT |
| Brake / drift | Space or Down · LT |
| Roll in mid-air | Left / Right |
| Crash junctions | J |
| Worlds | Tab |
| Watch the demo | V |
| Profile / leaderboard | P / L |
| Next radio track / mute | R / M |
| Phone | tilt or swipe to steer, one finger to accelerate, two to brake |

URL options: `?mode=carrefour` opens the junction map, `?demo=1` starts the demo, `?demo=1&monde=neon` the night demo, `?mode=normal` a calm drive.

## Run it locally

No dependencies. Serve the folder with any static server:

```
python3 -m http.server 8000
```

then open `http://localhost:8000`. The interface font (Focal, a commercial typeface) is not included: drop `Focal-Upright-VF_wght.ttf` next to `index.html` if you have a licence, otherwise the system font is used. Records and progress stay in the browser's local storage.

Offline checks (Node 26): `node tests/check.mjs` runs the eight junctions, the demo and the controls headless, with the real game modules.

## How it is made

- Plain ES modules and WebGL2, 120 Hz simulation clock, adaptive render resolution.
- The world is described along the road and drawn with instanced geometry. Traffic cars are ray-marched signed distance fields; the player's car is a mesh with clear-coat shading, a live reflection cube and vertex-shader damage.
- Pedestrians are baked vertex animations that turn into small ragdolls when hit.
- Title art and interface titles were made with Nano Banana 3, sounds and radio with ElevenLabs, all through fal.
- `capture/` holds the deterministic film tools: `takes2.mjs` runs hundreds of crashes headless and scores them, `edit_best.js` is the cut of the trailer.

Source comments and `NOTES-fr.md` are in French.

## Licence

MIT

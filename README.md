# Bike Cambridge

Begin on King’s Parade, ride north past the chapel, or cross Garret Hostel Bridge towards the Backs. This is a free-roaming 3D game set in roughly one square kilometre of central Cambridge. It uses the road graph and all 30 city tiles from Hem Chand’s original prototype.

## Your first ride

Hold **W** to pedal. Release it to coast, and brake before turning into a narrow lane. You start over the handlebars. Press **C** to cycle through two chase cameras and back to the saddle. Open **Rides & map** with **M**. Choose any of 14 places, then **Navigate** for directions or **Start here** to see the view from that spot. Follow the gold dots to the next ring. The route updates if you take another turn.

For a guided introduction, press **V** to ride from the Corpus Clock north along King’s Parade, past Trinity and St John’s to the Round Church. Or choose **Across the Backs** in the map for a slower crossing of Garret Hostel Bridge, with a glance along the Cam. Drag to look around. Pedal, brake or steer to take over at any time.

For a timed ride, choose **College sprint** for a short run to the Round Church, **Over the Cam** for a ride from the Backs to Silver Street, or **Christmas post** for six stops in the snow. The clock starts when you move. The game remembers visited places, sound preference and best times in browser storage when available. Game progress stays on this device.

| Action | Keys or gesture |
| --- | --- |
| Pedal and brake | W and S, or up and down arrows |
| Steer | A and D, or left and right arrows |
| Change gear | 1 for hills, 2 for town, 3 for speed, or G to cycle |
| Start or leave the college ride | V |
| Hide controls and restore them | H |
| Toggle full screen when supported | X |
| Sprint | Hold Shift while pedalling. Coast to recover. |
| Ring the bell | Space or B |
| Look around or behind | Drag the scene or hold Q |
| Cycle through chase, handlebar and high views | C |
| Choose afternoon, sunset, twilight, Christmas or rain | T |
| Open map and rides | M |
| Reset on the road | R |
| Toggle sound | F |
| Pause, help and resume | Esc or P |

On a touchscreen, use the on-screen arrows and pedal and brake buttons. Tap the speedometer to change gear. Hold the pedal for about two seconds to sprint. Drag the scene to look around. Landscape gives you a wider view.

## Build and play

Use Node.js 22.12 or later and npm. From the project root, run

```sh
cd web
npm ci
npm test
npm run build
```

Open `web/dist/index.html` in a current browser, or serve the contents of `web/dist` from any static host. The build packs the scene, maps, artwork, decoder and renderer into a single HTML document. It needs no API key, server logic or live map requests. Use a host that allows inline scripts, import maps and blob modules. If your file manager displays a preview, download the file and open it in the browser itself.

Run `npm run dev` from `web` for development. Run `npm run preview` after building to check the production file over HTTP. The production loader requires the browser’s gzip DecompressionStream API. Hardware acceleration is recommended. WebGL 2 provides dynamic lighting and shadows. A lower-resolution software renderer runs when WebGL 2 is unavailable.

## Changing the game

- `web/src/cityData.js` decodes the tiles, indexes roads and walls, and defines landmarks, views, bridge profiles and ride checkpoints. Coordinates are local metres, east along x and north along negative z.
- `web/src/scenic.js` steers the two scenic rides using the same pedals, brakes and collision checks as manual play.
- `web/src/ride.js` handles the bike and timed rides. Steering depends on speed. Drag, rolling resistance and the grade of a bridge act even when the rider coasts.
- `web/src/architecture.js`, `parade.js`, `river.js`, `street.js`, `locals.js`, `cyclist.js`, `cockpit.js` and `materials.js` build the scenery and moving characters. The façade and foliage artwork is under `web/public/art`.
- `web/src/world.js` controls cameras, lights and rendering. `software.js` renders the same scene with a smaller set of visual effects.
- `web/src/ui.js`, `cartography.js` and `sound.js` control the interface, navigation and mechanical sounds.
- `web/tests/ride.test.mjs` checks city geometry, bridge profiles, physics, collisions, each timed course and routes in both directions between every pair of landmarks.
- `web/scripts/build.mjs` makes the portable file. Keep the imports and packaging map in sync if adding dependencies. The original `pipeline/build_cambridge.ipynb` is included for map work. It is not required to build or play.

## Scope and credits

The street layout and building footprints anchor an artistic reconstruction. The façades, trees, bridge slopes and street furniture are interpretations. Cyclists, walkers and punts are ambient characters. The game simplifies traffic, access restrictions and collision physics. Routes may cross places where cycling or public access is restricted in real life. Use the map for play only.

Original, AI-assisted artwork and soundscapes are bundled locally. The shopfronts, gates and foliage are artistic reconstructions. The market, river and rain loops are designed ambience. Web Audio synthesises the mechanical sounds as you ride.

Game code is under the [MIT licence](LICENSE). Map data is credited to [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) and the [Overture Maps Foundation](https://docs.overturemaps.org/attribution/). The original map files retain their respective data licences. Rendering uses [Three.js](https://github.com/mrdoob/three.js/blob/dev/LICENSE) and the original project’s [Draco decoder](https://github.com/google/draco/blob/main/LICENSE). This is an independent game.

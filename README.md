# Bike Cambridge
This is my hobby project, in which I am trying to recreate the Cambridge University biking experience as realistically as possible. This project is currently a 1 km by 1 km pilot, but later I am planning to expand it throughout Cambridge city and am actively looking for contributors. Feel free to get in touch if you are interested in collaborating on this project.
Begin on King’s Parade, ride north past the chapel, or cross Garret Hostel Bridge towards the Backs. This is a free-roaming 3D game set in a 1 km × 1 km square around King’s College. It uses the road graph and all 30 city tiles from Hem Chand’s original prototype.
## Your first ride
Hold **W** to pedal. Release it to coast, and brake before turning into a narrow lane. You start over the handlebars. Press **C** to cycle through two chase cameras and back to the saddle. Open **Rides & map** with **M**. Choose any of 16 places, then **Navigate** for directions or **Start here** to see the view from that spot. Follow the gold dots to the next ring. The route updates if you take another turn.
For a guided introduction, press **V**. Ride through Wilkins Gate, look across the Front Court towards the Henry VI fountain, Gibbs Building and chapel, then follow the path to King’s Bridge. The other two scenic rides on the map take you north past Senate House, Trinity and St John’s to the Round Church, or across Garret Hostel Bridge with a glance along the Cam. Drag to look around. Pedal, brake or steer to take over at any time.
For a timed ride, choose **College sprint** for a short run to the Round Church, **Over the Cam** for a ride from the Backs to Silver Street, or **Christmas post** for six stops in the snow. The clock starts when you move. The game remembers visited places, sound preference and best times in browser storage when available. Game progress stays on this device.
| Action | Keys or gesture |
| --- | --- |
| Pedal and brake | W and S, or up and down arrows |
| Steer | A and D, or left and right arrows |
| Change gear | 1–8 to select, [ and ] to shift down and up, or G to cycle |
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
- `web/src/cityData.js` decodes the tiles, indexes roads and walls, and defines landmarks, views, bridge profiles and ride checkpoints. Coordinates are local British National Grid metres. The map rotates the 1,000 m square to align it with geographic north.

# KKC Christmas Party

One offline-capable Christmas raffle for Duck Race and Wheel of Names. Both games share a participant roster, eligibility rules, sound library and draw history. Use one organizer computer and an optional presentation window on a second display. The production bundle includes local fonts, illustrations, fourteen original WAV and lossless FLAC recordings, the spreadsheet importer and offline cache.

![Pascua de Navidad dashboard](artwork/pascua-dashboard.webp)

[View the mobile layout](artwork/pascua-mobile.webp)

## Run locally

Use Node.js 24 and npm. From this folder run the following commands.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite for development. For a rehearsal or party, use the production build so offline caching is enabled.

```sh
npm run build
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

Open [the local event](http://127.0.0.1:4173). Keep the terminal open. Use the same address, port and browser profile every time. The dev site, preview site and hosted site have independent data. Opening the HTML file directly does not provide a secure browser origin.

## Deploy to Vercel

Import the project folder as a Vite project, set Node.js 24, use `npm ci`, build with `npm run build` and publish `dist` at the site root. No environment variables or route rewrites are needed. Open the HTTPS production URL before the event. Use one stable production URL instead of switching between deployment previews.

## Before the party

1. Open **Settings**. Set the event name, volumes and display options. Check for **Ready for offline use**. Wait for this on the production site, then disconnect the network and reload once to verify it. A normal browser profile with persistent site data is recommended. After an update, close all event tabs and reopen while connected.
2. Test **Demo Race** and **Demo Spin**. Both use eight sample entries and three winners without changing real eligibility, history or statistics. In manual mode, dismiss each wheel announcement and press **Spin** to continue.
3. Add names in **Participants**. Use one per line or import a UTF-8 CSV or Excel .xlsx file. The importer uses the Name, Full Name or Participant Name column from the first sheet, falling back to the first column. Save legacy .xls workbooks as .xlsx. Review the preview and confirm same-name entries only for distinct people. Each gets an ID and duck. The short ID disambiguates matching names.
4. In **Settings**, download a JSON backup before starting. Keep backups private because they include participant names. Restore replaces the current event after confirmation. Browser data can be lost when a profile is deleted, storage is cleared or the browser evicts site data.
5. Use extended desktop mode. Click **Present** and allow the popup. The audience window opens at the available screen size and requests fullscreen automatically where permitted. If prompted, click anywhere in that window or press **F**. To move it to another display, exit fullscreen with **F** if necessary, drag it to the projector, then press **F** there. Leave the organizer on the laptop. Both windows must share the same origin and browser profile. BroadcastChannel does not synchronize separate computers. Use the organizer for audio. The browser requires interaction to start sound. After refreshing a draw, interact with the organizer controls again.

## Move to another laptop

For a local setup, copy the project source and lockfile and run the install and build commands above before the event. An existing production build can also be served from the root of a static server on loopback. For a hosted setup, visit the same HTTPS production site on the new laptop while connected. Open Settings on the new laptop, verify **Ready for offline use**, then test a reload with Wi-Fi off.

Download **KKC-backup.json** from the original organizer after the current draw is closed. Copy it privately to the other laptop. Back up any event already on the destination, then choose **Settings → Restore JSON**, review the counts, and confirm. Check participant counts, draw history, eligibility and sound previews. The backup includes uploaded audio and pictures. Keep the two machines separate during the live event. A copied file is a snapshot and subsequent draws do not sync between computers.

## Operating limits and recovery

- Participants shows 50 rows per page. Click the Participant heading to switch between alphabetical and registration order. Search spans all pages and bulk actions apply to matching selected entries. A duplicate warning compares normalized Unicode names, spacing and capitalization. Each confirmed duplicate still receives its own ID.
- Use one visible name of up to 256 characters per line. CSV and XLSX imports accept up to 5 MiB. For large workbooks, export a single names column to UTF-8 CSV. The XLSX directory check limits expanded data to 32 MiB and 1,500 entries.
- New recordings support mono or stereo, up to 16 MiB and five minutes per file. For compatibility, backup restoration accepts mono or stereo recordings up to 64 MiB and 15 minutes each. Images accept PNG, JPEG or WebP up to 10 MiB and 32 megapixels. Backup imports have a 384 MiB limit. Test older custom files on the destination before retiring your original copy.
- The projector follows the saved draw. Only the organizer can use shortcuts to start, pause or mute. Fullscreen and Escape remain available on the projector. Reopen the presentation from the organizer if a display disconnects.
- If offline readiness fails, reconnect and reopen Settings. The worker checks for missing files and fetches matching copies. If a new build is available, finish the draw, close all KKC windows and reopen online. Do not clear browser storage. If storage is full, free other disk space and retry the failed action. Keep the original backup until a restore has succeeded.
- Publish the entire build together. Use a root URL, serve the generated files unchanged, and allow revalidation of `sw.js` and `index.html`. Only hashed files under `assets/` should receive immutable caching. A host CSP must allow local scripts, fonts and connections, data images, inline component styles and blob workers for the Excel reader. Test any host-specific policy with imports, audio and an offline reload.

## Festival display

The dashboard, games, participant list, history and settings share the Pascua de Navidad theme. The wide banner appears on the dashboard only. Open **Present** or **Open Presentation** from the dashboard to show the full-screen Pascua de Navidad poster with the December 20 celebration date, KKC Worship Hall and Luke 2:10–11. The poster uses the event logo from Settings and the celebration title on the KKC artwork. Before a draw, switch the organizer between Duck Race and Wheel of Names to change the presentation preview. An uploaded race background replaces the default village and bridge. The river and race markers stay visible.

To reduce motion, enable the device’s reduced-motion preference. This turns off decorative animations, camera zoom, moving scenery, speed streaks, and confetti. The wheel displays its final position without rotating, ducks still race on the same clock, and the presentation still cycles through long results lists. The **Confetti & fireworks** switch in Settings controls the celebration independently when motion is enabled.

![Christmas race with live leaderboard](artwork/pascua-race.webp)

![Christmas winner reveal](artwork/pascua-winners.webp)

![Wheel setup](artwork/pascua-wheel.webp)

![Wheel of Names on the projector](artwork/pascua-wheel-presentation.webp)

![Wheel winner announcement](artwork/pascua-spin.webp)

![Wheel announcement on the projector](artwork/pascua-project.webp)

View the [Duck Race setup](artwork/pascua-setup.webp), [Participants](artwork/pascua-participants.webp), [Winner History](artwork/pascua-history.webp), [Settings](artwork/pascua-settings.webp) and [full-screen event poster](artwork/pascua-presentation.webp).

## Event sounds

Open **Settings → Event sounds**. Press Play on any row for a sound check. Only one preview plays at once. Upload MP3, WAV or OGG audio for any of the fourteen cues. The browser checks that it can decode a replacement before saving it. The speaker icon mutes one cue. The circular arrow restores its built-in sound and clears its mute. **Reset all sounds** clears all uploads and per-cue mutes.

- The **Audio levels** sliders control music and effects separately. Use **Levels** during either game or the winner reveal. The setup switches apply to that game. **Mute all** and **M** control both channels together.
- The organizer plays the audio. The presentation window stays silent, including when its keyboard controls are used. Select the correct output device on the organizer computer. Enable sound with a click on the organizer after a browser reload. For a clean rehearsal, use **Demo Race** with the production site offline.
- The wheel launch and mechanical click have their own recording slots. A quiet musical transition and brief drumroll leave room for the slowing clicks. On crowded wheels, clicks follow evenly spaced segment boundaries chosen to keep them at least 40 milliseconds apart. The chime and applause follow the stopped wheel.
- The instrumental and river loop. The music dips under the whistle, quacks and winning stretch. The suspense loop fades in with ten seconds left, accompanied by clock ticks. The crowd swells in the last three seconds. Races of ten seconds or less begin directly with suspense. Each winning position has its own scheduled victory chime. Rapid finishes shorten chimes and reduce their level. The last chime leads into a fanfare, a drumroll before the results appear and applause at the reveal. Subsequent manual reveals replay the drumroll and applause.
- Short cues fade to fit available time. Use short recordings with little leading silence for effects. The browser must support the encoding inside the selected file. Very large recordings need more memory and storage. Audio is stored in IndexedDB under this site's origin. JSON backups include the audio files. Restore replaces the current sound library, including when restoring an older backup with no recordings.
- The files in `public/audio` are original renders. The Christmas instrumental uses the public-domain Jingle Bells melody with a new arrangement and bridge. The other music, instruments and effects use original synthesis. The eight short cues are WAV files. Six larger cues use lossless FLAC. To regenerate them, run `node scripts/render-audio.mjs` with FFmpeg available on PATH or set the `FFMPEG` environment variable to its executable. FFmpeg is only used when regenerating the audio. No audio downloads, third-party samples or streaming services are required.

## Running a draw

### Duck Race

Select **Start Race** on the dashboard. Choose a winner count and race duration in seconds. The title is optional. Expand the participant picker to leave people out for this draw. Start the race from setup. Use **Reveal results one by one** in Settings for a staged results board.

The ducks start together at the left of the river. Each duck changes speed, drifts across the water and can swim in front of another. The camera follows the group as the village scrolls past. In large fields, the game keeps ducks large and shows a selection of name tags, with the leader in gold. The finish list records everyone who places.

Suspense builds over the last ten seconds. The field tightens with five seconds left, the camera moves closer and the crowd cheers with three left, then the winning ducks sprint for the line. Short races scale these cues to fit. The device’s reduced motion preference turns off the zoom, scenery scroll and bobbing.

### Wheel of Names

Select **Spin the Wheel**. Check the participant list and winner count. Use **Shuffle** to rearrange the selected names. Click anywhere on the wheel, click **Spin** or press **Ctrl + Enter**. The wheel coasts to a stop over eight seconds, with a fixed pointer on the right and the KKC logo in the center. The organizer stays on the setup screen. **Open presentation** shows the audience a synchronized wheel without the controls or duplicate audio.

- **Close** dismisses the announcement. The winner stays in history and the existing previous-winner rules still apply.
- **Remove** takes only the winning entry off the wheel. **Remove all instances** appears when the current wheel contains more than one entry with that name. Matching ignores capitalization and extra spaces. If too few entries would remain for the requested number of winners, the dialog shows how many can still be drawn.
- Removed entries stay unchecked for future wheel draws. Restore eligible entries individually or use **Select all**. These actions keep participant records and never remove other people from Duck Race.

For manual draws, dismiss the announcement and press **Spin** again for the next winner. Automatic mode advances after three seconds. Each entry can win only once per draw. The organizer sees a winner list beside the wheel for multiple winners. The presentation window shows the final results board.

After dismissing a winner, use **Shuffle** again whenever at least two entries remain on the wheel. Between spins, it rearranges the remaining segments on both screens and preserves the locked winner order. Shuffling during the automatic break keeps the next spin on schedule. After the last winner, it prepares the next draw and leaves the results intact.

### Shared eligibility

Use **Previous winners** in either setup or Settings to exclude winners across both games, only within the same game, or allow repeat participation. The setting applies to both games. A person can win only once per draw in all modes. Use **Restore** in Participants to make a person eligible again until a new win. In same-game mode use **Eligibility for** to inspect each game. Dashboard eligibility counts people eligible for at least one game and shows both counts. Disabled participants never enter a draw.

| Shortcut | Action |
| --- | --- |
| Ctrl + Enter | Start from Wheel of Names setup |
| Space | Start from organizer setup or pause and resume a duck race |
| F | Toggle fullscreen |
| M | Toggle sound on the organizer |
| Escape | Leave presentation. Some browsers consume the first press to exit native fullscreen. |

Use **Start Next Race** after a race or **Close** on the wheel summary to return to setup. **Winner History** supports filtering by game, searching, copying, CSV export, printing and voiding draws. Voiding requires confirmation and a reason, keeps the result in the Voided view and removes its effect on eligibility. The duration column is blank for wheel draws.

Older events upgrade automatically on opening or restoring a backup. Earlier draws are classified as Duck Race. Older exclusions apply across both games, and events that allowed repeat winners keep allowing them. Saved settings, participants, history, recordings and locked races are retained.

## Fairness and recovery

- Web Crypto supplies 32-bit integers. Rejection sampling removes modulo bias before each Fisher–Yates swap. Starting positions and the finish order are shuffled independently. The first entrants in the locked order win, up to the selected count.
- Both games lock all winning positions in a transaction before animation. The wheel keeps the entry order separate from its shuffled results. Each spin saves a random stopping offset inside its selected segment. A margin of at least 24% of the segment width on either side keeps the right-hand pointer clear of the dividing lines. Refreshing restores the same order and the current spin or announcement. While all windows are closed an expired spin reveals on reopening before progression resumes.
- An IndexedDB transaction commits the race before countdown. The UI locks editing. Speed changes are independent of winner selection until the final sprint. Each winner reaches the line at their assigned time. The three-second countdown precedes the configured duration. A solo winner crosses just before zero. Multiple winners cross in order over at most the last 0.52 seconds, with the last place at zero. Very short custom races shorten this window further. The scrolling finish list includes every position, even if the display cannot draw a separate frame for every crossing.
- Refresh uses the saved order and timestamps. A running race continues against wall time, including while closed. A paused race stays paused. Avoid changing the system clock during the event. A transactional race ID check prevents duplicate completion in another tab. Unfinished participant forms use session storage. Saved event records and race options use IndexedDB.
- This is a trusted-organizer, client-side application. Someone with direct access to browser developer tools or storage can inspect or alter local data. There is no independent audit server. Keep the organizer computer under staff control.
- For crowded races the renderer draws all ducks, prioritizes leaders for name labels, and limits the leaderboard to six. Large results lists scroll in the projector view. Choose Low quality for slower computers. Rehearse with the actual display resolution and output device.

## Verification and maintenance

```sh
npm run format:check
npm test
npm run build
npm run test:e2e
```

The unit suite covers sampling, winner uniqueness, eligibility, restoration, migration, voids, demo isolation and 500-duck trajectories, including depth changes, sprint timing and simulated frame skips. Playwright starts or reuses the preview server on port 4173 and uses isolated browser contexts. Tests default to installed Microsoft Edge. Set `BROWSER_CHANNEL=chrome` for installed Chrome. Browser tests cover Excel and CSV, JSON backup and restore, two windows, an offline refresh, resuming, winner history, voiding a draw, 500-person draws, manual and automatic spins, audio timing, pointer accuracy, reduced motion and offline layouts from 320 to 1440 pixels wide. The performance check reports browser animation callbacks during a short sample, which vary with hardware and load.

For a repeatable local performance sample, start the production preview and run `npm run profile` in a second terminal. This runs three isolated Edge sessions, loads 500 synthetic participants and samples the race canvas. See [the readiness report](READINESS.md) for the methodology and limitations.

The [artwork notes](artwork/README.md) contain the generation prompts. The Pascua de Navidad illustrations are bundled as WebP files in `public/`. Run `node artwork/optimize.mjs` to rebuild the original winter artwork and supplied KKC logo. The duck sprites are drawn from local vector paths. The default recordings are generated locally with a Node.js synthesizer. The bundled fonts are DM Sans, Lora, Nunito, Fraunces, Oswald and Fredoka One from Fontsource.

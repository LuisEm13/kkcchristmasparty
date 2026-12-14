# KKC Christmas Party • Production readiness review

14 December 2026 · Local Windows checkout of `LuisEm13/kkcchristmasparty` · baseline `66870f9`

## Release scope

The existing React and Vite app still runs on one organizer computer with an optional second window. Duck Race, Wheel of Names, shared eligibility, participant and audio management, voids, history, import and export remain local. No hosted service or authentication was added. No GitHub push or production deployment was performed.

## Findings and changes

| Area | Finding | Change |
| --- | --- | --- |
| Presenter controls | The projector's Space and M keys could change the organizer's draw or audio. | Restrict these shortcuts to the organizer. Preserve projector fullscreen and exit. Avoid capturing Space on a focused button, summary or link. |
| Draw recovery | A delayed close or reopening could record the current time as the finish time. The persistent history discarded the draw ID. | Record the scheduled finish time including any pause adjustment. Carry forward the draw ID and reject duplicate IDs. Older records without an ID still use their immutable number. The lock and order survive refresh. |
| Persistence | Version 3 skipped validation. The former backup loop could pair metadata with a different revision's files. Separate writes could partially succeed on a synchronous failure. | Validate metadata, win references, duplicate IDs, winner positions, active state and timestamps. Read a backup in one snapshot. Abort failed writes, report quota failures and refuse replacement if a newer revision was committed. |
| Synchronization | Reopening a tab republished unchanged state. Lack of BroadcastChannel could block startup. | Compare commit tokens on refresh. Use readonly transactions for ordinary reads. Fall back to a lightweight storage event. Only an update notification crosses tabs. Both views reconstruct gameplay from timestamps. |
| Participant handling | The management table rendered all avatars and controls. Selection checks repeatedly scanned arrays. Two editors could silently conflict. | Render 50 rows per page, sort on request, search and select across matching pages, check membership with sets, recheck duplicates and edit conflicts at commit. Delete obsolete selection references when removing a participant. |
| Inputs | Empty or control-only names, unsupported files, malformed CSV and unrestricted uploads could reach costly operations. | Normalize duplicate keys, check visible names, extensions, file sizes, image dimensions, workbook directory totals, decoded audio and backup structure. Guard malformed participant drafts. Preserve confirmed duplicates as separate IDs. |
| History | Search built a string of every winner on each pass. Extremely long pages incurred unnecessary layout. | Short-circuit searches, skip layout of offscreen records where supported, preserve print output and avoid CSV work during copy. Check the target before voiding. Voids leave the record visible in the voided filter. |
| Audio | Both games decoded every cue. Slider drags wrote complete snapshots repeatedly. | Prepare only relevant enabled cues, reuse decoded buffers, release ended sources and coalesce volume writes during drags. Preserve Web Locks audio ownership, pause, ducking and cue timing. |
| Rendering | Paused races kept a frame loop running. Repeated resizes cleared the canvas. A fresh copy of the same wheel roster triggered repaint. | Wake paused rendering on changes, reuse label metrics and sprites, limit the atlas, skip unchanged wheel paints and release observers and canvas resources. |
| Offline | A registered worker could report readiness with missing files. Cached versions depended only on the assets. | Generate a sorted asset manifest with SHA-256 integrity metadata. Include worker code in the cache version. Check missing assets in Settings and repair them with matching content. Let updates wait for existing tabs to close. Never force a reload during a game. |
| Layout and effects | Long-lived celebration loops, hidden-page animations and unclear focus increased work or made operation harder. | End celebration particles with a fade, reduce effects on low-resource devices, suspend hidden decorative motion, add search and dialog labels, improve focus and entry ID contrast. Preserve festive artwork, sticky header, responsive wheel and stationary pointer. |
| Build | The initial entry included the live race renderer. Tailwind could scan unrelated files in copied project folders. | Load the live game and workbook code on demand. Preload the game before starting. Scope CSS scanning to UI sources, remove obsolete banner rules and omit the unused WOFF fallback. |

## Fairness, race and wheel

Both games retain the existing Web Crypto rejection sampler and Fisher–Yates shuffle. The transaction locks the full sequence before animation. Each eligible entry has one slot. Confirmed duplicate names are separate entries. Reordering a wheel between spins changes the display order only. Removing matching entries keeps the relative order of the remaining locked entries.

The race keeps the compact overlapping flock, independent depth drift, fixed crossing schedule, camera and final sprint. Ranking and the visible clock use the same elapsed time. The finish log catches batches of crossings when frames are skipped. At high counts a display cannot show a distinct frame or produce a distinguishable sound for every simultaneous finishing duck. The mixer shortens dense chime tails.

The wheel retains eight seconds of forward motion, one acceleration peak, a predetermined in-segment offset and an independent fixed pointer. Click timing comes from the same movement function. Announcement and victory sound follow the stopped frame. Manual and automatic progression share the indexed transaction guard.

## File inventory

- Entry, screen layout and game rendering — `src/main.jsx`, `Dashboard.jsx`, `Setup.jsx`, `Live.jsx`, `track.js`, `Wheel.jsx`, `Festival.jsx`, `style.css`, `party.css`.
- Data, forms and import — `src/model.js`, `store.js`, `migrate.js`, `Manage.jsx`, `Admin.jsx`, `ui.jsx`, `workbook.js`.
- Sound — `src/audio.js`, `library.js`, `AudioSettings.jsx`, `Levels.jsx`, `scripts/render-audio.mjs` and six recordings under `public/audio`.
- Build and verification — `vite.config.js`, `scripts/offline-worker.js`, `scripts/profile.mjs`, `package.json`, `package-lock.json`, `.gitignore`, `README.md`, this report and tests for audio, event flows, draws, migrations and readiness.
- The mathematical motion and spin modules required no changes. Legacy format fixtures remain for migration testing. The retired prize feature has no production route, UI, allocation logic or storage access.

## Dependencies and deployment

All direct packages have a use. No package version upgrades or new application packages were necessary. The existing `fflate` dependency moved to runtime dependencies for lazy XLSX directory checking. Sharp remains an artwork tool. FFmpeg was used separately to convert the larger original audio files. It is unnecessary at runtime or for a normal build.

The lockfile installed with Node 24.12.0 and npm 11.6.2 in a separate clean directory using npm's offline cache. The local Windows install lists three extraneous optional runtime packages associated with native tooling, including on a fresh install. This did not prevent the build. Registry-backed `npm audit` reported zero known vulnerabilities at check time. A static pass parsed 21 source modules and found no static import cycles. A targeted scan found no embedded credentials or unsafe HTML insertion in application code. The review covered source and configuration. It did not include penetration testing.

The app uses hash routes and expects the origin root. No custom Vercel configuration was present. Publish the complete `dist` output without rewriting individual assets. See the README for setup, release rotation, content policy requirements and backup procedures. Browser storage and developer tools remain under the organizer's control. The raffle offers no independent tamper verification.

## Production footprint

File sizes in bytes from the initial local build and the final build. The entry is included in the all-JavaScript row. Only the gzip row is compressed for comparison.

| Measurement | Before | After | Change |
| --- | ---: | ---: | ---: |
| Complete production directory | 5,534,433 | 4,217,306 | −23.8% |
| Audio | 4,161,448 | 2,847,761 | −31.6% |
| Fonts | 172,608 | 153,112 | −11.3% |
| CSS | 49,982 | 49,526 | −0.9% |
| Initial JS entry | 299,695 | 290,431 | −3.1% |
| Initial entry with Node gzip | 98,150 | 94,751 | −3.5% |
| All JS including deferred chunks and worker | 412,614 | 429,126 | +4.0% |

The additional JS includes stricter validation, recovery checks and the offline integrity manifest. The 15,174-byte live screen and the spreadsheet importer load on demand in the UI. The worker still pre-caches all game modules and media. Audio conversion accounts for most of the total savings. Each source WAV and its FLAC replacement produced an identical decoded PCM checksum. The background images already used WebP and SVG. They were retained to avoid another lossy encode.

The final clean install and working build produced **44 identical files**. A separate SHA-256 check matched all 43 paths in the service worker manifest. The worker itself is the 44th file. The project has no separate lint or type-check script. `npm run format:check` uses Prettier, and the production build checks that Vite can resolve and transform all imports.

## Release checks

- The 38 Node tests passed, including both games at 1, 5, 10, 25, 50, 100, 200 and 500 entries. They cover single and multiple draws, locked outcomes, pointer math, last-second crossings, exclusions, voids, older migrations, invalid state and delayed recovery. One test simulated 1,000 alternating draws and verified IDs and win counts after backup restoration.
- The browser accessibility tree showed 340 named interactive controls across six organizer screens at 375 and 1,440 pixels wide. The check found no unnamed controls, page-width overflow, warning or error in those samples. It covers control names and basic layout only.
- The deployment check ran locally on Windows. Tests used headless Microsoft Edge in isolated browser contexts with synthetic data. Display tests cover viewports from 320 pixels wide through 720p, 1080p and 4K presentation sizes. Physical televisions, projectors, speakers, mobile devices and other browser engines still need an on-site rehearsal.
- All **22 Playwright tests passed** against the production preview in 3.7 minutes. They exercised the sticky header, reduced motion, offline cache repair and reopening, custom MP3, WAV and OGG playback, local retention and reset, cue timing, pause and resume, projector recovery with and without BroadcastChannel, locked results after refresh, shuffle, duplicate removal, repeated clicks, the stationary pointer, automatic and manual spins, race crossings, voids and shared eligibility. The two-window checks verified shared results and controls. They did not measure display-to-display latency.
- The browser tests also covered participant drafts, paging, sorting, bulk actions, CSV and Excel imports, duplicate confirmation, migration of a paused draw and JSON restoration. An invalid picture was rejected before replacement. A simulated quota failure during a multi-key restore kept the original event and recording together. An older recording longer than the new five-minute upload limit could be restored.
- `npm run format:check`, `npm test`, `npm run build` and `npm run test:e2e` passed. The production build used Vite 8.4.2.

### Repeated sessions

In the final Edge run, 12 alternating offline games with 50 synthetic participants produced exactly one history record per game. The test advanced the clock to exercise completion and cleanup, then checked for zero pending animation callbacks on the history page after each game. No console warnings or browser errors were observed in this flow.

| Completed games | Dashboard JS heap after forced GC in bytes | DOM nodes reported by CDP | Listeners |
| ---: | ---: | ---: | ---: |
| 4 | 4,877,868 | 2,333 | 194 |
| 8 | 5,023,928 | 2,562 | 194 |
| 12 | 5,140,124 | 2,595 | 194 |

Listener counts were stable. Memory and node counts rose during this short run as the event accumulated history. These observations do not establish long-term memory stability.

## Local performance measurements

These are medians from three fresh Edge contexts per build at 1280 × 720. Runs alternated between local production previews of the original commit and the current build. The original commit was rebuilt in a temporary folder for profiling. Its CSS differed in size by 61 bytes from the original in-place build used for the footprint table.

| Measurement | Before | After |
| --- | ---: | ---: |
| Navigation until the dashboard heading was observed | 391.6 ms | 471.1 ms |
| Offline reload until the same heading | 195.5 ms | 239.3 ms |
| Renderer script time at the initial heading | 74.5 ms | 96.4 ms |
| Submit 500 names to first table rows plus a frame | 449.5 ms | 146.2 ms |
| CDP node count after adding the roster | 19,287 | 6,081 |
| Raw IndexedDB snapshot read | 0.995 ms | 1.120 ms |
| Raw IndexedDB snapshot read and rewrite | 2.210 ms | 2.465 ms |
| Race canvas draws per second with 500 ducks | 57.33 | 59.98 |
| Renderer task time as a share of the race sample | 28.57% | 25.00% |
| JS heap after forced collection during the race | 4.542 MB | 4.587 MB |

The 500-name operation took **67.5% less time** in this sample. Both versions stored all 500 participants. The current table initially renders 50, with search and bulk selection spanning pages. CDP counts can include detached nodes. The raw database figures average 20 operations per context and exclude application validation. Both database medians were slightly slower.

The frame sample counted top-level draws on the race canvas for three seconds after countdown in a 15-second race. The task percentage divides the change in CDP renderer task time by elapsed time. It does not measure whole-machine CPU or GPU usage. Exposure to other workloads, browser throttling and display resolution can change these numbers considerably. A 60 FPS presentation on venue hardware remains unverified.

### Startup follow-up

The first comparison showed slower startup. A second check isolated startup using identical Vite preview options and ten additional fresh contexts per build, alternating the order. The following table gives the median and observed range.

| Measurement | Before in ms | After in ms |
| --- | ---: | ---: |
| Initial heading | 411.2 (336.2–512.8) | 423.4 (323.2–535.9) |
| Offline heading | 197.2 (127.5–286.6) | 209.7 (136.3–277.1) |
| Initial script time | 75.3 (59.2–82.5) | 74.4 (57.4–210.9) |

The smaller entry did not yield a measured startup improvement. Both heading medians were about 12 ms slower in the larger sample, with overlapping ranges. These timings include browser scheduling and automation overhead. They describe this computer and local previews only.

To repeat the main comparison, run `npm run profile` with the current production preview on port 4173. Set `KKC_BASELINE` to a second local production preview URL to include a baseline. The script outputs raw samples for each build and file sizes for the current `dist`. Lighthouse and React DevTools profiling were unavailable in this environment. No scores or component render timings are inferred.

## Before live use

1. Download a private JSON backup and verify a restore in a separate browser profile. Check the participant count, history and custom media. New uploads are limited to 16 MiB and five minutes per audio file. Older backup recordings can be restored up to 64 MiB and 15 minutes per file. See [the operating limits](README.md#operating-limits-and-recovery) for workbook, image and backup limits.
2. After an update, close all KKC windows, reopen online and verify **Ready for offline use** in Settings. Disconnect and reload. Keep the same browser profile, URL and port during the event. Do not clear site data. Transferring to another laptop requires a backup and restore.
3. Rehearse both demo games on the actual laptop, external screen and sound system. Use extended desktop, check text size at the back of the room, and try Low quality if needed. Interact with the organizer window to unlock sound. Keep the system clock stable during draws.

## Follow-up work

- Run a full-length rehearsal with the intended number of entries and custom recordings. Check memory growth, background tab recovery, projector timing and sound through the venue equipment.
- Profile cold and cached startup on the target laptop with browser traces, Lighthouse and React DevTools. Test any additional browser engines and real touch devices organizers intend to use.
- If larger events or custom backgrounds drive up snapshot costs, consider storing pictures under separate binary keys alongside audio and indexing history separately. Measure the cost first and include migration and restore tests with any schema change.

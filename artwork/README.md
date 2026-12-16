# Christmas artwork

## Pascua de Navidad

The dashboard uses the 3:1 banner in `public/pascua.webp`. The built-in ImageGen tool adapted the supplied KKC poster for this banner. Its title, wooden sign, lanterns and ornaments are part of the image.

`EventPoster` in `src/Festival.jsx` assembles a separate full-screen poster for the projector. The desktop and mobile fiesta backgrounds, title arch and wooden boards in `public/navidad/` come from the local KKC Photobooth project. The plaque is the lower sign from the KKC photo frame, bundled as `frame.webp` and positioned with CSS. The date, venue and scripture are live text. These assets are cached with the app.

The supplied `public/kkcchristmaslogo.png` is the browser icon and the default event logo. The wheel center shows only the crowned fish. A logo chosen in Settings takes precedence on the organizer and projector screens. The shared link uses a 1440 × 810 capture of the poster with the default logo.

The controls use DM Sans, Oswald and Lora. The duck avatars and racing sprites retain their original colors.

ImageGen also produced the game artwork. `public/fiesta-duck.webp` is the top half of the original two-banner sheet. `public/pascua-village.webp` is cropped at the waterline to 2172 × 543. Both games use the poster's fiesta background with green branches and pennants for the winner announcement. The wheel preview, dashboard wheel card, leaderboard and section headers use the landscape artwork even on narrow screens. The earlier `evergreen.webp` and `pascua-stage.webp` drafts are archived in this folder.

### navidad.webp

```text
Use case: precise-object-edit. Recolor the supplied Christmas stage background, preserving its exact wide 16:9 composition, details and light placement. Replace ALL green and teal with deep dark ruby red and warm burgundy velvet in the center, a subtly glowing red gradient vignette with tiny gold flecks and the two original gold stars. Convert the green pennants to warm cream, the green on the plaid wraps to rich burgundy or gold and the greenery to antique gilded golden foliage. Use only a palette of dark maroon, crimson red, warm gold, brown and cream. Keep every lantern, present, hat and light on the extreme edges as in the reference. Empty center. No green anywhere. Do not add text, logos, interface or objects.
```

### pascua.webp

```text
Use case: style-transfer. Adapt the supplied KKC poster artwork into a very wide cinematic 3:1 landscape website masthead, 2496x832. The reference is the edit target. Preserve its exact charming white hand-lettered calligraphy “Pascua de Navidad” in the middle on a dark teal starry sky inside the warm carved golden open arched wooden window, with its star and poinsettia. The lettering should be large, bold, flowing, beautifully readable, stacked just like the poster. Preserve a small horizontal honey-colored wooden sign directly below the lettering, reading exactly “KKC CHRISTMAS CELEBRATION 2026” in a SINGLE LINE of bold dark red condensed capitals. Keep all text in the central 38% width. Keep sign above the bottom edge, with air around. No other lettering anywhere. Remove the logo, date, verse, all side signs and the kickoff panel entirely. Recompose into a beautiful panoramic symmetrical scene with plenty of rich textured Christmas red backdrop at left and right, scattered gold starbursts, two bright glowing old-fashioned brass kerosene lanterns at x=18% and 82%, woven red green and gold fiesta pennants and twinkling string lights draped overhead on either side, lush pine branches, berries and baubles in corners, detailed straw hats with tartan bands and plaid wrapped presents flanking at the far lower corners like the source. Keep the composition balanced, warm, luminous, vivid, painterly, dimensional and meticulously detailed like the poster. Full bleed edge to edge. No margins, border, UI, buttons or watermark.
```

### fiesta-duck.webp and evergreen.webp

```text
Use case: illustration-story. Make a 3:2 landscape image asset sheet for two very wide game banners. Two equally sized full bleed independent illustrations stacked vertically, with a hard straight horizontal cut EXACTLY at y=50%, no gutters, text, lettering, logos, frames or UI anywhere. Each strip is a wide 3:1 scene. Extremely polished richly rendered storybook art with glowing warm chiaroscuro, Philippine Christmas fiesta, luxe holiday red, dark forest green, amber gold.
UPPER HALF IMAGE: wide panoramic 3:1 banner. Entire left half is empty negative space of textured carmine red velvet with some subtle golden flecks. The right half is an action scene: one very cute smiling, bright shiny yellow rubber duck with glossy black eyes, pink cheeks, open orange beak, red tartan scarf and a little golden woven straw hat with a red and green plaid band, racing towards the left, joyfully splashing on turquoise water. Keep this single large duck perfectly centered at x=77%, y=25% and fully within its half; make the whole duck including hat occupy about 85% of strip height. Softly defocused Filipino village at night behind the duck with warm windows, glowing festive lights and red green gold pennant flags. Warm rimlit 3D toy character.
LOWER HALF IMAGE: matching full bleed 3:1 panoramic dark emerald green Christmas background, painted textured pine green vignette with a subtle magical glow and fine gold dust. The center is empty, no objects or characters. Lush festive realistic fir branches with glossy red and golden baubles, red berries, soft glowing golden fairy lights, gold bokeh, a few wrapped tartan Christmas presents and pinecones clustered only against the far left and right edges as framing. No ducks, no wheels, nothing in the center, no words.
```

### pascua-stage.webp

```text
Use case: illustration-story. Create a 16:9 landscape Christmas background illustration, full bleed, for the projection screen of a Filipino fiesta at Christmas. High-end rich, dimensional hand-painted realistic movie-quality lighting, warm magical glow. The central 70 percent is deep very dark emerald-teal, a beautifully subtle textured velvety vignette with sparse pinpricks of gold dust and a few fine golden Bethlehem starbursts. Completely empty central area for foreground content. In the far left and right margins, a symmetrical festive frame of lush realistic fir branches, glossy red berries and warm lights, glowing antique brass kerosene lanterns hanging on either side near the extreme left and right edge, some red and green tartan presents tucked at the bottom corners, straw hats with tartan ribbons, warm crimson red glowing behind. Two short strings of woven red, yellow and green pennant flags and warm golden bulbs drape along top corners only. Keep decor slim and concentrated on edges. No people, lettering, logo, wheel, animals, window, doors, boards or words.
```

### pascua-village.webp

```text
Use case: illustration-story. A vibrant ultra wide panoramic 3:1 illustrated video game scenery texture, for a side scrolling river race. DIRECT FLAT SIDE VIEW across a wide river at the opposite bank of a Filipino riverside village at Christmas night. Keep the entire shoreline a perfectly STRAIGHT horizontal line at y=94%, parallel with the bottom edge across the whole width. Only a tiny narrow sliver of teal river water at bottom. No foreground at all. The opposite bank is densely lined with a row of many small charming traditional Filipino wood and capiz houses, beautiful cozy glowing amber windows, strings of warm lights, bright golden five-point star parol lanterns, colored Christmas lanterns, Christmas trees and abundant festive red green yellow triangular fiesta pennants draped between houses. A little white and ochre church with arched doors at left third. Coconut palms in silhouette and green rolling hills, deep midnight teal night sky with sparkling golden stars behind. Magical atmospheric lighting, lively, extremely polished rich dimensional painterly storybook illustration, consistent scale from left to right, atmospheric depth and warm color. No perspective vanishing point, no river receding into distance. No text, no characters, no animals, no ducks, no boats, no bridge, no snow, no logo or UI.
```

## Original artwork

The supplied KKC logo is separate from the generated banner, winter village, and trophy. The production app uses optimized WebP files from public.

The original SVG decorations in public include pine sprigs, holly, lights, snowflakes, forest silhouettes and the bridge. The race renderer caches the bridge as a bitmap and draws its reflection on the water. The PNG files named home, mobile, flock, live, winners, wheel, spin, project and smallspin are screenshots from an isolated browser session with sample data.

The illustration prompts below describe the original generated artwork.

## hero.webp

Use case: stylized-concept. Create a panoramic ultra-wide 3:1 Christmas game website hero banner ARTWORK ONLY. No text or interface. Polished, very cute, premium 3D animated family holiday movie quality. Composition CRITICAL: the entire left 50 percent is clean empty deep bright Christmas crimson red gradient negative space with a few tiny white falling snow specks and very faint snowflakes. Seamlessly blending on right half only into an enchanted snowy dusk Christmas village with glowing warm windows, snowy fir trees with glowing golden string lights and decorated Christmas tree at far right and presents on snowy bank. Foreground right half: a team of THREE absolutely adorable shiny yellow rubber toy ducks excitedly racing towards the LEFT in a sparkling turquoise river spraying dynamic splashes of white water. Main largest duck centered at 69% from left, facing left with cute open smiling orange beak, shiny black eyes and pink cheeks, wearing floppy red Santa hat with plush white trim and fluttering red knitted scarf. Smaller yellow duck at 53% wearing green knitted elf hat and striped scarf, and smaller duck at 86% wearing reindeer antlers and green scarf. Highly detailed, soft rounded shapes, brilliant warm rimlighting, vivid rich colors and magical depth. Keep entire character group including hats and splashes in the middle 66 percent vertically for horizontal banner crop. Sparse glowing large warm gold string lights draped in a shallow arc along upper edge. No type, letters, words, logos, border or watermark anywhere.

## scene.webp

Stylized concept artwork for a Christmas video game parallax background. Extra wide panoramic 3:1 seamless side scrolling landscape, side view of a Christmas village on the opposite bank of a wide river. A continuous flat horizontal snowy shoreline exactly parallel to bottom of frame running from left to right at 92% height. Very shallow strip turquoise blue water at bottom. Snow capped cozy wooden cottages with glowing windows, tiny decorated Christmas trees, red and gold gift boxes, Christmas string lights hanging between trees, distant pastel periwinkle mountains. Magical blue twilight winter sky. Premium polished family 3D animated film. Everything is distant enough to see whole trees. No characters, animals, text or logos, no foreground elements, no bridge, no roads.

## trophy.webp

The current 400 × 267 WebP was exported from a transparent edit made with the built-in ImageGen tool. The edit prompt follows.

> Remove only the red Santa hat, white trim and pompom from the trophy. Restore the uncovered gold rim and right handle to match the left. Preserve the gold star, red base, gifts, holly, confetti, sparkles, 3D style and 3:2 framing. Keep the background transparent.

### Original prompt

Isolated spot illustration, transparent background, centered, landscape 3:2. A single adorable gleaming golden trophy cup with small star embossed on its front on a red base, a festive red plush Santa hat draped over one corner of its rim. Two miniature green and red Christmas presents with big bows, tiny holly leaves, gold star sparkles, sparse confetti around it. Highly polished cute and simple 3D toy render, soft lighting, bright clear colors, crisp edges. No text, no characters, no scenery, no backdrop.

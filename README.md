# Prince Kumar Patel

Personal portfolio for a computer science and data science student in Kolkata. The site is plain semantic HTML, CSS and browser JavaScript. It has no build step or runtime dependencies.

## Run locally

1. Clone the repository and open its root directory.
2. Run `python3 -m http.server 8000` or `py -m http.server 8000` on Windows.
3. Open http://localhost:8000 in a browser.

## Project layout

- `index.html` contains the homepage, contact links and credential records.
- `projects/` contains the two project pages.
- `styles/` holds the design system, section layouts, responsive rules and motion styles.
- `scripts/` handles navigation, dialogs, the practice example and the interactive sky.
- `assets/` contains the web fonts, original visual direction, certificates, Resume and motion assets.

## Deploy

Serve the repository root on a static host with HTTPS. On Vercel choose Other, leave the build command empty and use the project root as the output directory. For GitHub Pages use the root of the main branch. Check the site's visibility before publishing. Links are relative so the site also works under a repository subpath.

## Maintain

Change personal copy directly in the HTML. When replacing a certificate, update its image and issuer link together. Keep the PDF and the selectable text in the resume-document template in sync. Both use the public portfolio URL [priince02x.vercel.app](https://priince02x.vercel.app/). When changing a project stack, update the skills list, case study and PDF together. Capture each public project page as a local JPEG. Use the same file for the card and the case study, including its original dimensions.

## Interaction and accessibility

The sky starts on Automatic. The device clock is sampled at each second boundary and on focus, page restore and tab return. The weather feed never sets the displayed time. Drag the sky sideways to spin Earth and move the Moon. Vertical gestures remain available for scrolling on touchscreens.

Select Local time to preview Sunrise, Daylight, Sunset or Midnight. Select Automatic to resume local lighting and weather. The time menu shows the current scene, weather and the source of the location.

### Local light and weather

- The sky follows the sun’s elevation using the date and approximate coordinates. The transition to night finishes at the end of civil twilight. It runs offline using [NOAA solar position equations](https://gml.noaa.gov/grad/solcalc/solareqns.PDF).
- The default city is the representative point for the device’s IANA time zone. The menu labels it as an estimate. A fixed offset without a city uses its central meridian at the equator, with weather off until the visitor chooses a location.
- **Use my location** requests browser permission on a click. The app rounds coordinates to 0.1° and keeps them in memory. Only the opt-in flag is saved locally. An existing grant allows reuse on the next visit. **Use time zone** forgets the preference and returns to the regional estimate.
- The browser requests current weather from [Open-Meteo](https://open-meteo.com/) every 15 minutes in a visible Automatic session. It sends rounded coordinates without cookies or a referring URL. The service receives the network address of the request. Model estimates determine cloud cover, wind drift, fog, rain, storms and snow. A failed or stale forecast leaves the solar cycle running. There is no location tracking on a server for this site.
- The data is adapted for animation under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Review [API usage terms](https://open-meteo.com/en/terms) before reusing this personal site commercially.

### Motion and navigation

The site is silent. The operating system’s reduced motion setting disables the gate, letter movement and continuous animation. The sky and name stop drawing off screen, in a hidden tab or behind the document viewer. The planet stays centred while the surface rotates. The portrait moves only on hover. If textures are unavailable the original landscape remains visible.

The name uses extruded Manrope outlines. The letters stay on a common baseline. The dot on the i in Prince shows a small orbit on hover. Section headings use Space Grotesk and fade in once. Subheadings and achievement numbers remain static. The text remains selectable and available to screen readers. Printing, forced colours and browsers without canvas use the original headings.

ACI sends a blue wave into the central lock. Cogni Learn uses violet threads and glass beads. The leaves close in 230 ms on the current page and open in 520 ms on the destination. Document loading time is separate. The transition uses a short-lived session storage entry with the destination path, animation direction, project and timestamp. Direct links and modified clicks use the browser’s normal navigation.

Buttons respond to hover, focus and touch with colour. Only primary actions lift one pixel on hover. See `scripts/interaction.js` and `styles/interaction.css` for feedback and reset behaviour.

Both case studies use local screenshots that scroll on hover or keyboard focus. The interactive exercise in the Cogni Learn case study is a standalone example. It stores no answers and needs no account. On narrow screens, the projects row supports swipe, drag, previous and next controls, arrow keys, Home and End. The two project pages and all external links work without JavaScript. The Resume opens as responsive, selectable HTML with text zoom. The same dialog offers image zoom for certificates and the event result. Escape closes the viewer. Local certificate files are available without signing in. The verification link opens the issuer page. Copy Email uses the Clipboard API on HTTPS and selects the address if the browser rejects the request.

## Code walkthrough

1. Follow the page order in `index.html`. The profile and education precede the projects row. The work itself is described in `projects/`.
2. Use `styles/base.css` for shared typography, spacing and navigation. The dark gradient in `styles/home.css` extends to the measured end of the text. Keep it in place when updating imagery.
3. Start with `scripts/motion.js` for pointer input, reduced motion and visibility. Navigation and document previews are in `scripts/site.js`.
4. Inspect `scripts/clock.js` for wall time and solar position. The public-domain IANA city table is in `scripts/zones.js`. Weather requests and drawing are in `scripts/weather.js` and `scripts/atmosphere.js`. `scripts/planets.js` projects the surface maps onto two spheres. `scripts/sky.js` combines sunlight, orbital depth, atmospheric glow and the four mountain backgrounds.
5. Open `scripts/art.js` for the project row controls, `styles/base.css` for laptop previews and `scripts/practice.js` for the revision example.
6. See `scripts/lock.js` for the plates and rotating rings, `scripts/gate.js` for navigation and `styles/gate.css` for the hinges.
7. `scripts/type.js` projects the letter outlines from `scripts/glyphs.js`. The generated file is checked in. After editing a 3D heading, run `python3 tools/letterforms.py` with fontTools, Brotli and GDAL installed. It reads the headings from all three HTML files.
8. Run `python3 tests/check.py` and `node --test tests/*.test.js` from the root. Run `node --check` on each browser script. These checks cover local links, media, structure, minute rollover, time zones, scene transitions, offline fallback, permission changes and colour contrast. Also review the layout on a small phone and a wide screen.

The DM Sans, DM Mono, Space Grotesk and Manrope licenses are in `assets/fonts/`. The planet texture sources and license are listed in `assets/textures/NOTICE.txt`. The portrait, documents, personal records and artwork are for this portfolio.

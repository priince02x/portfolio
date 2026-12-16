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
- `scripts/` handles navigation, dialogs, media playback and the interactive sky.
- `assets/` contains the web fonts, original visual direction, certificates, résumé and motion assets.

## Deploy

Serve the repository root on a static host with HTTPS. On Vercel choose Other, leave the build command empty and use the project root as the output directory. For GitHub Pages use the root of the main branch. Check the site's visibility before publishing. Links are relative so the site also works under a repository subpath.

## Maintain

Change personal copy directly in the HTML. When replacing a certificate, update its image and issuer link together. Keep the PDF and the résumé dialog in sync. Replace the next-project artwork only when a project is ready to share.

## Interaction and accessibility

The sky starts on Automatic, using each visitor’s device clock. Select the local time to preview a different sky. The four light settings model a general day and do not use location permissions. Drag the sky sideways to spin Earth and move the Moon. Vertical gestures remain available for scrolling on touchscreens.

The header controls motion and ambient sound separately. The motion setting follows the system preference by default and remembers an explicit pause within a tab. Audio starts only after a click. Each scene stops drawing off screen, in a hidden tab or behind the document viewer. If textures are unavailable the original landscape remains visible.

The projects row supports swipe, drag, previous and next controls, arrow keys, Home and End. The two project pages and all external links work without JavaScript. The résumé and certificates have a native dialog with image zoom, Escape to close and direct links to the original document or credential.

## Code walkthrough

1. Follow the page order in `index.html`. The profile and education precede the projects row. The work itself is described in `projects/`.
2. Use `styles/base.css` for shared typography, spacing and navigation. The dark gradient in `styles/home.css` extends to the measured end of the text. Keep it in place when updating imagery.
3. Start with `scripts/motion.js` for pointer input, reduced motion and visibility. Navigation, the sound switch and document previews are in `scripts/site.js`.
4. Inspect `scripts/clock.js` for lighting intervals. `scripts/planets.js` projects the surface maps onto two spheres. `scripts/sky.js` combines sunlight, orbital depth, atmospheric glow and the four mountain backgrounds.
5. Open `scripts/art.js` for the laptop wave, glass book, portrait, kinetic posters and scroll controls.
6. Run `python3 tests/check.py` and `node --test tests/sky.test.js` from the root. Run `node --check` on each browser script. These checks cover local links, media, structure, time zones, scene transitions and colour contrast. Also review the layout on a small phone and a wide screen.

The DM Sans, DM Mono and Manrope licenses are in `assets/fonts/`. The planet texture sources and license are listed in `assets/textures/NOTICE.txt`. The portrait, documents, personal records and artwork are for this portfolio.

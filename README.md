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

## Accessibility and performance

Images and fonts are served locally. The sky uses perspective projection and suspends outside the hero. The video loads close to the viewport, and motion respects the operating system's reduced motion setting. Audio is opt-in. Use the keyboard to check menu links, expandable skills, project navigation and modal focus.

Font licenses for DM Sans, DM Mono and Manrope are included in `assets/fonts/`. Artwork, portrait, résumé and personal records are for this portfolio.

## Code walkthrough

1. Start in `index.html` with the header and the section IDs. Every menu link targets a real section. Follow the project links into the two files in `projects/`.
2. Read `styles/base.css` for the shared colours, type, header and buttons. Then open `styles/home.css` and `styles/project.css` for page-specific layouts.
3. Open `scripts/site.js` to trace a click from the mobile menu, a credential row or the résumé link. The two kinds of previews share one native dialog.
4. Open `scripts/sky.js` to see how the screen coordinates are computed from camera depth and the cursor. The Orbit artwork is a separate muted video with independent playback controls.
5. Review `styles/motion.css` for the doors, disclosure transitions and reduced motion rules.
6. Run `python3 tests/check.py`, `node --check scripts/site.js` and `node --check scripts/sky.js`. The Python tests validate local paths, landmarks, IDs, metadata and media. They do not contact external sites.

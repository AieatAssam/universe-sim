# Universe Sim

A static WebGL simulation of the universe, scrubbable from the Big Bang (1e-43 s) to heat death (about 1e110 yr), and zoomable from the cosmic web down to the Solar System or the black hole Sgr A*. Each era has a plain-language explanation and paper citations. Phase 1 is read-only: no build step, no CDN, no external requests. Designed for a phone first (about 390 px wide, mid-range GPU), and it also runs on desktop.

## Run locally

ES modules need HTTP, so opening `index.html` from disk will not work.

```sh
cd universe-sim
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Enable GitHub Pages

Settings > Pages > Source: GitHub Actions. The workflow in `.github/workflows/pages.yml` deploys on every push to `main`, and can also be run manually from the Actions tab.

## Controls

- Timeline: drag the bottom scrubber (drag distance sets the change in log time; move the finger up for finer control). Tap a milestone tick to jump. "Now" returns to the present.
- Play/pause, speed and direction (rewind or forward) sit beside the scrubber.
- Zoom: pinch or wheel anywhere on the canvas. The right-hand rail has labelled stops and a focus toggle, Sun or Sgr A*.
- Orbit: one-finger or mouse drag (with inertia). Double-tap resets the orientation.
- "Explain" opens the era summary, details, facts, what you are seeing, references and the model notes.
- Desktop keys: space play/pause, arrows scrub and zoom, N for now, 1 to 4 for zoom stops.
- `#t=<logT>&s=<logScale>&f=<focus>` in the URL sets the state for sharing.

## File map

- `index.html`, `css/style.css`: shell markup and styling
- `js/timeline.js`: shared time constants (seconds since the Big Bang); the single source of event times
- `js/cosmology.js`: FLRW background from `params`, with precomputed scale-factor table
- `js/eras.js`: eras, milestones and references
- `js/main.js`: renderer, camera, crossfades, shared state, URL hash
- `js/ui.js`: readouts, scrubber, zoom rail, explain sheet
- `js/scenes/cosmicweb.js`: Zel'dovich-approximation large-scale structure
- `js/scenes/galaxy.js`: Milky Way, Andromeda and Local Group
- `js/scenes/solarsystem.js`: Sun, planets, belts, Oort cloud
- `js/scenes/blackhole.js`: ray-marched Schwarzschild black hole
- `tests/cosmology.test.mjs`: Node tests for the cosmology module
- `vendor/three.module.min.js`, `vendor/THREE-LICENSE`: vendored three.js r170
- `.github/workflows/pages.yml`: GitHub Pages deployment

## Model simplifications

- Large-scale structure uses the Zel'dovich approximation, not an N-body simulation. Particle counts are small (60k to 150k).
- The cosmic web is shown in comoving coordinates, so distances are not physical at every epoch.
- Orbital and rotational speeds are decorative and are not the true speeds.
- The Milky Way and Andromeda merger is shown on the branch that is roughly 50% likely (Sawala et al. 2025). The other outcome is not drawn.
- Proton decay is hypothetical; the Super-Kamiokande limit is the only constraint.
- The far future assumes a cosmological constant. DESI DR2 (2025) gives a 3.1 sigma preference for evolving dark energy, so the far-future history is model-dependent.
- Inflation is schematic, with at least 60 e-folds, and its details are speculative.
- Black hole growth from a seed is simplified. Hawking evaporation is a mass-scaling curve, not a full evolution.
- Planet sizes are exaggerated at wide zoom and converge to true radii when zoomed in.
- Planetary nebula and white-dwarf phases are schematic.

## Phase 2 plan

Let the user alter physical constants (H0, Om, Ob, Or, w0, wa, Tcmb0) through the `params` object. Everything physical already derives from `params`, so phase 2 is mainly a UI and a re-derivation of the expansion history table. Derived quantities (age, redshifts of recombination and equality) will be checked against the test thresholds after every change.

## Licence

three.js (r170) is vendored in `vendor/` under the MIT licence, copyright the three.js authors. The licence text is in `vendor/THREE-LICENSE`.

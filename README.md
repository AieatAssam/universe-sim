# Universe Sim

The whole universe in a browser tab, from 10⁻⁴³ seconds after the Big Bang to the heat death some 10¹⁰⁰ years from now. Drag the time scale to rewind or fast-forward, zoom from the cosmic web down to the Sun or the black hole at the centre of the Milky Way, and read what the research says about each era.

**Open it: https://aieatassam.github.io/universe-sim/**

![The Milky Way today](docs/screenshots/milky-way.jpg)

## Travel through time

The scale along the bottom is logarithmic, like a slide rule: every tick is ten times later than the one before. Dashed stretches mark eras where the physics is conjecture.

| | |
|---|---|
| ![Nucleosynthesis](docs/screenshots/nucleosynthesis.jpg) Two minutes in. The universe is a billion-kelvin plasma forging helium. | ![Recombination](docs/screenshots/recombination.jpg) 372,000 years. Atoms form and the glow that becomes the CMB is released. |
| ![Cosmic dawn](docs/screenshots/cosmic-dawn.jpg) Cosmic dawn. The first stars light the densest knots of the web. | ![The cosmic web today](docs/screenshots/cosmic-web.jpg) Today. Gravity has pulled matter into filaments, walls and voids. |
| ![Red giant Sun](docs/screenshots/red-giant-sun.jpg) 7.6 billion years from now. The Sun swells past the orbit of Venus. | ![Andromeda merger](docs/screenshots/andromeda-merger.jpg) The Milky Way and Andromeda as one galaxy, a merger that current data put at about even odds. |
| ![Black hole era](docs/screenshots/black-hole-era.jpg) 10⁵² years. Nothing shines. Black holes slowly evaporate. | |

## Zoom in on anything

Pinch, scroll or use the scale on the right. Zooming in from the galaxy leads either to the Sun or to Sgr A*; switch between them at any time.

| | |
|---|---|
| ![Local Group](docs/screenshots/local-group.jpg) The Local Group: the Milky Way, Andromeda and their satellites. | ![Solar System](docs/screenshots/solar-system.jpg) The Solar System, with the Kuiper belt and Oort cloud further out. |
| ![Inner planets](docs/screenshots/inner-planets.jpg) The inner planets on their real orbits. | ![The Sun](docs/screenshots/sun.jpg) The Sun up close. |
| ![Galactic centre](docs/screenshots/galactic-centre.jpg) The stars that orbit the galactic centre. | ![Sgr A*](docs/screenshots/black-hole.jpg) Sgr A*, with light bent around it by tracing photon paths through curved space. |

## On a phone

<p>
<img src="docs/screenshots/milky-way-phone.jpg" width="24%" alt="Milky Way on a phone">
<img src="docs/screenshots/inner-planets-phone.jpg" width="24%" alt="Inner planets on a phone">
<img src="docs/screenshots/black-hole-phone.jpg" width="24%" alt="Black hole on a phone">
<img src="docs/screenshots/explain-phone.jpg" width="24%" alt="Explain sheet on a phone">
</p>

## The research behind it

Tap **Explain** in any era for a plain-language account, the key numbers, what you are looking at, and the papers it rests on. There are 21 eras and 35 references. Among them:

- Expansion history, ages and temperatures: Planck 2018 cosmological parameters.
- The cosmic web: the Zel'dovich approximation (1970), driven by the growth of structure in the same model.
- Earliest galaxy shown: MoM-z14 at redshift 14.44, 280 million years after the Big Bang (Naidu et al. 2026).
- The Sun's death: Schröder and Smith (2008).
- Milky Way and Andromeda: Sawala et al. (2025), who find close to a 50% chance of no merger in the next 10 billion years.
- The far future: Dyson (1979), Adams and Laughlin (1997), Hawking (1974) and Page (1976).

## What is real and what is not

- Structure growth uses the Zel'dovich approximation, not a full N-body simulation, and the view is in comoving coordinates.
- Beyond about a billion light-years the structure is stylised.
- Orbits and rotation run at a watchable speed, not to scale with the timeline.
- The merger shown is one of two roughly equally likely futures.
- Proton decay has never been observed; its timescale here is a guess above the Super-Kamiokande limit.
- The far future assumes dark energy is a cosmological constant. DESI's 2025 results hint that it may evolve, which would change everything after today.
- Black hole lifetimes are order-of-magnitude.
- Planets and stars are drawn larger than life at wide zoom.

## Controls

| | Touch | Keyboard and mouse |
|---|---|---|
| Time | Drag the bottom scale, tap a milestone | Left and right arrows, Space to play, N for now |
| Zoom | Pinch, or drag the right-hand scale | Scroll, up and down arrows, 1 to 5 |
| Look around | Drag, double-tap to reset | Drag, double-click to reset |

## Next

Altering the laws of physics: change the amount of dark matter, the strength of dark energy or other constants and watch a different universe unfold.

three.js (MIT), Spectral and Archivo (SIL Open Font Licence) are included in `vendor/`.

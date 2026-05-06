# Questions

## Uncertain Text

- `projects.pdf` exposes most project details as embedded images rather than extractable text. Project titles in `src/content/pages/projects.md` are based on visible poster/screenshot text and should be reviewed.
- The first project thumbnail includes visible overlay copy about the 2025 Ambassadors for Inner-Led Change program, but the PDF export truncates the body copy. It is preserved visually as an image rather than rebuilt as text.

## Missing Assets

- Most main source images were recovered from live Wix media URLs and used in `src/assets/images`.
- Philosophy images 9-13 remain PDF-cropped because the current live philosophy page exposes only the first 8 gallery images.
- Original editable logo/vector artwork was not provided; the rebuild uses the live Wix-hosted raster logo.

## Unclear Fonts

- The exact Wix font family is unknown. The rebuild uses `Avenir Next`, `Avenir`, and system sans-serif fallbacks to approximate the exported typography.

## Unclear Links

- LinkedIn URL was confirmed from the live site and set to `https://www.linkedin.com/in/laurenuba/`.
- Contact button on About links to the homepage contact section.
- Most project thumbnails do not have destination URLs. Two Climate Youth Resilience items link to `https://www.themindfulnessinitiative.org/climate-youth-resilience` in the detail lightbox.
- Live selected-work uses a Wix gallery widget. The rebuild recreates the static grid plus left-right navigable detail lightbox; exact Wix transition effects are intentionally not copied.
- Live offerings uses a Wix slideshow widget. The rebuild preserves all three testimonial quotes with dot controls; exact Wix transition effects are intentionally not copied.

## Unclear Responsive Behavior

- PDFs appear to be desktop exports only. Mobile behavior is a conservative responsive adaptation: navigation wraps, image/text grids stack, and galleries reduce columns.

## External Services

- GitHub Pages cannot process forms by itself. Current contact areas are simple `mailto:` buttons. Recommended next choice is Formspree; it needs a project endpoint before wiring form submissions.

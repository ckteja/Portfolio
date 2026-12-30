# Chandra Kiran Teja: AI / ML portfolio

Personal portfolio: computer vision, deep learning and edge deployment.
Plain HTML, CSS and JavaScript. No build step and no dependencies to install.

## Files

| Path | What |
|---|---|
| `index.html` | Homepage |
| `densenet-transformer.html`, `few-shot-object-counter.html`, `edge-detection.html` | Case studies |
| `site.css` | Shared design: colours, type, layout |
| `demos.js` | Interactive figures shared with the case studies: teach an object, frame order |
| `home.js` | Homepage only: live detector, wall-test chart, hiring tabs, menu, citations |
| `404.html` | Self-contained, because it is served at any depth |
| `build/og-card.html` | Source for `og-card.png`, the link preview |
| `fonts/` | Self-hosted IBM Plex, so no visitor IP reaches a font service |

## Design rules

- **Orange means a model found it.** A detection, a taught class, a wall over its
  limit. It is never used for buttons, headings or decoration.
- **Sections alternate black and cream**, from the opening to the footer. Add the class
  `field` to make a section black; case studies alternate by themselves. There is one
  theme, also on devices in dark mode.
- **Pictures show the work.** The hero boxes are the detector's recorded output,
  the i-Brick chart is a real recorded test, and drawings are captioned as
  illustrations.

## Sources for the figures

- Hero boxes: COCO-SSD (`@tensorflow-models/coco-ssd` 2.2.3) on the portrait,
  person 0.71 and person 0.50. "Run it live" repeats it.
- i-Brick chart: controlled wetting test on one wall, 4 April 2026, 4,054
  readings, downsampled as published on <https://ckteja.github.io/i-brick/>.
  Room air is measured, the wall surface is modelled.

- Teach-it demo: MobileNet v1 0.25 (frozen), cosine similarity between each
  object and the mean of five example drawings, match at 0.84. The opening
  scores in `demos.js` are a saved run of the same code. Camera mode trains a
  logistic regression on the same features, in the page.
- Frame-order figure: a drawing, not model output.

Models load only on request: 18 MB for the detector, about 3 MB for the
teach-it demo, both from public CDNs. Camera frames and images stay on the
visitor's device.

## Local preview

```bash
python -m http.server 8000
```

Then open <http://localhost:8000>.

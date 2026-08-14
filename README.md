# Arty

A zero-dependency, Photoshop-style drawing app. One HTML file, one CSS file, one
vanilla-JavaScript file — no build step, no npm, no libraries. Open it in a
browser and draw.

![Arty](docs/screenshot.png)

_The artwork in the screenshot was drawn by Qwen 3.8 using Arty — five
layers (sky, sun, hills, ink strokes, title text)._

## Quick start

Open `index.html` in any modern browser. That's it.

Or serve the directory:

```sh
python3 -m http.server 8000
# → http://localhost:8000
```

Your work autosaves to `localStorage` and is restored on the next visit.

## Features

### Layers

- Add, duplicate, delete, rename (double-click), and drag to reorder
- Per-layer opacity and blend modes (normal, multiply, screen, overlay,
  darken, lighten, color burn, color dodge, hard light, soft light, difference,
  exclusion, hue, saturation, color, luminosity)
- Visibility toggle with live thumbnails
- **Adjustment layers** — non-destructive Invert, Black & White, Sepia,
  Colorize, Brightness/Contrast, Hue/Saturation, and Curves that apply to
  everything below them; double-click to re-edit, toggle to disable

### Tools

| Tool                         | Key             | Notes                                                                                                                          |
| ---------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Brush                        | `B`             | pressure sensitivity, stabilizer, hardness                                                                                     |
| Pencil                       | `N`             | hard-edged, no antialiasing                                                                                                    |
| Eraser                       | `E`             | erases to the background color                                                                                                 |
| Line / Rectangle / Ellipse   | `L` / `U` / `O` | stroke or fill (fill uses the BG color)                                                                                        |
| Pen                          | `P`             | Bézier paths — click to add anchors, drag for handles, close by clicking the first anchor; then Edit ▸ Stroke Path / Fill Path |
| Text                         | `T`             | floating in-canvas editor, font family + size                                                                                  |
| Eyedropper                   | `I`             | pick any pixel                                                                                                                 |
| Fill Bucket                  | `G`             | flood fill with tolerance                                                                                                      |
| Gradient                     | `R`             | drag to set direction and length                                                                                               |
| Marquee / Magic Wand / Lasso | `M` / `W` / `H` | rectangular, color-based, or freehand selections                                                                               |
| Move                         | `V`             | move the active layer's content                                                                                                |
| Transform                    | `K`             | scale and rotate with a live bounding box                                                                                      |
| Clone Stamp                  | `S`             | Alt-click to set source                                                                                                        |
| Healing Brush                | `J`             | Alt-click to sample, drag to blend matching luminance                                                                          |
| Dodge / Burn / Smudge        | `F` / `A` / `C` | light, darken, and smear                                                                                                       |

### Selections

Fill, delete, copy selection to a new layer, deselect (`Ctrl+D`,
`Delete`/`Backspace` deletes the selection).

### Adjustments & filters

- **Adjustments** (Image ▸ Adjustments): Brightness/Contrast, Hue/Saturation,
  Colorize, Black & White, Sepia, Invert, Curves — applied destructively with a
  live preview, or as non-destructive adjustment layers
- **Filters** (Image ▸ Filters): Gaussian Blur, Add Noise, Sharpen, Pixelate,
  Emboss — with live preview
- **GPU acceleration**: blur and noise run on a WebGL pipeline (two-pass
  separable Gaussian with FBO ping-pong) with an automatic Canvas-2D fallback

### Color

- FG/BG swatches, `X` to swap, `D` for defaults
- HSL sliders, hex input, and a recent-colors strip

### Rulers, guides, grid, snap

- Rulers around the canvas; drag from a ruler to drop a guide, drag guides to
  move them
- Grid toggle and snap-to-guides/grid (View menu)

### Documents & history

- Multi-document tabs — each with its own layers, view, colors, and history
- Undo/redo with thumbnails (25 states), per document
- Zoom & pan: `Ctrl+=` / `Ctrl+-`, `Ctrl+0` fit, `Ctrl+1` 100%,
  space-drag or middle-mouse to pan
- Import images via File ▸ Open or drag-and-drop
- Export to PNG or JPEG with quality control (File ▸ Export)

## Keyboard shortcuts

| Shortcut                                    | Action                                                                                 |
| ------------------------------------------- | -------------------------------------------------------------------------------------- |
| `B` `N` `E` `L` `U` `O` `P` `T` `I` `G` `R` | brush, pencil, eraser, line, rectangle, ellipse, pen, text, eyedropper, fill, gradient |
| `M` `W` `H` `V` `K` `S` `J` `F` `A` `C`     | marquee, wand, lasso, move, transform, clone, heal, dodge, burn, smudge                |
| `Ctrl+Z` / `Ctrl+Y`                         | undo / redo                                                                            |
| `Ctrl+D`                                    | deselect                                                                               |
| `Ctrl+=` / `Ctrl+-` / `Ctrl+0` / `Ctrl+1`   | zoom in / out / fit / 100%                                                             |
| `X` / `D`                                   | swap FG/BG / default colors                                                            |
| `[` / `]`                                   | brush size down / up                                                                   |
| `Space` + drag                              | pan                                                                                    |
| `Enter` / `Esc`                             | finish pen path / cancel pen path                                                      |
| `Delete` / `Backspace`                      | delete selection                                                                       |
| `Alt` + click                               | clone/heal: set sample source                                                          |

## Technical notes

- **HiDPI-aware** — canvases are sized at device pixel ratio; history stores
  backing-store snapshots so undo and resize never rescale content
- **Layered rendering** — each layer is an offscreen canvas, composited onto a
  display canvas through a requestAnimationFrame render loop; a separate
  overlay canvas draws previews, selections, guides, and the pen path
- **Synchronous history** — canvas snapshots (no async dataURL round-trips),
  capped at 25 states
- **Autosave** — debounced `localStorage` persistence of all open documents
  (layers, sizes, colors, views); legacy single-document saves still load
- **WebGL filters** — `highp` fragment shaders for blur/noise, with a
  pixel-identical Canvas-2D fallback when WebGL is unavailable

# Life from Haeckel (sandbox)

This folder holds the lab page of the Life-like cellular automaton. The start state is the binary mask of a Haeckel figure from the margins of the site, or of all the figures of one plate.

Hugo does not build this folder. Thus the lab page does not go on the live site. The live site has a smaller version: a click on a margin figure opens it (see "Life from a figure" in the main README).

## Run the demo

1. In the repo root, run `python3 -m http.server 8931 --bind 127.0.0.1`.
2. Open http://127.0.0.1:8931/sandbox/life/.

The page reads `data/art.json` and `static/art/`. The browser does not let a page read the pixels of a `file://` image, so you must use the HTTP server.

## The files

- `../../assets/js/life.js`: the engine. The site uses the same file. It has no dependencies.
  - `Life`: the grid, the rule (`B3/S23` notation) and `step()`.
  - `composeFigure`, `composePlate`: put one figure, or all the figures of a plate, on a canvas.
  - `maskFromCanvas`: makes the start mask from the alpha channel of the canvas.
- `index.html`: the controls, the loop and the drawing.

## The start mask

The figures are line drawings. The ink is in the alpha channel. Each cell of the grid covers a block of pixels. The cell is alive when the fraction of ink pixels in the block is at least the "ink" value.

The three modes are:

- `lines`: the ink only.
- `soup`: the ink, and random live cells inside the silhouette (the "density" value).
- `solid`: the ink, and all the cells inside the silhouette.

The silhouette is the set of cells that a flood fill from the border cannot reach. Many drawings have open lines, so the flood fill can go inside. Then `soup` and `solid` add few cells. A smaller "ink" value or a smaller grid closes more gaps.

## The link

The URL hash keeps all the settings, for example `#src=fig&id=o001-01&mode=soup&rule=B3/S23`. The button "copy link to this state" copies the URL.

# kostastsa.github.io

This folder is the Hugo version of the website. The theme is in `layouts/` and `assets/css/main.css`. There is no theme module to update.

## Look at the site

1. Run `hugo server -D` in this folder.
2. Open http://localhost:1313. The page reloads when you save a file.

The `-D` flag also shows the draft posts.

## Change the content

- About text: `content/_index.md`.
- News items: `data/news.yaml` (newest first).
- Publications: `content/publications.md`.
- CV: replace `static/cv.pdf`.
- Avatar: the line drawing `static/images/avatar-outline.webp` (`avatarLine` in `hugo.toml`), in the theme color. A click on it opens Life. Without `avatarLine`, the page shows the photo `avatar`. To make a new drawing:
  1. Run `swift scripts/person_mask.swift photo.jpg mask.png` (a person mask, made on the Mac).
  2. Run `uv run --with opencv-python-headless --with numpy scripts/photo_outline.py photo.jpg static/images/avatar-outline.webp --crop X,Y,W,H --width 240 --mask mask.png`.
- Name, tagline, social links and menu: `hugo.toml`.

## Write a blog post

1. Run `hugo new content blog/my-post.md`.
2. Write the text in Markdown.
3. Remove `draft: true` from the front matter.

## Build for a host

1. Set `baseURL` in `hugo.toml` to your domain.
2. Run `hugo --gc --minify`.
3. Send the `public/` folder to the host.

## Publish

A push to `master` starts the workflow `.github/workflows/hugo.yml`. The workflow builds the site and publishes it on GitHub Pages at https://kostastsa.github.io. The Pages source in the repo settings must be "GitHub Actions".

## Art in the margins

The margins show line drawings from Ernst Haeckel, "Kunstformen der Natur" (1904, public domain). Each page load shows a new set. A figure with a higher score in mdview shows more often.

To update the figures after you vote in mdview:

1. Run `python3 scripts/import_art.py` (option: `--min-score N`, default 1).
2. Commit `static/art/` and `data/art.json`, then push.

The script also takes all the figures of the plates in `scripts/art-plates.txt`, with or without a vote. A figure without a vote gets the score 0. To use only the voted figures, empty this file.

The script takes only the Haeckel figures (ids `oNNN-NN`). It does not take the other mdview figures (ids `pNNN-N`), because their source is under copyright. The color and the opacity are in `assets/css/main.css` (`.art`).

Each figure has the caption from the mdview manifest (`caption`: the name, then the kind and a short description). When the pointer is on a figure, a tooltip shows the caption (`.art-tip` in `assets/css/main.css`). After a change of the captions in mdview, run the script again.

### Life from a figure

A click on a figure in the margin, or on the avatar drawing, opens a dialog with the Game of Life. The start state is the mask of the figure: each cell that covers enough ink is alive. The dialog has controls for the start mode, the rule and the grid size.

- `assets/js/life.js`: the engine and the mask code.
- `assets/js/life-dialog.js`: the dialog. The styles are in `assets/css/main.css` (`.life-*`).
- `assets/js/art.js`: finds the figure under the click (or the element with `data-life-fig`) and loads the two files above as one bundle. The page loads the bundle only on the first click. The bundle URL is on `<body data-life>`.

The lab page `sandbox/life/` has more controls (whole plates, the threshold, custom rules). Hugo does not publish it. To open it, see `sandbox/life/README.md`.

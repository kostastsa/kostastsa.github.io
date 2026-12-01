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

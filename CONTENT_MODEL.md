# Content Model

## Overview

The site is generated from structured Markdown/YAML content. Templates and section rendering live in `scripts/build.mjs`; global styling lives in `src/styles/styles.css`.

## Global Site Data

Edit `src/content/site.yml` to update:

- Site name, tagline, description, and language.
- Primary navigation labels and URLs.
- Footer email and copyright.
- Brand colors, font notes, and tone.
- Social links.

## Pages

Each page lives in `src/content/pages/*.md` and starts with YAML frontmatter.

Required fields:

- `title`
- `slug`
- `description`
- `nav_label`
- `order`
- `sections`

`slug: home` becomes `/`. Other slugs become `/<slug>/`.

## Sections

Sections are rendered by `type`. Existing section types:

- `hero_split`
- `contact_band`
- `image_intro`
- `offerings_hero`
- `cards`
- `image_text_overlap`
- `skills`
- `quote`
- `testimonials`
- `contact_split`
- `project_gallery`
- `image_gallery`

The `project_gallery` section supports `title`, `description`, optional `link`, and `image` per item. It renders a thumbnail grid plus a JavaScript-enhanced detail lightbox with previous/next navigation.

The `testimonials` section supports an `items` list with `quote` and `cite`. It renders a single visible quote at a time with dot controls, matching the live Wix offerings slideshow in a static-friendly way.

Keep copy in section fields whenever possible. This lets future agents edit page content without touching layout code.

## Add A New Page

1. Create `src/content/pages/new-page.md`.
2. Add frontmatter with a unique `slug` and `order`.
3. Add one or more `sections`.
4. Add a navigation item in `src/content/site.yml` if the page should appear in the header.
5. Run `npm run build`.

## Edit Navigation

Update the `navigation` list in `src/content/site.yml`.

Example:

```yaml
navigation:
  - label: home
    url: /
  - label: about
    url: /about/
```

Use lowercase labels to match the original Wix export.

## Update Brand Settings

Use `brand` in `src/content/site.yml` for documented values, then update `src/styles/styles.css` if a visual token needs to change in the rendered site.

## Add Images

1. Add image files to `src/assets/images`.
2. Reference them from content with root-style paths such as `/assets/images/example.jpg`.
3. Run `npm run build`.

The build copies `src/assets` to `dist/assets`.

## Contact Buttons

Current contact actions are simple `mailto:` buttons because GitHub Pages does not provide server-side form handling. To use a form service, create an endpoint such as Formspree and either update the button targets or reintroduce static forms in `scripts/build.mjs`.

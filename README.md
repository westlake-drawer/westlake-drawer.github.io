# Westlake Drawer Website

**[Visit the website](https://westlake-drawer.betasdc.duckdns.org/)**

This repository owns the Docusaurus application, theme, rendering, repository
synchronization, tests, and the beta deployment tooling.

Content is maintained separately in
**[westlake-drawer/notes-index](https://github.com/westlake-drawer/notes-index)**:
Markdown/MDX pages, category metadata, local repository tabs/TOCs, and static
images. Do not copy those files into this repository.

## Local Development

Use Node.js 22:

```sh
npm ci
npm start
```

The lifecycle hook clones public content into the ignored `.content-source/`
directory on first use. Open `http://localhost:3000/`. Subsequent commands reuse
that checkout without silently pulling over local edits.

To fetch newer content:

```sh
npm run content:update
```

To work with a separate local content checkout instead:

```sh
NOTES_CONTENT_DIR=../notes-index npm start
NOTES_CONTENT_DIR=../notes-index npm test
NOTES_CONTENT_DIR=../notes-index npm run build
```

See the content repository's [contribution guide](https://github.com/westlake-drawer/notes-index/blob/main/CONTRIBUTING.md)
and [content API](https://github.com/westlake-drawer/notes-index/blob/main/CONTENT_API.md)
for authoring and automatic navigation conventions.

## Publishing

Production is built and served by the beta host at
**https://westlake-drawer.betasdc.duckdns.org/**. GitHub stores the source and
PDF assets. The GitHub Pages workflow remains available as a manual/scheduled
fallback, but beta is the primary publisher.

The beta pipeline uses `scripts/deploy-beta.sh`:

- Daily timer at 03:23 Asia/Shanghai with `--refresh`.
- Manual run: `ssh beta '/home/jet/westlake-drawer/engine/scripts/deploy-beta.sh --refresh'`.
- Engine code updates are manual: add `--update-engine`.
- Releases are written to `/srv/westlake-drawer/releases/<UTC>` and switched
  atomically through `/srv/westlake-drawer/current`.
- Failed health checks roll back to the previous release.
- `scripts/plan-pages.mjs` prevents rebuilding unchanged manual runs.

The nginx vhost is installed separately in `/etc/betasdc/westlake-drawer.nginx.conf`.

## Code Map

- `src/`: application, shared components, theme, and styles.
- `lib/`, `plugins/`: navigation, repository data, Markdown and LaTeX rendering.
- `scripts/`: content preparation, synchronization, build planning, PDF checks, and beta deployment.
- `deploy/systemd/`: beta build/check timers and installer.
- `.github/workflows/pages.yml`: optional GitHub Pages fallback.
- `tests/`: engine tests and integration checks against checked-out content.

## PDF Previews

A local repository tab's existing `source: {label, url}` declaration also supplies
a PDF preview tab. Notes with only PDFs can declare top-level `pdfSources`
without a TOC or other custom tab. Grouped documents can declare separate
sources; repeated URLs are previewed once. No PDF tab appears without a declared
source. PDF document IDs are stable when `id` is supplied; otherwise they are
derived from the URL hash. Custom tab IDs must not use the reserved `pdf`
identifier. PDF URLs are limited to GitHub-hosted HTTPS sources.

The PDF tab embeds the browser's native PDF reader without custom navigation
or rendering controls. Available controls depend on the browser. An open-in-new-tab
link remains available, including on browsers without an embedded PDF reader.
Multi-file selection survives refresh
via `?view=pdf&document=<document-scope>`.

At startup/build, `plugins/pdf-previews.mjs` caches public HTTPS PDFs under
`.cache/pdf-static/` and serves them from the site's own origin, avoiding GitHub
Release CORS/download restrictions. Sources must be actual PDFs, up to 32 MB.
The cache is reused for 24 hours, then revalidated using ETags; transient failures
retain a cached copy. A failed first download leaves an original-file link.
No PDF rendering library or CDN is needed.
Cached PDFs are ignored by Git. The preview does not convert PDF
contents into Markdown or recolor the document itself.

The repository retains the original site's commit history for traceability.
Generated compatibility pages redirect `/notes-index/...` to the corresponding
root-domain routes while preserving document-tab queries and heading fragments.
GitHub Pages remains an optional fallback. Beta is the primary production
publisher; use the Pages workflow only when explicitly needed.

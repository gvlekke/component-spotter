# Changelog

Versions follow the Figma Community release numbers (v1, v2, …).

## v2 — 2026-12-10

### Added
- **Whole file** scan: count components across every page at once. It loads every page, so it can be slow on large files and only runs when you press **Scan whole file**.
- Selecting instances from a whole-file result jumps to the page that has them (the current page if it has any, otherwise the page with the most) and says how many more are on other pages.
- Store carousel image `carousel-5-file.png` for the whole-file scan.

### Changed
- The page dropdown and Scan button are replaced by a **This page | Whole file** switch.
- The current page is scanned as soon as the plugin opens, and again when you switch pages or change *Include nested*. Press **↻** to rescan after edits.
- The whole-file result is kept while you switch back and forth, and discarded when *Include nested* changes.
- Store images, listing text and README updated for the new UI.

### Fixed
- A slow scan that finishes after a newer one can no longer overwrite its result.

## v1 — 2026-11-25

First release: scan any page for components, variant breakdown, library-only switch, nested instances, select on canvas, filter and copy.

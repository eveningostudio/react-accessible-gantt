# 3. Component tests in a real browser

Date: 2026-12-08 · Status: accepted

## Context

jsdom and happy-dom do not do layout: no element sizes, no scrolling, no sticky
positioning. The most important behaviour of this component depends on layout:
virtualization reads the scroll position, keyboard navigation must scroll the focused
cell clear of the sticky header (WCAG 2.4.11), and target sizes must be at least 24 px.

## Decision

Three Vitest projects:

- `unit`: pure logic (dates, tree, scale, arrows, keyboard model) in Node. Fast, most cases.
- `browser`: component tests with Testing Library in Chromium (Vitest browser mode with
  Playwright), with the real stylesheet loaded, plus axe-core checks.
- `storybook`: every story rendered in Chromium through the Storybook Vitest addon,
  each one checked with axe (`a11y.test: 'error'`), plus a keyboard play function.

## Consequences

- Tests can assert scroll positions, bounding boxes and focus, not just DOM structure.
- CI installs Chromium (`playwright install --only-shell`), about 20 seconds.
- Only Chromium is tested automatically; other browsers are checked by hand.

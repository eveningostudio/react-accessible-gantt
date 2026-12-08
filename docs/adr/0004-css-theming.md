# 4. Theming with CSS custom properties in a cascade layer

Date: 2026-12-08 · Status: accepted

## Context

A component library ends up inside apps with their own design system. Styling options:
CSS-in-JS (runtime cost, framework coupling), Tailwind (forces a build setup on the
consumer), CSS Modules (needs the consumer's bundler to support them), or one plain
stylesheet.

## Decision

Ship one plain stylesheet, `react-accessible-gantt/styles.css`, imported once by the app.
All rules are inside `@layer react-accessible-gantt`, so unlayered app CSS always wins
regardless of specificity. Every color, font and size is a `--rag-*` custom property.
Dark mode follows `prefers-color-scheme` unless the `theme` prop forces light or dark.
A `forced-colors` block maps the chart to system colors for Windows High Contrast.
Class names are prefixed `rag-` to avoid collisions.

## Consequences

- Works with any bundler or none; no runtime styling cost; 2.8 kB gzipped.
- The default palette meets WCAG contrast in both themes; apps changing colors must
  keep the ratios themselves (documented in the README).

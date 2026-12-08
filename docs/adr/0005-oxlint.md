# 5. oxlint instead of ESLint

Date: 2026-12-08 · Status: accepted

## Context

The accessibility lint rules most projects rely on come from `eslint-plugin-jsx-a11y`,
which (as of version 6.10.2, December 2026) does not support ESLint 10. Staying on
ESLint 9 for one plugin would pin an old major version from day one.

## Decision

Use oxlint, which ships the jsx-a11y, React, React hooks, TypeScript, import, unicorn and
Vitest rules built in, with type-aware rules through `oxlint-tsgolint`. Configuration
is in `.oxlintrc.json`; the few rules that are turned off have a reason next to them in
this repository (see ADR 1 for `prefer-tag-over-role`).

## Consequences

- One fast tool, no plugin version matrix.
- Type checking itself still runs with `tsc` (TypeScript 6.0).
- If a needed ESLint-only rule appears, ESLint can be added for that rule alone.

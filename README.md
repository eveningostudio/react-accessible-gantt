# react-accessible-gantt

A lightweight, accessible Gantt / project timeline component for React.

> Work in progress: the component is being built. Full documentation, screenshots and
> the live Storybook link will land with the first release.

- Keyboard and screen reader friendly (ARIA treegrid, WCAG 2.2 AA target)
- Zero runtime dependencies, budget ≤ 15 kB min+gzip
- Themeable with CSS custom properties, light and dark
- Locale-aware dates with `Intl`, no date library

## Development

Requires Node 26 (see `.nvmrc`).

```bash
npm install
npx playwright install chromium --only-shell
npm run storybook
```

| Script                  | What it does                                               |
| ----------------------- | ---------------------------------------------------------- |
| `npm test`              | Unit (Node), component (Chromium) and story tests with axe |
| `npm run lint`          | oxlint, type-aware                                         |
| `npm run typecheck`     | TypeScript, strict                                         |
| `npm run build`         | Library build with tsdown (ESM + types)                    |
| `npm run size`          | Bundle size budget                                         |
| `npm run check:package` | publint + Are The Types Wrong                              |

## License

MIT © Marian Totolici

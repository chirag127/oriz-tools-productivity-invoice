---
okf_version: "0.3"
title: "oriz-tools-productivity-invoice knowledge"
description: "Repository scope, commands, and navigation for oriz-tools-productivity-invoice within the ORIZ site family."
license: AGPL-3.0-or-later
---

# oriz-tools-productivity-invoice knowledge

GST-aware invoice generator — line items, auto totals + tax, multi-currency, logo, print → PDF, amount-in-words. 100% client-side, no signup.

## Scope and ownership

- Checkout: `subs/oriz-tools/subs/oriz-tools-productivity-invoice` inside `oriz-site`.
- This repository owns its local source, commands, architecture, decisions, and review lessons. Family policy and routing belong to the [ORIZ umbrella](../../../../../okf/index.md).
- This checkout has no checked-out child repositories declared in its root `.gitmodules`.
- Parent bundle: [oriz-tools](../../../okf/index.md).

## Commands

Commands below are taken from the checked-out package manifests. Run them in the listed directory; deploy and publishing commands are not implied by a build.

### `site`

Source: [site/package.json](../site/package.json).

`pnpm install` installs this package.

| Command | Script |
| --- | --- |
| `pnpm run dev` | `astro dev` |
| `pnpm run build` | `astro build` |
| `pnpm run preview` | `astro preview` |
| `pnpm run check` | `astro check` |
| `pnpm run test` | `vitest run` |
| `pnpm run icons` | `node scripts/gen-icons.mjs` |
| `pnpm run deploy` | `astro build && wrangler pages deploy dist --project-name oriz-invoice --branch main --commit-dirty=true` |

## Local sources

- [README.md](../README.md)

Package scripts and `.gitmodules` describe this checkout. Older README names and URLs may describe a retired deployment; use the umbrella route table before deploying.

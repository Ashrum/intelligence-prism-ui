# Current state

- Use the Node version pinned in `.nvmrc` and the npm version declared in `package.json` under `packageManager`.
- `packages/ui` exports `@ole/ui` for React 19. Use its package manifest for the version and its public entry point for available exports. The COSS modules in `src/coss/` use Base UI.
- `apps/gallery` is a static Vite/React/Tailwind CSS v4 gallery that consumes the public package exports.

## Selecting components

- Before designing or coding, start with the user action and host in the [OLE selection guide](https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/main/docs/governance/ole-design-spec/02-components/selection-guide.md). Use Geist as the design baseline and apply OLE's published semantic tokens and component contracts. Verify the actual public export in the consumer's locked artifact or the Gallery's workspace package. Use a matching control, variant and supported slots when they cover the action. Gallery settings, fixture toolbars and compact layouts follow the same rule as their examples.
- For a concrete gap in a general control, check COSS including Particles first, then shadcn/ui under OLE's per-component admission rules. Consult the registered alternative library for an unmet specialist action. A candidate's admission defines its permitted host and purpose. Use existing controls for layout, presentation and workflows. A domain-specific composition can stay in its feature.
- In the change description identify the component or composition that implements the user action. For a genuine native exception, give the concrete capability needed, the gap in the public API, the affected host and how to exercise it. Review keyboard, focus, semantics and theme in that host. New shared primitives and third-party dependencies follow the existing OLE admission rules.
- Run `npm run check:gallery-select` for the Gallery's known duplicate-control failure. It checks direct JSX native selects in `apps/gallery/src`. Finite visible choices use the public Select. A statically hidden form bridge is supported. A visible native exception needs a matching file and usage ID, technical reason and verification in `scripts/check-gallery-select.mjs`. Other control choices still require review of the rendered result.

## Working here

- Install from the lockfile with `npm ci --legacy-peer-deps=false --strict-peer-deps --engine-strict` and run `npm run check` to execute the dependency/dist guards (`--verify-dist`), type checks, and production builds.
- Run `npm test` after building `@ole/ui` to test the public ESM exports and primitive helpers.
- Run `npm run dev` or `npm run preview` from the root. Both use loopback port 5188 with strict port selection.
- Keep `@ole/ui` and its lockfile dependency tree free of `@radix-ui/*`, `radix-ui`, `@mui/*`, `@emotion/*`, `vaul`, and `sonner`. Keep package entry points ESM with TypeScript 5.9-compatible declaration files.
- Use the default `light` and `dark` palettes from `packages/ui/styles/tokens.css` as application themes. Set `data-ole-context` and the logical `PortalScope` to the effective context. Use `paperForcedLight` locally for authored paper.
- Keep portal hosts inside the intended theme boundary and outside clipped or transformed surfaces. Preserve Base UI keyboard behavior, focus return, and reduced-motion support.
- Keep `SOURCE.md` and `LICENSE` with the component port. Keep generated files and package caches out of Git.

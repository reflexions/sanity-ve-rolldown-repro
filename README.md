# `@sanity/visual-editing` crashes under the Vite 8 (rolldown) dep optimizer

`require_dist is not a function` — `<VisualEditing>` from `@sanity/visual-editing/react-router`
throws on mount, so the Presentation tool never connects ("**Unable to connect to visual editing.**").

## TL;DR

`@sanity/visual-editing` is published already compiled with React Compiler, so it
depends on the **CJS-only** package `react-compiler-runtime`. When Vite 8's
**rolldown** dependency optimizer pre-bundles the `/react-router` entry, it inlines
that CJS module's wrapper (`require_dist`, via `__commonJSMin`) **into** the
`renderVisualEditing` chunk. The `VisualEditing` chunk then imports `require_dist`
back from `renderVisualEditing`, while `renderVisualEditing` imports `VisualEditing`
— a **circular chunk dependency**. `VisualEditing` invokes the compiler runtime
(`_c`) at module-evaluation time, but the imported binding is still uninitialized
mid-cycle, so:

```
Uncaught (in promise) TypeError: require_dist is not a function
```

The throw happens before `<VisualEditing>` registers its comlink listener, so the
Presentation handshake times out.

## Environment

| package | version |
| --- | --- |
| `vite` | 8.0.14 (rolldown-based) |
| `rolldown` | 1.0.3 |
| `@sanity/visual-editing` | 5.4.3 |
| `react` / `react-dom` | 19.2.x |
| `react-router` | 7.16.x |
| `react-compiler-runtime` | 1.0.0 (CJS — `main: dist/index.js`, no `module`/`exports`) |

Reproduces with both **npm** and **pnpm** (it is a chunking bug, independent of the
package manager). The `/react-router` entry is required to trigger it — the `/react`
entry happens to chunk cleanly and does **not** crash.

## Reproduce

```bash
npm install
npm run dev
# open the printed URL, open devtools console:
#   Uncaught (in promise) TypeError: require_dist is not a function
```

### Reproduce without a browser

The broken structure is visible directly in the optimizer output:

```bash
npm install
npm run optimize          # vite optimize --force

# VisualEditing chunk imports require_dist from the renderVisualEditing chunk...
grep -o 'require_dist[^;]*from "[^"]*"' node_modules/.vite/deps/VisualEditing-*.js
#   require_dist } from "./renderVisualEditing-XXXX.js"

# ...and renderVisualEditing imports VisualEditing back  => circular
grep -o 'from "\./VisualEditing-[^"]*"' node_modules/.vite/deps/renderVisualEditing-*.js

# require_dist wraps the CJS react-compiler-runtime
grep -o 'react-compiler-runtime[^"]*dist/index.js' node_modules/.vite/deps/renderVisualEditing-*.js

# and it is called at module-eval time (before the cyclic binding is ready)
grep -c 'require_dist()' node_modules/.vite/deps/VisualEditing-*.js
```

## Expected vs actual

- **Expected:** `<VisualEditing>` mounts; in a Presentation iframe the comlink
  handshake completes and overlays appear.
- **Actual:** `<VisualEditing>` throws `require_dist is not a function` on mount;
  Presentation shows "Unable to connect to visual editing."

## Workaround (consumer side)

Force `react-compiler-runtime` into its own optimized chunk so both visual-editing
chunks import it as a shared **leaf** instead of forming a cycle. It is CJS and (under
pnpm) not hoisted, so reference it via Vite's nested-dependency syntax:

```js
// vite.config.js
import { defineConfig } from "vite";

export default defineConfig({
  optimizeDeps: {
    include: ["@sanity/visual-editing > react-compiler-runtime"],
  },
});
```

After this, `require_dist` resolves from a dedicated
`@sanity_visual-editing_n_react-compiler-runtime.js` chunk and the crash is gone.
(A commented copy of this is in `vite.config.js`.)

## Suggested fix (Sanity side)

So consumers don't have to special-case the optimizer, any of:

- Depend on / ship an **ESM** build of the compiler runtime (or target React 19's
  built-in `react/compiler-runtime`) so no CJS interop wrapper is generated.
- Avoid the cross-chunk circular reference between the `VisualEditing` and
  `renderVisualEditing` modules, or avoid calling the compiler runtime at module-eval
  time across that boundary.

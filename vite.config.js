import { defineConfig } from "vite";

// Intentionally minimal — no optimizeDeps tweaks — so the bug reproduces exactly
// as it does out of the box on Vite 8's rolldown dep optimizer.
//
// --- WORKAROUND (uncomment to confirm the fix) ---------------------------------
// @sanity/visual-editing is published already compiled with React Compiler, so it
// depends on the CJS-only `react-compiler-runtime`. The optimizer inlines that
// CJS wrapper into the `renderVisualEditing` chunk, which the `VisualEditing`
// chunk imports back while `renderVisualEditing` imports `VisualEditing` — a
// cycle that leaves the wrapper (`require_dist`) undefined at eval time. Forcing
// react-compiler-runtime into its own optimized chunk turns it into a shared leaf
// and breaks the cycle:
//
// export default defineConfig({
// 	optimizeDeps: {
// 		include: ["@sanity/visual-editing > react-compiler-runtime"],
// 	},
// });
// -------------------------------------------------------------------------------

export default defineConfig({});

import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { VisualEditing } from "@sanity/visual-editing/react-router";

// Plain React.createElement (no JSX) so the repro needs zero transform plugins —
// it isolates the bug to the dep optimizer.
//
// We use the `@sanity/visual-editing/react-router` entry specifically: that is
// where rolldown produces the broken `renderVisualEditing` <-> `VisualEditing`
// chunk cycle. (The `/react` entry happens to chunk cleanly and does NOT crash.)
//
// Mounting <VisualEditing> triggers a dynamic import of the package's internal
// `renderVisualEditing` module. Under Vite 8's rolldown dep optimizer that chunk
// is mis-bundled (see README.md) and throws, in the browser console:
//
//   Uncaught (in promise) TypeError: require_dist is not a function
//
// before the overlay can mount. In a real app embedded by Sanity's Presentation
// tool this surfaces as the "Unable to connect to visual editing." timeout,
// because the crash happens before the comlink handshake listener is registered.
//
// <VisualEditing> from the react-router entry uses router hooks, so it must be
// rendered inside a router — BrowserRouter is enough to let it mount.
function App() {
	return React.createElement(
		BrowserRouter,
		null,
		React.createElement("h1", null, "@sanity/visual-editing — rolldown optimizer repro"),
		React.createElement(
			"p",
			null,
			"Open the browser devtools console. Expected (buggy): a ",
			React.createElement("code", null, "TypeError: require_dist is not a function"),
			". If it is gone, the workaround in vite.config.js is active.",
		),
		React.createElement(VisualEditing, null),
	);
}

createRoot(document.getElementById("root")).render(React.createElement(App));

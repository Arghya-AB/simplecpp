# vibecoded-simplecpp

A complete port of the `simplecpp` C++ graphics library to the browser. You write
C++ on the left; graphics appear in the panel on the top right; stdout and
interactive stdin share one terminal-style stream below it, with compiler
errors on a separate tab.

**Everything runs in the browser.** Clang and LLD are compiled to WebAssembly
(via [`browsercc`](https://github.com/BertalanD/browsercc)) and the WASI runtime,
graphics bridge and event loop are plain JavaScript in a Web Worker. There is no
backend, no remote compile service, and no server-side execution. After the
first visit, a service worker caches the app shell and compiler toolchain so
the IDE can be opened and used again offline. Hashed build assets are
cache-first, while `index.html`, the service worker and toolchain files are
served from cache and revalidated in the background, so updates are picked up
on the next reload without breaking offline use.

## Quick start

```bash
npm install
npm run dev
```

Open the URL printed by Vite (normally <http://localhost:5173>). The editor
opens on **Blank**, an empty file with a blank canvas. **Welcome** is the second
example; pick any example and press **Run** (or `Ctrl`/`Cmd` + `Enter`). The **Build** selector defaults to
**Fast** (quick compiles); **Quality** trades compile time for a faster-running
program.

### Saving files, folders, and sub-folders

The **Saved Files** panel on the left stores your `.cpp`/`.h` files and nested
folders/sub-folders in the browser's `localStorage` so they remain available
after reloads. The **Examples** dropdown in the top bar stays reserved for
built-in starter examples.

- Click the **New file** or **New folder** buttons in the sidebar header (or on
  any folder row) to create `.cpp` files, headers, and arbitrarily nested
  sub-folders.
- Click the save icon in the editor header (or press `Ctrl`/`Cmd` + `S`) to save
  an unsaved file or multi-file set into any folder, or to save edits to an
  existing saved file. Both saved files and built-in examples with unsaved
  changes show an amber dot on the tab (and sidebar row for saved files),
  highlight the Save button, and prompt to **Save**, **Discard**, or **Cancel**
  when switching files/examples, closing a dirty tab, or refreshing with
  `Ctrl`/`Cmd` + `R` or `F5` (closing the tab or clicking the browser's toolbar
  reload button shows the browser's native leave confirmation). Click the
  **Save as…** icon beside it (or press `Ctrl`/`Cmd` + `Shift` + `S`) to save a
  copy under a new name or folder without modifying the original, or choose
  **Duplicate** from a file's `⋯` (or right-click) menu in the sidebar.
- Single-click any file in the sidebar to close the currently open file(s) and
  load it. Double-click a file to open it in a new tab alongside open files (if
  it is already open, nothing changes). You can close any tab—including the last
  open tab—using its `×` button. Headers in the same folder or workspace remain
  available to `#include "..."`.
- **Run** compiles and runs only the **current opened `.cpp` file** (so you can
  keep other files open for reference without `main()` conflicts). **Run all**
  compiles and links **all opened files** together (for multi-file programs like
  **Multiple files** or **Fractals**). If a function is missing or two open tabs
  both define `main()`, the **Errors** tab explains which files are involved in
  plain language.
- Drag and drop (or use the row actions) to move, rename, or delete items, and
  use the filter box or **Collapse all folders** button to navigate large
  collections.
- Use **Import** and **Export** at the bottom of the sidebar to back up and
  restore your workspace:
  - **Export**: download all saved files and folders as a single `.zip`,
    download any individual folder as a `.zip` (from its row hover icon), or
    pick specific files and folders to export (selecting a single file downloads
    it directly; multiple items download as a `.zip`).
  - **Import**: upload single/multiple files, an entire folder hierarchy, or a
    `.zip` backup—or drag and drop files, folders, or `.zip` archives directly
    from disk into the sidebar or onto a folder. Non-code/system files (such as
    `.DS_Store`, `.o`, `.out`, and hidden folders) are automatically skipped;
    only `.cpp`, `.cc`, `.cxx`, `.c`, `.h`, `.hpp`, `.hh`, `.hxx`, and `.txt`
    files are imported. When an imported file collides with an existing name,
    you are asked whether to **Overwrite** or **Create copy**.

The workspace is stored as a versioned JSON document under the
`simplecpp.workspace` key (existing projects from `simplecpp.projects` are
migrated automatically on first load):

```json
{
  "format": "simplecpp-workspace",
  "version": 1,
  "nodes": [
    { "id": "f_1", "type": "folder", "name": "Assignments", "parentId": null },
    { "id": "n_1", "type": "file", "name": "hello.cpp", "parentId": "f_1", "content": "..." }
  ],
  "expanded": ["f_1"]
}
```

For the production build:

```bash
npm run build
npm run preview
```

Both the dev server and the preview server send `Cross-Origin-Opener-Policy` and
`Cross-Origin-Embedder-Policy` headers so the page is cross-origin isolated.
That enables `SharedArrayBuffer`, which is what makes `wait()`, `getClick()` and
interactive `cin` genuinely non-blocking. GitHub Pages cannot send custom
headers, so `public/coi-serviceworker.js` adds them at runtime instead. The page
reloads once while that worker takes control; afterwards input and events work
the same as in local development.

The terminal input accepts multi-line test cases: **Shift+Enter** inserts a new
line, **Enter** sends the whole buffer to `cin`, and pasting text with newlines
keeps them verbatim. You can paste a full test case before or while the program
is running; it stays buffered until the program reads it.

To test keyboard events, hover over (or click) the graphics window while the
program runs. Hovering moves focus from the terminal input to the canvas, so a
plain keypress reaches the program instead of being typed into the input box;
moving the mouse away gives focus back to the terminal. The canvas shows an
outline while it has keyboard focus.

A key pressed while a program waits in `getClick()` is not lost: it is buffered
and the following `checkEvent()` can still read it with `keyPressEvent()` /
`charFromEvent()`, as in the **Click and keys** example.

## Deploy to GitHub Pages

This is a static site; no server or backend is needed.

1. Push this repository to GitHub.
2. In the repository settings, open **Pages** and set **Build and deployment →
   Source** to **GitHub Actions**.
3. The workflow in `.github/workflows/deploy.yml` runs `npm ci`, `npm run build`
   and publishes `dist/` on every push to `main`.

The Vite base path is `./`, so the site works at both
`https://<user>.github.io/` and `https://<user>.github.io/<repo>/`. The bundled
COI service worker handles the headers on GitHub Pages; no extra configuration
is required.

## Writing programs

The end-user API is unchanged. Programs still start with:

```cpp
#include <simplecpp>

int main() {
  initCanvas("Hello", 500, 500);
  Circle c(250, 250, 80);
  c.setColor(COLOR("orange"));
  c.setFill();
  cout << "Hello from wasm!" << endl;
  getClick();
  return 0;
}
```

Supported API: `Turtle`, `Canvas`, `Sprite`, `Line`, `Circle`, `Rectangle`,
`Polygon`, `Text`, `XEvent`, `COLOR()`, `wait()`, `turtleSim()`, `sim`,
`initCanvas()`, `getClick()`, `checkEvent()`, `repeat`, `dotimes`, etc.

Multiple files are supported. Use the **+** button next to the file tabs to add
`.cpp` files and headers. Each `.cpp` is compiled as its own translation unit
and the objects are linked together, just like a desktop compiler, so quoted
includes (`#include "utils.h"`) resolve between your files. The **Fractals**
example is a ready-made three-file project (`main.cpp`, `fractals.h`,
`fractals.cpp`).

The **Format** button next to the file tabs (or `Ctrl`/`Cmd` + `Shift` + `F`)
runs real clang-format in WebAssembly on the active file using **4-space**
indentation (matching `Tab`). The download button beside **+** saves that file
with its exact tab name. The editor uses **Tab** to insert 4 spaces (`Shift+Tab`
outdents), has autocomplete turned off so typing stays distraction-free, and
includes subtle 4-space indent guides, underlined matching brackets (so the
cursor remains visible beside brackets), a `Ln, Col` cursor indicator in the
footer, and toolbar buttons for **Find & replace** (`Ctrl`/`Cmd` + `F`), **Word
wrap**, **Font size** (`A−` / `A+`, or `Ctrl`/`Cmd` + `−`/`+`/`0`), and **Dark /
Light theme** (in the top bar). Theme, word wrap, and font size are saved in
`localStorage` under `simplecpp.prefs`.
While a program is running, **Run** stays disabled and **Stop** terminates it;
the editor and console are immediately usable again. Drag the borders between
the editor/output and graphics/console to resize those panels; double-click a
border to reset it.

### Files and crashes

`<fstream>`, `FILE*` and friends work: there is a private in-memory scratch
directory preopened at `.`, so a program can create, write and read temporary
files. It is discarded when the program finishes and never touches the host
filesystem.

A crashing C++ program cannot harm the browser: WebAssembly memory is
bounds-checked. Out-of-bounds reads usually return zero or nearby garbage
instead of segfaulting, and a pointer far outside linear memory traps with an
`out of bounds memory access` error. To make these mistakes easier to find,
**Sanitize** is checked by default (it works in either build mode): it
instruments your code and reports null pointer dereferences, misaligned accesses, floating-point division
by zero and missing returns with a `file:line:column` in the **Errors** tab,
e.g.:

```
Undefined behaviour: null pointer dereference of type 'int' at /project/main.cpp:4:12
```

### Notes on the port

- The X11 implementation in the original library was replaced by a small
  header-only bridge (`simplecpp/host.h`) whose functions are WebAssembly
  imports implemented in `src/runtime.js`. The public headers and end-user API
  are otherwise the same.
- Precompiled headers containing the standard library and the whole ported
  library make compiles fast: `simplecpp.pch` for **Fast** (`-O0`) and
  `simplecpp-ofast.pch` for **Quality** (`-Ofast`). Clang requires a PCH built
  with the same optimization level. Rebuild both after changing anything in
  `simplecpp/`: `npm run build:pch` followed by `npm run build`.
- When `main()` returns, local graphics objects are destroyed. The IDE restores
  the fullest frame that was presented so the final drawing stays on screen.
  For persistent drawings inside a program, use `imprint()` as in normal
  simplecpp.

## Project layout

| Path | Purpose |
| --- | --- |
| `simplecpp/` | Header-only browser port of the library |
| `src/compiler.js` | Clang/LLD driver, separate translation units, PCH, sanitizer flags |
| `src/runtime.js` | WASI + `env` imports, canvas commands, event/stdin rings |
| `src/worker.js` | Compile/run pipeline in a Web Worker |
| `src/main.js` | Editor, tabs, console panels, canvas rendering, input events |
| `src/shared.js` | SharedArrayBuffer ring layouts for events and stdin |
| `src/examples.js` | Starter programs |
| `src/projects.js` | Legacy saved project reader (for automatic migration) |
| `src/workspace.js` | Hierarchical saved files & folders storage in `localStorage` |
| `src/help.js` | In-app collapsible User Guide drawer content |
| `public/help/` | Screenshots for the in-app User Guide (`npm run docs:screenshots`) |
| `public/toolchain/` | WebAssembly toolchain and precompiled headers |
| `public/coi-serviceworker.js` | Adds COOP/COEP headers on static hosts such as GitHub Pages |
| `.github/workflows/deploy.yml` | Builds and publishes `dist/` to GitHub Pages |
| `tests/browser-test.mjs` | End-to-end Playwright tests |

## Tests

```bash
npm run build
npm test
```

`npm test` starts `vite preview` and runs browser tests covering multi-file
compilation, stdin, graphics, turtle drawing, mouse events, compiler
diagnostics, sanitizer diagnostics, file I/O and formatting.
`node tests/bench.mjs --pch` reports compile timings.

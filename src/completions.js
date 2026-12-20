// Lightweight visible-range 4-space indent guides for CodeMirror 6.
import { Decoration, ViewPlugin } from '@codemirror/view';

const guideDecoCache = new Map();
function getGuideDeco(levels) {
  let deco = guideDecoCache.get(levels);
  if (!deco) {
    const style = `background-image: repeating-linear-gradient(to right, var(--indent-guide) 0 1px, transparent 1px 4ch); ` +
      `background-size: ${levels * 4}ch 100%; background-position: 6px 0; background-repeat: no-repeat;`;
    deco = Decoration.line({ attributes: { style } });
    guideDecoCache.set(levels, deco);
  }
  return deco;
}

function buildIndentGuides(view) {
  const ranges = [];
  for (const { from, to } of view.visibleRanges) {
    let pos = from;
    while (pos <= to) {
      const line = view.state.doc.lineAt(pos);
      const match = line.text.match(/^ +/);
      if (match) {
        const levels = Math.floor(match[0].length / 4);
        if (levels > 0) ranges.push(getGuideDeco(levels).range(line.from));
      }
      pos = line.to + 1;
    }
  }
  return Decoration.set(ranges, true);
}

export const editorIndentGuides = ViewPlugin.fromClass(
  class {
    constructor(view) {
      this.decorations = buildIndentGuides(view);
    }
    update(update) {
      if (update.docChanged || update.viewportChanged) {
        this.decorations = buildIndentGuides(update.view);
      }
    }
  },
  { decorations: v => v.decorations },
);

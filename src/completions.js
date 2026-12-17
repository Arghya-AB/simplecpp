// Client-side autocomplete for simplecpp and standard C++, plus lightweight
// visible-range indent guides (4-space columns) for CodeMirror 6.
import { snippetCompletion } from '@codemirror/autocomplete';
import { syntaxTree } from '@codemirror/language';
import { Decoration, ViewPlugin } from '@codemirror/view';

const fn = (label, sig, info, snippet, boost = 1) =>
  snippetCompletion(snippet || `${label}(\${})`, {
    label,
    type: 'function',
    detail: sig,
    info,
    boost,
  });

const cls = (label, sig, info, snippet, boost = 2) =>
  snippetCompletion(snippet || label, {
    label,
    type: 'class',
    detail: sig,
    info,
    boost,
  });

const method = (label, sig, info, snippet, boost = 1) =>
  snippetCompletion(snippet || `${label}(\${})`, {
    label,
    type: 'method',
    detail: sig,
    info,
    boost,
  });

const snip = (label, detail, info, template, boost = 3) =>
  snippetCompletion(template, {
    label,
    type: 'keyword',
    detail,
    info,
    boost,
  });

const kw = (label, type = 'keyword', detail = '') => ({ label, type, detail, boost: -1 });

const SIMPLECPP_GLOBALS = [
  // Canvas & lifecycle
  fn('initCanvas', '(title, w=500, h=500)', 'Open the graphics canvas window.', 'initCanvas("${Simplecpp}", ${500}, ${500})', 4),
  fn('closeCanvas', '()', 'Close the graphics canvas window.', 'closeCanvas()', 2),
  fn('canvas_width', '() -> int', 'Return the current canvas width in pixels.', 'canvas_width()', 2),
  fn('canvas_height', '() -> int', 'Return the current canvas height in pixels.', 'canvas_height()', 2),
  fn('wait', '(float seconds)', 'Pause execution for the given duration in seconds.', 'wait(${1})', 4),
  fn('COLOR', '(const char *name)', 'Create a color from a CSS/X11 name (e.g. "red", "orange").', 'COLOR("${red}")', 4),
  fn('COLOR', '(r, g, b)', 'Create an RGB color with components 0–255.', 'COLOR(${255}, ${0}, ${0})', 3),
  fn('beginFrame', '()', 'Defer canvas repaints until endFrame() for smooth animation.', 'beginFrame()', 2),
  fn('endFrame', '()', 'Flush deferred drawing and repaint the canvas.', 'endFrame()', 2),
  fn('repaint', '()', 'Redraw all visible sprites on the canvas.', 'repaint()', 1),
  fn('randuv', '(double u, double v) -> double', 'Return a random number in [u, v).', 'randuv(${0}, ${1})', 2),
  fn('textWidth', '(string text) -> int', 'Measure the width of rendered text in pixels.', 'textWidth(${text})', 1),
  fn('textHeight', '() -> int', 'Return the rendered text height in pixels.', 'textHeight()', 1),
  fn('drawLine', '(start, end, color, width=0)', 'Draw a line directly between two XPoints.', 'drawLine(${start}, ${end}, ${color})', 1),
  fn('drawPoint', '(point, color)', 'Draw a single point on the canvas.', 'drawPoint(${point}, ${color})', 1),
  fn('drawCircle', '(center, r, color, fill=true)', 'Draw a circle directly on the canvas.', 'drawCircle(${center}, ${r}, ${color})', 1),
  fn('drawEllipse', '(center, w, h, color, fill=true)', 'Draw an ellipse directly on the canvas.', 'drawEllipse(${center}, ${w}, ${h}, ${color})', 1),
  fn('drawPolygon', '(points, n, color, fill=true)', 'Draw a polygon directly on the canvas.', 'drawPolygon(${points}, ${n}, ${color})', 1),
  fn('drawText', '(x, y, text, color)', 'Draw text directly at (x, y).', 'drawText(${x}, ${y}, ${text}, ${color})', 1),

  // Turtle simulator
  fn('turtleSim', '(name, w=500, h=500)', 'Open a canvas with the built-in turtle at the center.', 'turtleSim()', 4),
  fn('closeTurtleSim', '()', 'Close the turtle simulator canvas.', 'closeTurtleSim()', 2),
  fn('resetTurtle', '()', 'Move the system turtle back to the center.', 'resetTurtle()', 2),
  fn('forward', '(double dist)', 'Move the system turtle forward by dist pixels.', 'forward(${100})', 4),
  fn('left', '(double degrees)', 'Turn the system turtle counter-clockwise by degrees.', 'left(${90})', 4),
  fn('right', '(double degrees)', 'Turn the system turtle clockwise by degrees.', 'right(${90})', 4),
  fn('penDown', '(bool state=true)', 'Lower the turtle pen to draw while moving.', 'penDown()', 3),
  fn('penUp', '(bool state=true)', 'Lift the turtle pen to move without drawing.', 'penUp()', 3),
  fn('hide', '(bool state=true)', 'Hide (or show) the system turtle.', 'hide()', 2),

  // Degree-based trigonometry
  fn('sine', '(double deg) -> double', 'Sine of an angle in degrees.', 'sine(${angle})', 2),
  fn('cosine', '(double deg) -> double', 'Cosine of an angle in degrees.', 'cosine(${angle})', 2),
  fn('tangent', '(double deg) -> double', 'Tangent of an angle in degrees.', 'tangent(${angle})', 2),
  fn('arcsine', '(double x) -> double', 'Inverse sine in degrees.', 'arcsine(${x})', 1),
  fn('arccosine', '(double x) -> double', 'Inverse cosine in degrees.', 'arccosine(${x})', 1),
  fn('arctangent', '(double x) -> double', 'Inverse tangent in degrees.', 'arctangent(${x})', 1),
  fn('arctan', '(double x) -> double', 'Inverse tangent in degrees (shorthand).', 'arctan(${x})', 1),
  fn('arctangent2', '(double y, double x) -> double', 'Two-argument inverse tangent in degrees.', 'arctangent2(${y}, ${x})', 1),
  { label: 'PI', type: 'constant', detail: '3.14159265...', info: 'Mathematical constant π.', boost: 2 },

  // Events
  fn('getClick', '() -> int', 'Wait for a mouse click; x = c / 65536, y = c % 65536.', 'getClick()', 4),
  fn('nextEvent', '(XEvent &event)', 'Wait for and store the next mouse or keyboard event.', 'nextEvent(${event})', 3),
  fn('checkEvent', '(XEvent &event) -> bool', 'Non-blocking check for a pending event.', 'checkEvent(${event})', 3),
  fn('keyPressEvent', '(XEvent &event) -> bool', 'True if the event is a key press.', 'keyPressEvent(${event})', 3),
  fn('mouseButtonPressEvent', '(XEvent &event) -> bool', 'True if the event is a mouse button press.', 'mouseButtonPressEvent(${event})', 3),
  fn('mouseButtonReleaseEvent', '(XEvent &event) -> bool', 'True if the event is a mouse button release.', 'mouseButtonReleaseEvent(${event})', 2),
  fn('mouseDragEvent', '(XEvent &event) -> bool', 'True if the event is a mouse drag.', 'mouseDragEvent(${event})', 2),
  fn('charFromEvent', '(XEvent &event) -> char', 'Return the character from a key press event.', 'charFromEvent(${event})', 3),
  fn('echoKey', '(XEvent &event, color)', 'Draw the pressed key character at the cursor position.', 'echoKey(${event})', 1),

  // Classes / types
  cls('Circle', '(x, y, r=10)', 'Circle sprite centered at (x, y) with radius r.', 'Circle ${c}(${250}, ${250}, ${50})', 4),
  cls('Rectangle', '(cx, cy, w, h=-1)', 'Rectangle sprite centered at (cx, cy) (square if h omitted).', 'Rectangle ${r}(${250}, ${250}, ${100}, ${60})', 4),
  cls('Line', '(x1, y1, x2, y2)', 'Line segment sprite from (x1, y1) to (x2, y2).', 'Line ${l}(${100}, ${100}, ${300}, ${300})', 4),
  cls('Polygon', '(x, y, pts[][2], count)', 'Polygon sprite anchored at (x, y).', 'Polygon ${p}(${x}, ${y}, ${pts}, ${count})', 3),
  cls('Text', '(cx, cy, message)', 'Text label sprite centered at (cx, cy).', 'Text ${t}(${250}, ${250}, "${Hello}")', 4),
  cls('Turtle', '()', 'Independent turtle sprite.', 'Turtle ${t}', 3),
  cls('Sprite', 'class', 'Base class for all drawable simplecpp objects.', 'Sprite', 2),
  cls('Composite', '(x, y)', 'Group multiple sprites under one parent.', 'Composite', 2),
  cls('Position', '(x, y)', '2D point with getX() and getY().', 'Position(${x}, ${y})', 2),
  cls('RectBox', '(top_left, bottom_right)', 'Axis-aligned bounding box.', 'RectBox', 1),
  cls('XEvent', 'struct', 'Event structure for nextEvent() / checkEvent().', 'XEvent', 3),
  cls('Color', 'typedef', 'Color value returned by COLOR(...).', 'Color', 3),

  // simplecpp & C++ snippets
  snip('repeat', '(n) { ... }', 'Repeat a block n times (simplecpp macro).', 'repeat(${4}) {\n    ${}\n}', 5),
  snip('dotimes', '(n) { ... }', 'Repeat a block n times (simplecpp macro).', 'dotimes(${4}) {\n    ${}\n}', 2),
  snip('main_program', '{ ... }', 'simplecpp entry point macro (expands to int main()).', 'main_program {\n    ${}\n}', 3),
  snip('main', 'int main()', 'Standard C++ main function.', 'int main() {\n    ${}\n    return 0;\n}', 4),
  snip('for', 'for loop', 'Standard counting for loop.', 'for (int ${i} = 0; ${i} < ${n}; ${i}++) {\n    ${}\n}', 3),
  snip('while', 'while loop', 'While loop block.', 'while (${condition}) {\n    ${}\n}', 2),
  snip('if', 'if block', 'Conditional if block.', 'if (${condition}) {\n    ${}\n}', 2),
  snip('ifelse', 'if / else', 'Conditional if / else block.', 'if (${condition}) {\n    ${}\n} else {\n    \n}', 2),
  snip('include', '#include <simplecpp>', 'Include the simplecpp header.', '#include <simplecpp>\n${}', 3),
];

const CPP_KEYWORDS = [
  ...['int', 'double', 'float', 'char', 'bool', 'void', 'long', 'short', 'unsigned', 'signed',
    'auto', 'const', 'static', 'struct', 'class', 'enum', 'namespace', 'using', 'typedef',
    'return', 'break', 'continue', 'else', 'switch', 'case', 'default', 'do', 'for', 'while', 'if',
    'public', 'private', 'protected', 'virtual', 'override', 'new', 'delete', 'this', 'sizeof',
    'template', 'typename', 'inline', 'constexpr', 'extern', 'try', 'catch', 'throw'].map(w => kw(w, 'keyword')),
  ...['true', 'false', 'nullptr', 'NULL'].map(w => kw(w, 'constant')),
  ...['string', 'vector', 'pair', 'map', 'set', 'queue', 'stack', 'ifstream', 'ofstream', 'stringstream'].map(w => kw(w, 'type', 'std')),
  ...['cout', 'cin', 'cerr', 'endl', 'std'].map(w => kw(w, 'variable', 'std')),
  fn('getline', '(cin, string &s)', 'Read a full line of input into s.', 'getline(cin, ${s})', 0),
  fn('sqrt', '(double x)', 'Square root of x.', 'sqrt(${x})', 0),
  fn('pow', '(double base, double exp)', 'Raise base to the power exp.', 'pow(${base}, ${exp})', 0),
  fn('abs', '(x)', 'Absolute value.', 'abs(${x})', 0),
  fn('fabs', '(double x)', 'Floating-point absolute value.', 'fabs(${x})', 0),
  fn('min', '(a, b)', 'Smaller of a and b.', 'min(${a}, ${b})', 0),
  fn('max', '(a, b)', 'Larger of a and b.', 'max(${a}, ${b})', 0),
  fn('swap', '(a, b)', 'Swap two values.', 'swap(${a}, ${b})', 0),
  fn('sort', '(begin, end)', 'Sort a range in ascending order.', 'sort(${v}.begin(), ${v}.end())', 0),
];

const MEMBER_COMPLETIONS = [
  // Sprite / Shape / Turtle methods
  method('setColor', '(Color c)', 'Set stroke and fill color (e.g. COLOR("blue")).', 'setColor(COLOR("${blue}"))', 4),
  method('setFill', '(bool v=true)', 'Fill or unfill a closed shape.', 'setFill(${true})', 4),
  method('imprint', '()', 'Stamp the sprite permanently onto the background.', 'imprint()', 4),
  method('move', '(double dx, double dy)', 'Translate the sprite by (dx, dy).', 'move(${dx}, ${dy})', 3),
  method('moveTo', '(double x, double y)', 'Move the sprite center to (x, y).', 'moveTo(${x}, ${y})', 3),
  method('rotate', '(double radians)', 'Rotate the sprite by angle in radians.', 'rotate(${angle})', 2),
  method('scale', '(double factor)', 'Multiply the sprite scale by factor.', 'scale(${factor})', 2),
  method('setScale', '(double factor)', 'Set the absolute sprite scale.', 'setScale(${factor})', 2),
  method('forward', '(double dist)', 'Move the sprite/turtle forward.', 'forward(${100})', 3),
  method('left', '(double degrees)', 'Turn counter-clockwise by degrees.', 'left(${90})', 3),
  method('right', '(double degrees)', 'Turn clockwise by degrees.', 'right(${90})', 3),
  method('penDown', '(bool state=true)', 'Lower the pen to draw while moving.', 'penDown()', 3),
  method('penUp', '(bool state=true)', 'Lift the pen to stop drawing while moving.', 'penUp()', 3),
  method('show', '()', 'Make the sprite visible.', 'show()', 2),
  method('hide', '()', 'Hide the sprite.', 'hide()', 2),
  method('face', '(x, y)', 'Rotate to face point (x, y) or another Sprite.', 'face(${x}, ${y})', 2),
  method('getX', '() -> double', 'Return current X coordinate.', 'getX()', 3),
  method('getY', '() -> double', 'Return current Y coordinate.', 'getY()', 3),
  method('getOrientation', '() -> double', 'Return current orientation in radians.', 'getOrientation()', 2),
  method('getScale', '() -> double', 'Return current scale factor.', 'getScale()', 1),
  method('getOrigin', '() -> Position', 'Return sprite origin as Position.', 'getOrigin()', 1),
  method('setZIndex', '(float z)', 'Set drawing order (higher draws on top).', 'setZIndex(${z})', 1),
  method('reset', '(...)', 'Re-initialize the sprite position/dimensions.', 'reset(${})', 2),
  method('init', '(...)', 'Initialize the sprite.', 'init(${})', 1),
  method('getRadius', '() -> double', 'Return Circle radius.', 'getRadius()', 2),
  method('getWidth', '() -> double', 'Return Rectangle width.', 'getWidth()', 2),
  method('getHeight', '() -> double', 'Return Rectangle height.', 'getHeight()', 2),
  method('getStart', '() -> Position', 'Return Line start point.', 'getStart()', 1),
  method('getEnd', '() -> Position', 'Return Line end point.', 'getEnd()', 1),
  method('setThickness', '(double w)', 'Set Line thickness.', 'setThickness(${2})', 2),
  method('getThickness', '() -> double', 'Return Line thickness.', 'getThickness()', 1),
  method('setMessage', '(string s)', 'Update Text sprite message.', 'setMessage("${}")', 2),

  // XEvent fields
  { label: 'xbutton', type: 'property', detail: '.x, .y, .button', info: 'Mouse button event data.', boost: 1 },
  { label: 'xkey', type: 'property', detail: '.x, .y, .keycode', info: 'Keyboard event data.', boost: 1 },
  { label: 'xmotion', type: 'property', detail: '.x, .y', info: 'Mouse motion event data.', boost: 1 },

  // Common STL methods
  method('push_back', '(value)', 'Append an element to a vector.', 'push_back(${value})', 1),
  method('pop_back', '()', 'Remove the last element.', 'pop_back()', 0),
  method('size', '() -> size_t', 'Return the number of elements/characters.', 'size()', 1),
  method('length', '() -> size_t', 'Return string length.', 'length()', 1),
  method('empty', '() -> bool', 'True if the container/string is empty.', 'empty()', 1),
  method('clear', '()', 'Remove all elements.', 'clear()', 0),
  method('begin', '()', 'Iterator to the first element.', 'begin()', 0),
  method('end', '()', 'Iterator past the last element.', 'end()', 0),
  method('substr', '(pos, len)', 'Extract a substring.', 'substr(${pos}, ${len})', 0),
  method('find', '(value)', 'Find substring or character.', 'find(${value})', 0),
  method('c_str', '() -> const char*', 'Return C-style null-terminated string.', 'c_str()', 0),
  method('close', '()', 'Close a file stream.', 'close()', 0),
];

const HEADERS = [
  'simplecpp', 'iostream', 'string', 'vector', 'cmath', 'algorithm', 'fstream',
  'iomanip', 'sstream', 'cstdlib', 'cstdio', 'cstring', 'set', 'map', 'queue', 'stack', 'limits',
].map(h => ({ label: h, type: 'namespace', detail: 'header', boost: h === 'simplecpp' ? 5 : 1 }));

const ALL_TOP_LEVEL = [...SIMPLECPP_GLOBALS, ...CPP_KEYWORDS];
const SKIP_NODE_NAMES = new Set(['LineComment', 'BlockComment', 'String', 'RawString', 'Char']);

export function simplecppCompletionSource(context) {
  const { state, pos, explicit } = context;

  // Header completion inside #include <...>
  const incMatch = context.matchBefore(/#include\s*<[\w.]*/);
  if (incMatch) {
    const start = incMatch.from + incMatch.text.indexOf('<') + 1;
    return { from: start, options: HEADERS, validFor: /^[\w.]*$/ };
  }

  // Skip comments and string literals unless explicitly triggered.
  if (!explicit) {
    let node = syntaxTree(state).resolveInner(pos, -1);
    while (node) {
      if (SKIP_NODE_NAMES.has(node.name)) return null;
      node = node.parent;
    }
  }

  // Member completion after "." or "->"
  const memberMatch = context.matchBefore(/(?:\.|->)\s*\w*/);
  if (memberMatch) {
    const wordStart = memberMatch.to - (memberMatch.text.match(/\w*$/)?.[0].length || 0);
    return { from: wordStart, options: MEMBER_COMPLETIONS, validFor: /^\w*$/ };
  }

  const word = context.matchBefore(/[A-Za-z_]\w*/);
  if (!word) return explicit ? { from: pos, options: ALL_TOP_LEVEL, validFor: /^\w*$/ } : null;
  if (word.from === word.to && !explicit) return null;
  if (word.text.length < 2 && !explicit) return null;

  return { from: word.from, options: ALL_TOP_LEVEL, validFor: /^\w*$/ };
}

// Lightweight 4-space indent guides drawn via CSS linear-gradient on visible lines.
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

import { EditorState, EditorSelection, Prec, StateEffect, StateField } from '@codemirror/state';
import { EditorView, keymap, lineNumbers, highlightActiveLineGutter, highlightSpecialChars, highlightActiveLine, drawSelection, rectangularSelection, crosshairCursor, Decoration, WidgetType, ViewPlugin } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentLess, insertNewlineAndIndent } from '@codemirror/commands';
import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { indentUnit, indentOnInput, bracketMatching, HighlightStyle, syntaxHighlighting, syntaxTree } from '@codemirror/language';
import { python } from '@codemirror/lang-python';
import { search, searchKeymap, highlightSelectionMatches } from '@codemirror/search';
import { tags } from '@lezer/highlight';
import { indentBackspace, smartTab, wrapSelection } from './editor-commands.js';
import { resolveColor } from '../dist/colors.js';

const errorLine = StateEffect.define();
const errorHighlight = StateField.define({
  create: () => Decoration.none,
  update(value, transaction) {
    if (transaction.docChanged) value = Decoration.none;
    for (const effect of transaction.effects) if (effect.is(errorLine)) {
      const line = effect.value;
      value = line && line <= transaction.state.doc.lines ? Decoration.set([
        Decoration.line({ class: 'cm-errorLine' }).range(transaction.state.doc.line(line).from),
      ]) : Decoration.none;
    }
    return value;
  },
  provide: field => EditorView.decorations.from(field),
});

class ColorSwatch extends WidgetType {
  constructor(value, from, to, onPick) { super(); Object.assign(this, { value, from, to, onPick }); }
  eq(other) { return this.value === other.value && this.from === other.from && this.to === other.to; }
  toDOM() {
    const button = document.createElement('button');
    button.className = 'cm-colorSwatch'; button.type = 'button';
    button.style.setProperty('--swatch', resolveColor(this.value));
    button.ariaLabel = `Изменить цвет ${this.value}`; button.title = this.value;
    button.onmousedown = event => event.preventDefault();
    button.onclick = event => { event.preventDefault(); this.onPick(button, { start: this.from, end: this.to, value: this.value }); };
    return button;
  }
  ignoreEvent() { return true; }
}

function colorWidgets(onPick) {
  return ViewPlugin.fromClass(class {
    constructor(view) { this.decorations = this.build(view); }
    update(update) { if (update.docChanged || update.viewportChanged || update.geometryChanged || syntaxTree(update.startState) !== syntaxTree(update.state)) this.decorations = this.build(update.view); }
    build(view) {
      const marks = [];
      for (const range of view.visibleRanges) syntaxTree(view.state).iterate({ from: range.from, to: range.to, enter: node => {
        if (node.name !== 'String') return;
        const text = view.state.doc.sliceString(node.from, node.to);
        if (/^(['"])[^'"\n]+\1$/.test(text) && resolveColor(text.slice(1, -1))) {
          marks.push(Decoration.widget({ widget: new ColorSwatch(text.slice(1, -1), node.from + 1, node.to - 1, onPick), side: -1 }).range(node.from));
        }
      } });
      return Decoration.set(marks, true);
    }
  }, { decorations: plugin => plugin.decorations });
}

const indentGuides = ViewPlugin.fromClass(class {
  constructor(view) { this.decorations = this.build(view); }
  update(update) { if (update.docChanged || update.viewportChanged) this.decorations = this.build(update.view); }
  build(view) {
    const marks = [], seen = new Set();
    for (const range of view.visibleRanges) for (let pos = range.from; pos <= range.to;) {
      const line = view.state.doc.lineAt(pos);
      if (!seen.has(line.number)) {
        seen.add(line.number);
        const leading = line.text.match(/^ */)[0].length;
        for (let i = 0; i + 4 <= leading; i += 4) marks.push(Decoration.mark({ class: 'cm-indentGuide' }).range(line.from + i, line.from + i + 4));
      }
      pos = line.to + 1;
    }
    return Decoration.set(marks, true);
  }
}, { decorations: plugin => plugin.decorations });

const colors = HighlightStyle.define([
  { tag: tags.keyword, color: 'var(--syntax-keyword)', fontWeight: '600' },
  { tag: [tags.string, tags.special(tags.string)], color: 'var(--syntax-string)' },
  { tag: tags.comment, color: 'var(--syntax-comment)', fontStyle: 'italic' },
  { tag: [tags.number, tags.bool, tags.null], color: 'var(--syntax-number)' },
  { tag: [tags.function(tags.variableName), tags.definition(tags.variableName)], color: 'var(--syntax-function)' },
  { tag: [tags.typeName, tags.className], color: 'var(--syntax-type)' },
  { tag: [tags.operator, tags.punctuation], color: 'var(--syntax-punctuation)' },
]);

export function createPythonEditor(host, options = {}) {
  const pairs = { '(': ')', '[': ']', '{': '}', '"': '"', "'": "'" };
  const view = new EditorView({ parent: host, state: EditorState.create({ doc: '', extensions: [
    python(), history(), lineNumbers(), highlightActiveLineGutter(), highlightSpecialChars(),
    drawSelection(), rectangularSelection(), crosshairCursor(), highlightActiveLine(), highlightSelectionMatches(),
    indentUnit.of('    '), EditorState.tabSize.of(4), indentOnInput(), bracketMatching(), closeBrackets(),
    search({ top: true }), syntaxHighlighting(colors), indentGuides, errorHighlight,
    colorWidgets((anchor, token) => options.onPickColor?.(anchor, token)),
    EditorView.contentAttributes.of({ 'aria-label': 'Код Python', 'aria-multiline': 'true', spellcheck: 'false', autocorrect: 'off', autocapitalize: 'off' }),
    EditorView.domEventHandlers({ keydown(event, currentView) {
      if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing || !pairs[event.key]) return false;
      return wrapSelection(currentView, event.key, pairs[event.key]);
    } }),
    Prec.highest(keymap.of([
      { key: 'Tab', run: smartTab, shift: indentLess },
      { key: 'Backspace', run: indentBackspace },
      { key: 'Enter', run: insertNewlineAndIndent },
      { key: 'Mod-Enter', run: () => { options.onRun?.(); return true; } },
      { key: 'Shift-Escape', run: () => { options.onStop?.(); return true; } },
    ])),
    keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap, ...searchKeymap]),
    EditorView.updateListener.of(update => {
      if (update.docChanged) options.onChange?.();
      if (update.docChanged || update.selectionSet) {
        const head = update.state.selection.main.head, line = update.state.doc.lineAt(head);
        options.onSelection?.({ line: line.number, column: head - line.from + 1, lines: update.state.doc.lines });
      }
    }),
  ] }) });
  return {
    getCode: () => view.state.doc.toString(),
    setCode(value) { view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: String(value).replace(/\r\n?/g, '\n') }, selection: { anchor: 0 }, userEvent: 'input.replace' }); },
    getSelection() { const range = view.state.selection.main; return { start: range.from, end: range.to }; },
    replaceRange(value, from, to = from) {
      const text = String(value); from = Math.max(0, Math.min(from, view.state.doc.length)); to = Math.max(from, Math.min(to, view.state.doc.length));
      view.dispatch({ changes: { from, to, insert: text }, selection: EditorSelection.cursor(from + text.length), userEvent: 'input', scrollIntoView: true });
    },
    insert(value) { const range = view.state.selection.main; this.replaceRange(value, range.from, range.to); view.focus(); },
    focus: () => view.focus(),
    goToLine(number) {
      const line = view.state.doc.line(Math.max(1,Math.min(number,view.state.doc.lines)));
      view.dispatch({selection:{anchor:line.from+line.text.match(/^\s*/)[0].length},effects:EditorView.scrollIntoView(line.from,{y:'center'})});
      view.focus();
    },
    setErrorLine(line) { view.dispatch({ effects: errorLine.of(line) }); if (line && line <= view.state.doc.lines) view.dispatch({ effects: EditorView.scrollIntoView(view.state.doc.line(line).from, { y: 'center' }) }); },
    destroy: () => view.destroy(),
  };
}

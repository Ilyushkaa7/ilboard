import { EditorSelection } from '@codemirror/state';
import { indentMore } from '@codemirror/commands';

export function indentBackspace(view) {
  const { state } = view;
  if (state.selection.ranges.some(range => !range.empty)) return false;
  const removals = [];
  for (const range of state.selection.ranges) {
    const line = state.doc.lineAt(range.head);
    const prefix = state.doc.sliceString(line.from, range.head);
    if (!prefix.length || !/^[ \t]+$/.test(prefix)) return false;
    const count = prefix.endsWith('\t') ? 1 : Math.min(prefix.match(/ *$/)[0].length, prefix.length % 4 || 4);
    removals.push({ from: range.head - count, to: range.head });
  }
  view.dispatch({ changes: removals, userEvent: 'delete.backward', scrollIntoView: true });
  return true;
}

export function smartTab(view) {
  const { state } = view;
  if (state.selection.ranges.some(range => !range.empty)) return indentMore(view);
  view.dispatch(state.changeByRange(range => {
    const line = state.doc.lineAt(range.head);
    const width = 4 - ((range.head - line.from) % 4);
    return { changes: { from: range.head, insert: ' '.repeat(width) }, range: EditorSelection.cursor(range.head + width) };
  }), { userEvent: 'input.indent', scrollIntoView: true });
  return true;
}

export function wrapSelection(view, open, close) {
  const { state } = view;
  if (state.selection.ranges.every(range => range.empty)) return false;
  view.dispatch(state.changeByRange(range => ({
    changes: [{ from: range.from, insert: open }, { from: range.to, insert: close }],
    range: EditorSelection.range(range.from + 1, range.to + 1),
  })), { userEvent: 'input.type', scrollIntoView: true });
  return true;
}

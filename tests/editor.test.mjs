import test from 'node:test';
import assert from 'node:assert/strict';
import { EditorState, EditorSelection } from '@codemirror/state';
import { indentUnit } from '@codemirror/language';
import { python } from '@codemirror/lang-python';
import { insertNewlineAndIndent, indentLess, history, undo } from '@codemirror/commands';
import { insertBracket, closeBrackets, deleteBracketPair } from '@codemirror/autocomplete';
import { indentBackspace, smartTab, wrapSelection } from '../src/editor-commands.js';
import { resolveColor } from '../dist/colors.js';
import { prepareInsertion } from '../dist/insertion.js';

function mockView(doc, start = doc.length, end = start) {
  const view = {state:EditorState.create({doc,selection:EditorSelection.single(start,end),extensions:[python(),indentUnit.of('    '),EditorState.tabSize.of(4),closeBrackets(),history()]}),dispatch(...specs) {view.state = view.state.update(...specs).state;}};
  return view;
}
test('Backspace removes one indentation level and preserves code', () => {
  for (const [prefix,expected] of [['    ',''],['        ','    '],['      ','    '],['\t','']]) {
    const view = mockView(prefix+'main.clear()',prefix.length);
    assert.equal(indentBackspace(view),true);
    assert.equal(view.state.doc.toString(),expected+'main.clear()');
  }
  assert.equal(indentBackspace(mockView('main')),false);
  assert.equal(indentBackspace(mockView('main\n',5)),false);
});
test('Tab inserts spaces to the next four-column stop', () => {
  const view = mockView('  '); smartTab(view); assert.equal(view.state.doc.toString(),'    ');
  smartTab(view); assert.equal(view.state.doc.toString(),'        ');
});
test('Tab and Shift+Tab indent and unindent all selected lines', () => {
  const view = mockView('a = 1\nb = 2',0,11); smartTab(view);
  assert.equal(view.state.doc.toString(),'    a = 1\n    b = 2');
  indentLess(view); assert.equal(view.state.doc.toString(),'a = 1\nb = 2');
});
test('Python Enter indents a block but not a colon inside a comment or string', () => {
  for (const [source,expected] of [
    ['if True:', 'if True:\n    '],
    ['    if True:', '    if True:\n        '],
    ['# comment:', '# comment:\n'],
    ['main.text("x:")','main.text("x:")\n'],
    ['if True:\n    main.clear()','if True:\n    main.clear()\n    '],
  ]) {const view = mockView(source); insertNewlineAndIndent(view); assert.equal(view.state.doc.toString(),expected);}
});
test('pairs are inserted and closing over an existing pair does not duplicate it', () => {
  for (const [open,close] of [['(',')'],['[',']'],['{','}'],['"','"'],["'","'"]]) {
    const view = mockView(''); const transaction = insertBracket(view.state,open); assert.ok(transaction); view.dispatch(transaction);
    assert.equal(view.state.doc.toString(),open+close); assert.equal(view.state.selection.main.head,1);
    const skip = insertBracket(view.state,close); assert.ok(skip); view.dispatch(skip); assert.equal(view.state.doc.toString(),open+close); assert.equal(view.state.selection.main.head,2);
  }
});
test('wrapping a selection is undoable without changing the selected content', () => {
  const view = mockView('hello',0,5); wrapSelection(view,'"','"');
  assert.equal(view.state.doc.toString(),'"hello"'); assert.equal(view.state.sliceDoc(view.state.selection.main.from,view.state.selection.main.to),'hello');
  undo(view); assert.equal(view.state.doc.toString(),'hello');
});
test('Burgundy resolves case-insensitively to dark burgundy', () => {
  assert.equal(resolveColor('Burgundy'),'#800020'); assert.equal(resolveColor(' burgundy '),'#800020');
});
test('Backspace between an empty pair removes both brackets or quotes', () => {
  for (const open of ['(','[','{','"',"'"]) {
    const view = mockView(''); view.dispatch(insertBracket(view.state,open));
    assert.equal(deleteBracketPair(view),true); assert.equal(view.state.doc.toString(),'');
  }
});
test('reference inserts a statement on a new line with the current indentation', () => {
  const line = '    main.clear()';
  assert.equal(prepareInsertion(line,line.length,line.length,'main.text("А")').text,'\n    main.text("А")');
  assert.equal(prepareInsertion('    ',4,4,'main.clear()').text,'main.clear()');
  assert.equal(prepareInsertion('x',0,1,'main.clear()').text,'main.clear()');
  assert.equal(prepareInsertion('main.fill()',10,10,'"Burgundy"').text,'"Burgundy"');
});

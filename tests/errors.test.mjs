import test from 'node:test';
import assert from 'node:assert/strict';
import { explainError } from '../dist/errors.js';
import { EXAMPLES, buildExample } from '../dist/examples.js';
const context={code:'from ilboard import Board\nmain = Board("main")\nmain.pixel(10, 0)',boardName:'main',size:10,iconNames:['heart','smile','star']};
const error=(type,detail,extra={})=>explainError({type,detail,line:3,technical:`${type}: ${detail}`},{...context,...extra});
test('missing colon explains the exact symbol and gives the corrected line',()=>{
  const result=error('SyntaxError',"expected ':'",{code:'a = 1\nb = 2\nif a > b'});
  assert.match(result.title,/двоеточ/);assert.equal(result.example,'if a > b:');assert.ok(result.steps.some(step=>step.includes('3')));
});
test('indentation errors explain Tab and block structure',()=>{
  const result=error('IndentationError',"expected an indented block after 'if' statement on line 2");
  assert.match(result.title,/отступ/);assert.ok(result.steps.some(step=>step.includes('Tab')));
});
test('common name, color and method mistakes have specific fixes',()=>{
  assert.match(error('NameError',"name 'maim' is not defined").title,/main/);
  assert.match(error('NameError',"name 'Burgundy' is not defined").title,/кавычки/);
  assert.match(error('NameError',"name 'Board' is not defined").example,/from ilboard import/);
  assert.match(error('AttributeError',"'Board' object has no attribute 'pixle'").title,/pixel/);
});
test('pixel boundary hints use the actual matrix size',()=>{
  const result=error('ValueError','Координаты для этой платы: от 0 до 19',{size:20});
  assert.match(result.explanation,/20×20/);assert.match(result.explanation,/19/);assert.match(result.example,/pixel\(19/);
});
test('board names and icon spelling are explained',()=>{
  const result=error('ValueError','Доступна одна плата: "экран". Другие платы отключены.',{boardName:'экран'});
  assert.match(result.example,/Board\("экран"/);
  assert.match(error('ValueError','Неизвестная иконка: haert').example,/heart/);
});
test('runtime failures, types and arithmetic have concrete actions',()=>{
  for(const [type,detail] of [['RuntimeLoadError','failed'],['ZeroDivisionError','division by zero'],['IndexError','list index out of range'],['TypeError',"Board.pixel() missing 1 required positional argument: 'y'"],['SyntaxError',"'(' was never closed"],['SyntaxError','unterminated string literal']]){
    const result=error(type,detail);assert.ok(result.title);assert.ok(result.steps.length>=2);assert.ok(result.steps.every(step=>typeof step==='string'&&step.length>10));
  }
});
test('legacy Python traceback still points to the user line',()=>{
  const result=explainError('Traceback (most recent call last):\n  File "main.ilpy", line 8, in <module>\nNameError: name \'mainn\' is not defined',context);
  assert.equal(result.line,8);assert.equal(result.type,'NameError');assert.match(result.title,/main/);
});
test('catalog contains 12 distinct projects and no basic demo entries',()=>{
  assert.equal(EXAMPLES.length,12);assert.equal(new Set(EXAMPLES.map(item=>item.id)).size,12);
  assert.ok(EXAMPLES.every(item=>item.description&&item.hint&&item.preview.length===5));
  assert.ok(!EXAMPLES.some(item=>['letters','buttons','burgundy','sensors','rainbow'].includes(item.id)));
  for(const item of EXAMPLES){const code=buildExample(item.id,{name:'экран',size:5});assert.match(code,/Board\("экран", size=5\)/);assert.ok(code.includes(item.code.trim()));}
});

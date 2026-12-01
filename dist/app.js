import { createPythonEditor } from './vendor/editor.js?v=0.2.0';
import { boardSVG } from './board-view.js';
import { COLOR_PRESETS, normalizeColor, resolveColor } from './colors.js';
import { mountReference } from './reference.js';
import { explainError } from './errors.js';
import { buildExample } from './examples.js';
import { mountExamples } from './examples-menu.js';

const $ = selector => document.querySelector(selector);
const STORAGE_KEY = 'ilboard.project.v2';
const DEFAULT_COLOR = '#2563eb';
const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let board, worker, ready = false, running = false, pendingRun = false, workerFailed = false, generation = 0;
let saveTimer, toastTimer, pendingPaint = 0, lastProgram = '', runSource = '', colorRange, colorSource = '';
const buttons = new Map();
const editor = createPythonEditor($('#editor'), {
  onChange: () => { scheduleSave(); $('#colorPicker').hidden = true; },
  onSelection: ({line,column}) => { $('#cursorPosition').textContent = `Строка ${line}, столбец ${column}`; },
  onPickColor: openColorPicker, onRun: run, onStop: () => stop(),
});

function makeBoard(name = 'main', size = 10) { return {id:crypto.randomUUID(),name,size,pixels:Array(size * size).fill(null),brightness:100,inputs:{A:false,B:false,light:70,temperature:22,distance:50}}; }
function persist() {
  if (!board) return;
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({code:editor.getCode(),board:{...board,inputs:{...board.inputs,A:false,B:false}}})); } catch {}
}
function scheduleSave() { clearTimeout(saveTimer); saveTimer = setTimeout(persist, 250); }
function toast(message) { clearTimeout(toastTimer); $('#toast').textContent = message; $('#toast').classList.add('show'); toastTimer = setTimeout(() => $('#toast').classList.remove('show'), 2600); }
function log(message, type = '') { const node = document.createElement('div'); node.textContent = message; node.className = type; $('#output').append(node); while ($('#output').children.length > 150) $('#output').firstChild.remove(); $('#output').scrollTop = $('#output').scrollHeight; }
function setCode(code) { editor.setCode(code); lastProgram = editor.getCode(); persist(); }
function theme(mode) {
  document.documentElement.dataset.theme = mode;
  const dark = mode === 'dark';
  $('#theme').innerHTML = dark ? '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M20.5 13.3A8.7 8.7 0 0 1 10.7 3.5a8.7 8.7 0 1 0 9.8 9.8Z"/></svg>';
  $('#theme').ariaLabel = dark ? 'Включить светлую тему' : 'Включить тёмную тему'; $('#theme').title = dark ? 'Светлая тема' : 'Тёмная тема';
  try {localStorage.setItem('ilboard.theme',mode);} catch {}
}
function renderSettings() {
  $('#boardName').value = board.name; $('#boardSize').value = board.size;
  for (const key of ['light','temperature','distance']) { $(`#${key}`).value = board.inputs[key]; sensorValue(key); }
}
function sensorValue(key) { $(`#${key}Value`).textContent = `${board.inputs[key]}${{light:'%',temperature:'°',distance:' см'}[key]}`; }
function renderBoard() { $('#boardArea').innerHTML = `<div class="board-card">${boardSVG(board)}</div>`; }
function paint() {
  pendingPaint = 0;
  const pixels = $('#boardArea').querySelectorAll('[data-pixel]');
  if (pixels.length !== board.size ** 2) {renderBoard(); scheduleSave(); return;}
  pixels.forEach((g,index) => {
    const value = board.pixels[index], on = value !== null, color = on ? normalizeColor(value) : '#303b4d';
    const signature = `${color}:${on}:${board.brightness}`;
    if (g.dataset.state === signature) return;
    g.dataset.state = signature;
    const black = ['black','#000','#000000','transparent'].includes(color.toLowerCase()), brightness = black ? 0 : board.brightness;
    g.children[0].setAttribute('fill',on ? color : 'none'); g.children[0].setAttribute('opacity',.42 * brightness / 100);
    g.children[1].setAttribute('fill',color); g.children[1].setAttribute('opacity',on ? brightness / 100 : 1);
    g.children[2].setAttribute('fill',on ? '#ffffff' : '#485467'); g.children[2].setAttribute('opacity',on ? .88 * brightness / 100 : .35);
  });
  $('#boardArea').querySelectorAll('[data-key]').forEach(button => {button.classList.toggle('pressed',board.inputs[button.dataset.key]);button.setAttribute('aria-pressed',board.inputs[button.dataset.key]);});
  scheduleSave();
}
function schedulePaint() { if (!pendingPaint) pendingPaint = requestAnimationFrame(paint); }
function pushInputs() { worker?.postMessage({type:'input',boards:[{name:board.name,inputs:board.inputs}]}); }
function setButton(key,pressed) { clearTimeout(buttons.get(key)); buttons.delete(key); board.inputs[key] = pressed; pushInputs(); schedulePaint(); }
function pulseButton(key) { setButton(key,true); buttons.set(key,setTimeout(() => setButton(key,false),250)); }
function boardEvent(data) {
  if (data.name !== board.name) return;
  switch (data.action) {
    case 'pixel': if (data.x >= 0 && data.x < board.size && data.y >= 0 && data.y < board.size) board.pixels[data.y * board.size + data.x] = data.color; break;
    case 'frame': if (data.pixels.length === board.size ** 2) board.pixels = data.pixels; break;
    case 'fill': board.pixels.fill(data.color); break;
    case 'brightness': board.brightness = data.value; break;
    case 'resize': board.size = data.size; board.pixels = Array(data.size ** 2).fill(null); renderSettings(); renderBoard(); break;
  }
  schedulePaint();
}
function runUI() {
  $('#run').disabled = running || pendingRun; $('#stop').disabled = !running && !pendingRun;
  $('#run span').textContent = running ? 'Выполняется' : pendingRun ? 'Подготовка…' : 'Запустить';
  $('#boardName').disabled = running; $('#boardSize').disabled = running;
}
function runtimeError() {
  ready = false; workerFailed = true; running = false; pendingRun = false; runUI();
  $('#runtimeStatus').textContent = 'Ошибка загрузки Python'; $('#runtimeDot').className = 'error';
  showError({type:'RuntimeLoadError',detail:'Python failed to load',technical:'Не удалось загрузить локальный Python-движок.'});
}
function boot() {
  ready = false; workerFailed = false;
  const current = ++generation;
  $('#runtimeStatus').textContent = 'Загрузка Python…'; $('#runtimeDot').className = '';
  worker = new Worker('python-worker.js?v=0.2.0');
  worker.onmessage = ({data}) => {
    if (current !== generation) return;
    if (data.type === 'ready') {ready = true; $('#runtimeStatus').textContent = 'Python готов'; $('#runtimeDot').className = 'ready'; pushInputs(); if (pendingRun) {pendingRun = false; run();} return;}
    if (data.type === 'board') {boardEvent(data.value); return;}
    if (data.type === 'stdout' || data.type === 'stderr') {log(data.value,data.type === 'stderr' ? 'log-error' : ''); return;}
    if (data.type === 'done') {running = false; runUI(); log('Завершено','log-muted'); return;}
    if (data.type === 'error') {
      running = false; runUI(); showError(data.value); return;
    }
    if (data.type === 'load-error') runtimeError();
  };
  worker.onerror = () => {if (current === generation) runtimeError();};
}
function run() {
  if (running) return;
  if (!ready) {pendingRun = true; if (workerFailed) {worker.terminate(); boot();} runUI(); return;}
  pendingRun = false; running = true; runSource = editor.getCode(); $('#output').replaceChildren(); $('.console').classList.remove('has-error'); editor.setErrorLine(null); runUI();
  worker.postMessage({type:'run',code:runSource,boards:[{name:board.name,size:board.size,pixels:board.pixels,brightness:board.brightness,inputs:board.inputs}]});
}
function stop(message = true) {
  pendingRun = false;
  if (running) {worker.terminate(); running = false; boot(); if (message) log('Остановлено','log-muted');}
  runUI(); persist();
}
function showError(value) {
  const error=explainError(value,{code:runSource||editor.getCode(),size:board.size,boardName:board.name,iconNames:reference.iconNames()});
  $('.console').classList.add('has-error');$('.console').classList.remove('collapsed');$('#toggleConsole').setAttribute('aria-expanded','true');
  const node=document.createElement('section');node.className='error-card';node.setAttribute('role','alert');
  node.innerHTML=`<div class="error-heading"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 4h.01"/></svg><strong>${esc(error.title)}</strong>${error.line?`<span>Строка ${error.line}</span>`:''}</div><p>${esc(error.explanation)}</p><ol>${error.steps.map(step=>`<li>${esc(step)}</li>`).join('')}</ol><div class="error-actions">${error.line?`<button class="button" data-action="line">К строке ${error.line}</button>`:''}<button class="button primary" data-action="retry">${esc(error.retryLabel||'Проверить ещё раз')}</button>${error.help?'<button class="error-help" data-action="help">Открыть справочник ↗</button>':''}</div>${error.example?`<pre class="error-example">${esc(error.example)}</pre>`:''}<details class="error-technical"><summary>Техническое сообщение</summary><pre>${esc(error.technical)}</pre></details>`;
  node.onclick=event=>{const action=event.target.closest('[data-action]')?.dataset.action;if(action==='retry')run();if(action==='line')editor.goToLine(error.line);if(action==='help')reference.open(error.help);};
  $('#output').append(node);$('#output').scrollTop=0;
  if(editor.getCode()===runSource)editor.setErrorLine(error.line);
}
function modal(title,body) {$('#modalTitle').textContent = title; $('#modalBody').innerHTML = body; $('#modal').showModal();}
function confirmReplace(action) {
  if (editor.getCode() === lastProgram || !editor.getCode().trim()) {action(); return;}
  modal('Заменить код?','<p>Текущий код будет заменён примером. Его можно сначала скачать в .ilpy.</p><div class="modal-actions"><button id="cancelReplace" class="button">Отмена</button><button id="confirmReplace" class="button primary">Заменить</button></div>');
  $('#cancelReplace').onclick = () => $('#modal').close(); $('#confirmReplace').onclick = () => {$('#modal').close(); action();};
}
function starterCode() {
  return `from ilboard import Board, sleep\n\nmain = Board(${JSON.stringify(board.name)}, size=${board.size})\nmain.icon("heart", "Burgundy")\n`;
}
function syncDeclaration(oldName,newName,size) {
  const safe = oldName.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const pattern = new RegExp(`\\bBoard\\(\\s*(["'])${safe}\\1(?:\\s*,\\s*size\\s*=\\s*\\d+)?\\s*\\)`,'g');
  const code = editor.getCode(), next = code.replace(pattern,`Board(${JSON.stringify(newName)}, size=${size})`);
  if (next !== code) editor.setCode(next);
}
function renameBoard() {
  const name = $('#boardName').value.trim();
  if (!name || name.length > 24) {toast('Имя платы: от 1 до 24 символов'); $('#boardName').value = board.name; return;}
  if (name === board.name) return;
  stop(false); syncDeclaration(board.name,name,board.size); board.name = name; renderSettings(); renderBoard(); persist();
}

function toHex(color) {const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d'); canvas.width = canvas.height = 1; ctx.fillStyle = normalizeColor(color); ctx.fillRect(0,0,1,1); return '#' + [...ctx.getImageData(0,0,1,1).data].slice(0,3).map(n=>n.toString(16).padStart(2,'0')).join('');}
function setPickerColor(hex) {$('#colorHex').value = hex; $('#colorWell').value = hex; $('#colorHex').removeAttribute('aria-invalid');}
function openColorPicker(anchor,token = null) {
  colorSource = editor.getCode();
  const selection = editor.getSelection();
  colorRange = token ? {...token,quoted:true} : {...selection,quoted:false};
  setPickerColor(token ? toHex(token.value) : DEFAULT_COLOR); $('#applyColor').textContent = token ? 'Применить' : 'Вставить';
  const picker = $('#colorPicker'), rect = anchor.getBoundingClientRect(); picker.hidden = false;
  picker.style.left = `${Math.max(10,Math.min(innerWidth - picker.offsetWidth - 10,rect.left))}px`;
  picker.style.top = `${Math.max(10,Math.min(innerHeight - picker.offsetHeight - 10,rect.bottom + 8))}px`;
}
$('#pickColor').onmousedown = event => event.preventDefault(); $('#pickColor').onclick = () => openColorPicker($('#pickColor'));
$('#colorPalette').innerHTML = COLOR_PRESETS.map(([name,color])=>`<button data-preset="${color}" aria-label="${name} ${color}" title="${name}" style="background:${color}"></button>`).join('');
$('#colorPalette').onclick = event => {const button = event.target.closest('[data-preset]'); if (button) setPickerColor(button.dataset.preset);};
$('#colorWell').oninput = event => setPickerColor(event.target.value);
$('#colorHex').oninput = event => {const valid = /^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(event.target.value); event.target.setAttribute('aria-invalid',!valid); if (valid) $('#colorWell').value = toHex(event.target.value);};
$('#applyColor').onclick = () => {
  let hex = $('#colorHex').value.trim(); if (/^#[\da-f]{3}$/i.test(hex)) hex = '#' + [...hex.slice(1)].map(c=>c+c).join('');
  if (!/^#[\da-f]{6}$/i.test(hex)) {$('#colorHex').setAttribute('aria-invalid','true'); $('#colorHex').focus(); return;}
  if (editor.getCode() !== colorSource) {$('#colorPicker').hidden = true; toast('Код изменился — выбери цвет ещё раз'); return;}
  editor.replaceRange(colorRange.quoted ? hex : JSON.stringify(hex),colorRange.start,colorRange.end); editor.focus(); $('#colorPicker').hidden = true; scheduleSave();
};
$('#colorHex').onkeydown = event => {if (event.key === 'Enter') $('#applyColor').click();};
$('#closeColor').onclick = () => {$('#colorPicker').hidden = true; editor.focus();};
document.addEventListener('pointerdown',event=>{if (!$('#colorPicker').hidden && !event.target.closest('#colorPicker,#pickColor,.cm-colorSwatch')) $('#colorPicker').hidden = true;});
window.addEventListener('resize',()=>{$('#colorPicker').hidden = true;});

$('#boardSize').innerHTML = Array.from({length:16},(_,i)=>`<option value="${i+5}">${i+5} × ${i+5}</option>`).join('');
$('#boardName').onchange = renameBoard;
$('#boardName').onkeydown = event => {if (event.key === 'Enter') {renameBoard(); event.target.blur();} if (event.key === 'Escape') {event.target.value = board.name; event.target.blur();}};
$('#boardSize').onchange = event => {stop(false); board.size = +event.target.value; board.pixels = Array(board.size ** 2).fill(null); syncDeclaration(board.name,board.name,board.size); renderBoard(); persist();};
$('#clearBoard').onclick = () => {stop(false); board.pixels.fill(null); schedulePaint();};
for (const key of ['light','temperature','distance']) $(`#${key}`).oninput = event => {board.inputs[key] = +event.target.value; sensorValue(key); pushInputs(); scheduleSave();};
$('#boardArea').onpointerdown = event => {const button = event.target.closest('[data-key]'); if (button) {event.preventDefault(); setButton(button.dataset.key,true); button.setPointerCapture(event.pointerId);}};
$('#boardArea').onpointerup = event => {const button = event.target.closest('[data-key]'); if (button) pulseButton(button.dataset.key);};
$('#boardArea').onpointercancel = event => {const button = event.target.closest('[data-key]'); if (button) setButton(button.dataset.key,false);};
$('#boardArea').onclick = event => {const pixel = event.target.closest('[data-index]'); if (!pixel || running) return; const i = +pixel.dataset.index; board.pixels[i] = board.pixels[i] === null ? DEFAULT_COLOR : null; schedulePaint();};
$('#boardArea').onkeydown = event => {const button = event.target.closest('[data-key]'); if (button && [' ','Enter'].includes(event.key) && !event.repeat) {event.preventDefault(); pulseButton(button.dataset.key);}};
document.addEventListener('keydown',event=>{
  if (event.defaultPrevented) return;
  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {event.preventDefault(); run(); return;}
  if (event.key === 'Escape') $('#colorPicker').hidden = true;
  if (event.shiftKey && event.key === 'Escape') stop();
  const target = event.target;
  if (target.closest('input,textarea,select,[contenteditable=true]') || $('#modal').open || $('#reference').open || !$('#examplesPanel').hidden || !$('#colorPicker').hidden || event.ctrlKey || event.metaKey || event.altKey) return;
  if (['KeyA','KeyB'].includes(event.code) && !event.repeat) setButton(event.code.at(-1),true);
});
document.addEventListener('keyup',event=>{if (['KeyA','KeyB'].includes(event.code) && board.inputs[event.code.at(-1)]) pulseButton(event.code.at(-1));});
window.addEventListener('blur',()=>{setButton('A',false); setButton('B',false);});
$('#run').onclick = run; $('#stop').onclick = () => stop();
$('#clearConsole').onclick = () => {$('#output').replaceChildren();$('.console').classList.remove('has-error');};
$('#toggleConsole').onclick = () => {const collapsed = $('.console').classList.toggle('collapsed'); $('#toggleConsole').setAttribute('aria-expanded',!collapsed);};
$('#theme').onclick = () => theme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
mountExamples(id=>confirmReplace(()=>{stop(false);setCode(buildExample(id,board));editor.focus();}));
$('#export').onclick = () => {const url = URL.createObjectURL(new Blob([editor.getCode()],{type:'text/x-python;charset=utf-8'})), link = document.createElement('a'); link.href = url; link.download = 'main.ilpy'; link.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);};
$('#import').onclick = () => $('#file').click();
async function importFile(file) {
  if (!file) return;
  if (!file.name.toLowerCase().endsWith('.ilpy')) {toast('Выбери файл .ilpy'); return;}
  if (file.size > 1024 * 1024) {toast('Файл слишком большой'); return;}
  try {const code = await file.text(); stop(false); setCode(code.replace(/^\uFEFF/,''));} catch {toast('Не удалось прочитать файл');}
}
$('#file').onchange = event => {const file = event.target.files[0]; event.target.value = ''; importFile(file);};
$('#editor').addEventListener('dragover',event=>{if (event.dataTransfer.types.includes('Files')) event.preventDefault();},true);
$('#editor').addEventListener('drop',event=>{if (event.dataTransfer.files.length) {event.preventDefault(); event.stopPropagation(); importFile(event.dataTransfer.files[0]);}},true);
$('#closeModal').onclick = () => $('#modal').close();
$('#modal').onclick = event => {if (event.target === $('#modal')) {const rect = $('#modal').getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) $('#modal').close();}};

let savedCode;
try {
  const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || localStorage.getItem('ilboard.project.v1'));
  const raw = data?.board || data?.boards?.find(b=>b.name === 'main') || data?.boards?.[0];
  if (raw && typeof data.code === 'string' && typeof raw.name === 'string' && raw.name.trim() && raw.name.length <= 24 && Number.isInteger(raw.size) && raw.size >= 5 && raw.size <= 20) {
    board = makeBoard(raw.name,raw.size); savedCode = data.code;
    if (Array.isArray(raw.pixels) && raw.pixels.length === board.size ** 2) board.pixels = raw.pixels.map(color=>color === null ? null : normalizeColor(color));
    if (Number.isFinite(raw.brightness)) board.brightness = Math.max(0,Math.min(100,raw.brightness));
    for (const [key,min,max] of [['light',0,100],['temperature',-20,60],['distance',0,200]]) if (Number.isFinite(raw.inputs?.[key])) board.inputs[key] = Math.max(min,Math.min(max,raw.inputs[key]));
  }
} catch {}
if (!board) {
  board = makeBoard();
  const heart = ['0000000000','0011001100','0111111110','0111111110','0111111110','0011111100','0001111000','0000110000','0000000000','0000000000'];
  board.pixels = heart.join('').split('').map(value=>value === '1' ? DEFAULT_COLOR : null);
}
let mode = 'light'; try {if (localStorage.getItem('ilboard.theme') === 'dark') mode = 'dark';} catch {}
theme(mode); setCode(savedCode ?? starterCode()); renderSettings(); renderBoard(); schedulePaint();
const reference=mountReference({getBoard:()=>board,editor,toast}); boot(); window.addEventListener('beforeunload',persist);

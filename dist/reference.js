import { COLOR_PRESETS } from './colors.js';
import { prepareInsertion } from './insertion.js';
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const categories = [['start','Начало'],['matrix','Матрица'],['text','Текст'],['icons','Иконки'],['inputs','Кнопки и датчики'],['colors','Цвета'],['python','Python']];
const commands = {
  matrix: [
    ['main.pixel(2, 3, "#2563eb")', 'Включить светодиод: x — вправо, y — вниз. Координаты начинаются с нуля.'],
    ['main.pixel(2, 3, False)', 'Выключить один светодиод.'],
    ['main.fill("Burgundy")', 'Залить матрицу цветом.'],
    ['main.clear()', 'Погасить всю матрицу.'],
    ['main.brightness(80)', 'Яркость от 0 до 100. Ноль полностью гасит свет.'],
    ['main.show(["010", "111", "010"], "#2563eb")', 'Нарисовать изображение: 1 — включено, 0 — выключено.'],
    ['main.get_pixel(2, 3)', 'Прочитать цвет светодиода. Выключенный светодиод возвращает None.'],
    ['main.resize(15)', 'Размер матрицы от 5 до 20. Изменение размера очищает рисунок.'],
  ],
  text: [
    ['main.text("А", "#2563eb")', 'Русские и английские буквы. На маленькой матрице лучше один символ.'],
    ['main.number(42, "#22c55e")', 'Показать число.'],
    ['main.scroll("ПРИВЕТ", speed=0.1)', 'Прокрутить сообщение. Меньше speed — быстрее движение.'],
    ['main.icon("heart", "Burgundy", scale=2)', 'Готовая иконка. Масштаб 2 помещается на матрице от 10×10.'],
  ],
  inputs: [
    ['main.button("A")', 'True, пока нажата кнопка A. Для кнопки B поменяй букву.'],
    ['main.light()', 'Освещённость: от 0 до 100. Меняется ползунком «Свет».'],
    ['main.temperature()', 'Температура: от −20 до +60 °C.'],
    ['main.distance()', 'Расстояние: от 0 до 200 см.'],
    ['if main.button("A"):\n    main.icon("smile", "#22c55e")', 'Условие: выполнить действие, если кнопка нажата.'],
  ],
  colors: [
    ['main.color("Burgundy")', 'Тёмно-бордовый #800020. Можно писать Burgundy или burgundy.'],
    ['main.fill("#800020")', 'Тот же цвет в HEX-записи.'],
    ['main.fill((128, 0, 32))', 'RGB: красный, зелёный, синий — по 0–255.'],
    ['main.color("#2563eb")', 'Выбрать цвет для следующих команд без своего цвета.'],
  ],
  python: [
    ['sleep(1)', 'Пауза в секундах. Сначала импортируй sleep из ilboard.'],
    ['for i in range(5):\n    main.number(i)\n    sleep(0.5)', 'Повторить пять раз. Значения i: 0, 1, 2, 3, 4.'],
    ['while True:\n    main.text("♥")\n    sleep(1)\n    main.clear()\n    sleep(1)', 'Бесконечный цикл. Остановить можно кнопкой «Стоп».'],
    ['def show_heart(color):\n    main.icon("heart", color)\n\nshow_heart("Burgundy")', 'Собственная функция с параметром.'],
    ['print(main.temperature())', 'Вывести значение в консоль.'],
  ],
};

export function mountReference({ getBoard, editor, toast }) {
  const dialog = document.querySelector('#reference'), nav = document.querySelector('#referenceNav'), content = document.querySelector('#referenceContent'), search = document.querySelector('#referenceSearch');
  let active = 'start', metadata = { icons: {}, groups: {} }, snippets = [];
  const load = fetch('reference-data.json').then(response => {if (!response.ok) throw Error(); return response.json();}).then(data => {metadata = data; if (dialog.open) render();}).catch(() => { if (dialog.open) toast('Не удалось загрузить иконки. Обнови страницу.'); });
  function insert(code) {
    const selection = editor.getSelection();
    const change = prepareInsertion(editor.getCode(),selection.start,selection.end,code);
    dialog.close(); editor.replaceRange(change.text,change.from,change.to); editor.focus(); toast('Команда вставлена');
  }
  function card(code, description) { const i = snippets.push(code) - 1; return `<article class="command-card"><div><code>${esc(code)}</code><p>${esc(description)}</p></div><button data-snippet="${i}" aria-label="Вставить команду ${esc(code)}">Вставить ↗</button></article>`; }
  function iconCards(query) {
    const labels = Object.assign({}, ...Object.values(metadata.groups));
    return Object.entries(metadata.icons).filter(([name]) => matches(`${name} ${labels[name] || ''}`, query)).map(([name, rows]) => {
      const code = `main.icon(${JSON.stringify(name)}, "#2563eb")`, index = snippets.push(code) - 1;
      const dots = rows.map((row,y) => [...row].map((cell,x) => cell === '1' ? `<rect x="${x}" y="${y}" width=".8" height=".8" rx=".12"/>` : '').join('')).join('');
      return `<button class="reference-icon" data-snippet="${index}" aria-label="Вставить иконку ${esc(labels[name] || name)}"><svg viewBox="0 0 5 5" aria-hidden="true">${dots}</svg><strong>${esc(labels[name] || name)}</strong><code>${esc(name)}</code></button>`;
    }).join('');
  }
  function matches(value, query) { return query.toLocaleLowerCase().split(/\s+/).every(word => value.toLocaleLowerCase().includes(word)); }
  function render() {
    snippets = [];
    const query = search.value.trim();
    nav.innerHTML = categories.map(([id,label]) => `<button class="${id === active ? 'active' : ''}" data-section="${id}">${label}${id === 'icons' ? `<small>${Object.keys(metadata.icons).length || '54'}</small>` : ''}</button>`).join('');
    if (query) {
      const rows = Object.values(commands).flat().filter(([code,desc]) => matches(code + ' ' + desc, query));
      const icons = iconCards(query);
      content.innerHTML = `<h3>Результаты поиска</h3>${rows.map(([code,desc])=>card(code,desc)).join('')}${icons ? `<div class="reference-icons">${icons}</div>` : ''}${!rows.length && !icons ? '<p class="reference-empty">Ничего не найдено</p>' : ''}`;
      return;
    }
    if (active === 'start') {
      const b = getBoard(), code = `from ilboard import Board, sleep\n\nmain = Board(${JSON.stringify(b.name)}, size=${b.size})\nmain.icon("heart", "Burgundy")\nsleep(1)\nmain.text("А", "#2563eb")`;
      const index = snippets.push(code) - 1;
      content.innerHTML = `<h3>Начни с нескольких строк</h3><p class="reference-intro">Одна плата, обычный Python. Выбери команду — она появится в редакторе.</p><pre class="reference-code">${esc(code)}</pre><button class="button primary" data-snippet="${index}">Вставить пример</button><div style="margin-top:22px">${card(`main = Board(${JSON.stringify(b.name)}, size=${b.size})`, 'Обратиться к текущей плате. Другие платы в этой версии недоступны.')}${card('main.icon("smile", "#22c55e")', 'Открой раздел «Иконки», чтобы выбрать рисунок.')}</div>`;
    } else if (active === 'icons') {
      content.innerHTML = `<h3>Иконки</h3><p class="reference-intro">Нажми на рисунок, чтобы вставить команду. Все иконки помещаются на матрицу 5×5; scale=2 увеличивает их вдвое.</p><div class="reference-icons">${iconCards('') || '<p>Загрузка…</p>'}</div>`;
    } else {
      const label = categories.find(([id]) => id === active)[1];
      const intro = {matrix:'Координата (0, 0) — левый верхний угол. x растёт вправо, y — вниз.',text:'Буквы, числа и сообщения на светодиодной матрице.',inputs:'Кнопки A/B на плате и ползунки под ней меняют входные значения.',colors:'Цвет можно выбрать в палитре редактора или написать в коде.',python:'Отступ — четыре пробела. Enter продолжает блок, Tab и Shift+Tab меняют отступ.'}[active];
      content.innerHTML = `<h3>${label}</h3><p class="reference-intro">${intro}</p>${(commands[active] || []).map(([code,desc])=>card(code,desc)).join('')}`;
      if (active === 'colors') content.innerHTML += `<div class="reference-color-list">${COLOR_PRESETS.map(([name,color]) => {
        const index = snippets.push(name === 'Burgundy' ? '"Burgundy"' : JSON.stringify(color)) - 1;
        return `<button class="reference-color" data-snippet="${index}"><i style="background:${color}"></i><span><strong>${name}</strong><small>${color}</small></span></button>`;
      }).join('')}</div>`;
    }
  }
  nav.onclick = event => { const button = event.target.closest('[data-section]'); if (button) { active = button.dataset.section; search.value = ''; render(); content.scrollTop = 0; } };
  content.onclick = event => { const button = event.target.closest('[data-snippet]'); if (button) insert(snippets[+button.dataset.snippet]); };
  search.oninput = () => { render(); content.scrollTop = 0; };
  function open(section='start') {active=categories.some(([id])=>id===section)?section:'start';search.value='';render();if(!dialog.open)dialog.showModal();}
  document.querySelector('#api').onclick = () => open();
  document.querySelector('#closeReference').onclick = () => dialog.close();
  dialog.onclick = event => { if (event.target === dialog) { const rect = dialog.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close(); } };
  dialog.addEventListener('close', () => editor.focus());
  return { close: () => dialog.close(), open, iconNames:()=>Object.keys(metadata.icons) };
}

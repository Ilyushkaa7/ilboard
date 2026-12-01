const METHODS = ['pixel','set_pixel','get_pixel','fill','clear','color','brightness','text','number','scroll','show','icon','button','light','temperature','distance','resize'];
const COLORS = ['Burgundy','burgundy','red','blue','green','yellow','orange','purple','white','black'];
function distance(a,b) {
  let row = Array.from({length:b.length+1},(_,i)=>i);
  for (let i=0;i<a.length;i++) {const next=[i+1]; for(let j=0;j<b.length;j++) next.push(Math.min(next[j]+1,row[j+1]+1,row[j]+(a[i]===b[j]?0:1))); row=next;}
  return row[b.length];
}
function nearest(value, choices) {return [...new Set(choices)].filter(v=>v!==value).map(v=>({v,d:distance(value.toLowerCase(),v.toLowerCase())})).filter(x=>x.d<=Math.max(1,Math.min(2,Math.floor(value.length/2)))).sort((a,b)=>a.d-b.d)[0]?.v;}
export function explainError(error, context={}) {
  const raw = typeof error === 'string' ? error : error?.technical || '';
  const last = raw.split('\n').filter(value=>/\w*Error:/.test(value)).at(-1) || raw.split('\n').filter(Boolean).at(-1) || '';
  const type = error?.type || last.match(/(\w*Error):/)?.[1] || 'Error';
  const detail = typeof error === 'object' ? error.detail || last.replace(/^\w*Error:\s*/,'') : last.replace(/^\w*Error:\s*/,'');
  const line = error?.line || Number([...raw.matchAll(/File "main\.ilpy", line (\d+)/g)].at(-1)?.[1]) || null;
  const code = context.code || '', source = code.split('\n')[Math.max(0,(line || 1)-1)] || '', size = context.size || 10;
  const board = JSON.stringify(context.boardName || 'main');
  const again = 'Нажми «Проверить ещё раз», чтобы запустить исправленный код.';
  const result = {type,line,title:'Не удалось выполнить команду',explanation:line ? `Python остановился на строке ${line}. Проверь эту команду и значения, которые в неё передаются.` : 'Программа остановилась. Посмотри, какая команда выполнялась последней.',steps:['Перейди к выделенной строке.','Сверь название команды и её аргументы со справочником.',again],example:null,help:'python',technical:raw || `${type}: ${detail}`};
  const set = values => Object.assign(result,values);
  if (type === 'RuntimeLoadError') return set({line:null,title:'Python не загрузился',explanation:'Движок Python ещё не готов, поэтому код не запускался.',steps:['Нажми «Повторить загрузку».','Если ошибка повторилась, обнови страницу. Для локальной копии оставь окно START.cmd открытым.'],retryLabel:'Повторить загрузку',help:null});
  if (type === 'IndentationError' || type === 'TabError') {
    const missing = /expected an indented block/.test(detail);
    return set({title:missing?'Нужен отступ внутри блока':'Отступы не совпадают',explanation:missing?'После строки с if, for, while или def следующая команда должна стоять правее на один уровень.':'Python увидел строки одного блока на разном расстоянии от левого края.',steps:missing?[`Поставь курсор в начало строки ${line || 'с командой внутри блока'}.`,'Нажми Tab: редактор добавит четыре пробела. Во вложенном блоке нужен ещё один такой отступ.',again]:['Найди соседнюю строку, которая относится к тому же блоку.','Выровняй начало строк: Tab добавляет уровень, Shift+Tab убирает. Не смешивай пробелы и табуляцию.',again],example:'if main.button("A"):\n    main.icon("smile", "#22c55e")'});
  }
  if (type === 'SyntaxError') {
    if (/expected ':'/.test(detail)) return set({title:'Не хватает двоеточия',explanation:'Двоеточие показывает Python, что дальше начинается блок команд.',steps:[`Добавь : в конец строки ${line || 'с if, for, while или def'}.`,'Команды следующего блока начни с отступа Tab.',again],example:source.trimEnd()+':'});
    if (/unterminated.*string|EOL while scanning/.test(detail)) return set({title:'У строки не закрыты кавычки',explanation:'Текст начинается с кавычки, но Python не нашёл такую же кавычку в конце.',steps:['Найди текст в выделенной строке.','Закрой его той же кавычкой: "текст" или \'текст\'. Для переноса внутри текста используй \\n.',again],example:'main.text("ПРИВЕТ", "Burgundy")'});
    if (/was never closed|unexpected EOF|unexpected end/.test(detail)) {
      const open = detail.match(/['"]([([{])['"]/)?.[1], close = {'(':')','[':']','{':'}'}[open];
      return set({title:'Не закрыта скобка',explanation:close?`Python нашёл ${open}, но не нашёл парную ${close}.`:'В команде осталась открытая скобка.',steps:['Посмотри на скобки в выделенной строке и чуть выше.',close?`Добавь недостающую ${close} после нужного аргумента.`:'У каждой открывающей скобки должна быть закрывающая.',again],example:'main.pixel(2, 3, "Burgundy")'});
    }
    if (/Maybe you meant.*==/.test(detail) || /^\s*(if|elif|while)\s+.*[^=!<>]=[^=]/.test(source)) return set({title:'Для сравнения нужны два знака равенства',explanation:'Один знак = записывает значение. Два знака == сравнивают значения в условии.',steps:['В условии замени = на ==.','Проверь двоеточие в конце условия.',again],example:'if score == 5:\n    main.icon("star", "Burgundy")'});
    return set({title:'Python не понял запись команды',explanation:'В этой строке нарушен порядок знаков или слов.',steps:['Проверь кавычки, скобки и запятые между аргументами.','После if, elif, else, for, while и def нужно двоеточие :.',again],example:'main.icon("heart", "Burgundy")'});
  }
  if (type === 'NameError') {
    const name = detail.match(/name ['"]([^'"]+)['"] is not defined/)?.[1] || '';
    if (['Board','sleep','wait'].includes(name)) return set({title:`Сначала импортируй ${name}`,explanation:`Python пока не знает команду ${name}: её нужно взять из библиотеки ilboard.`,steps:['Добавь строку импорта в начало программы.',again],example:`from ilboard import Board, ${name === 'wait'?'wait':'sleep'}`});
    if (COLORS.includes(name)) return set({title:'Цвет нужно взять в кавычки',explanation:`${name} без кавычек выглядит как имя переменной. Цвет — это текст.`,steps:[`Напиши "${name}" с кавычками с двух сторон.`,again],example:`main.fill(${JSON.stringify(name)})`,help:'colors'});
    const declared = [...code.matchAll(/(?:^|\n)\s*([\p{L}_][\p{L}\p{N}_]*)\s*=/gu)].map(match=>match[1]);
    const suggestion = nearest(name,[...declared,'main','Board','sleep']);
    return set({title:suggestion?`Возможно, ты имел в виду ${suggestion}`:`Имя ${name || 'переменной'} ещё не создано`,explanation:suggestion?`В коде написано ${name}. Python различает даже одну неверную букву и большие/маленькие буквы.`:`Перед использованием переменной нужно присвоить ей значение. Python не угадывает, что в ней должно быть.`,steps:suggestion?[`Проверь написание ${name} и замени на ${suggestion}, если это нужное имя.`,again]:[`Создай ${name || 'переменную'} выше строки, где она используется.`,'Если это название текста или цвета, возьми его в кавычки.',again],example:name==='main'?`main = Board(${board}, size=${size})`:null});
  }
  if (type === 'AttributeError') {
    const command = detail.match(/has no attribute ['"]([^'"]+)['"]/)?.[1] || '';
    const aliases = {set_color:'color',show_text:'text',show_number:'number',show_icon:'icon',off:'clear',on:'fill'};
    const suggestion = aliases[command] || nearest(command,METHODS);
    return set({title:suggestion?`Вместо ${command} используй ${suggestion}`:`Команды ${command || 'с таким именем'} нет`,explanation:'У платы есть определённый набор команд. Название после точки должно совпадать со справочником.',steps:[suggestion?`Исправь название после точки: main.${suggestion}(...).`:'Открой справочник и выбери подходящую команду.','Проверь, что переменная перед точкой действительно содержит плату.',again],help:'matrix'});
  }
  if (type === 'ValueError') {
    if (/Доступна одна плата|Другие платы|только одна плата/.test(detail)) return set({title:'В проекте доступна одна плата',explanation:`Текущая плата называется ${board}. Другое имя не создаст новую плату.`,steps:[`Используй Board(${board}), чтобы обратиться к текущей плате.`,'Если переименовал плату над матрицей, укажи это же имя в коде.',again],example:`main = Board(${board}, size=${size})`,help:'start'});
    if (/Координаты|Светодиод за пределами/.test(detail)) return set({title:'Светодиод оказался за краем платы',explanation:`На матрице ${size}×${size} координаты начинаются с 0 и заканчиваются на ${size-1}. Координата ${size} уже снаружи.`,steps:[`Проверь оба числа в pixel(x, y): каждое должно быть от 0 до ${size-1}.`,'Для последнего столбца используй main.size - 1.',again],example:`main.pixel(${size-1}, 0, "Burgundy")`,help:'matrix'});
    if (/Размер матрицы/.test(detail)) return set({title:'Размер матрицы должен быть от 5 до 20',explanation:'Размер — это целое число: например, 5, 10 или 20. Дробные числа и значения за пределами диапазона не подходят.',steps:['Укажи size=10 или другое целое число от 5 до 20.',again],example:`main = Board(${board}, size=10)`,help:'matrix'});
    if (/Иконка слишком большая|Рисунок больше/.test(detail)) return set({title:'Рисунок не помещается на плату',explanation:`Матрица сейчас ${size}×${size}. Иконка с scale=2 занимает 10×10, с scale=3 — 15×15.`,steps:['Уменьши scale, например до 1, или увеличь матрицу над платой.','Для собственного рисунка проверь число строк и длину каждой строки.',again],example:'main.icon("heart", "Burgundy", scale=1)',help:'icons'});
    if (/Неизвестная иконка/.test(detail)) {
      const name = detail.split(':').slice(1).join(':').trim();
      const suggestion = nearest(name,context.iconNames || ['heart','smile','star','cross','arrow_up']);
      return set({title:suggestion?`Иконка называется ${suggestion}`:'Такой иконки нет в коллекции',explanation:`Название ${JSON.stringify(name)} не найдено. Название нужно писать точно, например "heart".`,steps:[suggestion?`Попробуй заменить название на "${suggestion}".`:'Выбери иконку в справочнике: там есть превью и правильные названия.',again],example:`main.icon(${JSON.stringify(suggestion || 'heart')}, "Burgundy")`,help:'icons'});
    }
    if (/Масштаб/.test(detail)) return set({title:'Масштаб — целое число от 1',explanation:'scale=1 — исходная иконка 5×5; scale=2 — 10×10. Ноль и дробные значения не подходят.',steps:['Поставь scale=1.','Для увеличения проверь, что иконка помещается на матрице.',again],example:'main.icon("heart", scale=1)',help:'icons'});
    if (/У платы есть кнопки/.test(detail)) return set({title:'Кнопки называются A и B',explanation:'Нужны латинские буквы A или B в кавычках. Русская А выглядит похоже, но это другая буква.',steps:['Переключи раскладку на английскую и напиши "A" или "B".',again],example:'if main.button("A"):\n    main.icon("smile")',help:'inputs'});
    if (/Яркость/.test(detail)) return set({title:'Укажи обычное число для яркости',explanation:'Яркость задаётся числом от 0 до 100. Например, 100 — полностью включено, 0 — погашено.',steps:['Поставь brightness(100), чтобы проверить светодиоды.',again],example:'main.brightness(100)',help:'matrix'});
    if (/Цвет:/.test(detail)) return set({title:'Цвет записан в неподходящем виде',explanation:'Используй строку с цветом или три значения RGB.',steps:['Выбери цвет палитрой рядом с кодом или напиши его в кавычках.',again],example:'main.fill("Burgundy")',help:'colors'});
    if (/math domain error/.test(detail)) return set({title:'Математическая команда получила неподходящее число',explanation:'Например, math.sqrt не вычисляет обычный квадратный корень из отрицательного числа.',steps:['Проверь значение, которое передаётся в математическую функцию.','Добавь условие, которое отсекает неподходящие значения.',again]});
  }
  if (type === 'TypeError') {
    const missing = detail.match(/missing \d+ required positional arguments?: (.+)/)?.[1];
    if (missing) return set({title:'Команде не хватает аргументов',explanation:`Не указано: ${missing}. Это значения внутри скобок, которые нужны команде.`,steps:['Найди эту команду в справочнике и сравни число аргументов.','Раздели аргументы запятыми, например x, y, color.',again],example:/pixel/.test(detail)?'main.pixel(2, 3, "Burgundy")':null,help:'matrix'});
    if (/Координаты.*целыми/.test(detail)) return set({title:'Координата должна быть целым числом',explanation:'У светодиодов есть номера 0, 1, 2… Позиции 2.5 не существует.',steps:['Используй round(value) или int(value) для вычисленной координаты.',`Проверь, что результат от 0 до ${size-1}.`,again],example:'main.pixel(round(x), round(y), "Burgundy")',help:'matrix'});
    if (/str.*int|int.*str/.test(detail)) return set({title:'Текст и число нужно привести к одному типу',explanation:'Python не складывает строку и число напрямую: сначала преврати число в текст.',steps:['Для надписи оберни число в str(...).','Для вычислений, наоборот, преврати текстовое число в int(...) или float(...).',again],example:'main.text("СЧЁТ " + str(score))'});
    return set({title:'Команда получила значение другого типа',explanation:'Например, вместо числа передан текст или вместо списка — одно число.',steps:['Проверь тип каждого аргумента в выделенной строке.','Сравни запись с примером команды в справочнике.',again]});
  }
  if (type === 'ZeroDivisionError') return set({title:'Сейчас получается деление на ноль',explanation:'Число справа от /, // или % оказалось равно 0. Такой расчёт выполнить нельзя.',steps:['Найди делитель в выделенной строке.','Перед вычислением проверь: if divisor != 0. Если он равен нулю, выбери другое действие.',again],example:'if divisor != 0:\n    result = value / divisor'});
  if (type === 'IndexError') return set({title:'У списка нет элемента с таким номером',explanation:'Первый элемент списка имеет номер 0. Последний — len(items) - 1.',steps:['Проверь номер в квадратных скобках.','Для обхода всех элементов используй for item in items, чтобы не считать индексы вручную.',again],example:'for item in items:\n    print(item)'});
  if (type === 'ModuleNotFoundError' || type === 'ImportError') return set({title:'Не удалось найти такую библиотеку или команду',explanation:'Эта библиотека или импортируемая команда не найдена в текущей сборке. Для платы используется ilboard; команды microbit и Arduino здесь не работают.',steps:['Для управления платой импортируй Board и sleep из ilboard.','Для случайных чисел используй random, для математики — math.',again],example:'from ilboard import Board, sleep',help:'start'});
  if (type === 'RecursionError') return set({title:'Функция вызывает себя слишком много раз',explanation:'Вызовы вложились друг в друга, и Python остановил их.',steps:['Проверь, зачем функция вызывает сама себя.','Для обычного повторения замени самовызов на for или while.',again]});
  return result;
}

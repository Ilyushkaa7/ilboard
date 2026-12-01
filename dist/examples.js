export const EXAMPLES = [
  {id:'life',title:'Жизнь клеток',group:'Симуляции',color:'#22c55e',hint:'A — новая колония · B — пауза',description:'Клетки рождаются и исчезают по правилам соседства.',preview:['01100','01100','00010','00101','00010'],code:String.raw`
import random

n = main.size
cells = {(x, y) for y in range(n) for x in range(n) if random.random() < 0.3}
paused = False
was_a = was_b = False

def neighbors(x, y):
    return sum(((x + dx) % n, (y + dy) % n) in cells
               for dx in [-1, 0, 1] for dy in [-1, 0, 1]
               if (dx, dy) != (0, 0))

while True:
    a, b = main.button("A"), main.button("B")
    if a and not was_a:
        cells = {(x, y) for y in range(n) for x in range(n) if random.random() < 0.3}
    if b and not was_b:
        paused = not paused
    was_a, was_b = a, b
    main.show(["".join("1" if (x, y) in cells else "0" for x in range(n)) for y in range(n)], "#22c55e")
    sleep(0.18)
    if not paused:
        cells = {(x, y) for y in range(n) for x in range(n)
                 if neighbors(x, y) == 3 or ((x, y) in cells and neighbors(x, y) == 2)}
`},
  {id:'sand',title:'Песочная колба',group:'Симуляции',color:'#f59e0b',hint:'A — наполнить · B — перевернуть',description:'Песчинки ищут свободное место и просыпаются через узкое горлышко.',preview:['11111','01110','00100','01010','11111'],code:String.raw`
import random

n = main.size
grains = {(x, y) for y in range(n // 2) for x in range(n) if random.random() < 0.6}
wall = {(x, n // 2) for x in range(n) if x != n // 2}
was_a = was_b = False

while True:
    a, b = main.button("A"), main.button("B")
    if a and not was_a:
        grains = {(x, y) for y in range(n // 2) for x in range(n) if random.random() < 0.6}
    if b and not was_b:
        grains = {(x, n - 1 - y) for x, y in grains if (x, n - 1 - y) not in wall}
    was_a, was_b = a, b
    for x, y in sorted(grains, key=lambda p: -p[1]):
        side = random.choice([-1, 1])
        for nx, ny in [(x, y + 1), (x + side, y + 1), (x - side, y + 1)]:
            if 0 <= nx < n and ny < n and (nx, ny) not in grains and (nx, ny) not in wall:
                grains.remove((x, y))
                grains.add((nx, ny))
                break
    main.show(["".join("1" if (x, y) in grains else "0" for x in range(n)) for y in range(n)], "#f59e0b")
    for x, y in wall:
        main.pixel(x, y, "#2563eb")
    sleep(0.05)
`},
  {id:'rain',title:'Цифровой дождь',group:'Узоры',color:'#10b981',hint:'Свет — скорость дождя',description:'Световые следы падают с разной скоростью, как в заставке фильма.',preview:['10010','10010','01001','01001','00100'],code:String.raw`
import random

n = main.size
heads = [random.randrange(-n, n) for x in range(n)]
speeds = [random.choice([1, 2, 3]) for x in range(n)]
frame = 0

while True:
    main.clear()
    for x in range(n):
        if frame % speeds[x] == 0:
            heads[x] += 1
        if heads[x] > n + 3:
            heads[x] = random.randrange(-n, 0)
        for tail, color in [(3, "#047857"), (2, "#059669"), (1, "#10b981"), (0, "#d1fae5")]:
            y = heads[x] - tail
            if 0 <= y < n:
                main.pixel(x, y, color)
    frame += 1
    sleep(0.03 + (100 - main.light()) / 600)
`},
  {id:'radar',title:'Радар',group:'Приборы',color:'#22c55e',hint:'Расстояние — положение цели',description:'Луч вращается, а датчик перемещает светящуюся цель.',preview:['00100','00110','11111','00100','00100'],code:String.raw`
import math

n = main.size
center = (n - 1) / 2
radius = max(1, center - 0.5)
angle = 0

while True:
    main.clear()
    for step in range(5):
        theta = angle - step * 0.12
        for distance in range(round(radius) + 1):
            x = round(center + math.cos(theta) * distance)
            y = round(center + math.sin(theta) * distance)
            if 0 <= x < n and 0 <= y < n:
                main.pixel(x, y, "#22c55e" if step == 0 else "#065f46")
    target_radius = main.distance() / 200 * radius
    tx = round(center + math.cos(0.8) * target_radius)
    ty = round(center + math.sin(0.8) * target_radius)
    main.pixel(tx, ty, "#f59e0b")
    angle += 0.18
    sleep(0.03)
`},
  {id:'maze',title:'Лабиринт',group:'Игры',color:'#f59e0b',hint:'A — поворот · B — шаг',description:'Найди выход из нового случайного лабиринта. Золотая точка — цель.',preview:['11111','10001','11101','10001','11111'],code:String.raw`
import random

n = main.size
maze = [[1 for x in range(n)] for y in range(n)]
stack = [(1, 1)]
maze[1][1] = 0

while stack:
    x, y = stack[-1]
    options = [(dx, dy) for dx, dy in [(2, 0), (-2, 0), (0, 2), (0, -2)]
               if 0 < x + dx < n - 1 and 0 < y + dy < n - 1 and maze[y + dy][x + dx]]
    if options:
        dx, dy = random.choice(options)
        maze[y + dy // 2][x + dx // 2] = 0
        maze[y + dy][x + dx] = 0
        stack.append((x + dx, y + dy))
    else:
        stack.pop()

x = y = 1
last = n - 2 if n % 2 else n - 3
heading = 0
directions = [(1, 0), (0, 1), (-1, 0), (0, -1)]
was_a = was_b = False

while (x, y) != (last, last):
    a, b = main.button("A"), main.button("B")
    if a and not was_a:
        heading = (heading + 1) % 4
    dx, dy = directions[heading]
    if b and not was_b and 0 <= x + dx < n and 0 <= y + dy < n and not maze[y + dy][x + dx]:
        x, y = x + dx, y + dy
    was_a, was_b = a, b
    main.show(["".join(str(cell) for cell in row) for row in maze], "#2563eb")
    main.pixel(last, last, "#f59e0b")
    if 0 <= x + dx < n and 0 <= y + dy < n and not maze[y + dy][x + dx]:
        main.pixel(x + dx, y + dy, "#06b6d4")
    main.pixel(x, y, "#ffffff")
    sleep(0.04)

main.scroll("ВЫХОД!", "#22c55e")
`},
  {id:'memory',title:'Запомни сигнал',group:'Игры',color:'#8b5cf6',hint:'A/B — повторить последовательность',description:'Плата показывает цепочку сигналов. С каждым раундом запоминать сложнее.',preview:['01010','10101','01010','10101','01010'],code:String.raw`
import random
import time

sequence = []
correct = True

while correct:
    sequence.append(random.choice(["A", "B"]))
    main.number(len(sequence), "#22c55e")
    sleep(0.7)
    for key in sequence:
        main.text(key, "#2563eb" if key == "A" else "Burgundy")
        sleep(0.5)
        main.clear()
        sleep(0.2)
    for expected in sequence:
        while main.button("A") or main.button("B"):
            sleep(0.02)
        start = time.monotonic()
        while not main.button("A") and not main.button("B") and time.monotonic() - start < 6:
            sleep(0.02)
        pressed = "A" if main.button("A") else "B" if main.button("B") else None
        if pressed != expected:
            correct = False
            break
        main.icon("check", "#22c55e")
        sleep(0.2)
    sleep(0.5)

main.icon("cross", "Burgundy")
print("Запомнено сигналов:", len(sequence) - 1)
`},
  {id:'paint',title:'Пиксельный блокнот',group:'Приборы',color:'#800020',hint:'A — курсор · B — рисовать · A+B — очистить',description:'Нарисуй свой знак прямо кнопками на плате. Белая точка показывает курсор.',preview:['00100','00100','11111','00100','00100'],code:String.raw`
n = main.size
canvas = set()
cursor = 0
blink = 0
was_a = was_b = False

while True:
    a, b = main.button("A"), main.button("B")
    if a and b:
        canvas.clear()
    elif a and not was_a:
        cursor = (cursor + 1) % (n * n)
    elif b and not was_b:
        if cursor in canvas:
            canvas.remove(cursor)
        else:
            canvas.add(cursor)
    was_a, was_b = a, b
    main.show(["".join("1" if y * n + x in canvas else "0" for x in range(n)) for y in range(n)], "Burgundy")
    if blink % 10 < 6:
        main.pixel(cursor % n, cursor // n, "#ffffff")
    blink += 1
    sleep(0.05)
`},
  {id:'stars',title:'Свои созвездия',group:'Узоры',color:'#93c5fd',hint:'A — новое небо · B — соединить звёзды',description:'Звёзды мерцают независимо друг от друга и складываются в созвездие.',preview:['10001','00100','01000','00010','10000'],code:String.raw`
import random
import math

n = main.size
stars = random.sample(range(n * n), min(n, 12))
frame = 0
was_a = False

while True:
    a = main.button("A")
    if a and not was_a:
        stars = random.sample(range(n * n), min(n, 12))
    was_a = a
    main.clear()
    if main.button("B"):
        for first, second in zip(stars, stars[1:]):
            x1, y1 = first % n, first // n
            x2, y2 = second % n, second // n
            steps = max(abs(x2 - x1), abs(y2 - y1), 1)
            for step in range(steps + 1):
                main.pixel(round(x1 + (x2 - x1) * step / steps), round(y1 + (y2 - y1) * step / steps), "#2563eb")
    for i, star in enumerate(stars):
        light = round(140 + 110 * math.sin(frame * 0.13 + i * 1.7))
        main.pixel(star % n, star // n, (light, light, 255))
    frame += 1
    sleep(0.05)
`},
  {id:'orbits',title:'Маленькая система',group:'Симуляции',color:'#f59e0b',hint:'Расстояние — размер орбит',description:'Два спутника движутся вокруг звезды с разной скоростью.',preview:['00100','10001','00100','10001','00100'],code:String.raw`
import math

n = main.size
center = (n - 1) / 2
angle = 0

while True:
    main.clear()
    radius = max(1, (n - 2) / 2 * (0.25 + main.distance() / 270))
    radius = min(radius, (n - 1) / 2)
    for speed, fraction, color in [(1, 1, "#2563eb"), (-1.6, 0.55, "Burgundy")]:
        for tail in range(4):
            theta = angle * speed - tail * 0.15
            x = round(center + math.cos(theta) * radius * fraction)
            y = round(center + math.sin(theta) * radius * fraction)
            main.pixel(x, y, color)
    main.pixel(round(center), round(center), "#fbbf24")
    angle += 0.12
    sleep(0.04)
`},
  {id:'wave',title:'Осциллограф',group:'Приборы',color:'#06b6d4',hint:'Расстояние — частота · температура — амплитуда',description:'Меняй параметры волны и наблюдай её форму на матрице.',preview:['01000','10100','00010','00001','00000'],code:String.raw`
import math

n = main.size
phase = 0

while True:
    main.clear()
    frequency = 0.5 + main.distance() / 50
    amplitude = (n - 1) / 2 * (main.temperature() + 20) / 80
    for x in range(n):
        value = math.sin(x / n * math.pi * 2 * frequency + phase)
        y = round((n - 1) / 2 + value * amplitude)
        main.pixel(x, min(n - 1, max(0, y)), "#06b6d4")
    phase += 0.22
    sleep(0.04)
`},
  {id:'kaleidoscope',title:'Калейдоскоп',group:'Узоры',color:'#ec4899',hint:'A — палитра · B — чистый лист',description:'Каждая случайная точка отражается сразу в четырёх частях матрицы.',preview:['11011','10001','00100','10001','11011'],code:String.raw`
import random

n = main.size
colors = ["Burgundy", "#2563eb", "#ec4899", "#f59e0b", "#22c55e"]
color = 0
was_a = False

while True:
    a = main.button("A")
    if a and not was_a:
        color = (color + 1) % len(colors)
    was_a = a
    if main.button("B"):
        main.clear()
    x, y = random.randrange((n + 1) // 2), random.randrange((n + 1) // 2)
    for px, py in [(x, y), (n - 1 - x, y), (x, n - 1 - y), (n - 1 - x, n - 1 - y)]:
        main.pixel(px, py, colors[color])
    sleep(0.12)
`},
  {id:'fireflies',title:'Стая светлячков',group:'Симуляции',color:'#a3e635',hint:'A — собрать в центре · B — рассеять',description:'Маленькие светлячки гуляют по плате и пульсируют в собственном ритме.',preview:['10000','00010','00100','10001','00010'],code:String.raw`
import random
import math

n = main.size
flies = [[random.randrange(n), random.randrange(n)] for i in range(min(n, 9))]
frame = 0

while True:
    main.clear()
    for i, fly in enumerate(flies):
        if main.button("B"):
            fly[0], fly[1] = random.randrange(n), random.randrange(n)
        elif main.button("A"):
            fly[0] += 1 if fly[0] < n // 2 else -1 if fly[0] > n // 2 else 0
            fly[1] += 1 if fly[1] < n // 2 else -1 if fly[1] > n // 2 else 0
        elif frame % 3 == 0:
            fly[0] = (fly[0] + random.choice([-1, 0, 1])) % n
            fly[1] = (fly[1] + random.choice([-1, 0, 1])) % n
        glow = round(80 + 175 * (math.sin(frame * 0.15 + i) + 1) / 2)
        main.pixel(fly[0], fly[1], (glow // 2, glow, 30))
    frame += 1
    sleep(0.08)
`},
];

export function buildExample(id, board) {
  const project = EXAMPLES.find(item=>item.id === id);
  if (!project) throw Error('Неизвестный пример');
  return `from ilboard import Board, sleep\n\nmain = Board(${JSON.stringify(board.name)}, size=${board.size})\nmain.brightness(100)\nmain.clear()\n\n# ${project.title}\n# ${project.hint}\n${project.code.trim()}\n`;
}

"""Integration checks for the runtime actually loaded by the browser."""
import asyncio
import json
import pathlib
import sys
import types

root = pathlib.Path(__file__).parent
events = []
inputs = {'main': {'A': True, 'B': False, 'light': 70, 'temperature': 22, 'distance': 50}}
js = types.ModuleType('js')
js.bridge = lambda kind, value: events.append(json.loads(value))
js.read_input = lambda name, key: inputs.get(name, {}).get(key, 0)
sys.modules['js'] = js
scope = {}
exec((root / 'dist/runtime.py').read_text(encoding='utf-8'), scope)
scope['FONT'] = json.loads((root / 'dist/font.json').read_text(encoding='utf-8'))
scope['configure'](json.dumps([{'name': 'main', 'size': 10}]))

async def check(code):
    await asyncio.wait_for(scope['execute'](code), timeout=5)

async def main():
    await check('''from ilboard import Board, sleep
b = Board("main")
b.pixel(2, 3, (255, 100, 0))
assert b.get_pixel(2, 3) == '#ff6400'
assert b.button('A') and not b.button('B')
assert b.light() == 70 and b.temperature() == 22 and b.distance() == 50
b.fill('red')
assert b.get_pixel(9, 9) == 'red'
b.clear()
assert b.get_pixel(9, 9) is None
''')
    print('PASS pixels, colors, fill, clear, buttons and sensors')
    for size in (5, 10, 20):
        scope['configure'](json.dumps([{'name': 'main', 'size': size}]))
        for letter in '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZАБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ♥':
            await check(f'from ilboard import Board\nBoard("main").text({letter!r})')
            assert any(scope['_boards']['main']['pixels']), (size, letter)
        assert len(scope['_boards']['main']['pixels']) == size ** 2
    print('PASS all Latin/Cyrillic letters and numbers at 5x5, 10x10, 20x20')
    scope['configure'](json.dumps([{'name': 'main', 'size': 5}]))
    await check('from ilboard import Board\nBoard("main").text("А")')
    pixels = scope['_boards']['main']['pixels']
    assert all(pixels[10:15]), '5x5 A must retain the full crossbar'
    assert pixels[20] and pixels[24], '5x5 A must retain both sides'
    await check('''from ilboard import Board, sleep
a = Board("main", size=5)
same = Board("main")
a.text("А", "red")
assert a.size == same.size == 5
try:
    Board("other")
    assert False, 'must reject another board'
except ValueError:
    pass
for size in (4, 21, 5.5, True):
    try:
        a.resize(size)
        assert False, 'must reject invalid size'
    except ValueError:
        pass
try:
    a.pixel(5, 0)
    assert False, 'must reject invalid pixel'
except ValueError:
    pass
''')
    assert len(scope['_boards']) == 1
    print('PASS single-board isolation and bounds')
    await check('''from ilboard import Board
b = Board("main", size=10)
b.fill("Burgundy")
assert b.get_pixel(0, 0) == '#800020'
b.color(" burgundy ")
b.pixel(2, 2)
assert b.get_pixel(2, 2) == '#800020'
for invalid in [float('nan'), float('inf')]:
    try:
        b.brightness(invalid)
        assert False
    except ValueError:
        pass
''')
    for name in scope['ICONS']:
        await check(f'from ilboard import Board\nBoard("main").icon({name!r}, "Burgundy", scale=2)')
        assert any(scope['_boards']['main']['pixels']), name
    try:
        scope['configure'](json.dumps([{'name':'main','size':10},{'name':'other','size':10}]))
        assert False, 'must reject a multi-board worker configuration'
    except ValueError:
        pass
    print('PASS Burgundy, finite brightness and all 54 scaled icons')
    await check('''from ilboard import Board, sleep
def double(x):
    return x * 2
assert list(map(double, [1, 2])) == [2, 4]
def draw():
    for x in range(5):
        Board("main").pixel(x, 0, 'blue')
        sleep(0.001)
draw()
import time
time.sleep(0.001)
from time import sleep as pause
pause(0.001)
''')
    print('PASS normal Python functions, loops, cooperative pauses and aliases')
    await check('''from ilboard import Board
b = Board("main")
b.show(["010", "111", "010"], '#22c55e')
b.scroll("А1", speed=0.001)
''')
    assert any(event['action'] == 'frame' for event in events)
    print('PASS bitmap and asynchronous scrolling')
    task = asyncio.create_task(scope['execute']('from ilboard import Board\nwhile True:\n    Board("main").text("А")'))
    await asyncio.sleep(0.02)
    task.cancel()
    try:
        await task
    except asyncio.CancelledError:
        pass
    print('PASS infinite loop yields and can be cancelled')
    reported = await scope['execute_reported']('from ilboard import Board\nmain = Board("main")\nmain.pixel(999, 0)')
    assert reported is False
    assert events[-1]['type'] == 'ValueError' and events[-1]['line'] == 3
    assert events[-1]['detail'] and events[-1]['technical']
    print('PASS structured errors identify the student line')
    lessons = sorted((root / 'materials/examples').glob('*.ilpy'))
    for lesson in lessons:
        scope['configure'](json.dumps([{'name': 'main', 'size': 10}]))
        events.clear()
        try:
            await asyncio.wait_for(scope['execute'](lesson.read_text(encoding='utf-8')), timeout=0.08)
        except asyncio.TimeoutError:
            pass
        assert events, f'{lesson.name}: no board commands'
    print(f'PASS all {len(lessons)} teaching examples start and update boards')
    async def fast_tick():
        await asyncio.sleep(0)
    scope['_ilboard_tick'] = fast_tick
    projects = sorted((root / 'materials/projects').glob('*.ilpy'))
    for size in (5, 10, 20):
        for project in projects:
            scope['configure'](json.dumps([{'name':'main','size':size}]))
            events.clear()
            code=project.read_text(encoding='utf-8').replace('size=10)',f'size={size})')
            try:
                await asyncio.wait_for(scope['execute'](code),timeout=0.15)
            except asyncio.TimeoutError:
                pass
            assert len(events)>=3, f'{project.name} at {size}: no project frame'
    print(f'PASS all {len(projects)} projects at 5x5, 10x10 and 20x20')

asyncio.run(main())

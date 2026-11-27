"""The level tasks (27.11.2026): 8–12 a level, of every part of the game, sized by the play rates below so that level 1
takes about a day, levels 2–5 about a day and a half, then longer up to ~5.5 days at level 40 (40 levels ≈ 4–5 months).
Writes the JS table into garden.js (between the LEVEL_TASKS markers) and docs/Задачи по уровням.md.

Play assumed: 3–4 sessions a day; each session every sown bed is gathered once and sown again; beds grow with the
level (6 + level, up to 40); a few battles, orders, sales and purchases a day."""
import re

SESSIONS = 3.5
def days(L):
    if L == 1: return 1.0
    if L <= 5: return 1.5
    return round(1.5 + (L - 5) * 4 / 35, 1)
def beds(L): return min(40, 6 + L)
RATE = {  # per day
    'sow': lambda L: SESSIONS * beds(L) * 0.8,
    'harvest': lambda L: SESSIONS * beds(L) * 0.8 * 3,
    'battles': lambda L: 4, 'wins': lambda L: 2, 'orders': lambda L: 2.5,
    'sell': lambda L: 6, 'buy': lambda L: 4, 'fert': lambda L: 3, 'pests': lambda L: 3,
}
def q(kind, L, k=0.7):
    v = days(L) * RATE[kind](L) * k
    step = 1 if v < 10 else 5 if v < 100 else 10
    return max(1, int(round(v / step) * step))

# the buildings of each level (each available at that level)
BUILD = {
    2: [{'build': 'fruit-nursery'}, {'build': 'chicken-coop'}, {'build': 'well'}],
    3: [{'build': 'dog-kennel'}, {'build': 'beehive'}, {'up': 'fruit-garden'}],
    4: [{'build': 'duck-pond'}, {'build': 'windmill'}, {'build': 'greenhouse'}],
    5: [{'up': 'well-pump'}, {'build': 'gardener-hut'}, {'build': 'compost-pit', 'n': 2}],
    6: [{'up': 'poultry-house'}, {'up': 'compost-yard'}, {'up': 'wind-rattle'}],
    7: [{'up': 'kennel-yard'}, {'build': 'solar-station'}, {'up': 'apiary'}],
    8: [{'up': 'duck-farm'}, {'up': 'water-tower'}, {'build': 'workshop'}],
    9: [{'up': 'falcon-yard'}, {'build': 'gnome-house'}, {'build': 'tool-shed'}],
    10: [{'up': 'poultry-farm'}, {'build': 'biogas'}, {'up': 'fertilizer-shop'}],
    11: [{'up': 'dog-training'}, {'up': 'greenhouse-heated'}, {'build': 'breeding-station'}],
    12: [{'up': 'apiary-large'}, {'up': 'drip-irrigation'}, {'build': 'trade-stall'}],
    13: [{'up': 'orangery'}, {'up': 'agro-workshop'}, {'build': 'gnome-village'}],
    14: [{'up': 'machine-station'}, {'build': 'genetic-lab'}],
}
COPIES = ['windmill', 'well', 'compost-pit', 'beehive', 'solar-station', 'chicken-coop', 'dog-kennel', 'duck-pond']
CROPS_BY_LEVEL = ['tomato', 'carrot', 'potato', 'onion', 'corn', 'pepper']

def tasks(L):
    t = []
    t += BUILD.get(L, [])
    if L >= 15:  # second, third … copies to feed the growing garden
        k = COPIES[(L - 15) % len(COPIES)]
        t.append({'build': k, 'n': 2 + (L - 15) // len(COPIES)})
    t.append({'sow': q('sow', L)})
    t.append({'harvest': q('harvest', L)})
    crop = CROPS_BY_LEVEL[(L - 1) % len(CROPS_BY_LEVEL)]
    t.append({'harvest': q('harvest', L, 0.12), 'crop': crop})
    if L <= 30: t.append({'beds': beds(L)})
    t.append({'battles': q('battles', L)})
    t.append({'wins': q('wins', L)})
    t.append({'orders': q('orders', L)})
    t.append({'sell': q('sell', L, 0.5)})
    t.append({'buy': q('buy', L, 0.5)})
    if L >= 2: t.append({'pests': q('pests', L, 0.5)})
    if L >= 4: t.append({'fert': q('fert', L, 0.5)})
    # (the laboratory has nothing to study now — all 19 crops open by level; a «study» task returns with new crops)
    return t[:12]

NAMES = {}
src = open('src/scenes/garden/garden.js', encoding='utf8').read()
for m in re.finditer(r'\n    "?([a-z0-9-]+)"?: \{ name: "([^"]+)"', src[src.index('const KINDS = {'):]):
    NAMES.setdefault(m.group(1), m.group(2))
CNAME = {'tomato': 'помидор', 'carrot': 'морковь', 'potato': 'картофель', 'onion': 'лук', 'corn': 'кукуруза', 'pepper': 'перец'}
def text(t):
    if 'build' in t: return f"Постройте: {NAMES[t['build']]}" + (f" ×{t['n']}" if t.get('n') else '')
    if 'up' in t: return f"Иметь: {NAMES[t['up']]}"
    if 'sow' in t: return f"Посадить {t['sow']}"
    if 'harvest' in t: return f"Собрать бойцов: {t['harvest']}" + (f" ({CNAME[t['crop']]})" if t.get('crop') else '')
    if 'beds' in t: return f"Засеять {t['beds']} грядок сразу"
    if 'battles' in t: return f"Сыграть боёв: {t['battles']}"
    if 'wins' in t: return f"Победить: {t['wins']}"
    if 'orders' in t: return f"Заказов: {t['orders']}"
    if 'sell' in t: return f"Продать бойцов: {t['sell']}"
    if 'buy' in t: return f"Купить на Базаре: {t['buy']}"
    if 'pests' in t: return f"Прогнать вредителей: {t['pests']}"
    if 'fert' in t: return f"Удобрить грядок: {t['fert']}"
    if 'study' in t: return "Изучить культуру в Лаборатории"

ALL = {L: tasks(L) for L in range(1, 41)}
total = sum(days(L) for L in ALL)
js = 'const LEVEL_TASKS = ' + '{\n' + ''.join(f"    {L}: {str(v).replace(chr(39), chr(34)).replace('True','true')},\n" for L, v in ALL.items()) + '  };'
js = re.sub(r'"(\w+)":', r'\1:', js)
s = src
i = s.index('  const LEVEL_TASKS = {')
j = s.index('\n  };', i) + len('\n  };')
s = s[:i] + '  ' + js + s[j:]
open('src/scenes/garden/garden.js', 'w', encoding='utf8', newline='').write(s)

md = ['# Задачи по уровням', '',
      'Чтобы перейти на следующий уровень, нужно выполнить **все** задачи своего уровня. Одного опыта мало. Задачи видны на Доске задач у Сборного пункта, у каждой своя полоса прогресса.', '',
      '- Если постройка уже стоит, задача на неё выполнена сразу. Задача «Иметь …» засчитывается и за постройку выше по той же цепочке.',
      '- Посадки, сборы, бои, победы, заказы, продажи, покупки, вредители и удобрения считаются с начала уровня.',
      '- В тестовом режиме задачи не держат уровень.', '',
      'Количества рассчитаны по `tools/level-tasks.py`. Допущения расчёта:',
      '- 3–4 захода в день;',
      '- в каждом заходе все засеянные грядки собираются и засеваются снова;',
      '- грядок 6 + номер уровня;',
      '- около 4 боёв и 2–3 заказов в день.', '',
      'Чтобы поправить, меняйте числа в скрипте и запускайте его заново. Скрипт перепишет таблицу в коде и этот файл.', '',
      f'**Итого: 40 уровней ≈ {total:.0f} дней ≈ {total / 30:.1f} месяца.** Уровень 1 — около дня, 2–5 — по полтора дня, дальше дольше, до 5,5 дня на 40-м.', '']
for L, v in ALL.items():
    md.append(f'## Уровень {L} → {L + 1} · ≈ {days(L)} дн. · {len(v)} задач')
    md.append('')
    md += [f'- {text(t)}' for t in v]
    md.append('')
open('docs/Задачи по уровням.md', 'w', encoding='utf8').write('\n'.join(md))
print('days', total, 'L1', len(ALL[1]), ALL[1])

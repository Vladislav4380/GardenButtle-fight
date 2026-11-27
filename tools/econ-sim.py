"""Economy check over the real numbers in garden.js / tft-battle.js (27.11.2026). Assumptions are printed with the
results. Three styles over 7 days, 3 sessions a day (the beds ripen between sessions, so each bed gives one harvest
a session whatever the crop)."""
import random
random.seed(7)
CROPS = {  # grow min, yield, seed price
    'tomato': (15, 2, 60), 'carrot': (20, 2, 70), 'potato': (30, 3, 90), 'onion': (60, 4, 120), 'corn': (90, 5, 150)}
unit = {k: v[2] / v[1] for k, v in CROPS.items()}
sell = {k: round(unit[k] * 1.7) for k in CROPS}
stall = {k: round(sell[k] * 1.3) for k in CROPS}
buy = {k: round(unit[k] * 2.8) for k in CROPS}
order_per_fighter = 80  # order: 80 per fighter + 50, XP 5 per fighter
need = lambda L: 40 + 30 * L
PAY = {(3, 0): 1000, (2, 1): 800, (1, 2): 300, (0, 3): 200}

def match(winrate):
    a = b = 0
    for _ in range(3):
        if a == 2 or b == 2: break
        if random.random() < winrate: a += 1
        else: b += 1
    # deaths: a fighter falls in a lost round; 2 falls → dead. Rough: lost rounds × 2 fall, won rounds × 0.5
    falls = (3 - a if a + b == 3 else b) * 3 + a * 1
    dead = min(6, max(0, falls - 6) + (b * 1))
    return PAY.get((a, b), 500), dead, a > b

def sim(style, days=7, sessions=3):
    gold, xp, lvl, army, beds = 3000, 0, 1, 0, 6
    global RES
    RES = {'water': 0, 'fert': 0, 'spent': 0}
    hist = []
    battles = wins = 0
    for d in range(days):
        for s in range(sessions):
            # plant: as many beds as the style keeps, corn (most fighters a tap, same cost a fighter)
            want_beds = {'battle': 6, 'garden': 6 + 2 * (d * sessions + s), 'mixed': 6 + (d * sessions + s)}[style]
            want_beds = min(want_beds, 30)
            # resources (27.11.2026): each bed needs water 1 and fertility 1; short — the bed is 25% slower (no matter
            # between sessions) and gives a fighter less. The player builds wells (1000 → 8) and compost pits (800 → 8).
            while RES['water'] < want_beds and gold >= 1000: gold -= 1000; RES['water'] += 8; RES['spent'] += 1000
            while RES['fert'] < want_beds and gold >= 800: gold -= 800; RES['fert'] += 8; RES['spent'] += 800
            cost = want_beds * CROPS['corn'][2]
            n = min(want_beds, gold // CROPS['corn'][2])
            gold -= n * CROPS['corn'][2]
            poor = max(0, n - RES['fert'])  # beds beyond fertility give a fighter less
            army += n * CROPS['corn'][1] - poor
            xp += n * 14
            # orders: 3–5 on the board, ~2 fighters × 2 kinds each; done when there are fighters
            for _ in range(2):
                if army >= 4:
                    army -= 4; gold += 4 * order_per_fighter + 50; xp += 20
            # battles
            nb = {'battle': 8, 'garden': 1, 'mixed': 4}[style]
            for _ in range(nb):
                if army < 6: break
                pay, dead, won = match(0.5)
                gold += pay; army -= dead; battles += 1; wins += won
            # sell the surplus over 30 fighters to the merchant
            if army > 30:
                gold += (army - 30) * sell['corn']; army = 30
            while xp >= need(lvl):
                xp -= need(lvl); lvl += 1; gold += 500
        hist.append((d + 1, lvl, gold, army, battles, wins, RES['spent']))
    return hist

out = []
out.append('crop | fighter cost | merchant | stall | Bazaar buy')
for k in CROPS:
    out.append(f'{k} | {unit[k]:.0f} | {sell[k]} | {stall[k]} | {buy[k]}')
for st in ('battle', 'garden', 'mixed'):
    out.append(f'--- {st}')
    for row in sim(st):
        out.append('day %d: level %d, gold %d, army %d, battles %d (won %d), on water and compost %d' % row)
print('\n'.join(out))

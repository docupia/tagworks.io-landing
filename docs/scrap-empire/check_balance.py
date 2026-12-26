"""기획서 표에서 계약과 수율을 읽어 대기열을 단순화한 연속 생산 시간을 추정한다."""
from pathlib import Path
from re import fullmatch

rows = [[s.strip() for s in line.strip('|').split('|')]
        for line in Path(__file__).with_name('01-game-design.md').read_text().splitlines()
        if line.startswith('|')]
def triple(s):
    return tuple(map(int, s.split('/')))
materials = [r for r in rows if len(r)==5 and fullmatch(r'\d+ / \d+ / \d+',r[2]) and not r[0].isdigit()]
contracts = [r for r in rows if len(r)==5 and r[0].isdigit()]
assert len(materials)==6 and len(contracts)==12
assert tuple(3*x for x in triple(materials[0][2]))==triple(contracts[0][2])
assert int(contracts[0][3])==30

def simulate(upgrade):
    inventory = [0]*3
    total = 0
    motor, sorter = 2, 2.5
    for i, name, need, reward, effect in contracts:
        i, need = int(i), triple(need)
        if upgrade:
            sorter = 0.9 if i>=8 else 1.3 if i>=6 else 1.8 if i>=3 else 2.5
            motor = 0.9 if i>=9 else 1.2 if i>=7 else 1.6 if i>=4 else 2
        choices = [(triple(r[2+j]), max(motor*(1+j),sorter))
                   for r in materials[:1 if i==1 else 2 if i<=5 else 4 if i<=8 else 6]
                   for j in range(1 if i==1 else 2)]
        elapsed = 0
        while any(a<b for a,b in zip(inventory,need)):
            def score(choice):
                yields, t = choice
                return sum(min(max(b-a,0),c) for a,b,c in zip(inventory,need,yields))/t
            best = max(choices,key=score)
            assert score(best)>0, name
            inventory = [min(max(50,b),a+c) for a,b,c in zip(inventory,need,best[0])]
            elapsed += best[1]
        inventory = [a-b for a,b in zip(inventory,need)]
        total += elapsed
        print(f'{i:2} {name} {elapsed:.0f}초 / 누적 {total/60:.1f}분')
if __name__=='__main__':
    for upgrade in (True,False):
        print('순차 개선' if upgrade else '기본 속도')
        simulate(upgrade)

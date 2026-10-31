import { policyBias, stanceIndex, stanceLabel } from './global'

describe('policyBias', () => {
  it.each([
    [{ up: 10, hold: 55, down: 35 }, 'easing'],
    [{ up: 42, hold: 50, down: 8 }, 'tightening'],
    [{ up: 20, hold: 60, down: 20 }, 'neutral'],
    [{ up: 20, hold: 50, down: 30 }, 'easing'], // 경계: 차이 정확히 10
    [{ up: 21, hold: 50, down: 29 }, 'neutral'],
    [{ up: 30, hold: 50, down: 20 }, 'tightening'],
  ] as const)('%o → %s', (p, bias) => {
    expect(policyBias(p)).toBe(bias)
  })

  it('rejects invalid probabilities and margins', () => {
    expect(() => policyBias({ up: 50, hold: 30, down: 10 })).toThrow()
    expect(() => policyBias({ up: -5, hold: 60, down: 45 })).toThrow()
    expect(() => policyBias({ up: 10, hold: 80, down: 10 }, -1)).toThrow()
  })
})

describe('stanceIndex / stanceLabel', () => {
  it('weights (down − up) by GDP share', () => {
    // (3·(0.4) + 1·(−0.4)) / 4 = 0.2
    expect(
      stanceIndex([
        { weight: 3, probs: { up: 10, hold: 40, down: 50 } },
        { weight: 1, probs: { up: 50, hold: 40, down: 10 } },
      ]),
    ).toBe(0.2)
  })

  it('rejects empty input', () => {
    expect(() => stanceIndex([])).toThrow()
  })

  it.each([
    [0.1, '전세계 완화 쪽'],
    [0.09, '방향 탐색 (국가별 엇갈림)'],
    [-0.1, '전세계 긴축 쪽'],
  ])('%d → %s', (v, label) => {
    expect(stanceLabel(v)).toBe(label)
  })
})

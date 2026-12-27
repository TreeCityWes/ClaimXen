import { latePenaltyPct } from './penalty';

const maturity = new Date('2026-01-01T00:00:00Z');
const after = (days: number) => new Date(maturity.getTime() + days * 86400 * 1000);

test('follows the contract schedule by whole days late', () => {
  expect([0, 1, 2, 3, 4, 5, 6, 7, 1000].map(d => latePenaltyPct(maturity, after(d))))
    .toEqual([0, 1, 3, 8, 17, 35, 72, 99, 99]);
});

test('changes only when a full day has passed', () => {
  expect(latePenaltyPct(maturity, after(1.99))).toBe(1);
  expect(latePenaltyPct(maturity, after(6.99))).toBe(72);
});

test('is zero before maturity', () => {
  expect(latePenaltyPct(maturity, after(-1))).toBe(0);
});

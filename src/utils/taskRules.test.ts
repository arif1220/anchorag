import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateCombinedWithdrawalSplit,
  calculatePaidTaskPayout,
  DEFAULT_TASK_CONFIG,
  isPaidTaskNumber,
  normalizeProfitTier,
  resolveUserTaskRule,
} from './taskRules';

test('every 4th task after 3 review tasks is a paid deposit task', () => {
  assert.equal(isPaidTaskNumber(1), false);
  assert.equal(isPaidTaskNumber(2), false);
  assert.equal(isPaidTaskNumber(3), false);
  assert.equal(isPaidTaskNumber(4), true);
  assert.equal(isPaidTaskNumber(5), false);
  assert.equal(isPaidTaskNumber(7), false);
  assert.equal(isPaidTaskNumber(8), true);
  assert.equal(isPaidTaskNumber(24), true);
  assert.equal(isPaidTaskNumber(25), false);
});

test('resolveUserTaskRule scales by level and honors admin overrides', () => {
  const lvl0 = resolveUserTaskRule({config: DEFAULT_TASK_CONFIG, level: 0});
  assert.equal(lvl0.paidDepositUsdt, 50);
  assert.equal(lvl0.profitPct, 30);

  const lvl3 = resolveUserTaskRule({config: DEFAULT_TASK_CONFIG, level: 3});
  assert.equal(lvl3.paidDepositUsdt, 500);
  assert.equal(lvl3.profitPct, 60);

  const custom = resolveUserTaskRule({
    config: DEFAULT_TASK_CONFIG,
    level: 1,
    customPaidAmountUsdt: 750,
    customPaidProfitPct: 90,
  });
  assert.equal(custom.paidDepositUsdt, 750);
  assert.equal(custom.profitPct, 90);
});

test('calculatePaidTaskPayout supports 30% to 100% profit tiers accurately', () => {
  assert.equal(normalizeProfitTier(72), 70);
  const p40 = calculatePaidTaskPayout(100, 40);
  assert.equal(p40.profitUsdt, 40);
  assert.equal(p40.totalReturnUsdt, 140);

  const p100 = calculatePaidTaskPayout(500, 100);
  assert.equal(p100.profitUsdt, 500);
  assert.equal(p100.totalReturnUsdt, 1000);
});

test('calculateCombinedWithdrawalSplit combines spot USDT and YouTube Task Salary', () => {
  const fail = calculateCombinedWithdrawalSplit({
    amount: 200,
    spotUsdt: 100,
    youtubeSalaryUsdt: 50,
  });
  assert.equal(fail.valid, false);

  const ok = calculateCombinedWithdrawalSplit({
    amount: 140,
    spotUsdt: 100,
    youtubeSalaryUsdt: 50,
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.fromSpotUsdt, 100);
  assert.equal(ok.fromSalaryUsdt, 40);
});

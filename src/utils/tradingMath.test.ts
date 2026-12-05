import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateContractYield,
  calculateQuantityFromAmount,
  calculateSpotAssetConvert,
  calculateTradeTotal,
  calculateTxBalanceDelta,
  canWithdrawWithKyc,
  extractProfitPctFromDuration,
  formatCryptoPrice,
  formatPercentChange,
  generateCandles,
  generateOrderBook,
  normalizeTelegramConfig,
  resolveTradeOutcome,
  settleOrderOutcome,
  validateDeposit,
  validateKycSubmission,
  validateOrder,
  validateRegistration,
  validateWithdrawal,
} from './tradingMath';

test('formatCryptoPrice formats large and micro prices accurately', () => {
  assert.equal(formatCryptoPrice(42912.5), '42,912.50');
  assert.equal(formatCryptoPrice(0.5421), '0.54210');
  assert.equal(formatCryptoPrice(0.08124), '0.081240');
});

test('formatPercentChange includes explicit sign', () => {
  assert.equal(formatPercentChange(2.45), '+2.45%');
  assert.equal(formatPercentChange(-1.8), '-1.80%');
});

test('trade totals and quantity conversions match', () => {
  assert.equal(calculateTradeTotal(43000, 0.5), 21500);
  assert.equal(calculateQuantityFromAmount(43000, 4300), 0.1);
});

test('validateOrder rejects signed-out users, small orders, and insufficient funds', () => {
  assert.equal(
    validateOrder({
      isSignedIn: false,
      side: 'BUY',
      price: 43000,
      quantity: 0.01,
      availableUsdt: 1000,
      availableBase: 0,
      baseSymbol: 'BTC',
    }).valid,
    false,
  );

  assert.equal(
    validateOrder({
      isSignedIn: true,
      side: 'BUY',
      price: 100,
      quantity: 0.01,
      availableUsdt: 1000,
      availableBase: 0,
      baseSymbol: 'SOL',
    }).valid,
    false,
  );

  assert.equal(
    validateOrder({
      isSignedIn: true,
      side: 'BUY',
      price: 43000,
      quantity: 0.1,
      availableUsdt: 100,
      availableBase: 0,
      baseSymbol: 'BTC',
    }).valid,
    false,
  );

  assert.equal(
    validateOrder({
      isSignedIn: true,
      side: 'BUY',
      price: 43000,
      quantity: 0.01,
      availableUsdt: 1000,
      availableBase: 0,
      baseSymbol: 'BTC',
    }).valid,
    true,
  );
});

test('generateOrderBook returns 5 sorted asks and 5 bids around midPrice', () => {
  const book = generateOrderBook(43000, 'BTCUSDT');
  assert.equal(book.asks.length, 5);
  assert.equal(book.bids.length, 5);
  assert.ok(book.asks[0].price > book.asks[4].price);
  assert.ok(book.asks[4].price > book.bids[0].price);
  assert.ok(book.bids[0].price > book.bids[4].price);
});

test('generateCandles closes at basePrice with valid OHLC bounds', () => {
  const candles = generateCandles(43000, '1D', 20);
  assert.equal(candles.length, 20);
  for (const c of candles) {
    assert.ok(c.high >= Math.max(c.open, c.close));
    assert.ok(c.low <= Math.min(c.open, c.close));
  }
  assert.equal(Math.round(candles[candles.length - 1].close), 43000);
});

test('calculateContractYield computes daily and total payout', () => {
  const res = calculateContractYield(1.5, 10, 1000);
  assert.equal(res.dailyProfit, 15);
  assert.equal(res.totalProfit, 150);
  assert.equal(res.totalPayout, 1150);
});

test('validateDeposit and validateWithdrawal enforce minimums, safe receipt images, and balances', () => {
  const samplePng =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  assert.equal(validateDeposit(0, samplePng).valid, false);
  assert.equal(validateDeposit(200, '').valid, false);
  assert.equal(validateDeposit(200, 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=').valid, false);
  assert.equal(validateDeposit(200, samplePng).valid, true);
  assert.equal(
    validateWithdrawal({amount: 50, balance: 20, fee: 1, address: 'TRC20ValidAddress99'}).valid,
    false,
  );
  assert.equal(
    validateWithdrawal({amount: 50, balance: 100, fee: 1, address: 'TRC20ValidAddress99'}).netReceived,
    49,
  );
});

test('validateRegistration requires referral code, phone when supplied, and valid credentials', () => {
  assert.equal(
    validateRegistration({
      displayName: 'Test User',
      email: 'user@example.com',
      phone: '+1 555 234 5678',
      password: 'password123',
      referralCode: '',
    }).valid,
    false,
  );
  assert.equal(
    validateRegistration({
      displayName: 'Test User',
      email: 'user@example.com',
      phone: '123',
      password: 'password123',
      referralCode: 'ANCHORAG2026',
    }).valid,
    false,
  );
  assert.equal(
    validateRegistration({
      displayName: 'Test User',
      email: 'user@example.com',
      phone: '+1 555 234 5678',
      password: 'password123',
      referralCode: 'ANCHORAG2026',
    }).valid,
    true,
  );
});

test('validateKycSubmission and canWithdrawWithKyc enforce KYC document photos and approval', () => {
  const samplePng =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  assert.equal(
    validateKycSubmission({
      fullName: 'A',
      country: 'US',
      documentType: 'Passport',
      documentNumber: 'P123456',
      frontImage: samplePng,
      backImage: samplePng,
      selfieImage: samplePng,
    }).valid,
    false,
  );
  assert.equal(
    validateKycSubmission({
      fullName: 'Sara Khan',
      country: 'USA',
      documentType: 'Passport',
      documentNumber: 'P123456',
      frontImage: samplePng,
      backImage: '',
      selfieImage: samplePng,
    }).valid,
    false,
  );
  assert.equal(
    validateKycSubmission({
      fullName: 'Sara Khan',
      country: 'USA',
      documentType: 'Passport',
      documentNumber: 'P123456',
      frontImage: samplePng,
      backImage: samplePng,
      selfieImage: samplePng,
    }).valid,
    true,
  );

  assert.equal(
    canWithdrawWithKyc({
      kycStatus: 'PENDING',
      amount: 50,
      balance: 500,
      fee: 1,
      address: 'TRC20ValidAddress99',
    }).valid,
    false,
  );

  assert.equal(
    canWithdrawWithKyc({
      kycStatus: 'APPROVED',
      amount: 50,
      balance: 500,
      fee: 1,
      address: 'TRC20ValidAddress99',
    }).valid,
    true,
  );
});

test('win/loss settlement, outcome resolution, and coin conversion work accurately', () => {
  assert.equal(extractProfitPctFromDuration('2 min · 40%'), 40);
  assert.equal(resolveTradeOutcome('FORCE_LOSS', 'FORCE_WIN'), 'LOSS');
  assert.equal(resolveTradeOutcome('AUTO', 'FORCE_LOSS'), 'LOSS');
  assert.equal(resolveTradeOutcome('FORCE_WIN', 'AUTO'), 'WIN');

  const win = settleOrderOutcome({totalUsdt: 100, profitPct: 40, outcome: 'WIN'});
  assert.equal(win.payoutUsdt, 140);
  assert.equal(win.pnlUsdt, 40);

  const loss = settleOrderOutcome({totalUsdt: 100, profitPct: 40, outcome: 'LOSS'});
  assert.equal(loss.payoutUsdt, 0);
  assert.equal(loss.pnlUsdt, -100);

  const converted = calculateSpotAssetConvert({
    fromAmount: 1000,
    fromPriceUsd: 1,
    toPriceUsd: 50000,
  });
  assert.equal(converted, 0.02);
});

test('deposit/withdrawal approval deltas and telegram config normalization work safely', () => {
  assert.equal(
    calculateTxBalanceDelta({type: 'DEPOSIT', prevStatus: 'PENDING', nextStatus: 'COMPLETED', assetAmount: 250}),
    250,
  );
  assert.equal(
    calculateTxBalanceDelta({type: 'DEPOSIT', prevStatus: 'COMPLETED', nextStatus: 'COMPLETED', assetAmount: 250}),
    0,
  );
  assert.equal(
    calculateTxBalanceDelta({type: 'DEPOSIT', prevStatus: 'COMPLETED', nextStatus: 'REJECTED', assetAmount: 250}),
    -250,
  );
  assert.equal(
    calculateTxBalanceDelta({type: 'WITHDRAW', prevStatus: 'PENDING', nextStatus: 'COMPLETED', assetAmount: 100}),
    0,
  );
  assert.equal(
    calculateTxBalanceDelta({type: 'WITHDRAW', prevStatus: 'PENDING', nextStatus: 'REJECTED', assetAmount: 100}),
    100,
  );

  const safeTg = normalizeTelegramConfig({
    telegramHandle: 'anchorag_desk',
    telegramUrl: 'javascript:alert(1)',
    supportEmail: 'help@anchoragcoin.io',
  });
  assert.equal(safeTg.telegramHandle, '@anchorag_desk');
  assert.equal(safeTg.telegramUrl, 'https://t.me/anchorag_desk');
  assert.equal(safeTg.supportEmail, 'help@anchoragcoin.io');
});

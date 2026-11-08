import { describe, it, expect } from 'vitest';
import {
  formatNumber,
  formatWithUnit,
  formatPercent,
  formatTime,
} from '../utils/formatters';

describe('formatters - formatNumber', () => {
  it('formats positive and negative numbers with Russian locale decimals', () => {
    // Russian locale uses comma as decimal separator
    const res1 = formatNumber(1234.56);
    expect(res1).toMatch(/1[\s\u00A0]234,56/);

    const res2 = formatNumber(0);
    expect(res2).toBe('0,00');

    const res3 = formatNumber(-42.1, 1);
    expect(res3).toBe('-42,1');

    const res4 = formatNumber(1000000, 0);
    expect(res4).toMatch(/1[\s\u00A0]000[\s\u00A0]000/);
  });

  it('respects the decimals parameter', () => {
    expect(formatNumber(3.14159, 4)).toBe('3,1416');
    expect(formatNumber(10, 0)).toBe('10');
    expect(formatNumber(10.5, 3)).toBe('10,500');
  });

  it('returns placeholder "—" for null, undefined, or NaN', () => {
    expect(formatNumber(null)).toBe('—');
    expect(formatNumber(undefined)).toBe('—');
    expect(formatNumber(NaN)).toBe('—');
  });
});

describe('formatters - formatWithUnit', () => {
  it('appends unit with space to formatted number', () => {
    const res = formatWithUnit(1000, 'кДж');
    expect(res).toMatch(/1[\s\u00A0]000,00 кДж/);
  });

  it('handles empty or missing unit cleanly', () => {
    const resNoUnit = formatWithUnit(500, '');
    expect(resNoUnit).toMatch(/500,00/);

    const resNullUnit = formatWithUnit(500, null);
    expect(resNullUnit).toMatch(/500,00/);
  });

  it('handles invalid numbers with unit', () => {
    expect(formatWithUnit(null, '°C')).toBe('— °C');
    expect(formatWithUnit(NaN, 'кг/ч')).toBe('— кг/ч');
  });
});

describe('formatters - formatPercent', () => {
  it('formats percentages replacing dot with comma and appending %', () => {
    expect(formatPercent(13.78)).toBe('13,78%');
    expect(formatPercent(0)).toBe('0,00%');
    expect(formatPercent(100)).toBe('100,00%');
    expect(formatPercent(99.999, 1)).toBe('100,0%');
  });

  it('respects decimal places for percentages', () => {
    expect(formatPercent(55.4321, 3)).toBe('55,432%');
    expect(formatPercent(75, 0)).toBe('75%');
  });

  it('returns placeholder "—" for invalid inputs', () => {
    expect(formatPercent(null)).toBe('—');
    expect(formatPercent(undefined)).toBe('—');
    expect(formatPercent(NaN)).toBe('—');
  });
});

describe('formatters - formatTime', () => {
  it('formats time under one hour in minutes only', () => {
    expect(formatTime(0)).toBe('0 мин');
    expect(formatTime(45)).toBe('0 мин');
    expect(formatTime(60)).toBe('1 мин');
    expect(formatTime(3599)).toBe('59 мин');
  });

  it('formats time over one hour with hours and zero-padded minutes', () => {
    expect(formatTime(3600)).toBe('1 ч 00 мин');
    expect(formatTime(3665)).toBe('1 ч 01 мин');
    expect(formatTime(7320)).toBe('2 ч 02 мин');
    expect(formatTime(28800)).toBe('8 ч 00 мин');
  });

  it('returns placeholder "—" for invalid time inputs', () => {
    expect(formatTime(null)).toBe('—');
    expect(formatTime(undefined)).toBe('—');
    expect(formatTime(NaN)).toBe('—');
  });
});

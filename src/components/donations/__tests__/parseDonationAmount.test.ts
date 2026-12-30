import {describe, expect, it} from '@jest/globals'

import {parseDonationAmount} from '../parseDonationAmount'

describe('parseDonationAmount', () => {
  it.each([
    ['1', 1],
    ['1.5', 1.5],
    ['.5', 0.5],
    ['1.', 1],
    [' 2 ', 2],
  ])('reads "%s"', (text, amount) => {
    expect(parseDonationAmount(text)).toBe(amount)
  })

  it.each([
    '1,5',
    '1,000',
    '1.5abc',
    '1.2.3',
    '0x10',
    '0b11',
    '1e3',
    'Infinity',
    '.',
    'abc',
    '',
    ' ',
    '0',
    '-1',
  ])('rejects "%s"', text => {
    expect(parseDonationAmount(text)).toBeNull()
  })
})

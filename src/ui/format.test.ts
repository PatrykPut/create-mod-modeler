import { describe, expect, it } from 'vitest'
import { fromPerMinute, toPerMinute, type TimeUnit } from '../core/units'
import { formatInput } from './format'

describe('formatInput', () => {
  it.each<TimeUnit>(['second', 'minute', 'hour'])(
    'shows every typed rate per %s unchanged',
    (unit) => {
      for (let rate = 0; rate <= 5000; rate++)
        expect(formatInput(fromPerMinute(toPerMinute(rate, unit), unit))).toBe(
          String(rate),
        )
    },
  )

  it('keeps decimals and large numbers, and leaves an unset field empty', () => {
    expect(formatInput(0.25)).toBe('0.25')
    expect(formatInput(1234567)).toBe('1234567')
    expect(formatInput(undefined)).toBe('')
  })
})

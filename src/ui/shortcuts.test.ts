import { describe, expect, it } from 'vitest'
import { isSelectAll } from './shortcuts'

/** An element that is inside a match of `inside`, if given. */
const element = (inside?: string) =>
  ({
    closest: (selector: string) =>
      inside && selector.split(', ').includes(inside) ? {} : null,
  }) as unknown as EventTarget

const key = (init: Partial<Parameters<typeof isSelectAll>[0]>) =>
  isSelectAll({
    key: 'a',
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    target: element(),
    ...init,
  })

describe('select all', () => {
  it('is Ctrl+A or Cmd+A on the canvas', () => {
    expect(key({ ctrlKey: true })).toBe(true)
    expect(key({ key: 'A', metaKey: true })).toBe(true)
    expect(key({})).toBe(false)
    expect(key({ ctrlKey: true, shiftKey: true })).toBe(false)
    expect(key({ key: 'b', ctrlKey: true })).toBe(false)
  })

  it('leaves text fields and dialogs alone', () => {
    expect(key({ ctrlKey: true, target: element('input') })).toBe(false)
    expect(key({ ctrlKey: true, target: element('select') })).toBe(false)
    expect(key({ ctrlKey: true, target: element('[role="dialog"]') })).toBe(
      false,
    )
  })
})

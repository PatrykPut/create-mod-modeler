import { describe, expect, it } from 'vitest'
import { shortcutOf } from './shortcuts'

/** An element that is inside a match of `inside`, if given. */
const element = (inside?: string) =>
  ({
    closest: (selector: string) =>
      inside && selector.split(', ').includes(inside) ? {} : null,
  }) as unknown as EventTarget

const key = (init: Partial<Parameters<typeof shortcutOf>[0]>) =>
  shortcutOf({
    key: 'a',
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    target: element(),
    ...init,
  })

describe('canvas shortcuts', () => {
  it('selects all with Ctrl+A or Cmd+A', () => {
    expect(key({ ctrlKey: true })).toBe('select-all')
    expect(key({ key: 'A', metaKey: true })).toBe('select-all')
    expect(key({})).toBeUndefined()
    expect(key({ ctrlKey: true, shiftKey: true })).toBeUndefined()
    expect(key({ key: 'b', ctrlKey: true })).toBeUndefined()
  })

  it('undoes with Ctrl+Z and redoes with Ctrl+Y or Ctrl+Shift+Z', () => {
    expect(key({ key: 'z', ctrlKey: true })).toBe('undo')
    expect(key({ key: 'z', metaKey: true })).toBe('undo')
    expect(key({ key: 'Z', ctrlKey: true, shiftKey: true })).toBe('redo')
    expect(key({ key: 'y', ctrlKey: true })).toBe('redo')
    expect(key({ key: 'z', ctrlKey: true, altKey: true })).toBeUndefined()
  })

  it('leaves text fields and dialogs alone', () => {
    expect(key({ ctrlKey: true, target: element('input') })).toBeUndefined()
    expect(
      key({ key: 'z', ctrlKey: true, target: element('select') }),
    ).toBeUndefined()
    expect(
      key({ ctrlKey: true, target: element('[role="dialog"]') }),
    ).toBeUndefined()
  })
})

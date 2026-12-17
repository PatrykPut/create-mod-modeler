type Key = Pick<
  KeyboardEvent,
  'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'
> & { target: EventTarget | null }

export type Shortcut = 'select-all' | 'undo' | 'redo'

/** Where these keys keep their own meaning (text editing), or belong to an open dialog. */
const KEEPS_KEYS =
  'input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="dialog"]'

/**
 * The canvas shortcut a key press stands for: Ctrl+A, Ctrl+Z, Ctrl+Y or Ctrl+Shift+Z
 * (Cmd on a Mac), outside of text fields and dialogs.
 */
export function shortcutOf(event: Key): Shortcut | undefined {
  if ((!event.ctrlKey && !event.metaKey) || event.altKey) return undefined
  const target = event.target as { closest?: (s: string) => unknown } | null
  if (target?.closest?.(KEEPS_KEYS)) return undefined
  const key = event.key.toLowerCase()
  if (key === 'a' && !event.shiftKey) return 'select-all'
  if (key === 'z') return event.shiftKey ? 'redo' : 'undo'
  if (key === 'y' && !event.shiftKey) return 'redo'
  return undefined
}

type Key = Pick<
  KeyboardEvent,
  'key' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'
> & { target: EventTarget | null }

/** Where Ctrl+A keeps selecting text, or belongs to an open dialog. */
const KEEPS_KEYS =
  'input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="dialog"]'

/** Ctrl+A (Cmd+A on a Mac) outside of text fields and dialogs. */
export function isSelectAll(event: Key): boolean {
  if (event.key.toLowerCase() !== 'a' || event.altKey || event.shiftKey)
    return false
  if (!event.ctrlKey && !event.metaKey) return false
  const target = event.target as { closest?: (s: string) => unknown } | null
  return !target?.closest?.(KEEPS_KEYS)
}

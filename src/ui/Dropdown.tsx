import { useEffect, useRef, type ReactNode } from 'react'

/** A button that opens a panel; closes on a click elsewhere or Escape. */
export function Dropdown({
  label,
  className = '',
  closeOnAction = false,
  children,
}: {
  label: string
  className?: string
  /** Menus: also close once one of their buttons was clicked. */
  closeOnAction?: boolean
  children: ReactNode
}) {
  const box = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    const close = () => box.current?.removeAttribute('open')
    const outside = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) close()
    }
    const escape = (event: KeyboardEvent) => event.key === 'Escape' && close()
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [])

  return (
    <details className={`dropdown ${className}`} ref={box}>
      <summary className="button">{label}</summary>
      <div
        className="dropdown-panel"
        onClick={(e) => {
          if (closeOnAction && (e.target as Element).closest('button'))
            box.current?.removeAttribute('open')
        }}
      >
        {children}
      </div>
    </details>
  )
}

import { createContext, useContext } from 'react'

/** Offers the step before (`in`) or after (`out`) a node's item; set by the canvas. */
export type PortAction = (
  node: string,
  side: 'in' | 'out',
  item: string,
) => void

export const PortActionContext = createContext<PortAction>(() => {})

export const usePortAction = () => useContext(PortActionContext)

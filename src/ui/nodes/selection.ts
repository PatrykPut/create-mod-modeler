import { useStore } from '@xyflow/react'

/** A node's settings fold open only while it is the one selected node, not in a group. */
export const useSettingsOpen = (selected: boolean) =>
  useStore(
    (s) => selected && s.nodes.filter((node) => node.selected).length === 1,
  )

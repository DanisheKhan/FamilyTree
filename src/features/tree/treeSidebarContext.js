import { createContext, useContext } from 'react'

export const TreeViewContext = createContext(null)

export function useTreeView() {
  const ctx = useContext(TreeViewContext)
  if (!ctx) {
    throw new Error('useTreeView must be used inside <TreeViewProvider>')
  }
  return ctx
}

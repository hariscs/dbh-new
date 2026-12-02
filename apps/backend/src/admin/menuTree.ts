export type TreeNode<T> = { id: number; title: string; url: string; parent: number; depth: number; children: T[] }
export type DropPosition = 'before' | 'after' | 'inside'
export type Drop = { targetId: number; position: DropPosition }

export const allItems = <T extends TreeNode<T>>(items: T[]): T[] =>
  items.flatMap((item) => [item, ...allItems(item.children)])

export const height = <T extends TreeNode<T>>(item: T): number =>
  item.children.length ? 1 + Math.max(...item.children.map(height)) : 0

export const withSiblings = <T extends TreeNode<T>>(items: T[], parentId: number, change: (siblings: T[]) => T[]): T[] =>
  parentId === 0
    ? change(items)
    : items.map((item) =>
        item.id === parentId
          ? { ...item, children: change(item.children) }
          : { ...item, children: withSiblings(item.children, parentId, change) },
      )

export const removeItem = <T extends TreeNode<T>>(items: T[], id: number): T[] =>
  items.filter((item) => item.id !== id).map((item) => ({ ...item, children: removeItem(item.children, id) }))

export const dropProblem = <T extends TreeNode<T>>(tree: T[], id: number, drop: Drop, maxDepth: number) => {
  const items = allItems(tree)
  const item = items.find((candidate) => candidate.id === id)
  const target = items.find((candidate) => candidate.id === drop.targetId)
  if (!item || !target) return 'This item is no longer in the menu'
  if (allItems([item]).some((candidate) => candidate.id === target.id)) return "Can't move an item into itself"
  const depth = drop.position === 'inside' ? target.depth + 1 : target.depth
  if (depth + height(item) > maxDepth) return `Menus go ${maxDepth + 1} levels deep at most`
  return ''
}

export const dropItem = <T extends TreeNode<T>>(tree: T[], id: number, drop: Drop): T[] => {
  const items = allItems(tree)
  const item = items.find((candidate) => candidate.id === id)
  const target = items.find((candidate) => candidate.id === drop.targetId)
  if (!item || !target) return tree
  const rest = removeItem(tree, id)
  if (drop.position === 'inside') return withSiblings(rest, target.id, (children) => [...children, item])
  return withSiblings(rest, target.parent, (siblings) => {
    const index = siblings.findIndex((sibling) => sibling.id === target.id) + (drop.position === 'after' ? 1 : 0)
    return [...siblings.slice(0, index), item, ...siblings.slice(index)]
  })
}

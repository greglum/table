---
'@tanstack/table-core': patch
---

`table.getTopRows()`, `table.getBottomRows()`, `row.getParentRows()` and `row.getIsAllParentsExpanded()` no longer throw when a filter removed the row's group. The missing group counts as no parent.

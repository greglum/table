---
'@tanstack/table-core': patch
---

Do not throw when a filter removes the group of a row. `table.getTopRows()`, `table.getBottomRows()`, `row.getParentRows()` and `row.getIsAllParentsExpanded()` now treat the missing group as no parent.

import type { Row } from '../../types/Row'
import type { TableFeatures } from '../../types/TableFeatures'
import type { RowData } from '../../types/type-utils'
import type { RowModel } from '../row-models/coreRowModelsFeature.types'

/**
 * Finds a row's parent in the pre-pagination rows.
 *
 * After a state change, `parentId` can name a group that is gone. Reading the
 * row models updates it, so read them first. A callback can run while the
 * sorted or expanded rows are being built. They can be `undefined` then, so
 * fall back to the grouped rows.
 */
export function findParentRow<
  TFeatures extends TableFeatures,
  TData extends RowData,
>(row: Row<TFeatures, TData>): Row<TFeatures, TData> | undefined {
  const { table } = row
  type MaybeRowModel = RowModel<TFeatures, TData> | undefined
  const rowModel =
    (table.getSortedRowModel() as MaybeRowModel) &&
    (table.getPrePaginatedRowModel() as MaybeRowModel)
  const { parentId } = row
  if (!parentId) return undefined
  return (
    rowModel?.rowsById[parentId] ??
    table.getGroupedRowModel().rowsById[parentId] ??
    table.getRow(parentId, true)
  )
}

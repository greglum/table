import { describe, expect, it } from 'vitest'
import {
  columnFilteringFeature,
  columnGroupingFeature,
  constructTable,
  createExpandedRowModel,
  createFilteredRowModel,
  createGroupedRowModel,
  filterFn_includesString,
  rowExpandingFeature,
  rowPinningFeature,
} from '../../../../src'
import { testFeatures } from '../../../fixtures/features'

const features = testFeatures({
  columnFilteringFeature,
  columnGroupingFeature,
  rowExpandingFeature,
  rowPinningFeature,
  filteredRowModel: createFilteredRowModel(),
  groupedRowModel: createGroupedRowModel(),
  expandedRowModel: createExpandedRowModel(),
  filterFns: { includesString: filterFn_includesString },
})

interface StatusRow {
  id: string
  status: string
}

// Groups both rows, then filters out `row-a` and its group
function makeTable() {
  const table = constructTable<typeof features, StatusRow>({
    features,
    data: [
      { id: 'row-a', status: 'open' },
      { id: 'row-b', status: 'closed' },
    ],
    columns: [
      { accessorKey: 'status', id: 'status', filterFn: 'includesString' },
    ],
    getRowId: (row) => row.id,
    initialState: {
      grouping: ['status'],
      expanded: { 'status:open': true },
    },
  })
  table.getRowModel()
  table.setColumnFilters([{ id: 'status', value: 'closed' }])
  table.getRowModel()
  return table
}

describe('a row whose group was filtered out', () => {
  it('stays in the pinned rows', () => {
    const table = makeTable()

    table.setRowPinning({ top: ['row-a'], bottom: [] })
    expect(table.getTopRows().map((row) => row.id)).toEqual(['row-a'])

    table.setRowPinning({ top: [], bottom: ['row-a'] })
    expect(table.getBottomRows().map((row) => row.id)).toEqual(['row-a'])
  })

  it('stays in the pinned rows when grouping is removed and the filter stays', () => {
    const table = makeTable()
    table.setRowPinning({ top: ['row-a'], bottom: [] })
    table.setGrouping([])

    expect(table.getTopRows().map((row) => row.id)).toEqual(['row-a'])
  })

  it('has no parent rows', () => {
    const row = makeTable().getCoreRowModel().rowsById['row-a']!

    expect(row.getParentRows()).toEqual([])
    expect(row.getIsAllParentsExpanded()).toBe(true)
  })

  it('still asks a replaced getRow for the parent', () => {
    const table = makeTable()
    const { 'row-a': row, 'row-b': other } = table.getCoreRowModel().rowsById
    table.getRow = () => other!

    expect(row!.getParentRow()).toBe(other)
    expect(row!.getIsAllParentsExpanded()).toBe(false)
  })
})

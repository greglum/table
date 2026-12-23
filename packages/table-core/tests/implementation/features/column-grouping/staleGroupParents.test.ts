import { describe, expect, it } from 'vitest'
import {
  columnFilteringFeature,
  columnGroupingFeature,
  constructTable,
  createExpandedRowModel,
  createFilteredRowModel,
  createGroupedRowModel,
  createSortedRowModel,
  filterFn_includesString,
  rowExpandingFeature,
  rowSelectionFeature,
  rowSortingFeature,
} from '../../../../src'
import { testFeatures } from '../../../fixtures/features'
import type { RowModel, Table } from '../../../../src'

const features = testFeatures({
  columnFilteringFeature,
  columnGroupingFeature,
  rowExpandingFeature,
  rowSelectionFeature,
  rowSortingFeature,
  filteredRowModel: createFilteredRowModel(),
  groupedRowModel: createGroupedRowModel(),
  sortedRowModel: createSortedRowModel(),
  expandedRowModel: createExpandedRowModel(),
  filterFns: { includesString: filterFn_includesString },
})

interface TaskRow {
  id: string
  status: string
  team: string
  subRows?: Array<TaskRow>
}

// The rows still hold the id of a `status` group when this returns, because no
// row model is read after the last state change.
function makeRegroupedTable(grouping: Array<string>) {
  const table = constructTable<typeof features, TaskRow>({
    features,
    data: [
      {
        id: 'row-a',
        status: 'open',
        team: 'red',
        subRows: [{ id: 'row-a-1', status: 'open', team: 'red' }],
      },
    ],
    columns: [
      { accessorKey: 'status', id: 'status', filterFn: 'includesString' },
      { accessorKey: 'team', id: 'team' },
    ],
    getRowId: (row) => row.id,
    getSubRows: (row) => row.subRows,
    enableSubRowSelection: () => true,
    initialState: {
      columnFilters: [{ id: 'status', value: 'open' }],
      grouping: ['status'],
      expanded: { 'row-a': true },
      rowSelection: { 'row-a': true },
    },
  })
  table.getRowModel()
  table.setColumnFilters([{ id: 'status', value: 'op' }])
  table.setGrouping(grouping)
  return table
}

describe('parent lookups before the row models are read again', () => {
  it('getParentRows follows the new grouping', () => {
    const parentIds = (grouping: Array<string>) =>
      makeRegroupedTable(grouping)
        .getCoreRowModel()
        .rowsById['row-a-1']!.getParentRows()
        .map((row) => row.id)

    expect(parentIds([])).toEqual(['row-a'])
    expect(parentIds(['team'])).toEqual(['team:red', 'row-a'])
  })

  it('getIsAllParentsExpanded ignores a group that is gone', () => {
    const row = makeRegroupedTable([]).getCoreRowModel().rowsById['row-a']!
    expect(row.getIsAllParentsExpanded()).toBe(true)
  })

  it('getIsAllRowsSelected ignores a group that is gone', () => {
    expect(makeRegroupedTable([]).getIsAllRowsSelected()).toBe(false)
  })
})

describe('parent lookups in a sort function', () => {
  it('getParentRows finds the group on the first build and after a new grouping', () => {
    const seen = new Set<string>()
    const sortedModels: Array<unknown> = []
    const table = constructTable<typeof features, TaskRow>({
      features,
      data: ['row-a', 'row-b'].map((id) => ({
        id,
        status: 'open',
        team: 'red',
        subRows: [{ id: `${id}-1`, status: 'open', team: 'red' }],
      })),
      columns: [
        { accessorKey: 'status', id: 'status', filterFn: 'includesString' },
        {
          accessorKey: 'team',
          id: 'team',
          sortFn: (rowA) => {
            sortedModels.push(rowA.table.getSortedRowModel())
            seen.add(rowA.getParentRows()[0]!.id)
            return 0
          },
        },
      ],
      getRowId: (row) => row.id,
      getSubRows: (row) => row.subRows,
      initialState: {
        columnFilters: [{ id: 'status', value: 'open' }],
        grouping: ['status'],
        sorting: [{ id: 'team', desc: false }],
      },
    })
    table.getRowModel()
    table.setGrouping(['team'])
    const { rowsById } = table.getRowModel()

    expect([...seen]).toEqual(['status:open', 'team:red'])
    // `findParentRow` relies on this: there are no sorted rows during the first sort
    expect(sortedModels[0]).toBeUndefined()
    expect(rowsById['row-a']!.getParentRow()).toBe(rowsById['team:red'])
  })
})

describe('parent lookups with a custom sorted row model', () => {
  // Returns its own copy of each group row
  const copyingFeatures = testFeatures({
    ...features,
    sortedRowModel: (table: Table<any, any>) => {
      let model: RowModel<any, any> | undefined
      return () => {
        if (model) return model
        const { rows, flatRows, rowsById } = table.getPreSortedRowModel()
        const copies = rows.map((row) =>
          Object.assign(Object.create(Object.getPrototypeOf(row)), row),
        )
        const copiesById = Object.fromEntries(copies.map((r) => [r.id, r]))
        model = {
          rows: copies,
          flatRows,
          rowsById: { ...rowsById, ...copiesById },
        }
        return model
      }
    },
  })

  it('getParentRow returns the group row that the table shows', () => {
    const table = constructTable<typeof copyingFeatures, TaskRow>({
      features: copyingFeatures,
      data: [{ id: 'row-a', status: 'open', team: 'red' }],
      columns: [{ accessorKey: 'status', id: 'status' }],
      getRowId: (row) => row.id,
      initialState: { grouping: ['status'] },
    })
    const { rows, rowsById } = table.getPrePaginatedRowModel()

    expect(rows[0]!.id).toBe('status:open')
    expect(rowsById['row-a']!.getParentRow()).toBe(rows[0])
  })
})

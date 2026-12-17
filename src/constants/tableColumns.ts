import { ExtendedKPIColumnKey, TableColumn } from '../types';

export const TABLE_COLUMNS: TableColumn[] = [
  { key: 'siteName', label: 'SCHOOL' },
  { key: 'ecoDis', label: 'Eco Dis', symbol: '%', type: 'percentage' },
  { key: 'breakfast', label: 'Breakfast', symbol: '%', type: 'percentage' },
  { key: 'lunch', label: 'Lunch', symbol: '%', type: 'percentage' },
  { key: 'snack', label: 'Snack', symbol: '%', type: 'percentage' },
  { key: 'supper', label: 'Supper', symbol: '%', type: 'percentage' },
  { key: 'revenue', label: 'Revenue', symbol: '$', type: 'currency' },
  { key: 'waste', label: 'Waste', symbol: '$', type: 'currency' },
  { key: 'meals', label: 'Meals', symbol: '#', type: 'number' },
  { key: 'meQs', label: 'MEQs', symbol: '#', type: 'number' },
];

export const EXTENDED_BENCHMARK_COLUMNS: Record<ExtendedKPIColumnKey, TableColumn> = {
  'inventoryTurnoverRate': { key: 'inventoryTurnoverRate', label: 'Turnover\n(Days)', symbol: '#', type: 'number' },
  physicalInventoryDiscrepancy: { key: 'physicalInventoryDiscrepancy', label: 'Inv. Discr.\n', symbol: '%', type: 'percentage' },
  'mplh': {
    key: 'mplh',
    label: 'MPLH',
    symbol: '#',
    type: 'number',
    allowDecimal: true,
    validation: {
      min: 0,
      max: 100,
      precision: 2,
    },
  },
  pna: {
    key: 'pna',
    label: 'PNA',
    symbol: '%',
    type: 'percentage',
  },
  enp: {
    key: 'enp',
    label: 'ENP',
    symbol: '%',
    type: 'percentage',
  },
  aLaCarte: {
    key: 'aLaCarte',
    label: 'A La Carte',
    symbol: '$',
    type: 'currency',
  },
  reimbursables: {
    key: 'reimbursables',
    label: 'Reimbursement',
    symbol: '$',
    type: 'currency',
  },
}; 


export const INVENTORY_TURNOVER_TABLE_HEADERS=['Item Description', 'Item Category', 'Turnover', 'Days on Shelf', 'Inv. Value ($)']

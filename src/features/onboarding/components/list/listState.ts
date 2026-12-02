// List filter/sort/page state lives in the page shell so it survives navigating into a record and back
// ("Back returns with filters and pagination retained", UI spec).
import { createContext, useContext, useState } from 'react';
import { DEFAULT_FILTERS, DEFAULT_SORT, type ListFilters, type Sort } from '../../domain/listView';

export interface ListState {
  filters: ListFilters;
  setFilters: (f: ListFilters) => void;
  sort: Sort;
  setSort: (s: Sort) => void;
  page: number;
  setPage: (p: number) => void;
  perPage: number;
  setPerPage: (n: number) => void;
  filtersOpen: boolean;
  setFiltersOpen: (open: boolean) => void;
}

export function useCreateListState(): ListState {
  const [filters, setFilters] = useState<ListFilters>(DEFAULT_FILTERS);
  const [sort, setSort] = useState<Sort>(DEFAULT_SORT);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [filtersOpen, setFiltersOpen] = useState(true);
  return { filters, setFilters, sort, setSort, page, setPage, perPage, setPerPage, filtersOpen, setFiltersOpen };
}

export const ListStateContext = createContext<ListState | null>(null);

export function useListState(): ListState {
  const c = useContext(ListStateContext);
  if (!c) throw new Error('useListState must be used inside the Onboarding page shell.');
  return c;
}

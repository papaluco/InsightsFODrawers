// Filters for the Onboarding list. Search spans two columns; the two dropdowns take the third and fourth.
import type { ListFilters } from '../../domain/listView';
import type { RecordStatus } from '../../domain/types';
import { getImplementers } from '../../services/catalog';
import { FilterCard } from '../ui/FilterCard';
import { filterFieldCls, filterLabelCls } from '../ui/styles';

const STATUSES: RecordStatus[] = ['Draft', 'Active', 'Completed', 'Closed', 'Cancelled'];

export function OnboardingFilters({
  filters,
  onChange,
  isOpen,
  onToggle,
  canReset,
  onReset,
}: {
  filters: ListFilters;
  onChange: (f: ListFilters) => void;
  isOpen: boolean;
  onToggle: () => void;
  canReset: boolean;
  onReset: () => void;
}) {
  return (
    <FilterCard isOpen={isOpen} onToggle={onToggle} canReset={canReset} onReset={onReset}>
      <div className="md:col-span-2">
        <label htmlFor="onb-search" className={filterLabelCls}>Search District</label>
        <input id="onb-search" type="text" className={filterFieldCls} placeholder="Find a district..." value={filters.search} onChange={(e) => onChange({ ...filters, search: e.target.value })} />
      </div>
      <div>
        <label htmlFor="onb-status" className={filterLabelCls}>Status</label>
        <select id="onb-status" className={`${filterFieldCls} bg-white cursor-pointer`} value={filters.status} onChange={(e) => onChange({ ...filters, status: e.target.value as RecordStatus | 'All' })}>
          <option value="All">All Statuses</option>
          {STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="onb-implementer" className={filterLabelCls}>Lead Implementer</label>
        <select id="onb-implementer" className={`${filterFieldCls} bg-white cursor-pointer`} value={filters.implementerId} onChange={(e) => onChange({ ...filters, implementerId: e.target.value })}>
          <option value="All">All Implementers</option>
          {getImplementers().map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
        </select>
      </div>
    </FilterCard>
  );
}

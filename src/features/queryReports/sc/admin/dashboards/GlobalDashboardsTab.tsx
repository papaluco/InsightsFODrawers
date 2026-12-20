// SC Admin → Global dashboards (brief D1-D4). One tab, three screens chosen by the address: the list, a dashboard (?d=id), and the layout
// editor (?d=id&edit=1, or ?edit=new). Customer Support and Platform admin only (the database checks it for every call).

import { useSearchParams } from 'react-router-dom';
import { DashboardEditor } from './DashboardEditor';
import { DashboardList } from './DashboardList';
import { DashboardView } from './DashboardView';

export function GlobalDashboardsTab() {
  const [params, setParams] = useSearchParams();
  const id = params.get('d');
  const edit = params.get('edit');
  const go = (next: Record<string, string>) => setParams(next);

  if (edit === 'new') return <DashboardEditor id={null} onDone={(newId) => go({ d: newId })} onCancel={() => go({})} />;
  if (id && edit === '1') return <DashboardEditor key={id} id={id} onDone={(savedId) => go({ d: savedId })} onCancel={() => go({ d: id })} />;
  if (id) return <DashboardView key={id} id={id} onBack={() => go({})} onEdit={() => go({ d: id, edit: '1' })} />;
  return <DashboardList onOpen={(d) => go({ d })} onEdit={(d) => go({ d, edit: '1' })} onNew={() => go({ edit: 'new' })} />;
}

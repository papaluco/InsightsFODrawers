import type { IKpiExportAdapter } from './IKpiExportAdapter';

class AdapterRegistry {
  private readonly map = new Map<string, IKpiExportAdapter>();

  register(kpiType: string, adapter: IKpiExportAdapter): void {
    this.map.set(kpiType, adapter);
  }

  get(kpiType: string): IKpiExportAdapter | undefined {
    return this.map.get(kpiType);
  }
}

export const KpiExportAdapterRegistry = new AdapterRegistry();

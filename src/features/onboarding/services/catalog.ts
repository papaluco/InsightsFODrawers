// Small data service for reference data. UI components call these; they do not import mock data directly.
import { MOCK_DISTRICTS, MOCK_IMPLEMENTERS, MOCK_MODULES } from '../data/mockCatalog';
import type { District, Implementer, ModuleId, ModuleInfo } from '../domain/types';

export const getDistricts = (): District[] => MOCK_DISTRICTS;
export const getDistrict = (id: string): District | undefined => MOCK_DISTRICTS.find((d) => d.id === id);
export const getImplementers = (): Implementer[] => MOCK_IMPLEMENTERS;
export const getModules = (): ModuleInfo[] => MOCK_MODULES;
export const moduleName = (id: ModuleId): string => MOCK_MODULES.find((m) => m.id === id)?.name ?? id;
export const moduleNames = (ids: ModuleId[]): string[] => ids.map(moduleName);

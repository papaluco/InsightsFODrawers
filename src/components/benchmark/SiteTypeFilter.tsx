import React from 'react';
import { Filter } from 'lucide-react';
import { useStore } from '../../store/useStore';
import { storage } from '../../lib/storage';
import { APP_NAMES } from '../../constants';


interface SiteTypeFilterProps {
  selectedSiteType: number;
  onSiteTypeChange: (siteType: number) => void;
  onPageSizeChange: (size: string) => void;
  isDisable?: boolean;
}

interface SiteTypeOption {
  value: number;
  label: string;
}

export const SiteTypeFilter: React.FC<SiteTypeFilterProps> = ({
  selectedSiteType,
  onSiteTypeChange,
  onPageSizeChange,
  isDisable
}) => {
  const { siteTypes, authorizedSites, sites } = useStore();
  const isSchoolCafe = storage.get('isSchoolCafe') === APP_NAMES.SCHOOL_CAFE;

  const siteTypeOptions = React.useMemo((): SiteTypeOption[] => {
    const siteTypeMap = new Map<number, string>();

    if (isSchoolCafe) {
      // SC: Use only authorizedSites, never use SiteType API
      if (authorizedSites?.sites && authorizedSites.sites.length > 0) {
        authorizedSites.sites.forEach(site => {
          if (site.siteTypeId && site.siteTypeDescription) {
            siteTypeMap.set(site.siteTypeId, site.siteTypeDescription);
          }
        });
      }
    } else {
      // PE: Extract site types from sites list with names from SiteType API
      if (sites?.siteList && sites.siteList.length > 0) {
        sites.siteList.forEach(site => {
          if (site.siteTypeId) {
            const siteType = siteTypes.find(st => st.siteTypeId === site.siteTypeId);
            if (siteType) {
              siteTypeMap.set(site.siteTypeId, siteType.siteTypeName);
            }
          }
        });
      }
    }

    const options: SiteTypeOption[] = [{ value: 0, label: 'All' }];
    siteTypeMap.forEach((name, id) => {
      options.push({ value: id, label: name });
    });

    return options;
  }, [isSchoolCafe, authorizedSites?.sites, sites?.siteList, siteTypes]);

  const handleSiteTypeChange = (value: number) => {
    onSiteTypeChange(value);
    onPageSizeChange('all');
  }

  return (
    <div className="flex items-center space-x-2">
      <Filter className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
      <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Site Type:</span>
      <select
        value={selectedSiteType}
        onChange={(e) => handleSiteTypeChange(Number(e.target.value))}
        disabled={isDisable}
        className={`border border-gray-300 dark:border-gray-600 rounded px-3 py-1 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-colors min-w-[140px] ${isDisable ? 'bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400 opacity-50' : 'cursor-pointer'}`}
      >
        {
          siteTypeOptions?.map((type) => (
            <option key={type.value} value={type.value}>
              {type.label}
            </option>
          ))
        }
      </select>
    </div>
  );
};
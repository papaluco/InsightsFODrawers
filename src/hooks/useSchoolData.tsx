import { useState, useCallback, useEffect } from 'react';
import { BenchmarkItem, BenchmarkSaveResponse } from '../types';

import { useStore } from '../store/useStore';
import { benchmarKUpdatesConstants, fieldNameMap, benchmarkFieldMap, ALL_KPI_CONFIG, withWasteUnit } from '../constants';
import { buildBenchmarkHistorySavePayload, getAcademicYearName, updateBenchmarkResponse, removeBenchmarkResponse } from '../utility/utility';
import { storage } from '../lib/storage';
import { getBenchmarkAutoFillData, saveBenchMarks, saveBenchMarksHistory } from '../lib/api';
import { clampNumericValue } from '../utility';

export const useSchoolData = () => {
  const { academicYears, benchmarks, benchmarkOriginalData,
    setBenchmarkOriginalData, setBenchmarks, selectedYear, kpis,
    sites, setIsLoadingAcademicYears, authorizedSites } = useStore();

  const [filteredData, setFilteredData] = useState<BenchmarkItem[]>([]);
  const [selectedSiteType, setSelectedSiteType] = useState<number>(0);
  const [hasChanges, setHasChanges] = useState(false);
  const [hasChangesUpdated, setHasChangesUpdated] = useState(false);
  const [showSaveConfirmation, setShowSaveConfirmation] = useState(false);
  const [toast, setToast] = useState<{
    title?: React.ReactNode;
    message: React.ReactNode;
    variant?: 'success' | 'error';
  } | null>(null);
  const [showSuccessMessage, setShowSuccessMessage] = useState(false);

  const [showHistoryDrawer, setShowHistoryDrawer] = useState(false);
  const [showBulkUpdateModal, setShowBulkUpdateModal] = useState(false);
  const [benchmarkSaveResponse, setBenchmarkSaveResponse] = useState<BenchmarkSaveResponse[]>([]);
  const [previousYearActualData, setPreviousYearActualData] = useState<BenchmarkItem[]>([]);
  const [showAutofillConfirmation, setShowAutofillConfirmation] = useState(false);
  const [pendingAutofillType, setPendingAutofillType] = useState<'previous' | 'current' | null>(null);
  const [autofillYear, setAutofillYear] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);
  const [historyEntryVal, setHistoryEntryVal] = useState<string>(benchmarKUpdatesConstants.Insert_AND_Update);
  const getPreviousYearData = (sites: BenchmarkItem[]) => {

    const specialMappings: Record<string, string> = {
      MEQs: "meQs"   // priorYearMEQs → meQs
    };

    const priorYearList = sites.map(item => {
      const priorFields: any = {
        siteId: item.siteId,
        siteTypeId: item.siteTypeId,
        siteName: item.siteName
      };

      Object.keys(item).forEach(key => {
        if (key.startsWith("priorYear")) {
          const newKey = key.replace("priorYear", ""); // remove prefix
          let formattedKey = specialMappings[newKey];

          if (!formattedKey) {
            // For all-caps acronyms (PNA, MPLH, ENP), convert to lowercase
            // For camelCase (EcoDis, InventoryTurnoverRate), lowercase first char only
            if (newKey === newKey.toUpperCase() && newKey.length > 1) {
              formattedKey = newKey.toLowerCase();
            } else {
              formattedKey = newKey.charAt(0).toLowerCase() + newKey.slice(1);
            }
          }

          priorFields[formattedKey] = (item as any)[key];
        }
      });
      return priorFields as BenchmarkItem;
    });

    setPreviousYearActualData(priorYearList);
    return priorYearList;
  };

  useEffect(() => {
    // When benchmarks become available, initialize originalData and filteredData
    if (!benchmarks?.benchmarkSelectList) return;
    const filtered =
      selectedSiteType == 0
        ? benchmarks.benchmarkSelectList
        : benchmarks.benchmarkSelectList.filter(s => s.siteTypeId == selectedSiteType);
    // Only initialize previous-year cache if we don't already have it.
    // This prevents user edits to current-year fields from erasing the cached previous-year values.
    if (!previousYearActualData || previousYearActualData.length === 0) {
      getPreviousYearData(benchmarks.benchmarkSelectList);
    }
    setFilteredData(filtered);
    //setHasChanges(false);
  }, [benchmarks?.benchmarkSelectList, selectedSiteType, previousYearActualData]);

  useEffect(() => {
    // When benchmarks become available, initialize originalData and filteredData
    if (!benchmarks?.benchmarkSelectList) return;
    getPreviousYearData(benchmarks.benchmarkSelectList);
  }, [selectedYear, benchmarks?.benchmarkSelectList]);

  const applyFilter = useCallback((data: BenchmarkItem[], siteType: number) => {
    if (siteType == 0) {
      return data;
    }
    return data.filter(school => school.siteTypeId == siteType);
  }, []);

  const updateFilteredData = useCallback((data: BenchmarkItem[]) => {
    const filtered = applyFilter(data, selectedSiteType);
    setFilteredData(filtered);
    //setBenchmarks(filtered.length > 0 ? { ...benchmarks, benchmarkSelectList: filtered } as any : benchmarks);
    //setPreviousYearActualData(previousYearActualData);
  }, [selectedSiteType, applyFilter]);

  const updatePendingSaves = useCallback((sitesData: BenchmarkItem[]) => {
    if (!sitesData || !sitesData.length) return;

    setBenchmarkSaveResponse(prev => {
      let updated = prev;

      sitesData.forEach((site) => {
        // respect selectedSiteType filter
        if (selectedSiteType && Number(selectedSiteType) !== 0 && Number((site as any).siteTypeId) !== Number(selectedSiteType)) {
          return;
        }

        const siteId = Number((site as any).siteId);

        Object.keys(fieldNameMap).forEach((fieldKey) => {
          const rawVal = (site as any)[fieldKey];
          if (rawVal === undefined || rawVal === null || rawVal === '') return;

          const numericVal = Number(rawVal);
          if (Number.isNaN(numericVal)) return;

          // Prefer runtime KPI object, otherwise derive benchmarkId from static map
          const kpiName = fieldNameMap[fieldKey];
          const kpiObj = kpis?.find((k: any) => k.name === kpiName);
          const benchmarkId = kpiObj?.benchmarkId ?? Number(Object.entries(benchmarkFieldMap).find(([, key]) => key === fieldKey)?.[0] ?? 0);
          if (!benchmarkId) return;

          // Compare with original value and only keep edits
          const originalSite = benchmarkOriginalData?.benchmarkSelectList?.find((s: any) => Number(s.siteId) === Number(siteId));
          const originalValue = originalSite ? (originalSite as any)[fieldKey] : undefined;
          const origNumeric = originalValue !== undefined && originalValue !== null && originalValue !== '' ? Number(originalValue) : undefined;

          if (origNumeric === undefined || numericVal !== origNumeric) {
            updated = updateBenchmarkResponse(
              updated,
              siteId,
              { benchmarkId } as any,
              numericVal,
              Number(storage.get('userId')),
              selectedYear || 0
            );
          } else {
            updated = removeBenchmarkResponse(updated, siteId, benchmarkId);
          }
        });
      });

      return updated;
    });
  }, [selectedSiteType, fieldNameMap, benchmarkFieldMap, kpis, benchmarkOriginalData, selectedYear]);

  // Pure helper: compute whether any pending save would be created for the provided sites
  const computePendingCountForSites = useCallback((sitesData: BenchmarkItem[] | undefined | null) => {
    if (!sitesData || !sitesData.length) return 0;
    const seen = new Set<string>();
    let count = 0;

    for (const site of sitesData) {
      const siteId = Number((site as any).siteId);
      for (const fieldKey of Object.keys(fieldNameMap)) {
        const rawVal = (site as any)[fieldKey];
        if (rawVal === undefined || rawVal === null || rawVal === '') continue;
        const numericVal = Number(rawVal);
        if (Number.isNaN(numericVal)) continue;

        const kpiName = fieldNameMap[fieldKey];
        const kpiObj = kpis?.find((k: any) => k.name === kpiName);
        const benchmarkId = kpiObj?.benchmarkId ?? Number(Object.entries(benchmarkFieldMap).find(([, key]) => key === fieldKey)?.[0] ?? 0);
        if (!benchmarkId) continue;

        const originalSite = benchmarkOriginalData?.benchmarkSelectList?.find((s: any) => Number(s.siteId) === Number(siteId));
        const originalValue = originalSite ? (originalSite as any)[fieldKey] : undefined;
        const origNumeric = originalValue !== undefined && originalValue !== null && originalValue !== '' ? Number(originalValue) : undefined;

        if (origNumeric === undefined || numericVal !== origNumeric) {
          const key = `${siteId}:${benchmarkId}`;
          if (!seen.has(key)) {
            seen.add(key);
            count += 1;
          }
        }
      }
    }

    return count;
  }, [fieldNameMap, benchmarkFieldMap, kpis, benchmarkOriginalData]);

  // Helper: safely flatten pending saves into a single list (avoid direct [0] indexing)
  const getPendingSaveList = () => {
    try {
      if (!benchmarkSaveResponse || !benchmarkSaveResponse.length) return [] as any[];
      const container = benchmarkSaveResponse[0];
      return Array.isArray(container?.benchmarkSaveList) ? container.benchmarkSaveList : [];
    } catch (err) {
      console.error('getPendingSaveList error', err);
      return [] as any[];
    }
  };

  const checkForChanges = useCallback((newData: BenchmarkItem[]) => {
    // Baseline: prefer the saved original snapshot; otherwise use the current canonical list
    const baseline = benchmarkOriginalData?.benchmarkSelectList ?? benchmarks?.benchmarkSelectList ?? [];

    const newForType = applyFilter(newData || [], selectedSiteType);
    const baselineForType = applyFilter(baseline || [], selectedSiteType);

    // Compute pending count for the visible rows synchronously
    const pendingCount = computePendingCountForSites(newForType);
    if (pendingCount > 0) {
      setHasChanges(true);
      return;
    }

    // Build a comparable snapshot focusing only on KPI fields and numeric values.
    const kpiFields = Object.keys(fieldNameMap);

    const buildSnapshot = (arr: BenchmarkItem[]) => {
      return (arr || [])
        .map(item => {
          const values: Record<string, number | null> = {};
          kpiFields.forEach((f) => {
            const raw = (item as any)[f];
            if (raw === undefined || raw === null || raw === '') {
              values[f] = null;
            } else {
              const num = Number(raw);
              values[f] = Number.isNaN(num) ? null : num;
            }
          });
          return {
            siteId: Number((item as any).siteId),
            siteTypeId: Number((item as any).siteTypeId) || 0,
            values
          };
        })
        .sort((a, b) => a.siteId - b.siteId);
    };

    const snapshotNew = buildSnapshot(newForType || []);
    const snapshotBaseline = buildSnapshot(baselineForType || []);

    const hasChanged = JSON.stringify(snapshotNew) !== JSON.stringify(snapshotBaseline);

    setHasChanges(hasChanged);
  }, [benchmarkOriginalData, benchmarks, benchmarkSaveResponse, selectedSiteType]);

  const updateSchoolData = useCallback((id: string | number, field: keyof BenchmarkItem, value: string) => {
    // use the current benchmarks value (avoid functional updater if setBenchmarks is typed to accept a value)
    if (!filteredData) return;
    // If value is empty (null/undefined/blank) do not update state
    const list = filteredData || [];
    const newList = list.map((school: BenchmarkItem) => {
      // cast to any for properties missing from the declared BenchmarkItem type (id, totalCount)
      const schoolId = (school as any).siteId ?? (school as any).siteId;
      if (schoolId === id) {
        const kpiName = fieldNameMap[field as string];
        const kpiObj = kpis?.find((k: any) => k.name === kpiName);

        const benchmarkId = kpiObj?.benchmarkId ??
          Number(Object.entries(benchmarkFieldMap).find(([, key]) => key === (field as string))?.[0] ?? 0);

        // find original value for this site/field and only add to save payload if changed
        const originalSite = benchmarkOriginalData?.benchmarkSelectList?.find((s: any) => Number(s.siteId) === Number(schoolId));
        const originalValue = originalSite ? (originalSite as any)[field as string] : undefined;
        const newNumeric = Number(value);
        const origNumeric = originalValue !== undefined && originalValue !== null && originalValue !== '' ? Number(originalValue) : undefined;

        if (benchmarkId && !Number.isNaN(newNumeric)) {
          if (origNumeric === undefined || newNumeric !== origNumeric) {
            // changed — add/update save payload
            setBenchmarkSaveResponse((prev) =>
              updateBenchmarkResponse(
                prev,
                schoolId,
                { benchmarkId } as any,
                newNumeric,
                Number(storage.get("userId")),
                selectedYear || 0
              )
            );
          } else {
            // reverted to original — remove any pending entry
            setBenchmarkSaveResponse((prev) => removeBenchmarkResponse(prev, schoolId, benchmarkId));
          }
        }
        return {
          ...school,
          [field]: value,
          // ensure these attributes are present/updated (use casts to avoid type errors)
          totalCount: (school as any).totalCount ?? '0',
          isLoading: false,
        } as BenchmarkItem;
      }
      return school;
    });

    // keep derived state in sync with the updated list
    checkForChanges(newList);
    updateFilteredData(newList);

    // Merge the updated items into the canonical benchmarks list so we don't replace
    // the entire list with only the filtered subset (which would overwrite other site types).
    const mergedFullList = (benchmarks?.benchmarkSelectList || []).map(orig => {
      const updated = newList.find(n => Number((n as any).siteId) === Number((orig as any).siteId));
      return updated ? { ...orig, ...updated } as BenchmarkItem : orig;
    });

    setBenchmarks({ ...benchmarks, benchmarkSelectList: mergedFullList } as any);
  }, [filteredData, kpis, selectedYear, benchmarks, checkForChanges, updateFilteredData, setBenchmarks]);

  const requestSave = useCallback(() => {
    setShowSaveConfirmation(true);
  }, []);

  /* const fetchBenchMarkHistory = useCallback(async (selectedYear: number) => {
    try {
      setIsHistoryLoading(true);
      const response = await getBenchMarkHistory(Number(storage.get('regionId')), selectedYear || 0,
        1, 50,
        "");

      const transformedResponse = transformHistoryResponse(response);

      setHistoryEntry(transformedResponse);
      setIsHistoryLoading(false);
      // Fetch history data here if needed
    } catch (error) {
      console.error('Error fetching benchmark history:', error);
    }
  }, []); */

  const confirmSave = useCallback(async () => {
    // Here you would typically make an API call to save the data
    try {
      const savedBenchmarkList = getPendingSaveList();
      setIsSaving(true);  
      const response = await saveBenchMarks(selectedYear || 0, Number(storage.get("userId")), savedBenchmarkList || [], Number(storage.get("regionId")));
      if (response?.StatusCode === 200) {
        setHasChangesUpdated(true);

        // Only build and send history payload if we have the original data
        if (benchmarkOriginalData && savedBenchmarkList.length) {
          const historySavePayload = {
            academicYearId: selectedYear || 0,
            userId: Number(storage.get('userId')),
            benchmarkSaveList: savedBenchmarkList
          } as any;

          const historyPayload = buildBenchmarkHistorySavePayload(
            historySavePayload,
            benchmarkOriginalData,
            historyEntryVal,
            Number(storage.get('regionId')),
            getAcademicYearName(academicYears, selectedYear || 0),
            kpis
          );

          await saveBenchMarksHistory(historyPayload);
          setBenchmarkOriginalData(JSON.parse(JSON.stringify(benchmarks)));
          setHistoryEntryVal(benchmarKUpdatesConstants.Insert_AND_Update);
        } else {
          console.warn('Skipping history save: original benchmark data is not available or no saved items.');
        }

        // Clear pending save payload and mark UI state
        setBenchmarkSaveResponse([]);
        setShowSaveConfirmation(false);
        setShowSuccessMessage(true);
        setHasChanges(false);

        setTimeout(() => {
          setToast({
            title: "Changes Saved Successfully",
            message: <>Your benchmark configurations have been updated.</>,
            variant: 'success',
          });
          setShowSuccessMessage(true);
          setTimeout(() => {
            setShowSuccessMessage(false);
          }, 3000);
        }, 0);
      } else {
        setShowSaveConfirmation(false);
        setToast({
          title: "Save Failed",
          message: <>{response?.Description ?? "Your benchmark configurations could not be saved. Please try again."}</>,
          variant: 'error',
        });
        setShowSuccessMessage(true);
        setTimeout(() => {
          setShowSuccessMessage(false);
        }, 3000);
      }

    } catch (error) {
      console.error(error);
      setShowSaveConfirmation(false);
      setToast({
        title: "Save Failed",
        message: <>Your benchmark configurations could not be saved. Please try again.</>,
        variant: 'error',
      });
      setShowSuccessMessage(true);
      setTimeout(() => {
        setShowSuccessMessage(false);
      }, 3000);
    }finally {
      setIsSaving(false);
    }
  }, [benchmarks?.benchmarkSelectList, benchmarkSaveResponse, benchmarkOriginalData, academicYears, kpis, selectedYear]);

  const cancelSave = useCallback(() => {
    const baseline = benchmarkOriginalData
      ? JSON.parse(JSON.stringify(benchmarkOriginalData))
      : null;

    setShowSaveConfirmation(false);
    setShowSuccessMessage(false);
    setHasChanges(false);
    setBenchmarkSaveResponse([]);

    if (!baseline?.benchmarkSelectList?.length) {
      setBenchmarks(benchmarkOriginalData);
      return;
    }

    setBenchmarks(baseline);
    updateFilteredData(baseline.benchmarkSelectList);
  }, [benchmarkOriginalData, setBenchmarks, updateFilteredData]);


  const cancelWithoutSave = useCallback(() => {
    setShowSaveConfirmation(false);
  }, []);

  const copyActualValues = useCallback(async () => {
    if (!pendingAutofillType) return;

    setIsLoadingAcademicYears(true);
    setShowAutofillConfirmation(false);
    const permissionBasedSiteIdList = authorizedSites?.sites?.map(s => s.siteId) || [];
    const currentYearActualData = pendingAutofillType === "current" ? await getBenchmarkAutoFillData(
      Number(storage.get('regionId')),
      Number(storage.get('userId')),
      Number(selectedYear),
      1,
      sites?.siteList?.length || 100,
      permissionBasedSiteIdList,
    ) : null;
    
    let actualData: BenchmarkItem[] | undefined | null;
    if (pendingAutofillType === 'previous') {
      // Use cached previous year data if available, otherwise derive it from the benchmarks list
      if (previousYearActualData && previousYearActualData.length > 0) {
        actualData = previousYearActualData;
      } else if (benchmarks?.benchmarkSelectList && benchmarks.benchmarkSelectList.length > 0) {
        // derive and also cache it for future calls
        actualData = getPreviousYearData(benchmarks.benchmarkSelectList as BenchmarkItem[]);
      } else {
        actualData = null;
      }
      setIsLoadingAcademicYears(false);
    } else {
      actualData = currentYearActualData?.autofillSiteBenchmarkList ?? null;
      setIsLoadingAcademicYears(false);
    }

    if (actualData && actualData.length) {
      // Only apply autofill values to sites matching the current selectedSiteType (or all if 0)
      const actualFiltered = (actualData || []).filter(s =>
        !selectedSiteType || Number(selectedSiteType) === 0 ? true : Number((s as any).siteTypeId) === Number(selectedSiteType)
      );

      // Build a new canonical benchmarks list by applying only the filtered actuals to the original list
      const updatedFullList = (benchmarks?.benchmarkSelectList || []).map(orig => {
        const match = actualFiltered.find(n => Number((n as any).siteId) === Number((orig as any).siteId));
        return match ? { ...orig, ...match } as BenchmarkItem : orig;
      });

      // Update the canonical benchmarks and derived filtered state
      setBenchmarks({ ...benchmarks, benchmarkSelectList: updatedFullList } as any);

      // Let the derived filter and change-check run against the canonical updated list
      checkForChanges(updatedFullList as BenchmarkItem[]);
      updateFilteredData(updatedFullList as BenchmarkItem[]);

      // prepare the filtered subset to pass to the pending-save updater (respects selectedSiteType)
      const filteredForSaves = applyFilter(updatedFullList as BenchmarkItem[], selectedSiteType);

      // Batch-update the pending save payload once to avoid multiple state updates and stale closures.
      // use reusable helper which respects selectedSiteType
      updatePendingSaves(filteredForSaves);
      const currentIndex = academicYears.findIndex(
        (year) => year.academicYearId === selectedYear
      );
      // Build a proper history entry label; ensure selectedYear is a number and handle missing year gracefully
      const desc = pendingAutofillType === 'previous'
        ? (academicYears[currentIndex + 1]?.academicYearDescription ?? '')
        : (getAcademicYearName(academicYears, selectedYear || 0));
      setHistoryEntryVal("Auto fill " + desc + " Averages");
      setTimeout(() => {
        setToast({
          message: (
            <>
              Your benchmark configurations have been updated with the average values from{" "}
              <strong>{desc}</strong>.
              <br />
              Please save your changes by clicking the Save Changes button.
            </>
          ),
          variant: 'success',
        });
        setShowSuccessMessage(true);
        setTimeout(() => {
          setShowSuccessMessage(false);
        }, 3000);
      }, 500);
    }

    setPendingAutofillType(null);
  }, [checkForChanges, updateFilteredData, previousYearActualData, benchmarks, sites, selectedYear, kpis, pendingAutofillType, authorizedSites]);

  const requestCopyActualValues = useCallback((sourceType: 'previous' | 'current') => {
    let sourceYear: string;
    const currentIndex = academicYears.findIndex(
      (year) => year.academicYearId === selectedYear
    );
    if (sourceType === 'current') {
      sourceYear = selectedYear ? getAcademicYearName(academicYears, selectedYear) : '';
    } else {
      // const currentIndex = ACADEMIC_YEARS.indexOf(currentAcademicYear);
      //sourceYear = currentIndex < ACADEMIC_YEARS.length - 1 ? ACADEMIC_YEARS[currentIndex + 1] : currentAcademicYear;
      sourceYear = selectedYear ? academicYears[currentIndex + 1]?.academicYearDescription : '';
    }

    setPendingAutofillType(sourceType);
    setAutofillYear(sourceYear);
    setShowAutofillConfirmation(true);
    setShowSuccessMessage(false)
  }, [selectedYear]);

  const cancelCopyActualValues = useCallback(() => {
    setShowAutofillConfirmation(false);
    setShowSuccessMessage(false);
    setPendingAutofillType(null);
  }, []);

  const resetToOriginal = useCallback(() => {

    const baseline = benchmarkOriginalData?.benchmarkSelectList || [];
    if (!baseline || !baseline.length) {
      console.warn('resetToOriginal: no baseline data available to reset to.');
      return;
    }
    if (hasChanges) {
      setTimeout(() => {
        setToast({
          message: <>Your benchmark configurations changes are reverted to original state.</>,
          variant: 'success',
        });
        setShowSuccessMessage(true);

        setTimeout(() => {
          setShowSuccessMessage(false);
        }, 3000);
      }, 500);
    }
    updateFilteredData(baseline);
    setHasChanges(false);
  }, [updateFilteredData, benchmarkOriginalData, hasChanges, academicYears, selectedYear]);

  const changeSiteTypeFilter = useCallback((siteType: number) => {
    setSelectedSiteType(siteType);
    // Use the canonical benchmarks list as the source when applying a site-type filter
    // so we don't repeatedly filter an already-filtered dataset (which can lead to stale results).
    const base = benchmarks?.benchmarkSelectList || [];
    const filtered = applyFilter(base, siteType);

    setFilteredData(filtered);
  }, [benchmarks?.benchmarkSelectList, applyFilter]);

  const toggleHistoryDrawer = useCallback(() => {
    setShowHistoryDrawer(prev => !prev);
  }, []);

  const closeHistoryDrawer = useCallback(() => {
    setShowHistoryDrawer(false);
  }, []);

  const openBulkUpdateModal = useCallback(() => {
    setShowBulkUpdateModal(true);
  }, []);

  const closeBulkUpdateModal = useCallback(() => {
    setShowBulkUpdateModal(false);
  }, []);

  const applyBulkUpdate = useCallback((updates: Record<string, string>) => {
    // Compute new data from current filteredData (avoid nested state updaters)
    const isWastePercent = useStore.getState().wasteDisplayUnit === 'percent';
    const newData = filteredData.map(school => {
      const updatedSchool = { ...school };

      // Apply updates for each KPI
      Object.entries(updates).forEach(([key, value]) => {
        if (value && value !== '') {
          const currentValue = parseFloat(String(school[key as keyof BenchmarkItem])) || 0;
          const changeValue = ALL_KPI_CONFIG[key]?.allowDecimal
            ? parseFloat(String(value))
            : parseInt(String(value), 10);

          if (Number.isNaN(changeValue)) return;

          const isPercentage = withWasteUnit(key, ALL_KPI_CONFIG[key], isWastePercent).type === "percentage";
          const updatedRawValue = currentValue + changeValue;
          const boundedValue = isPercentage
            ? Math.min(100, updatedRawValue)
            : updatedRawValue;

          const validation = ALL_KPI_CONFIG[key]?.validation;
          const newValue = clampNumericValue(
            Math.max(0, boundedValue),
            validation
          );
          (updatedSchool as any)[key as keyof BenchmarkItem] = newValue.toString();
        }
      });

      return updatedSchool;
    });

    // Build a new canonical benchmarks list by applying the updates to the original list
    const updatedFullList = (benchmarks?.benchmarkSelectList || []).map(orig => {
      const match = newData.find(n => Number((n as any).siteId) === Number((orig as any).siteId));
      return match ? { ...orig, ...match } as BenchmarkItem : orig;
    });

    // Update the canonical benchmarks and derived filtered state
    setBenchmarks({ ...benchmarks, benchmarkSelectList: updatedFullList } as any);

    // Let the derived filter and change-check run against the canonical updated list
    checkForChanges(updatedFullList as BenchmarkItem[]);
    updateFilteredData(updatedFullList as BenchmarkItem[]);

    // prepare the filtered subset to pass to the pending-save updater (respects selectedSiteType)
    const filteredForSaves = applyFilter(updatedFullList as BenchmarkItem[], selectedSiteType);

    // use reusable helper which respects selectedSiteType and only keeps deltas
    updatePendingSaves(filteredForSaves);
    setHistoryEntryVal(benchmarKUpdatesConstants.Bulk_Update);
    setTimeout(() => {
      setShowSuccessMessage(true);
      setToast({
        message: (
          <>
            Your benchmark configurations have been updated.
            <br />
            Please save your changes by clicking the Save Changes button.
          </>
        ),
        variant: 'success',
      });

      setTimeout(() => {
        setShowSuccessMessage(false);
      }, 3000);
    }, 500);
  }, [filteredData, checkForChanges, updateFilteredData, previousYearActualData, benchmarks, sites, selectedYear, kpis, updatePendingSaves]);
  return {
    hasChangesUpdated,
    setHasChangesUpdated,
    schoolData: filteredData,
    previousYearActualData,
    selectedSiteType,
    changeSiteTypeFilter,
    updateSchoolData,
    copyActualValues,
    resetToOriginal,
    requestSave,
    confirmSave,
    cancelSave,
    cancelWithoutSave,
    hasChanges,
    showSaveConfirmation,
    showSuccessMessage,
    showHistoryDrawer,
    toggleHistoryDrawer,
    closeHistoryDrawer,
    showBulkUpdateModal,
    openBulkUpdateModal,
    closeBulkUpdateModal,
    applyBulkUpdate,
    requestCopyActualValues,
    cancelCopyActualValues,
    showAutofillConfirmation,
    autofillYear,
    toast,
    isSaving
  };
};

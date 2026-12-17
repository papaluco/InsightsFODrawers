import { useState, useEffect } from 'react';

import { fetchSiteTypes, getBenchmarkAcademicYears, getKPIs } from '../lib/api';
import { storage } from '../lib/storage';
import { useStore } from '../store/useStore';
import { APP_NAMES } from '../constants';


export const useApiData = () => {

  const { academicYears, setAcademicYears, siteTypes, setSiteTypes,
    isLoadingSiteTypes, setIsLoadingSiteTypes, sites, setBenchmarks,
    setBenchmarkOriginalData, setSelectedYear, isLoadingAcademicYears,
     setIsLoadingAcademicYears, authorizedSites } = useStore();


  const [academicYearsError, setAcademicYearsError] = useState<string | null>(null);
  const [siteTypesError, setSiteTypesError] = useState<string | null>(null);
  const userId = Number(storage.get('userId'));
  const regionId = Number(storage.get('regionId'));

  const getKPIsBenchMarks = async (selectedAcademicYearId: number) => {
    try {
      setIsLoadingSiteTypes(true);
      setSiteTypesError(null);
      const permissionBasedSiteIdList = authorizedSites?.sites?.map(s => s.siteId) || [];
      const response = await getKPIs(regionId, userId, selectedAcademicYearId ?? 1, 1, sites?.siteList?.length || 100, 0, permissionBasedSiteIdList);
      if (response) {
        const data = response;
        // deep-clone the response to ensure we pass a new reference into the store,
        // which helps trigger React updates if the store consumer relies on reference checks
        setBenchmarks(JSON.parse(JSON.stringify(data)));
        setBenchmarkOriginalData(JSON.parse(JSON.stringify(data)));
        setIsLoadingAcademicYears(false);

      } else {
        throw new Error('Failed to fetch KPIs');
      }

    } catch (error) {
      setIsLoadingAcademicYears(false);
      setSiteTypesError('Failed to load KPIS types');
      console.error('Error loading KPIS types:', error);
    } finally {
      setIsLoadingSiteTypes(false);
      setIsLoadingAcademicYears(false);
    }
  };

  useEffect(() => {
    const loadAcademicYears = async () => {
      try {
        //setIsLoadingAcademicYears(true);
        setAcademicYearsError(null);
        const years = await getBenchmarkAcademicYears();
        setAcademicYears(years ?? []);
        if (years && years.length > 0) {
          const selectedYearId = years[1].academicYearId;
          setSelectedYear(selectedYearId);
          await getKPIsBenchMarks(selectedYearId);
        }
      } catch (error) {
        setAcademicYearsError('Failed to load academic years');
        console.error('Error loading academic years:', error);
      } finally {
        setIsLoadingAcademicYears(false);
      }
    };

    const loadSiteTypes = async () => {
      try {
        const isSchoolCafe = storage.get('isSchoolCafe') === APP_NAMES.SCHOOL_CAFE;

        // For SC, don't call the SiteType API; use authorizedSites instead
        if (isSchoolCafe) {
          setIsLoadingSiteTypes(false);
          return;
        }

        setIsLoadingSiteTypes(true);
        setSiteTypesError(null);
        const types = await fetchSiteTypes(regionId, userId);
        setSiteTypes(types ?? []);
      } catch (error) {
        setSiteTypesError('Failed to load site types');
        console.error('Error loading site types:', error);
      } finally {
        setIsLoadingSiteTypes(false);
      }
    };

    loadAcademicYears();
    if (siteTypes.length === 0)
      loadSiteTypes();
  }, []);

  return {
    academicYears,
    siteTypes,
    isLoadingAcademicYears,
    isLoadingSiteTypes,
    academicYearsError,
    siteTypesError,
    getKPIsBenchMarks
  };
};
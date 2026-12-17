import { useState, useRef, useEffect } from "react";
import { Building2, ChevronDown, Square, CheckSquare } from "lucide-react";
import { SiteType, Filters } from "../../types";
import { useStore } from "../../store/useStore";
import { buildFilters } from "../../utility/utility";

interface SchoolSelectorDropdownProps {
  isDisabled?: boolean;
  onBeforeApplyFilters?: (filters: Filters) => void;
  /** Match form-control height and push the chevron to the right edge. */
  fullWidth?: boolean;
  /**
   * Controlled mode (e.g. Performance Comparison sides): when `onChange` is given, Apply/Clear
   * report the selection through it and the dashboard's filters in the store are never read or
   * written. `value` null = nothing chosen yet (shows `placeholder`); empty lists = All Schools.
   * Without `onChange` the dropdown behaves exactly as before.
   */
  value?: Filters | null;
  /** null is only sent in `commitOnClose` mode, when the dropdown closes with nothing selected. */
  onChange?: (filters: Filters | null) => void;
  placeholder?: string;
  /** Which trigger edge the menu lines up with; "right" (default) keeps the dashboard header behaviour. */
  menuAlign?: "left" | "right";
  /**
   * No Clear/Apply footer: opening copies the committed selection into a draft; checkbox
   * changes only touch the draft; closing (outside click or trigger click) commits the draft
   * exactly as-is, once, and only if it differs from the committed selection. Closing never
   * alters the selection — an empty draft is committed as `onChange(null)` (controlled only).
   */
  commitOnClose?: boolean;
}

export const SchoolSelectorDropdown = ({
  isDisabled,
  onBeforeApplyFilters,
  fullWidth,
  value,
  onChange,
  placeholder = "Select sites",
  menuAlign = "right",
  commitOnClose = false,
}: SchoolSelectorDropdownProps) => {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const { sites, setFilters, filters: storeFilters, setItemFilters, darkMode, setDashboardLoading } = useStore();
  const isControlled = onChange !== undefined;
  // Selection to mirror: the caller's in controlled mode, the dashboard's otherwise.
  const filters = isControlled ? value ?? null : storeFilters;

  const [selectedFilters, setSelectedFilters] = useState<number[]>([0]);
  const [pendingFilters, setPendingFilters] = useState<number[]>([0]);

  const [allSchoolIds, setAllSchoolIds] = useState<number[]>([]);

  const [allSchoolAndTypeIds, setAllSchoolAndTypeIds] = useState<number[]>([]);

  /* ---------------- Outside Click ---------------- */
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsDropdownOpen(false);
      }
    };

    if (isDropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isDropdownOpen]);

  /* ---------------- Initialize Data ---------------- */
  useEffect(() => {
    if (!sites) return;

    const schoolIds = sites.siteList.map((s) => s.siteId);
    const typeIds = sites.siteTypeList.map((t) => t.siteTypeId);

    setAllSchoolIds(schoolIds);
    const allValues = [0, ...typeIds, ...schoolIds];

    setAllSchoolAndTypeIds(allValues);
    if (isControlled && !filters) {
      // Controlled and not chosen yet: start with nothing selected.
      setSelectedFilters([]);
      setPendingFilters([]);
    } else if (
      filters &&
      (filters.siteIdList.length > 0 || filters.siteTypeIdList.length > 0)
    ) {
      const initialFilters = [...filters.siteTypeIdList, ...filters.siteIdList];
      setSelectedFilters(initialFilters);
      setPendingFilters(initialFilters);
    } else {
      setSelectedFilters(allValues);
      setPendingFilters(allValues);
    }
  }, [sites, filters, isControlled]);

  /* ---------------- Apply Filters ---------------- */
  const applyFilters = (filters: number[]) => {
    const filterValues = buildFilters(filters, sites);
    if (isControlled) {
      onChange?.(filterValues);
      return;
    }
    onBeforeApplyFilters?.(filterValues);
    // Note: orchestrationId management happens in parent (Dashboard) callback
    setDashboardLoading(true);
    setFilters(filterValues);
  };

  const handleApply = () => {
    setIsDropdownOpen(false);
    applyFilters(pendingFilters);
    setSelectedFilters(pendingFilters);
  };

  /* ---------------- Draft / Commit (commitOnClose mode) ---------------- */
  const wasOpenRef = useRef(false);
  useEffect(() => {
    const wasOpen = wasOpenRef.current;
    wasOpenRef.current = isDropdownOpen;
    if (!commitOnClose || wasOpen === isDropdownOpen) return;

    if (isDropdownOpen) {
      // Open: the draft starts from the committed selection.
      setPendingFilters(selectedFilters);
      return;
    }

    // Close: commit the draft as-is if it changed.
    const committed = new Set(selectedFilters);
    const changed =
      pendingFilters.length !== committed.size ||
      pendingFilters.some((id) => !committed.has(id));
    if (!changed) return;

    setSelectedFilters(pendingFilters);
    if (pendingFilters.length === 0) {
      // Nothing selected: report "no sites" rather than falling back to All Schools.
      if (isControlled) onChange?.(null);
      return;
    }
    applyFilters(pendingFilters);
    // Only open/close transitions should run this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDropdownOpen]);

  const handleClear = () => {
    const clearedValues =
      allSchoolAndTypeIds.length > 0 ? allSchoolAndTypeIds : [];

    applyFilters(clearedValues);
    setPendingFilters(clearedValues);
    setSelectedFilters(clearedValues);
    setIsDropdownOpen(false);
  };

  /* ---------------- Selection Logic ---------------- */
  const handleSelection = (value: number) => {
    if (!sites) return;

    if (!isControlled) setItemFilters(null);
    const siteTypeMap = sites.siteTypeList.reduce(
      (acc, type) => {
        acc[type.siteTypeId] = sites.siteList
          .filter((s) => s.siteTypeId === type.siteTypeId)
          .map((s) => s.siteId);
        return acc;
      },
      {} as Record<number, number[]>,
    );

    setPendingFilters((prev) => {
      let newSelection = new Set(prev);

      /* ---------- 1️⃣ ALL SCHOOLS ---------- */
      if (value === 0) {
        const isSelecting = !newSelection.has(0);

        if (isSelecting) {
          newSelection = new Set([
            0,
            ...sites.siteTypeList.map((t) => t.siteTypeId),
            ...allSchoolIds,
          ]);
        } else {
          newSelection.clear();
        }

        return Array.from(newSelection);
      }

      /* ---------- 2️⃣ SITE TYPE ---------- */
      if (siteTypeMap[value]) {
        const schoolsOfType = siteTypeMap[value];
        const isSelecting = !newSelection.has(value);

        if (isSelecting) {
          newSelection.add(value);
          schoolsOfType.forEach((id) => newSelection.add(id));
        } else {
          newSelection.delete(value);
          schoolsOfType.forEach((id) => newSelection.delete(id));
        }

        // 🔥 NEW LOGIC: Check if all site types are selected
        const allTypesSelected = sites.siteTypeList.every((type) =>
          newSelection.has(type.siteTypeId),
        );

        if (allTypesSelected) {
          newSelection.add(0);
          allSchoolIds.forEach((id) => newSelection.add(id));
        } else {
          newSelection.delete(0);
        }

        return Array.from(newSelection);
      }

      /* ---------- 3️⃣ INDIVIDUAL SCHOOL ---------- */
      const school = sites.siteList.find((s) => s.siteId === value);
      if (!school) return prev;

      const isSelecting = !newSelection.has(value);

      if (isSelecting) {
        newSelection.add(value);
      } else {
        newSelection.delete(value);
      }

      newSelection.delete(0);

      const schoolsOfType = siteTypeMap[school.siteTypeId];
      const allSelected = schoolsOfType.every((id) => newSelection.has(id));

      if (allSelected) {
        newSelection.add(school.siteTypeId);
      } else {
        newSelection.delete(school.siteTypeId);
      }

      const allSchoolsSelected = allSchoolIds.every((id) =>
        newSelection.has(id),
      );

      if (allSchoolsSelected) {
        newSelection.add(0);
        sites.siteTypeList.forEach((type) => newSelection.add(type.siteTypeId));
      } else {
        newSelection.delete(0);
      }

      return Array.from(newSelection);
    });
  };

  /* ---------------- Helpers ---------------- */
  const isSelected = (value: number) => pendingFilters.includes(value);

  const sortedSchools = [...(sites?.siteList ?? [])].sort((a, b) =>
    a.siteName.localeCompare(b.siteName),
  );

  const getDisplayText = () => {
    if (!sites) return "No Schools";

    if (isControlled && !filters) return placeholder;

    // If "All Schools" is selected
    if (selectedFilters.includes(0)) {
      return "All Schools";
    }

    const siteIds = sites.siteList.map((s) => s.siteId);
    const siteTypeIds = sites.siteTypeList.map((st) => st.siteTypeId);

    // Get directly selected schools
    const selectedSchoolIds = selectedFilters.filter((f) =>
      siteIds.includes(f),
    );

    // Get schools from selected site types
    const selectedSiteTypeIds = selectedFilters.filter((f) =>
      siteTypeIds.includes(f),
    );
    const schoolsFromTypes = sites.siteList.filter((school) =>
      selectedSiteTypeIds.includes(school.siteTypeId),
    );

    // Combine and deduplicate
    const allSelectedSchoolIds = new Set([
      ...selectedSchoolIds,
      ...schoolsFromTypes.map((s) => s.siteId),
    ]);

    const count = allSelectedSchoolIds.size;

    // If exactly one school is selected, show the school name
    if (count === 1) {
      const schoolId = Array.from(allSelectedSchoolIds)[0];
      const school = sites.siteList.find((s) => s.siteId === schoolId);
      return ` ${school?.siteName || "Unknown"}`;
    }

    // If more than one school is selected, show count
    return `${count} Schools Selected`;
  };
  const isApplyDisabled = pendingFilters.length === 0;
  /* ---------------- Render ---------------- */
  return (
    <div className="relative" ref={dropdownRef}>
      <div
        onClick={() => !isDisabled && setIsDropdownOpen(!isDropdownOpen)}
        className={`flex items-center space-x-2 px-4 rounded-lg border transition-colors ${
          fullWidth ? "py-2.5" : "py-2"
        } ${
          isDisabled
            ? darkMode
              ? "bg-gray-700 text-gray-500 cursor-not-allowed border-gray-600"
              : "bg-gray-100 text-gray-400 cursor-not-allowed border-gray-300"
            : darkMode
              ? "bg-gray-800 text-gray-200 hover:bg-gray-700 border-gray-700 cursor-pointer"
              : "bg-white text-gray-700 hover:bg-gray-50 border-gray-200 cursor-pointer"
        }`}
      >
        <Building2 className="w-4 h-4" />
        <span className={`text-sm font-medium ${fullWidth ? "flex-1 truncate" : ""}`}>
          {getDisplayText()}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-gray-400 transition-transform ${
            isDropdownOpen ? "rotate-180" : ""
          }`}
        />
      </div>

      {isDropdownOpen && !isDisabled && (
        <div className={`absolute ${menuAlign === "left" ? "left-0" : "right-0"} mt-1 w-80 bg-white border border-gray-300 rounded-md shadow-lg z-50`}>
          <div className="py-1 max-h-80 overflow-y-auto">
            {/* All Schools */}
            <button
              onClick={() => handleSelection(0)}
              className={`w-full text-left px-4 py-2 text-sm flex items-center space-x-2 ${
                isSelected(0)
                  ? "bg-blue-50 text-blue-700"
                  : "text-gray-700 hover:bg-gray-100"
              }`}
            >
              {isSelected(0) ? (
                <CheckSquare className="w-4 h-4 text-blue-600" />
              ) : (
                <Square className="w-4 h-4 text-gray-400" />
              )}
              <Building2 className="w-4 h-4 text-indigo-600" />
              <span>All Schools</span>
            </button>

            <div className="border-t my-1" />

            {/* Site Types */}
            {sites?.siteTypeList.map((siteType: SiteType) => (
              <button
                key={siteType.siteTypeId}
                onClick={() => handleSelection(siteType.siteTypeId)}
                className={`w-full text-left px-4 py-2 text-sm flex items-center space-x-2 ${
                  isSelected(siteType.siteTypeId)
                    ? "bg-blue-50 text-blue-700"
                    : "text-gray-700 hover:bg-gray-100"
                }`}
              >
                {isSelected(siteType.siteTypeId) ? (
                  <CheckSquare className="w-4 h-4 text-blue-600" />
                ) : (
                  <Square className="w-4 h-4 text-gray-400" />
                )}
                <Building2 className="w-4 h-4 text-indigo-600" />
                <span>{siteType.siteTypeName}</span>
              </button>
            ))}

            <div className="border-t my-1" />

            {/* Schools */}
            {sortedSchools.map((school) => (
              <button
                key={school.siteId}
                onClick={() => handleSelection(school.siteId)}
                className={`w-full text-left px-4 py-2 text-sm flex items-center space-x-2 ${
                  isSelected(school.siteId)
                    ? "bg-blue-50 text-blue-700"
                    : "text-gray-700 hover:bg-gray-100"
                }`}
              >
                {isSelected(school.siteId) ? (
                  <CheckSquare className="w-4 h-4 text-blue-600" />
                ) : (
                  <Square className="w-4 h-4 text-gray-400" />
                )}
                <Building2 className="w-4 h-4 text-gray-400" />
                <span className="truncate">{school.siteName}</span>
              </button>
            ))}
          </div>

          {/* Footer */}
          {!commitOnClose && (
          <div className="border-t p-3 bg-gray-50 flex space-x-2">
            <button
              onClick={handleClear}
              className="flex-1 px-3 py-2 text-sm font-medium bg-white border border-gray-300 rounded hover:bg-gray-50"
            >
              Clear
            </button>
            <button
              onClick={handleApply}
              disabled={isApplyDisabled}
              className={`flex-1 px-3 py-2 text-sm font-medium rounded transition-colors
                 ${
                   isApplyDisabled
                     ? "bg-gray-300 text-gray-500"
                     : "bg-indigo-600 hover:bg-indigo-700 text-white"
                 }`}
            >
              Apply
            </button>
          </div>
          )}
        </div>
      )}
    </div>
  );
};

import React from "react";
import { Search } from "lucide-react";

const MAX_LENGTH = 50;
const ALLOWED = /^[a-zA-Z0-9 ]*$/;

interface ISchoolSearchInputProps {
  value: string;
  onChange: (value: string) => void;
  darkMode: boolean;
}

/**
 * @Component SchoolSearchInput
 * @parent EnpDetails, MplhDetails, PnaDetails
 *
 * Controlled school-name search input with validation:
 * - Max 50 characters
 * - Letters, numbers and spaces only
 */
const SchoolSearchInput = React.memo<ISchoolSearchInputProps>(({ value, onChange, darkMode }) => {
  const iconClass = darkMode ? "text-gray-400" : "text-gray-500";
  const inputClass = darkMode
    ? "bg-gray-700 border-gray-600 text-gray-200 placeholder-gray-400"
    : "bg-white border-gray-300 text-gray-900 placeholder-gray-400";

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    if (!ALLOWED.test(raw)) return;
    if (raw.length > MAX_LENGTH) return;
    onChange(raw);
  };

  return (
    <div className="relative">
      <Search className={`absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 ${iconClass}`} />
      <input
        type="text"
        value={value}
        onChange={handleChange}
        placeholder="Search School..."
        maxLength={MAX_LENGTH}
        className={`pl-8 pr-3 py-1.5 text-sm rounded-md border focus:outline-none focus:ring-1 focus:ring-indigo-500 ${inputClass}`}
      />
    </div>
  );
});

SchoolSearchInput.displayName = "SchoolSearchInput";

export default SchoolSearchInput;

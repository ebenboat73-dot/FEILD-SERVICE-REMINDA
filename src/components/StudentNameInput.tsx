import React, { useMemo, useState } from 'react';
import { AlertCircle, Search } from 'lucide-react';
import { BibleStudent } from '../types';
import { findExactStudentMatch, findSimilarStudents } from '../utils/studentUtils';

interface StudentNameInputProps {
  value: string;
  onChange: (value: string) => void;
  students: BibleStudent[];
  placeholder?: string;
  required?: boolean;
  excludeId?: string;
  onSelectExisting?: (student: BibleStudent) => void;
  selectActionLabel?: string;
  inputClassName?: string;
  autoFocus?: boolean;
}

export const StudentNameInput: React.FC<StudentNameInputProps> = ({
  value,
  onChange,
  students,
  placeholder = 'e.g. Samuel',
  required = false,
  excludeId,
  onSelectExisting,
  selectActionLabel = 'Open',
  inputClassName = 'w-full min-h-[44px] px-gutter-md py-2 rounded-md bg-surface-container-lowest border text-on-surface font-body text-body-md',
  autoFocus = false,
}) => {
  const [focused, setFocused] = useState(false);

  const exactMatch = useMemo(
    () => findExactStudentMatch(value, students, excludeId),
    [value, students, excludeId]
  );

  const suggestions = useMemo(
    () => findSimilarStudents(value, students, 5, excludeId),
    [value, students, excludeId]
  );

  const showDropdown = focused && value.trim().length > 0 && suggestions.length > 0;

  return (
    <div className="flex flex-col gap-1.5 relative">
      <input
        type="text"
        required={required}
        autoFocus={autoFocus}
        autoComplete="off"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          // Slight delay lets suggestion button clicks register before closing
          window.setTimeout(() => setFocused(false), 150);
        }}
        placeholder={placeholder}
        aria-invalid={Boolean(exactMatch)}
        className={`${inputClassName} ${
          exactMatch ? 'border-error focus-visible:outline-error' : 'border-outline-variant'
        }`}
      />

      {/* Live Search-Engine-Style Suggestions Dropdown */}
      {showDropdown && (
        <ul
          role="listbox"
          aria-label="Similar existing Bible students"
          className="bg-surface-container-lowest border border-outline-variant rounded-md shadow-md divide-y divide-outline-variant/60 max-h-48 overflow-y-auto z-20"
        >
          {suggestions.map(({ student, isExact, matchType }) => (
            <li key={student.id}>
              <button
                type="button"
                role="option"
                aria-selected={isExact}
                onMouseDown={(e) => {
                  e.preventDefault();
                  if (onSelectExisting) {
                    onSelectExisting(student);
                  } else {
                    onChange(student.name);
                  }
                  setFocused(false);
                }}
                className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-surface-container-low transition-colors"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Search className="w-3.5 h-3.5 text-on-surface-variant shrink-0" />
                  <div className="min-w-0">
                    <p
                      className={`font-label text-label-md truncate ${
                        isExact ? 'text-error' : 'text-on-surface'
                      }`}
                    >
                      {student.name}
                      {student.archived ? ' (Archived)' : ''}
                    </p>
                    {student.location && (
                      <p className="font-label text-label-sm text-on-surface-variant truncate">
                        {student.location}
                      </p>
                    )}
                  </div>
                </div>
                <span
                  className={`font-label text-label-sm shrink-0 ${
                    isExact ? 'text-error' : 'text-secondary'
                  }`}
                >
                  {isExact
                    ? 'Already exists'
                    : matchType === 'similar'
                      ? 'Similar spelling'
                      : 'Match'}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* Duplicate Warning Banner */}
      {exactMatch && (
        <div
          role="alert"
          className="flex items-start justify-between gap-2 rounded-md bg-error-container/60 border border-error/30 px-3 py-2"
        >
          <div className="flex items-start gap-1.5 min-w-0">
            <AlertCircle className="w-4 h-4 text-error shrink-0 mt-0.5" />
            <p className="font-label text-label-sm text-error">
              <strong>{exactMatch.name}</strong> already exists
              {exactMatch.archived ? ' (archived)' : ''}.
            </p>
          </div>
          {onSelectExisting && (
            <button
              type="button"
              onClick={() => onSelectExisting(exactMatch)}
              className="font-label text-label-sm text-secondary underline shrink-0"
            >
              {selectActionLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

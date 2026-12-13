"use client";
// VIEW: reusable select dropdown whose "Others" option swaps in-place to a text input.
import { useState } from "react";

export type SelectOption = {
  value: string;
  label: string;
};

export function SelectOrCustomField({
  id,
  label,
  selectName,
  options,
  otherValue,
  fallbackValue,
  initialValue,
  initialCustomValue,
  customInputName,
  customAriaLabel,
  customPlaceholder,
  maxLength,
  selectRequired,
}: {
  id: string;
  label: string;
  selectName: string;
  options: readonly SelectOption[];
  otherValue: string;
  fallbackValue: string;
  initialValue: string;
  initialCustomValue: string;
  customInputName: string;
  customAriaLabel: string;
  customPlaceholder: string;
  maxLength: number;
  selectRequired?: boolean;
}) {
  const [selected, setSelected] = useState<string>(initialValue);
  const [customValue, setCustomValue] = useState<string>(initialCustomValue);
  const [shouldFocusCustom, setShouldFocusCustom] = useState(false);
  const isCustom = selected === otherValue;

  return (
    <div className="field-label">
      <label className="block" htmlFor={id}>
        {label}
      </label>
      {isCustom ? (
        <div className="relative mt-1.5">
          <input type="hidden" name={selectName} value={otherValue} />
          <input
            id={id}
            className="field-input !mt-0 pr-16"
            name={customInputName}
            aria-label={customAriaLabel}
            value={customValue}
            onChange={(e) => setCustomValue(e.target.value)}
            required
            minLength={2}
            maxLength={maxLength}
            placeholder={customPlaceholder}
            autoFocus={shouldFocusCustom}
          />
          <button
            type="button"
            onClick={() => {
              setShouldFocusCustom(false);
              setSelected(fallbackValue);
            }}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-xs font-semibold text-secondary hover:bg-frame hover:text-heading"
            title="Choose from list"
            aria-label={`Back to ${label} list`}
          >
            List
          </button>
        </div>
      ) : (
        <select
          id={id}
          className="field-input mt-1"
          name={selectName}
          value={selected}
          onChange={(e) => {
            const next = e.target.value;
            setShouldFocusCustom(next === otherValue);
            setSelected(next);
          }}
          required={selectRequired}
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

"use client";

import { MinusIcon, PlusIcon } from "@/components/icons";

/** − [n] + control. The input stays editable and is validated on the server too. */
export function QuantityStepper({
  id,
  value,
  max,
  onChange,
  disabled,
  label = "Quantity",
}: {
  id: string;
  value: number;
  max: number;
  onChange: (n: number) => void;
  disabled?: boolean;
  label?: string;
}) {
  const clamp = (n: number) => Math.max(1, Math.min(max, Number.isFinite(n) ? Math.floor(n) : 1));
  return (
    <div className="inline-flex items-center rounded-lg border border-line bg-white">
      <button
        type="button"
        onClick={() => onChange(clamp(value - 1))}
        disabled={disabled || value <= 1}
        className="flex size-11 items-center justify-center text-ink hover:text-brand disabled:text-line"
        aria-label={`Decrease ${label.toLowerCase()}`}
      >
        <MinusIcon size={18} />
      </button>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <input
        id={id}
        name="quantity"
        type="number"
        inputMode="numeric"
        min={1}
        max={max}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(clamp(Number(e.target.value)))}
        className="h-11 w-12 border-x border-line text-center text-base font-bold [appearance:textfield] focus:outline-none [&::-webkit-inner-spin-button]:appearance-none"
      />
      <button
        type="button"
        onClick={() => onChange(clamp(value + 1))}
        disabled={disabled || value >= max}
        className="flex size-11 items-center justify-center text-ink hover:text-brand disabled:text-line"
        aria-label={`Increase ${label.toLowerCase()}`}
      >
        <PlusIcon size={18} />
      </button>
    </div>
  );
}

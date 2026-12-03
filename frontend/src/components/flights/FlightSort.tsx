"use client";

import { ArrowDownUp } from "lucide-react";
import type { FlightSortOption } from "@/lib/flight-utils";

interface Props {
  value: FlightSortOption;
  onChange: (value: FlightSortOption) => void;
  priceSortingEnabled?: boolean;
}

const OPTIONS: {
  value: FlightSortOption;
  label: string;
  priceBased?: boolean;
}[] = [
  {
    value: "price-asc",
    label: "Lowest price",
    priceBased: true,
  },
  {
    value: "price-desc",
    label: "Highest price",
    priceBased: true,
  },
  {
    value: "duration-asc",
    label: "Shortest duration",
  },
  {
    value: "departure-asc",
    label: "Earliest departure",
  },
  {
    value: "stops-asc",
    label: "Fewest stops",
  },
];

export default function FlightSort({
  value,
  onChange,
  priceSortingEnabled = true,
}: Props) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label
        htmlFor="flight-sort"
        className="flex items-center gap-2 text-sm font-medium text-slate-600"
      >
        <ArrowDownUp size={16} />
        Sort by
      </label>

      <select
        id="flight-sort"
        value={value}
        onChange={(event) =>
          onChange(event.target.value as FlightSortOption)
        }
        className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
      >
        {OPTIONS.map((option) => (
          <option
            key={option.value}
            value={option.value}
            disabled={option.priceBased && !priceSortingEnabled}
          >
            {option.label}
          </option>
        ))}
      </select>

      {!priceSortingEnabled && (
        <p className="w-full text-xs text-slate-500">
          Price sorting is unavailable for mixed currencies.
        </p>
      )}
    </div>
  );
}
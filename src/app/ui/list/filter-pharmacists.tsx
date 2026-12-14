"use client";

import { FunnelIcon } from "@heroicons/react/24/outline";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

const filters = [
  {
    key: "status",
    label: "Profile status",
    options: [
      { value: "approved", label: "Approved" },
      { value: "pending", label: "Pending" },
      { value: "no-profile", label: "Missing Profile" },
    ],
  },
  {
    key: "canViewAllCompanies",
    label: "All Pharmacies",
    options: [
      { value: "true", label: "Yes" },
      { value: "false", label: "No" },
    ],
  },
  {
    key: "canViewPayRates",
    label: "All Pay Rates",
    options: [
      { value: "true", label: "Yes" },
      { value: "false", label: "No" },
    ],
  },
] as const;

export default function FilterPharmacists() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const { replace } = useRouter();

  const updateFilter = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams);
    params.set("page", "1");
    if (value) params.set(key, value);
    else params.delete(key);
    replace(`${pathname}?${params.toString()}`);
  };

  return (
    <div className="flex w-full flex-wrap items-center gap-4">
      {filters.map((filter) => (
        <div key={filter.key} className="relative min-w-40 flex-1">
          <label htmlFor={`pharmacist-${filter.key}`} className="sr-only">
            {filter.label}
          </label>
          <select
            id={`pharmacist-${filter.key}`}
            value={searchParams.get(filter.key) ?? ""}
            onChange={(event) => updateFilter(filter.key, event.target.value)}
            className="block w-full rounded-md border border-surface-muted py-[9px] pl-8 text-sm text-tx-body-muted"
          >
            <option value="">{filter.label}</option>
            {filter.options.map((option) => (
              <option key={option.value} value={option.value}>
                {filter.label === "Profile status"
                  ? option.label
                  : `${filter.label}: ${option.label}`}
              </option>
            ))}
          </select>
          <FunnelIcon className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-tx-body-muted" />
        </div>
      ))}
    </div>
  );
}

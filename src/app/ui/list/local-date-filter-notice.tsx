"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { normalizeCalendarDate } from "@/app/lib/calendar-date";

export default function LocalDateFilterNotice() {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const localDate = normalizeCalendarDate(searchParams.get("localDate") ?? undefined);
  if (!localDate) return null;

  const displayDate = new Date(`${localDate}T12:00:00`).toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  const clearDate = () => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("localDate");
    params.delete("page");
    router.replace(`${pathname}?${params.toString()}`);
  };

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2 text-sm text-tx-secondary">
      <span>Showing open shifts for {displayDate} (shift local time)</span>
      <button type="button" onClick={clearDate} className="font-semibold text-primary underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-primary">
        Clear date
      </button>
    </div>
  );
}

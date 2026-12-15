"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import Calendar from "react-calendar";
import "react-calendar/dist/Calendar.css";
import { formatCalendarDate, normalizeCalendarDate } from "@/app/lib/calendar-date";
import { fetchOpenShiftAvailability } from "@/app/lib/data";
import { useDataRevision } from "@/app/lib/data-revisions";
import { useAuth } from "../context/auth-context";

type Availability = {
  month: string;
  userId: string;
  counts: Record<string, number>;
  error: boolean;
};

export default function ShiftsCalendar() {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const { firebaseUser } = useAuth();
  const shiftsRevision = useDataRevision("shifts");
  const selectedParam = normalizeCalendarDate(params.get("date") ?? undefined);
  const selectedDate = selectedParam ? new Date(`${selectedParam}T12:00:00`) : new Date();
  const [activeMonth, setActiveMonth] = useState(
    () => new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1),
  );
  const [availability, setAvailability] = useState<Availability | null>(null);
  const month = `${activeMonth.getFullYear()}-${String(activeMonth.getMonth() + 1).padStart(2, "0")}`;

  useEffect(() => {
    setActiveMonth(new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1));
  }, [selectedParam]);

  useEffect(() => {
    const user = firebaseUser;
    if (!user) return;
    let active = true;

    async function loadAvailability() {
      let response: Awaited<ReturnType<typeof fetchOpenShiftAvailability>> = null;
      try {
        const token = await user.getIdToken();
        response = await fetchOpenShiftAvailability(month, token);
      } catch (error) {
        console.error("Failed to load open shift availability", error);
      }
      if (!active) return;

      if (!Array.isArray(response?.data)) {
        setAvailability({ month, userId: user.uid, counts: {}, error: true });
        return;
      }

      setAvailability({
        month,
        userId: user.uid,
        counts: Object.fromEntries(response.data.map(({ date, count }) => [date, count])),
        error: false,
      });
    }

    loadAvailability();
    return () => { active = false; };
  }, [firebaseUser, month, shiftsRevision]);

  const selectDate = (next: Date | null | [Date | null, Date | null]) => {
    if (!(next instanceof Date)) return;
    const updated = new URLSearchParams(params.toString());
    updated.set("date", formatCalendarDate(next));
    router.push(`${pathname}?${updated.toString()}`, { scroll: false });
  };

  const currentAvailability = availability?.month === month && availability.userId === firebaseUser?.uid
    ? availability
    : null;
  const counts = currentAvailability?.counts ?? {};
  const loading = !currentAvailability;

  return (
    <div aria-label="Open shift availability by date" role="group">
      <Calendar
        activeStartDate={activeMonth}
        onActiveStartDateChange={({ activeStartDate }) => {
          if (activeStartDate) setActiveMonth(activeStartDate);
        }}
        onChange={selectDate}
        value={selectedDate}
        showNeighboringMonth={false}
        tileContent={({ date, view }) => {
          if (view !== "month") return null;
          const count = counts[formatCalendarDate(date)];
          return count ? (
            <span className="mt-1 block text-xs font-semibold tabular-nums leading-none text-current">
              {count}<span className="sr-only"> open shifts</span>
            </span>
          ) : null;
        }}
      />
      {loading && firebaseUser && <p role="status" className="mt-2 text-xs text-tx-tertiary">Loading available dates…</p>}
      {currentAvailability?.error && (
        <p className="mt-2 text-xs text-tx-tertiary">Availability counts could not load. You can still select a date.</p>
      )}
    </div>
  );
}

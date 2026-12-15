"use client";

import { acceptRefresh } from "@/app/lib/refresh-response";

import { useDataRevision } from "@/app/lib/data-revisions";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import Status from "../list/status";
import { useAuth } from "../context/auth-context";
import { SetStateAction, useEffect, useState } from "react";
import { fetchWeekCounts } from "@/app/lib/data";

type WeekType = "current" | "last" | "beforeLast" | "next" | "afterNext";

const WEEK_OPTIONS: { label: string; value: WeekType }[] = [
  { label: "Two weeks ago", value: "beforeLast" },
  { label: "Last week", value: "last" },
  { label: "This week", value: "current" },
  { label: "Next week", value: "next" },
  { label: "In two weeks", value: "afterNext" },
];

function weekRange(week: WeekType) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/Vancouver", year: "numeric", month: "numeric", day: "numeric" }).formatToParts(new Date());
  const number = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  const monday = new Date(number("year"), number("month") - 1, number("day"));
  monday.setDate(monday.getDate() + (monday.getDay() === 0 ? -6 : 1 - monday.getDay()));
  const offset = { beforeLast: -14, last: -7, current: 0, next: 7, afterNext: 14 }[week];
  monday.setDate(monday.getDate() + offset);
  const sunday = new Date(monday);
  sunday.setDate(sunday.getDate() + 6);
  const format = (date: Date) => date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return `${format(monday)}–${format(sunday)}`;
}

export const WeeklyShiftsChart = () => {
  const shiftsRevision = useDataRevision("shifts");
  const { firebaseUser, appUser, loading } = useAuth();
  const [isFetching, setIsFetching] = useState(true);
  const [token, setToken] = useState("");
  const [weekData, setWeekData] = useState<any[]>([]);
  const [loadedWeek, setLoadedWeek] = useState<WeekType | null>(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);

  const [selectedWeek, setSelectedWeek] = useState<WeekType>("current");

  // Get token
  useEffect(() => {
    if (firebaseUser) {
      firebaseUser.getIdToken().then((idToken: SetStateAction<string>) => {
        setToken(idToken);
      });
    }
  }, [firebaseUser]);

  // Fetch counts when token is ready
  useEffect(() => {
    let active = true;
    const getCounts = async () => {
      setIsFetching(true);
      setError(false);
      try {
        const countsResponse = await fetchWeekCounts(selectedWeek, token);
        if (!active) return;
        if (!acceptRefresh(countsResponse, "shifts", "meta", "ui-dashboard-weekly-shifts-chart")) throw new Error("Weekly counts unavailable");
        if (!Array.isArray(countsResponse?.data)) throw new Error("Weekly counts unavailable");
        if (active) {
          setWeekData(countsResponse.data);
          setLoadedWeek(selectedWeek);
        }
      } catch (err) {
        console.error("Failed to fetch counts", err);
        if (active) setError(true);
      } finally {
        if (active) setIsFetching(false);
      }
    };
    if (token) {
      getCounts();
    }
    return () => {
      active = false;
    };
  }, [token, selectedWeek, shiftsRevision, retry]);

  if (loading) return <div role="status" className="rounded-xl bg-surface p-4 text-sm">Loading weekly breakdown…</div>;
  if (!firebaseUser || !appUser) return <div>Please sign in to continue</div>;
  const pending = isFetching || (!error && loadedWeek !== selectedWeek);

  const formatDay = (dateStr: string) => {
    const [year, month, day] = dateStr.split("-").map(Number);

    const date = new Date(year, month - 1, day);
    return date.toLocaleDateString("en-US", {
      weekday: "short",
      day: "numeric",
    });
  };

  const data: any[] | undefined = [];
  weekData.forEach((dayCount) => {
    data.push({
      date: dayCount.date,
      open: dayCount.open,
      taken: dayCount.taken,
      cancelled: dayCount.cancelled,
      completed: dayCount.completed,
    });
  });

  return (
    <div className="bg-surface p-4 rounded-md min-h-[320px] @container flex flex-col">
      <div className="flex items-center justify-between mb-8">
        <h3 className="text-xl font-semibold">Weekly Breakdown</h3>
      </div>
      <div className="flex flex-wrap gap-2 mb-4">
        {WEEK_OPTIONS.map((week) => (
          <button
            key={week.value}
            onClick={() => setSelectedWeek(week.value)}
            aria-pressed={selectedWeek === week.value}
            className={`
              px-3 py-1 rounded-full text-sm font-medium transition
              ${
                selectedWeek === week.value
                  ? "bg-blue-600 text-white"
                  : "bg-slate-100 text-tx-secondary hover:bg-slate-200"
              }
            `}
          >
            {week.label} <span className="block text-xs font-normal">{weekRange(week.value)}</span>
          </button>
        ))}
      </div>
      {pending ? <p role="status" className="py-8 text-sm text-tx-secondary">Loading {weekRange(selectedWeek)}…</p> : error ? (
        <p role="alert" className="py-8 text-sm text-tx-secondary">Weekly counts could not load. <button className="font-semibold text-primary underline" onClick={() => setRetry((value) => value + 1)}>Retry</button></p>
      ) : <>
      <details className="mt-4 text-sm">
        <summary className="cursor-pointer font-semibold text-primary">View daily shift counts</summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-left tabular-nums">
            <caption className="sr-only">Shift counts by day and status for {weekRange(selectedWeek)}</caption>
            <thead><tr><th scope="col" className="p-2">Day</th><th scope="col" className="p-2">Open</th><th scope="col" className="p-2">Assigned</th><th scope="col" className="p-2">Completed</th><th scope="col" className="p-2">Cancelled</th></tr></thead>
            <tbody>{data.map((day) => <tr key={day.date} className="border-t border-surface-muted"><th scope="row" className="p-2">{formatDay(day.date)}</th><td className="p-2">{day.open}</td><td className="p-2">{day.taken}</td><td className="p-2">{day.completed}</td><td className="p-2">{day.cancelled}</td></tr>)}</tbody>
          </table>
        </div>
      </details>
      {/* CHART */}
      <div className="w-full h-[250px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{
              top: 20,
              right: 0,
              left: 0,
              bottom: 5,
            }}
          >
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="date"
              tickFormatter={formatDay}
              tick={{ fontSize: 12 }}
            />
            <YAxis allowDecimals={false} width={30} tick={{ fontSize: 12 }} />
            <Tooltip />
            <Bar dataKey="open" stackId="a" fill="#64748B" />
            <Bar dataKey="taken" stackId="a" fill="#3b82f6" />
            <Bar dataKey="completed" stackId="a" fill="#48BB78" />
            <Bar dataKey="cancelled" stackId="a" fill="#ef4444" />
          </BarChart>
        </ResponsiveContainer>
      </div>
      {/* BOTTOM */}
      <div className="grid grid-cols-4 md:grid-cols-2 lg:grid-cols-4 gap-2 w-full mx-auto">
        <Status status="open" />
        <Status status="taken" />
        <Status status="cancelled" />
        <Status status="completed" />
      </div>
      </>}
    </div>
  );
};

"use client";

import { acceptRefresh } from "@/app/lib/refresh-response";

import { useDataRevision } from "@/app/lib/data-revisions";

import { Pie, PieChart, ResponsiveContainer } from "recharts";
import Status from "../list/status";
import { useAuth } from "../context/auth-context";
import { SetStateAction, useEffect, useState } from "react";
import { fetchMonthCounts } from "@/app/lib/data";

const style = {
  top: "50%",
  right: 0,
  transform: "translate(0, -50%)",
  lineHeight: "24px",
};

const months = [
  { value: "01", label: "January" },
  { value: "02", label: "February" },
  { value: "03", label: "March" },
  { value: "04", label: "April" },
  { value: "05", label: "May" },
  { value: "06", label: "June" },
  { value: "07", label: "July" },
  { value: "08", label: "August" },
  { value: "09", label: "September" },
  { value: "10", label: "October" },
  { value: "11", label: "November" },
  { value: "12", label: "December" },
];

export const MonthShiftCounts = ({
  isAnimationActive = true,
}: {
  isAnimationActive?: boolean;
}) => {
  const shiftsRevision = useDataRevision("shifts");
  const { firebaseUser, appUser, loading } = useAuth();
  const [isFetching, setIsFetching] = useState(true);
  const [token, setToken] = useState("");
  const [counts, setCounts] = useState<any | null>(null);
  const [loadedPeriod, setLoadedPeriod] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);

  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(
    String(now.getMonth() + 1).padStart(2, "0"),
  );
  const [selectedYear, setSelectedYear] = useState(String(now.getFullYear()));
  const period = `${selectedYear}-${selectedMonth}`;

  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 5 }, (_, i) => currentYear - 2 + i);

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
        const countsResponse = await fetchMonthCounts(period, token);
        if (!active) return;
        if (!acceptRefresh(countsResponse, "shifts", "meta", "ui-dashboard-monthly-count-chart")) throw new Error("Monthly counts unavailable");
        if (!countsResponse?.meta?.counts) throw new Error("Monthly counts unavailable");
        if (active) {
          setCounts(countsResponse.meta.counts);
          setLoadedPeriod(period);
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
  }, [token, period, shiftsRevision, retry]);

  if (loading) return <div role="status" className="rounded-xl bg-surface p-4 text-sm">Loading monthly breakdown…</div>;
  if (!firebaseUser || !appUser) return <div>Please sign in to continue</div>;
  const pending = isFetching || (!error && loadedPeriod !== period);

  const data = counts ? [
    { name: "Open", value: counts.open, fill: "#64748B" },
    { name: "Completed", value: counts.completed, fill: "#48BB78" },
    { name: "Assigned", value: counts.taken, fill: "#3b82f6" },
    { name: "Cancelled", value: counts.cancelled, fill: "#ef4444" },
  ] : [];

  const stats = counts ? [
    { label: "Open", value: counts.open, status: "open" },
    { label: "Assigned", value: counts.taken, status: "taken" },
    { label: "Completed", value: counts.completed, status: "completed" },
    { label: "Cancelled", value: counts.cancelled, status: "cancelled" },
  ] : [];

  return (
    <div className="bg-surface p-4 rounded-md min-h-[320px] @container flex flex-col">
      <div className="flex items-center justify-between">
        <h3 className="text-xl font-semibold">Monthly Breakdown</h3>
      </div>
      <div className="grid grid-cols-2 gap-2 mt-2">
        <label className="flex flex-col gap-1 text-xs font-medium text-tx-secondary">
          Month
        <select
          aria-label="Month for monthly breakdown"
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(e.target.value)}
          className="border rounded-md px-2 py-1 text-sm"
        >
          {months.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
        </label>

        <label className="flex flex-col gap-1 text-xs font-medium text-tx-secondary">
          Year
        <select
          aria-label="Year for monthly breakdown"
          value={selectedYear}
          onChange={(e) => setSelectedYear(e.target.value)}
          className="border rounded-md px-2 py-1 text-sm"
        >
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
        </label>
      </div>
      {pending ? <p role="status" className="py-8 text-sm text-tx-secondary">Loading {months.find((month) => month.value === selectedMonth)?.label} {selectedYear}…</p> : error || !counts ? (
        <p role="alert" className="py-8 text-sm text-tx-secondary">Monthly counts could not load. <button className="font-semibold text-primary underline" onClick={() => setRetry((value) => value + 1)}>Retry</button></p>
      ) : <>
      {/* CHART */}
      <div className="w-full h-[250px]">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              innerRadius="80%"
              outerRadius="100%"
              cornerRadius="45%"
              fill="#8884d8"
              paddingAngle={5}
              dataKey="value"
              isAnimationActive={isAnimationActive}
            />
            <text
              x="50%"
              y="50%"
              textAnchor="middle"
              dominantBaseline="middle"
              className="fill-tx-secondary text-xl font-semibold"
            >
              {counts?.total}
            </text>
            <text
              x="50%"
              y="58%"
              textAnchor="middle"
              className="fill-tx-body-muted text-sm"
            >
              Total Shifts
            </text>
          </PieChart>
        </ResponsiveContainer>
      </div>
      {/* BOTTOM */}
      <div className="grid grid-cols-1 gap-1">
        {stats.map((item) => (
          <div
            key={item.status}
            className="flex items-center justify-between rounded-md border p-1"
          >
            <div className="flex items-center gap-2 text-sm ">
              <Status status={item.status as any} />
            </div>
            <span className="text-lg font-medium">{item.value}</span>
          </div>
        ))}
      </div>
      </>}
    </div>
  );
};

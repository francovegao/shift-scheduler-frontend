"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "../context/auth-context";
import { useDataRevision } from "@/app/lib/data-revisions";
import { fetchShiftsByDate } from "@/app/lib/data";
import { formatWallClock } from "@/app/lib/wall-clock";
import ShiftInfoModal from "../list/shift-info-modal";
import TakeShiftForm from "../forms/shifts/take-shift-form";

type Shift = {
  id: string;
  localStartTime: string;
  localEndTime: string;
  company?: { name: string };
  location?: { name: string };
  [key: string]: any;
};

function ShiftDetailsDialog({
  shift,
  role,
  pharmacistId,
  token,
  onClose,
}: {
  shift: Shift;
  role: string;
  pharmacistId?: string;
  token: string;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current;
    dialog?.showModal();
    closeRef.current?.focus();
    return () => {
      if (dialog?.open) dialog.close();
      previousFocus?.focus();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-label="Shift details"
      className="m-auto max-h-[90vh] w-[90%] max-w-3xl overflow-y-auto rounded-xl bg-surface p-4 text-foreground shadow-xl backdrop:bg-black/60"
    >
      <div className="flex justify-end">
        <button ref={closeRef} type="button" onClick={() => dialogRef.current?.close()} className="rounded-md px-3 py-2 text-sm font-semibold text-primary underline focus-visible:outline-2 focus-visible:outline-primary">
          Close details
        </button>
      </div>
      {role === "relief_pharmacist" ? (
        <TakeShiftForm pharmacistId={pharmacistId} token={token} data={shift} setOpen={() => dialogRef.current?.close()} />
      ) : (
        <ShiftInfoModal data={shift} token={token} setOpen={() => dialogRef.current?.close()} />
      )}
    </dialog>
  );
}

export default function ShiftsCalendarList({ dateParam }: { dateParam: string | undefined }) {
  const shiftsRevision = useDataRevision("shifts");
  const { firebaseUser, appUser, loading } = useAuth();
  const [token, setToken] = useState("");
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [total, setTotal] = useState(0);
  const [isFetching, setIsFetching] = useState(true);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [openEventId, setOpenEventId] = useState<string | null>(null);

  const today = new Date();
  const date = dateParam || `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const displayDate = new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
  const allParams = new URLSearchParams({
    status: "open",
    published: "true",
    from: `${date}T00:00:00.000Z`,
    to: `${date}T23:59:59.999Z`,
  });

  useEffect(() => {
    let active = true;
    if (firebaseUser) firebaseUser.getIdToken().then((value: string) => { if (active) setToken(value); });
    return () => { active = false; };
  }, [firebaseUser]);

  useEffect(() => {
    if (!token) return;
    let active = true;
    setIsFetching(true);
    setError(false);
    setShifts([]);
    setOpenEventId(null);
    async function load() {
      const response = await fetchShiftsByDate(date, token, true);
      if (!active) return;
      if (!Array.isArray(response?.data)) {
        setError(true);
      } else {
        setShifts(response.data);
        setTotal(Number(response.meta?.totalItems ?? response.data.length));
      }
      setIsFetching(false);
    }
    load();
    return () => { active = false; };
  }, [date, token, shiftsRevision, retry]);

  if (loading || !token) return <p role="status" className="py-4 text-sm">Loading shifts…</p>;
  if (!firebaseUser || !appUser) return <p>Please sign in to continue.</p>;

  const selected = shifts.find((shift) => shift.id === openEventId);

  return (
    <section aria-label={`Open shifts for ${displayDate}`}>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-base font-semibold text-tx-primary">Open shifts for {displayDate}</h4>
        {!isFetching && !error && <span className="text-sm tabular-nums text-tx-tertiary">{total} total</span>}
      </div>
      {isFetching ? <p role="status" className="py-4 text-sm">Loading shifts for {displayDate}…</p> : error ? (
        <div role="alert" className="py-4 text-sm">Shifts for {displayDate} could not load. <button onClick={() => setRetry((value) => value + 1)} className="font-semibold text-primary underline">Retry</button></div>
      ) : shifts.length === 0 ? (
        <p className="py-4 text-sm text-tx-tertiary">No published open shifts for this date.</p>
      ) : (
        <ul className="mt-3 divide-y divide-surface-muted">
          {shifts.map((shift) => (
            <li key={shift.id} className="py-3">
              <button type="button" onClick={() => setOpenEventId(shift.id)} className="flex w-full items-center justify-between gap-4 rounded-md p-2 text-left hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-primary">
                <span className="min-w-0">
                  <span className="block font-semibold text-tx-primary">{shift.location?.name || shift.company?.name || "Open shift"}</span>
                  {shift.location && <span className="block text-sm text-tx-tertiary">{shift.company?.name}</span>}
                </span>
                <span className="shrink-0 text-right text-sm tabular-nums text-tx-secondary">
                  {formatWallClock(shift.localStartTime, "HH:mm")}–{formatWallClock(shift.localEndTime, "HH:mm")}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {!isFetching && !error && total > 0 && (
        <Link href={`/dashboard/shifts?${allParams.toString()}`} className="mt-4 inline-block text-sm font-semibold text-primary underline underline-offset-2">
          View all {total} open shifts for {displayDate}
        </Link>
      )}
      {selected && <ShiftDetailsDialog shift={selected} role={appUser.role ?? ""} pharmacistId={appUser.pharmacistProfile?.id} token={token} onClose={() => setOpenEventId(null)} />}
    </section>
  );
}

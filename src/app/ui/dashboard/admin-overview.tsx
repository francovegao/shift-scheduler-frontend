"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../context/auth-context";
import { useNotifications } from "../context/notifications-context";
import { useDataRevision } from "@/app/lib/data-revisions";
import {
  fetchAddPharmacistRequests,
  fetchShiftCancellationRequests,
  fetchShifts,
} from "@/app/lib/data";

type Preview = { label: string; detail: string; href: string };
type Group = { title: string; count: number; href: string; items: Preview[] };

const requestLinks = {
  cancellations: "/dashboard/shifts/cancellation-requests?status=pending",
  pharmacists: "/dashboard/relief_pharmacist/pharmacist-requests?status=pending",
  drafts: "/dashboard/shifts?published=false",
  coverage: "/dashboard/shifts?status=open&published=true&timeFilter=upcoming",
};

function dateLabel(value: string) {
  return value ? new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "";
}

function PreviewCard({ group, showAllLink = true }: { group: Group; showAllLink?: boolean }) {
  return (
    <article className="min-w-0 rounded-xl bg-surface p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-base font-semibold text-tx-primary">{group.title}</h3>
        <span className="rounded-full bg-surface-muted px-3 py-1 text-sm font-bold tabular-nums text-foreground" aria-label={`${group.count} ${group.title.toLowerCase()}`}>
          {group.count}
        </span>
      </div>
      {group.items.length ? (
        <ul className="mt-4 divide-y divide-surface-muted">
          {group.items.map((item) => (
            <li key={item.href} className="py-2.5">
              <Link href={item.href} className="block rounded-md text-sm font-medium text-primary underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                {item.label}
              </Link>
              <p className="mt-0.5 text-xs text-tx-tertiary">{item.detail}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-tx-tertiary">Nothing needs attention here.</p>
      )}
      {showAllLink && <Link href={group.href} className="mt-4 inline-block text-sm font-semibold text-primary underline underline-offset-2">
        View all {group.title.toLowerCase()}
      </Link>}
    </article>
  );
}

export default function AdminOverview() {
  const { firebaseUser } = useAuth();
  const { notifications = [] } = useNotifications();
  const requestsRevision = useDataRevision("requests");
  const shiftsRevision = useDataRevision("shifts");
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [coverage, setCoverage] = useState<Group | null>(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [coveredRequestIds, setCoveredRequestIds] = useState<string[]>([]);

  const reload = useCallback(() => setRetry((value) => value + 1), []);

  useEffect(() => {
    if (!firebaseUser) return;
    let active = true;
    async function load() {
      setError(false);
      setRefreshing(true);
      try {
        const token = await firebaseUser!.getIdToken();
        const [cancellations, pharmacists, drafts, open] = await Promise.all([
          fetchShiftCancellationRequests(1, token, "pending"),
          fetchAddPharmacistRequests(1, token, "pending"),
          fetchShifts("", 1, { published: false, sortBy: "createdAt", sortOrder: "desc" }, token),
          fetchShifts("", 1, { status: "open", published: true, timeFilter: "upcoming", sortBy: "startTime", sortOrder: "asc" }, token),
        ]);
        if (!cancellations?.data || !pharmacists?.data || !drafts?.data || !open?.data) throw new Error("Dashboard data unavailable");
        if (!active) return;
        setCoveredRequestIds([
          ...cancellations.data.map((item: { id: string }) => item.id),
          ...pharmacists.data.map((item: { id: string }) => item.id),
        ]);
        setGroups([
          {
            title: "Cancellation requests",
            count: Number(cancellations.meta?.totalItems ?? 0),
            href: requestLinks.cancellations,
            items: cancellations.data.slice(0, 3).map((item: any) => ({
              label: item.shift?.location?.name || item.shift?.company?.name || "Cancellation request",
              detail: `${item.pharmacist?.user?.firstName ?? ""} ${item.pharmacist?.user?.lastName ?? ""} · ${dateLabel(item.createdAt)}`.trim(),
              href: `/dashboard/shifts/cancellation-requests?status=pending&cancellationRequestId=${encodeURIComponent(item.id)}`,
            })),
          },
          {
            title: "Pharmacist requests",
            count: Number(pharmacists.meta?.totalItems ?? 0),
            href: requestLinks.pharmacists,
            items: pharmacists.data.slice(0, 3).map((item: any) => ({
              label: `${item.firstName} ${item.lastName}`,
              detail: `Submitted ${dateLabel(item.createdAt)}`,
              href: `/dashboard/relief_pharmacist/pharmacist-requests?status=pending&pharmacistRequestId=${encodeURIComponent(item.id)}`,
            })),
          },
          {
            title: "Draft shifts",
            count: Number(drafts.meta?.totalItems ?? 0),
            href: requestLinks.drafts,
            items: drafts.data.slice(0, 3).map((item: any) => ({
              label: item.location?.name || item.company?.name || item.title || "Draft shift",
              detail: `Starts ${dateLabel(item.localStartTime || item.startTime)}`,
              href: `/dashboard/shifts?shiftId=${encodeURIComponent(item.id)}`,
            })),
          },
        ]);
        setCoverage({
          title: "Upcoming open shifts",
          count: Number(open.meta?.totalItems ?? 0),
          href: requestLinks.coverage,
          items: [],
        });
        setUpdatedAt(new Date());
      } catch {
        if (active) setError(true);
      } finally {
        if (active) setRefreshing(false);
      }
    }
    load();
    return () => { active = false; };
  }, [firebaseUser, requestsRevision, shiftsRevision, retry]);

  const actionable = notifications.filter((item: any) => item.actionUrl && (item.type === "cancellationRequest" || item.type === "pharmacistRequest") && !coveredRequestIds.includes(item.actionUrl));
  const notificationGroup: Group = {
    title: "Additional alerts",
    count: actionable.length,
    href: "/dashboard/admin#notifications",
    items: actionable.slice(0, 3).map((item: any) => ({
      label: item.title,
      detail: dateLabel(item.createdAt),
      href: item.type === "cancellationRequest"
        ? `/dashboard/shifts/cancellation-requests?cancellationRequestId=${encodeURIComponent(item.actionUrl)}`
        : `/dashboard/relief_pharmacist/pharmacist-requests?pharmacistRequestId=${encodeURIComponent(item.actionUrl)}`,
    })),
  };

  return (
    <>
      <section aria-labelledby="attention-title">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="attention-title" className="text-xl font-bold text-tx-primary">Needs attention</h2>
            <p className="mt-1 text-sm text-tx-tertiary">Requests, drafts, and notifications that need an admin.</p>
          </div>
          {updatedAt && <p role="status" className="text-xs text-tx-tertiary">{refreshing ? "Refreshing… Last updated" : error ? "Showing last successful update from" : "Updated"} {updatedAt.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}</p>}
        </div>
        {error && <div role="alert" className="mb-4 rounded-xl bg-surface p-4 text-sm">Some dashboard data could not load. Existing figures may be out of date. <button onClick={reload} className="font-semibold text-primary underline">Retry</button></div>}
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {groups ? groups.map((group) => <PreviewCard key={group.title} group={group} />) : !error && <p className="text-sm text-tx-tertiary">Loading attention items…</p>}
          <div id="notifications"><PreviewCard group={notificationGroup} showAllLink={false} /></div>
        </div>
      </section>
      <section aria-labelledby="coverage-title" className="mt-10">
        <h2 id="coverage-title" className="mb-4 text-xl font-bold text-tx-primary">Shift coverage</h2>
        {coverage ? <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-surface p-5 shadow-sm">
          <p className="text-sm text-tx-tertiary"><strong className="mr-2 text-2xl tabular-nums text-tx-primary">{coverage.count}</strong> published upcoming shifts are open for coverage.</p>
          <Link href={coverage.href} className="text-sm font-semibold text-primary underline underline-offset-2">View all upcoming open shifts</Link>
        </div> : !error && <p className="text-sm text-tx-tertiary">Loading open shifts…</p>}
      </section>
    </>
  );
}

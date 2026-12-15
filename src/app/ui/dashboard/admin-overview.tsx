"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "../context/auth-context";
import { useNotifications } from "../context/notifications-context";
import { useDataRevision } from "@/app/lib/data-revisions";
import { formatWallClock } from "@/app/lib/wall-clock";
import {
  fetchAddPharmacistRequests,
  fetchShiftCancellationRequests,
  fetchShifts,
} from "@/app/lib/data";

type Preview = { label: string; detail: string; href: string };
type Group = {
  title: string;
  count: number;
  href: string;
  items: Preview[];
  description?: string;
};
type GroupKey = "cancellations" | "pharmacists" | "drafts";
type BadgeTone = GroupKey | "alerts";
type LoadState<T> = { data: T | null; loading: boolean; error: boolean };
type Coverage = {
  count: number;
  next: { id: string; place: string; date: string; time: string } | null;
};

const groupLabels: Record<GroupKey, string> = {
  cancellations: "Cancellation requests",
  pharmacists: "Pharmacist requests",
  drafts: "Draft shifts",
};
const badgeToneClasses: Record<BadgeTone, string> = {
  cancellations: "bg-complementary-one/25 ring-complementary-one",
  pharmacists: "bg-secondary/25 ring-secondary",
  drafts: "bg-complementary-two/25 ring-complementary-two",
  alerts: "bg-[#003768]/25 ring-[#003768] dark:bg-[#003768] dark:text-white",
};
const emptyState = <T,>(): LoadState<T> => ({
  data: null,
  loading: true,
  error: false,
});

const requestLinks = {
  cancellations: "/dashboard/shifts/cancellation-requests?status=pending",
  pharmacists:
    "/dashboard/relief_pharmacist/pharmacist-requests?status=pending",
  drafts: "/dashboard/shifts?published=false",
  coverage: "/dashboard/shifts?status=open&published=true&timeFilter=upcoming",
};

function dateLabel(value: string) {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
}

function ageLabel(value: string) {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  const days = Math.max(
    0,
    Math.floor((Date.now() - date.getTime()) / 86_400_000),
  );
  return `${days === 0 ? "Today" : days === 1 ? "Yesterday" : `${days} days ago`} · ${dateLabel(value)}`;
}

function PreviewCard({
  group,
  loading,
  error,
  title,
  badgeTone,
  onRetry,
  showAllLink = true,
}: {
  group: Group | null;
  loading?: boolean;
  error?: boolean;
  title: string;
  badgeTone: BadgeTone;
  onRetry?: () => void;
  showAllLink?: boolean;
}) {
  return (
    <article className="min-w-0 rounded-xl bg-surface p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-base font-semibold text-tx-primary">{title}</h3>
        {group && (
          <span
            className={`rounded-full px-3 py-1 text-sm font-bold tabular-nums text-foreground ring-1 ring-inset ${badgeToneClasses[badgeTone]}`}
            aria-label={`${group.count} ${title.toLowerCase()}`}
          >
            {group.count}
          </span>
        )}
      </div>
      {group?.description && (
        <p className="mt-1 text-xs text-tx-tertiary">{group.description}</p>
      )}
      {loading && (
        <p role="status" className="mt-3 text-sm text-tx-tertiary">
          {group ? "Updating…" : "Loading…"}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-tx-secondary">
          {group
            ? "Could not refresh this section; showing the last update."
            : "This section could not load."}{" "}
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="font-semibold text-primary underline underline-offset-2"
            >
              Retry
            </button>
          )}
        </p>
      )}
      {group &&
        (group.items.length ? (
          <ul className="mt-4 divide-y divide-surface-muted">
            {group.items.map((item) => (
              <li key={item.href} className="py-2.5">
                <Link
                  href={item.href}
                  className="block rounded-md text-sm font-medium text-primary underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  {item.label}
                </Link>
                <p className="mt-0.5 text-xs text-tx-tertiary">{item.detail}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-tx-tertiary">
            Nothing needs attention here.
          </p>
        ))}
      {showAllLink && group && (
        <Link
          href={group.href}
          className="mt-4 inline-block text-sm font-semibold text-primary underline underline-offset-2"
        >
          View all {group.title.toLowerCase()}
        </Link>
      )}
    </article>
  );
}

export default function AdminOverview() {
  const { firebaseUser } = useAuth();
  const { notifications = [] } = useNotifications();
  const requestsRevision = useDataRevision("requests");
  const shiftsRevision = useDataRevision("shifts");
  const [groups, setGroups] = useState<Record<GroupKey, LoadState<Group>>>(
    () => ({
      cancellations: emptyState(),
      pharmacists: emptyState(),
      drafts: emptyState(),
    }),
  );
  const [coverage, setCoverage] = useState<LoadState<Coverage>>(emptyState);
  const [retry, setRetry] = useState(0);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [coveredRequestIds, setCoveredRequestIds] = useState<{
    cancellations: string[];
    pharmacists: string[];
  }>({ cancellations: [], pharmacists: [] });

  const reload = () => setRetry((value) => value + 1);

  useEffect(() => {
    if (!firebaseUser) return;
    let active = true;
    const markGroup = (key: GroupKey, patch: Partial<LoadState<Group>>) => {
      if (active)
        setGroups((previous) => ({
          ...previous,
          [key]: { ...previous[key], ...patch },
        }));
    };
    const markCoverage = (patch: Partial<LoadState<Coverage>>) => {
      if (active) setCoverage((previous) => ({ ...previous, ...patch }));
    };
    const loadGroup = async (key: GroupKey, task: () => Promise<Group>) => {
      markGroup(key, { loading: true, error: false });
      try {
        const data = await task();
        markGroup(key, { data, loading: false, error: false });
      } catch {
        markGroup(key, { loading: false, error: true });
      }
    };

    async function load() {
      let token: string;
      try {
        token = await firebaseUser!.getIdToken();
      } catch {
        for (const key of Object.keys(groupLabels) as GroupKey[])
          markGroup(key, { loading: false, error: true });
        markCoverage({ loading: false, error: true });
        return;
      }
      await Promise.all([
        loadGroup("cancellations", async () => {
          const cancellations = await fetchShiftCancellationRequests(
            1,
            token,
            "pending",
          );
          if (!Array.isArray(cancellations?.data))
            throw new Error("Cancellation requests unavailable");
          if (active)
            setCoveredRequestIds((ids) => ({
              ...ids,
              cancellations: cancellations.data.map(
                (item: { id: string }) => item.id,
              ),
            }));
          return {
            title: "Cancellation requests",
            count: Number(cancellations.meta?.totalItems ?? 0),
            href: requestLinks.cancellations,
            description: "",
            items: cancellations.data.slice(0, 3).map((item: any) => ({
              label:
                item.shift?.location?.name ||
                item.shift?.company?.name ||
                "Cancellation request",
              detail:
                `${item.pharmacist?.user?.firstName ?? ""} ${item.pharmacist?.user?.lastName ?? ""} · ${ageLabel(item.createdAt)}`.trim(),
              href: `/dashboard/shifts/cancellation-requests?status=pending&cancellationRequestId=${encodeURIComponent(item.id)}`,
            })),
          };
        }),
        loadGroup("pharmacists", async () => {
          const pharmacists = await fetchAddPharmacistRequests(
            1,
            token,
            "pending",
          );
          if (!Array.isArray(pharmacists?.data))
            throw new Error("Pharmacist requests unavailable");
          if (active)
            setCoveredRequestIds((ids) => ({
              ...ids,
              pharmacists: pharmacists.data.map(
                (item: { id: string }) => item.id,
              ),
            }));
          return {
            title: "Pharmacist requests",
            count: Number(pharmacists.meta?.totalItems ?? 0),
            href: requestLinks.pharmacists,
            description: "",
            items: pharmacists.data.slice(0, 3).map((item: any) => ({
              label: `${item.firstName} ${item.lastName}`,
              detail: `Submitted ${ageLabel(item.createdAt)}`,
              href: `/dashboard/relief_pharmacist/pharmacist-requests?status=pending&pharmacistRequestId=${encodeURIComponent(item.id)}`,
            })),
          };
        }),
        loadGroup("drafts", async () => {
          const drafts = await fetchShifts(
            "",
            1,
            { published: false, sortBy: "createdAt", sortOrder: "desc" },
            token,
          );
          if (!Array.isArray(drafts?.data))
            throw new Error("Draft shifts unavailable");
          return {
            title: "Draft shifts",
            count: Number(drafts.meta?.totalItems ?? 0),
            href: requestLinks.drafts,
            description: "",
            items: drafts.data.slice(0, 3).map((item: any) => ({
              label:
                item.location?.name ||
                item.company?.name ||
                item.title ||
                "Draft shift",
              detail: `Starts ${dateLabel(item.localStartTime || item.startTime)}`,
              href: `/dashboard/shifts?shiftId=${encodeURIComponent(item.id)}`,
            })),
          };
        }),
        (async () => {
          markCoverage({ loading: true, error: false });
          try {
            const open = await fetchShifts(
              "",
              1,
              {
                status: "open",
                published: true,
                timeFilter: "upcoming",
                sortBy: "startTime",
                sortOrder: "asc",
              },
              token,
            );
            if (!Array.isArray(open?.data))
              throw new Error("Open shifts unavailable");
            const shift = open.data[0];
            markCoverage({
              data: {
                count: Number(open.meta?.totalItems ?? 0),
                next: shift
                  ? {
                      id: shift.id,
                      place:
                        shift.location?.name ||
                        shift.company?.name ||
                        shift.title ||
                        "Open shift",
                      date: dateLabel(shift.localStartTime || shift.startTime),
                      time: formatWallClock(shift.localStartTime, "h:mm A"),
                    }
                  : null,
              },
              loading: false,
              error: false,
            });
          } catch {
            markCoverage({ loading: false, error: true });
          }
        })(),
      ]);
      if (active) setUpdatedAt(new Date());
    }
    load();
    return () => {
      active = false;
    };
  }, [firebaseUser, requestsRevision, shiftsRevision, retry]);

  const actionable = notifications.filter(
    (item: any) =>
      item.actionUrl &&
      (item.type === "cancellationRequest" ||
        item.type === "pharmacistRequest") &&
      ![
        ...coveredRequestIds.cancellations,
        ...coveredRequestIds.pharmacists,
      ].includes(item.actionUrl),
  );
  const notificationGroup: Group = {
    title: "Additional alerts",
    count: actionable.length,
    href: "/dashboard/admin#notifications",
    items: actionable.slice(0, 3).map((item: any) => ({
      label: item.title,
      detail: ageLabel(item.createdAt),
      href:
        item.type === "cancellationRequest"
          ? `/dashboard/shifts/cancellation-requests?cancellationRequestId=${encodeURIComponent(item.actionUrl)}`
          : `/dashboard/relief_pharmacist/pharmacist-requests?pharmacistRequestId=${encodeURIComponent(item.actionUrl)}`,
    })),
  };

  return (
    <>
      <section aria-labelledby="attention-title">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2
              id="attention-title"
              className="text-xl font-bold text-tx-primary"
            >
              Needs attention
            </h2>
          </div>
          {updatedAt && (
            <p role="status" className="text-xs text-tx-tertiary">
              Last checked{" "}
              {updatedAt.toLocaleTimeString(undefined, {
                hour: "numeric",
                minute: "2-digit",
              })}
            </p>
          )}
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {(Object.keys(groupLabels) as GroupKey[]).map((key) => (
            <PreviewCard
              key={key}
              title={groupLabels[key]}
              badgeTone={key}
              group={groups[key].data}
              loading={groups[key].loading}
              error={groups[key].error}
              onRetry={reload}
            />
          ))}
          <div id="notifications">
            <PreviewCard
              title="Additional alerts"
              badgeTone="alerts"
              group={notificationGroup}
              showAllLink={false}
            />
          </div>
        </div>
      </section>
      <section aria-labelledby="coverage-title" className="mt-10">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 id="coverage-title" className="text-xl font-bold text-tx-primary">
            Shift coverage
          </h2>
          <Link
            href="/dashboard/shifts?create=true"
            className="text-sm font-semibold text-primary underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Create shift
          </Link>
        </div>
        <div className="rounded-xl bg-surface p-5 shadow-sm">
          {coverage.loading && (
            <p role="status" className="text-sm text-tx-tertiary">
              {coverage.data ? "Updating coverage…" : "Loading open shifts…"}
            </p>
          )}
          {coverage.error && (
            <p role="alert" className="text-sm text-tx-secondary">
              {coverage.data
                ? "Could not refresh coverage; showing the last update."
                : "Coverage could not load."}{" "}
              <button
                type="button"
                onClick={reload}
                className="font-semibold text-primary underline underline-offset-2"
              >
                Retry
              </button>
            </p>
          )}
          {coverage.data && (
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-sm text-tx-tertiary">
                  <strong className="mr-2 text-2xl tabular-nums text-tx-primary">
                    {coverage.data.count}
                  </strong>{" "}
                  published upcoming shifts open.
                </p>
                {coverage.data.next ? (
                  <p className="mt-2 text-sm text-tx-secondary">
                    Next open shift:{" "}
                    <Link
                      href={`/dashboard/shifts?shiftId=${encodeURIComponent(coverage.data.next.id)}`}
                      className="font-semibold text-primary underline underline-offset-2"
                    >
                      {coverage.data.next.place} · {coverage.data.next.date}
                      {coverage.data.next.time &&
                        ` at ${coverage.data.next.time}`}
                    </Link>
                  </p>
                ) : (
                  <p className="mt-2 text-sm text-tx-tertiary">
                    No upcoming open shifts.
                  </p>
                )}
              </div>
              <Link
                href={requestLinks.coverage}
                className="text-sm font-semibold text-primary underline underline-offset-2"
              >
                View all upcoming open shifts
              </Link>
            </div>
          )}
        </div>
      </section>
    </>
  );
}

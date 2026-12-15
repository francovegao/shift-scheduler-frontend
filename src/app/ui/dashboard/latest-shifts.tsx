"use client";

import { acceptRefresh } from "@/app/lib/refresh-response";

import { useDataRevision } from "@/app/lib/data-revisions";

import { ArrowPathIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { useAuth } from "../context/auth-context";
import { SetStateAction, useEffect, useState } from "react";
import { fetchLatestShifts } from "@/app/lib/data";
import ApprovedStatus from "../list/status";
import ShiftInfoModal from "../list/shift-info-modal";
import Link from "next/link";
import { useSelectedCompany } from "@/app/lib/useSelectedCompany";
import { formatWallClock } from "@/app/lib/wall-clock";

const companyColors: Record<string, string> = {
  "Create Compounding": "bg-[rgb(104,163,67)] text-white",
  "Curis Seton": "bg-[rgb(255,222,33)] text-foreground",
  "Curis Mahogany": "bg-[rgb(178,255,255)] text-foreground",
  Grassroots: "bg-[rgb(99,107,47)] text-white",
  "Curis Kingsland": "bg-[rgb(255,70,162)] text-white",
  "Curis Harmony": "bg-[rgb(144,213,255)] text-foreground",
  "Curis Trinity Hills": "bg-[rgb(224,176,255)] text-foreground",
  "Pharm Drugstore": "bg-[rgb(239,191,4)] text-foreground",
  Default: "bg-primary text-white",
};

export default function LatestShifts() {
  const shiftsRevision = useDataRevision("shifts");
  const { firebaseUser, appUser, loading } = useAuth();
  const [isFetching, setIsFetching] = useState(true);
  const [token, setToken] = useState("");
  const [latestShifts, setLatestShifts] = useState<any[]>([]);

  const [openEventId, setOpenEventId] = useState(null);
  const currentCompanyId = useSelectedCompany(
    (state) => state.currentCompanyId,
  );

  // Get token
  useEffect(() => {
    if (firebaseUser) {
      firebaseUser.getIdToken().then((idToken: SetStateAction<string>) => {
        setToken(idToken);
      });
    }
  }, [firebaseUser]);

  // Fetch latest shifts when token is ready
  useEffect(() => {
    let active = true;
    const getLatestShifts = async () => {
      try {
        const queryParams: Record<string, string> = {};

        //Set current selected companyId
        if (appUser?.role === "pharmacy_manager") {
          if (currentCompanyId !== appUser?.companyId) {
            queryParams["companyId"] = currentCompanyId || "";
          }
        }

        if (queryParams["companyId"] === "") {
          delete queryParams["companyId"];
        }

        const latestShiftsResponse = await fetchLatestShifts(
          token,
          queryParams,
        );
        if (!active || !acceptRefresh(latestShiftsResponse, "shifts", "data", "ui-dashboard-latest-shifts")) return;
        if (active) setLatestShifts(latestShiftsResponse?.data ?? []);
      } catch (err) {
        console.error("Failed to fetch latest shifts", err);
      } finally {
        if (active) setIsFetching(false);
      }
    };
    if (token) {
      getLatestShifts();
    }
    return () => {
      active = false;
    };
  }, [token, currentCompanyId, shiftsRevision]);

  if (loading || isFetching) return <div>Loading...</div>;
  if (!firebaseUser || !appUser) return <div>Please sign in to continue</div>;

  const role = appUser.role;

  const handleSelectEvent = (eventId: SetStateAction<null>) => {
    setOpenEventId(eventId);
  };

  return (
    <div className="flex min-w-0 w-full flex-col rounded-md">
      <div className="flex items-center justify-between mt-2 mb-4">
        <h3 className="text-xl font-semibold">Latest Posted Shifts</h3>
        <Link
          href="/dashboard/shifts"
          className="text-tx-body-muted text-xs hover:bg-gray-100 hover:text-blue-600"
        >
          View All
        </Link>
      </div>
      <div className="flex grow flex-col justify-between rounded-md shadow-sm bg-surface">
        <div className="bg-surface divide-y-4 rounded-md p-4">
          {latestShifts.length === 0 && (
            <p className="text-tx-body-muted text-center py-6">
              No recent shifts available.
            </p>
          )}

          {latestShifts.slice(0, 5).map((item) => {
            const compColors =
              companyColors[item?.company?.name] || companyColors.Default;
            return (
              <div
                onClick={() => handleSelectEvent(item.id)}
                onKeyDown={(event) => { if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); handleSelectEvent(item.id); } }}
                role="button"
                tabIndex={0}
                aria-label={`View shift at ${item?.location?.name || item?.company?.name}`}
                key={item.id}
                className={`flex flex-row items-center rounded-md justify-between p-4  transition ${compColors}`}
              >
                <div className="flex flex-col">
                  {item.location ? (
                    <span>
                      <p className="truncate text-sm font-semibold">
                        {item?.location?.name}
                      </p>
                      <p className="text-sm">{item?.company?.name}</p>
                    </span>
                  ) : (
                    <span>
                      <p className="truncate text-sm font-semibold">
                        {item.company.name}
                      </p>
                      <p className="text-sm">{item?.location?.name}</p>
                    </span>
                  )}
                  {item.pharmacist?.user && (
                    <span>
                      <p className="text-sm">
                        {item.pharmacist?.user?.firstName}{" "}
                        {item.pharmacist?.user?.lastName}
                      </p>
                    </span>
                  )}
                  <div className="mt-1">
                    <ApprovedStatus status={item.status} />
                    {item.published === false && (
                      <span className="flex items-center justify-center rounded-2xl mt-1 py-1 px-3 text-xs bg-orange-500 text-white text-center text-wrap">
                        <h3 className="font-semibold">Draft Shift</h3>
                      </span>
                    )}
                  </div>
                </div>

                <div className="text-right">
                  <p className={` text-sm font-medium`}>
                    {formatWallClock(item.localStartTime, "MMM DD, YYYY")}
                  </p>
                  <p className="text-sm">
                    {formatWallClock(item.localStartTime, "HH:mm")}
                    -
                    {formatWallClock(item.localEndTime, "HH:mm")}
                  </p>
                </div>
                {openEventId === item.id && role !== "relief_pharmacist" && (
                  <div className="fixed inset-0 bg-black bg-opacity-60 z-50 flex items-center justify-center">
                    <div className="bg-surface p-4 rounded-md relative w-[90%] md:w-[70%] lg:w-[60%] xl:w-[50%] 2xl:w-[40%] max-h-[90vh] overflow-y-auto">
                      <ShiftInfoModal
                        data={item}
                        setOpen={() => setOpenEventId(null)}
                      />
                      <button
                        type="button"
                        aria-label="Close shift details"
                        className="absolute top-4 right-4 cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenEventId(null);
                        }}
                      >
                        <XMarkIcon className="w-6 text-foreground" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex items-center pb-3 pt-2 px-4 text-tx-body-muted">
          <ArrowPathIcon className="h-5 w-5" />
          <h3 className="ml-2 text-sm">Latest available shifts</h3>
        </div>
      </div>
    </div>
  );
}

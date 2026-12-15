"use client";

import { acceptRefresh } from "@/app/lib/refresh-response";

import { useDataRevision } from "@/app/lib/data-revisions";

import { fetchShifts } from "@/app/lib/data";
import { useSelectedCompany } from "@/app/lib/useSelectedCompany";
import { AuthWrapper } from "@/app/ui/authentication/auth-wrapper";
import { useAuth } from "@/app/ui/context/auth-context";
import BigCalendar from "@/app/ui/dashboard/big-calendar";
import BigCalendarContainer from "@/app/ui/dashboard/big-calendar-container";
import FilterDate from "@/app/ui/list/filter-date";
import FilterPayRate from "@/app/ui/list/filter-pay-rate";
import FilterShiftStatus from "@/app/ui/list/filter-shift-status";
import FormContainer from "@/app/ui/list/form-container";
import Pagination from "@/app/ui/list/pagination";
import SortListColumns from "@/app/ui/list/sort-list-columns";
import Table from "@/app/ui/list/table";
import TableSearch from "@/app/ui/list/table-search";
import { useRouter, useSearchParams } from "next/navigation";
import { SetStateAction, useEffect, useState } from "react";
import ShiftListRow from "@/app/ui/list/shift-list-row";
import ShiftListCard from "@/app/ui/list/shift-list-card";
import ShiftInfoModal from "@/app/ui/list/shift-info-modal";
import LocalDateFilterNotice from "@/app/ui/list/local-date-filter-notice";

type ShiftList = Shift & {
  company: Company;
  location: Location;
  pharmacist: Pharmacist & { user: User };
  workLogs: WorkLogs[];
};

type Shift = {
  id: string;
  companyId: string;
  locationId?: string;
  title: string;
  description?: string;
  startTime: string;
  localStartTime: string;
  localEndTime: string;
  endTime: string;
  payRate: string;
  status: string;
  published: boolean;
  createdAt: string;
  pharmacistId: string;
};

type Company = {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  province: string;
  timezone: string;
};

type Location = {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  province: string;
};

type Pharmacist = {
  id: string;
  userId: string;
};

type User = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
};

type WorkLogs = {
  id: string;
  clockIn: string;
  localClockIn: string | null;
  localClockOut: string | null;
  clockOut: string;
};

const columns = [
  {
    header: "Pharmacy",
    accessor: "info",
    className: "px-4 py-5 font-medium sm:pl-6",
  },
  {
    header: "Shift Info",
    accessor: "date",
    className: "table-cell px-3 py-5 font-medium",
  },
  {
    header: "Status",
    accessor: "status",
    className: "table-cell px-3 py-5 font-medium",
  },
  {
    header: "Notes",
    accessor: "notes",
    className: "table-cell px-3 py-5 font-medium",
  },
  {
    header: "Pharmacist",
    accessor: "pharmacist",
    className: "table-cell px-3 py-5 font-medium",
  },
  {
    header: "",
    accessor: "edit",
    className: "px-4 py-5 font-medium sm:pl-6",
  },
];

interface ShiftsListContainerProps {
  timeFilter?: "past" | "upcoming";
  bigCalendarType:
    | "dashboard_manager"
    | "past_shifts_manager"
    | "upcoming_shifts_manager";
  title: string;
}

export default function ShiftsListContainer({
  timeFilter,
  bigCalendarType,
  title,
}: ShiftsListContainerProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const selectedShiftId = searchParams.get("shiftId");
  const shiftsRevision = useDataRevision("shifts");
  const { firebaseUser, appUser, loading } = useAuth();
  const [isFetching, setIsFetching] = useState(true);
  const [token, setToken] = useState("");
  const [shifts, setShifts] = useState<any[]>([]);
  const [totalPages, setTotalPages] = useState<number>(1);
  const currentCompanyId = useSelectedCompany(
    (state) => state.currentCompanyId,
  );

  // Redirect if not logged in
  useEffect(() => {
    if (!loading && !firebaseUser) {
      router.push("/");
    }
  }, [loading, firebaseUser, router]);

  // Get token
  useEffect(() => {
    if (firebaseUser) {
      firebaseUser.getIdToken().then((idToken: SetStateAction<string>) => {
        setToken(idToken);
      });
    }
  }, [firebaseUser]);

  // Fetch shifts when token is ready
  useEffect(() => {
    let active = true;
    const getShifts = async () => {
      setIsFetching(true);
      try {
        const page = searchParams.get("page");
        const query = searchParams.get("query");
        const queryParams: Record<string, string> = {};

        if (timeFilter) {
          queryParams["timeFilter"] = timeFilter;
        }

        searchParams.forEach((value, key) => {
          if (key !== "page" && key !== "query" && key !== "create") {
            if (key === "from" || key === "to") {
              //Detect if the value is a valid date
              const parsedDate = new Date(value);
              const isValidDate = !isNaN(parsedDate.getTime());

              if (isValidDate) {
                queryParams[key] = parsedDate.toISOString();
              }
            } else {
              queryParams[key] = value;
            }
          }
        });

        const currentPage = page ? parseInt(page) : 1;
        const search = query ?? "";

        //Set current selected companyId
        if (appUser?.role === "pharmacy_manager") {
          if (currentCompanyId !== appUser?.companyId) {
            queryParams["companyId"] = currentCompanyId || "";
          }
        }

        const shiftsResponse = await fetchShifts(
          selectedShiftId ? "" : search,
          selectedShiftId ? 1 : currentPage,
          selectedShiftId ? { shiftId: selectedShiftId } : queryParams,
          token,
        );
        if (!active || !acceptRefresh(shiftsResponse, "shifts", "data", "ui-dashboard-shifts-list-container")) return;
        if (active) setShifts(shiftsResponse?.data ?? []);
        if (active) setTotalPages(shiftsResponse?.meta?.totalPages ?? 1);
      } catch (err) {
        console.error("Failed to fetch shifts", err);
      } finally {
        if (active) setIsFetching(false);
      }
    };
    if (token) {
      getShifts();
    }
    return () => {
      active = false;
    };
  }, [token, searchParams, selectedShiftId, currentCompanyId, timeFilter, shiftsRevision]);

  if (loading || isFetching) return <div>Loading...</div>;
  if (!firebaseUser || !appUser) return <div>Please sign in to continue</div>;

  const role = appUser.role;

  if (selectedShiftId) {
    const selected = shifts.find((shift) => shift.id === selectedShiftId);
    return (
      <AuthWrapper allowedRoles={["admin", "pharmacy_manager", "location_manager", "relief_pharmacist"]}>
        <main className="mx-auto max-w-4xl p-4 lg:p-8">
          {selected ? (
            <section className="rounded-xl bg-surface shadow-sm" aria-label="Selected shift details">
              <ShiftInfoModal data={selected} token={token} setOpen={() => router.push("/dashboard/shifts")} />
            </section>
          ) : (
            <div role="alert" className="rounded-xl bg-surface p-6">
              <p>This shift could not be found.</p>
              <button className="mt-3 font-semibold text-primary underline" onClick={() => router.push("/dashboard/shifts")}>View all shifts</button>
            </div>
          )}
        </main>
      </AuthWrapper>
    );
  }

  //Prepare data to send to BigCalendar component
  const data = shifts.map((shift) => {
    const title = shift.location?.name
      ? `${shift.location.name} - ${shift.company.name}`
      : shift.company.name;

    return {
      title,
      allDay: false,
      start: new Date(shift.startTime),
      end: new Date(shift.endTime),
      shift: shift,
    };
  });

  const renderRow = (item: ShiftList) => (
    <ShiftListRow item={item} token={token} role={role} />
  );

  const ShiftCard = ({ item }: { item: ShiftList }) => (
    <ShiftListCard item={item} token={token} role={role} />
  );

  return (
    <AuthWrapper
      allowedRoles={[
        "admin",
        "pharmacy_manager",
        "location_manager",
        "relief_pharmacist",
      ]}
    >
      <div className="p-4 lg:p-8">
        <h1 className={`font-bold mb-4 text-xl md:text-2xl`}>{title}</h1>
        <LocalDateFilterNotice />
        <div className="bg-surface p-4 rounded-md flex-1 m-4 mt-0">
          {/* TOP */}
          <div className="mt-2 flex items-center justify-between gap-4 md:mt-2">
            <TableSearch placeholder="Search shifts..." />
            <SortListColumns
              options={[
                { value: "name:asc", label: "Pharmacy Name ↑" },
                { value: "name:desc", label: "Pharmacy Name ↓" },
                { value: "payRate:asc", label: "Pay Rate ↑" },
                { value: "payRate:desc", label: "Pay Rate ↓" },
                { value: "startTime:asc", label: "Shift Date ↑" },
                { value: "startTime:desc", label: "Shift Date ↓" },
              ]}
            />
            {(role === "admin" ||
              role === "pharmacy_manager" ||
              role === "location_manager") && (
              <FormContainer
                table="shift"
                type="create"
                token={token}
                initialOpen={role === "admin" && searchParams.get("create") === "true"}
                onClose={() => {
                  if (searchParams.get("create") !== "true") return;
                  const params = new URLSearchParams(searchParams.toString());
                  params.delete("create");
                  router.replace(`/dashboard/shifts${params.toString() ? `?${params}` : ""}`);
                }}
              />
            )}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-4 md:justify-between md:mt-4">
            <div className="w-full lg:w-auto">
              <FilterDate />
            </div>
            <FilterShiftStatus
              options={[
                { value: "open", label: "Open" },
                { value: "taken", label: "Scheduled" },
                { value: "openAndTaken", label: "Open & Scheduled" },
                { value: "completed", label: "Completed" },
                { value: "cancelled", label: "Cancelled" },
              ]}
            />
            <FilterPayRate />
          </div>
          {/* LIST */}
          <div className="block xl:hidden mt-6">
            {shifts.map((item) => (
              <ShiftCard key={item.id} item={item} />
            ))}
          </div>

          <div className="hidden xl:block">
            <div style={{ overflowX: "scroll" }}>
              <Table columns={columns} renderRow={renderRow} data={shifts} />
            </div>
          </div>
          {/* PAGINATION */}
          <div className="mt-5 flex w-full justify-center">
            <Pagination totalPages={totalPages} />
          </div>
        </div>
        <div className="h-screen bg-surface p-1 rounded-md mb-4">
          {(role === "admin" ||
            role === "pharmacy_manager" ||
            role === "location_manager") && (
            <BigCalendarContainer type={bigCalendarType} />
          )}
          {role === "relief_pharmacist" && (
            <BigCalendar token={token} data={data} />
          )}
        </div>
      </div>
    </AuthWrapper>
  );
}

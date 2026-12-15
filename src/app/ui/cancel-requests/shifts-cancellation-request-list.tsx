import { acceptRefresh, recoverPage } from "@/app/lib/refresh-response";
import { useDataRevision } from "@/app/lib/data-revisions";
import { useEffect, useState } from "react";
import Pagination from "../list/pagination";
import Table from "../list/table";
import Status from "../list/status";
import { formatWallClock } from "@/app/lib/wall-clock";
import { useRouter, useSearchParams } from "next/navigation";
import { fetchShiftCancellationRequestById, fetchShiftCancellationRequests } from "@/app/lib/data";
import AdminProcessRequestModal from "../admin-requests/admin-process-request-modal";

type ShiftCancellationRequestList = ShiftCancellationRequest & {
  shift: Shift & { company: Company } & { location: Location };
} & { pharmacist: Pharmacist & { user: User } };

type ShiftCancellationRequest = {
  id: string;
  shiftId: string;
  pharmacistId: string;
  reason: string;
  status: string;
  createdAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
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

const columns = [
  {
    header: "Pharmacist",
    accessor: "pharmacist",
    className: "table-cell px-3 py-5 font-medium",
  },
  {
    header: "Shift Info",
    accessor: "date",
    className: "table-cell px-3 py-5 font-medium",
  },
  {
    header: "Cancellation Reason",
    accessor: "reason",
    className: "table-cell px-3 py-5 font-medium",
  },
  {
    header: "Status",
    accessor: "status",
    className: "table-cell px-3 py-5 font-medium",
  },
  {
    header: "",
    accessor: "edit",
    className: "px-4 py-5 font-medium sm:pl-6",
  },
];

export default function ShiftCancellationRequestsList({
  token,
  appUser,
}: {
  token: string;
  appUser: any;
}) {
  const requestsRevision = useDataRevision("requests");
  const [isFetching, setIsFetching] = useState(true);
  const [shiftCancellationRequests, setShiftCancellationRequests] = useState<
    any[]
  >([]);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [selectedError, setSelectedError] = useState(false);

  const searchParams = useSearchParams();
  const router = useRouter();

  // Fetch requests when token is ready
  useEffect(() => {
    let active = true;
    const getShiftCancellationRequests = async () => {
      setIsFetching(true);
      try {
        const selectedId = searchParams.get("cancellationRequestId");
        setSelectedError(false);
        if (selectedId) {
          const selected = await fetchShiftCancellationRequestById(selectedId, token);
          if (!active) return;
          setShiftCancellationRequests(selected ? [selected] : []);
          setTotalPages(1);
          setSelectedError(!selected);
          return;
        }
        const page = searchParams.get("page");

        const currentPage = page ? parseInt(page) : 1;

        const shiftCancellationRequestsResponse =
          await fetchShiftCancellationRequests(currentPage, token, searchParams.get("status") || undefined);
        if (!active || !acceptRefresh(shiftCancellationRequestsResponse, "requests", "data", "ui-cancel-requests-shifts-cancellation-request-list")) return;
        if (recoverPage(shiftCancellationRequestsResponse, currentPage, searchParams, router)) return;
        if (active) {
          const rows = shiftCancellationRequestsResponse?.data ?? [];
          setShiftCancellationRequests(rows);
        }
        if (active) setTotalPages(shiftCancellationRequestsResponse?.meta?.totalPages ?? 1);
      } catch (err) {
        console.error("Failed to fetch shift cancellation requests", err);
      } finally {
        if (active) setIsFetching(false);
      }
    };
    if (token) {
      getShiftCancellationRequests();
    }
    return () => {
      active = false;
    };
  }, [token, searchParams, requestsRevision]);

  if (isFetching) return <div>Loading...</div>;

  const renderRow = (item: ShiftCancellationRequestList) => (
    <tr
      key={item.id}
      className="border-b border-surface-muted even:bg-surface-muted/30 text-sm hover:bg-surface-muted"
    >
      <td className="table-cell flex items-center gap-4 py-3 pl-6 pr-3 max-w-[180px] overflow-hidden">
        <div className="flex flex-col">
          <h3 className="font-semibold">
            {item.pharmacist?.user.firstName} {item.pharmacist?.user.lastName}
          </h3>
          <p className="text-xs text-tx-body-muted truncate w-full">
            {item.pharmacist?.user.email}
          </p>
          <p className="text-xs text-tx-body-muted">
            {item.pharmacist?.user.phone}
          </p>
        </div>
      </td>
      <td className="table-cell flex items-center justify-center gap-4 py-3 pl-6 pr-3">
        <div className="flex flex-col">
          <h3 className="font-semibold">
            {item.shift?.location?.name || item.shift?.company?.name}
          </h3>
          {item.shift?.location && (
            <p className="text-xs text-tx-body-muted">
              {item.shift?.company?.name}
            </p>
          )}
          <span className="font-medium">
            {formatWallClock(item.shift.localStartTime, "MMM DD, YYYY")}
          </span>
          <span className="text-sm text-tx-body-muted">
            {formatWallClock(item.shift.localStartTime, "HH:mm")}
            -
            {formatWallClock(item.shift.localEndTime, "HH:mm")}
          </span>
          <span className="text-sm text-tx-body-muted">
            ${parseFloat(item.shift.payRate).toFixed(2)} /hr
          </span>
        </div>
      </td>
      <td className="table-cell flex items-center gap-4 py-3 pl-6 pr-3 w-48">
        <div className="flex flex-col">
          <p className="text-sm break-words">{item?.reason}</p>
        </div>
      </td>
      <td className=" px-3 py-3">
        <Status status={item.status} />
        {item.status !== "pending" && (
          <div className="mt-1">
            <div className="text-xs text-tx-body-muted">
              By: {item.reviewedBy}
            </div>
          </div>
        )}
      </td>
      <td className="table-cell flex items-center gap-4 py-3 pl-6 pr-3 w-48">
        {appUser.role === "admin" && item.status === "pending" && (
          <AdminProcessRequestModal
            type={"cancel_shift"}
            token={token}
            data={item}
            adminName={`${appUser.firstName} ${appUser.lastName}`}
          />
        )}
        {item.status === "rejected" && (
          <div className="flex flex-col">
            <p className="text-xs text-tx-body-muted break-words">
              No changes made to shift
            </p>
          </div>
        )}
        {item.status === "approved" && (
          <div className="flex flex-col">
            <p className="text-xs text-tx-body-muted break-words">
              {item.pharmacist?.user.firstName} {item.pharmacist?.user.lastName}{" "}
              is no longer assigned to this shift
            </p>
          </div>
        )}
      </td>
    </tr>
  );

  const ShiftCancellationRequestCard = ({
    item,
  }: {
    item: ShiftCancellationRequestList;
  }) => (
    <div className="bg-surface p-4 rounded-xl border border-surface-muted mb-4 shadow-sm">
      {/* HEADER: Status & Pay */}
      <div className="flex justify-between items-start mb-3">
        <Status status={item.status} />
      </div>

      {/* BODY: Pharmacist */}
      <div className="mb-4">
        <h3 className="font-semibold">
          {item.pharmacist?.user.firstName} {item.pharmacist?.user.lastName}
        </h3>
        <p className="text-xs text-tx-body-muted truncate w-full">
          {item.pharmacist?.user.email}
        </p>
        <p className="text-xs text-tx-body-muted">
          {item.pharmacist?.user.phone}
        </p>
      </div>

      {/* SHIFT INFO */}
      <div className="bg-surface-muted/50 p-3 rounded-lg mb-4">
        <h3 className="font-semibold">
          {item.shift?.location?.name || item.shift?.company?.name}
        </h3>
        {item.shift?.location && (
          <p className="text-xs text-tx-body-muted">
            {item.shift?.company?.name}
          </p>
        )}
        <p className="font-medium">
          {formatWallClock(item.shift.localStartTime, "MMM DD, YYYY")}
        </p>
        <p className="text-sm text-tx-body-muted">
          {formatWallClock(item.shift.localStartTime, "HH:mm")}
          -
          {formatWallClock(item.shift.localEndTime, "HH:mm")}
        </p>
        <p className="text-sm text-tx-body-muted">
          ${parseFloat(item.shift.payRate).toFixed(2)} /hr
        </p>
      </div>

      {/* Reason */}
      <div className="bg-surface-muted/50 p-3 rounded-lg mb-4">
        <p className="text-sm break-words">{item?.reason}</p>
      </div>

      {/* ACTIONS */}
      <div className="flex justify-between items-center pt-3 border-t border-surface-muted">
        <div className="flex gap-2">
          {appUser.role === "admin" && item.status === "pending" && (
            <AdminProcessRequestModal
              type={"cancel_shift"}
              token={token}
              data={item}
              adminName={`${appUser.firstName} ${appUser.lastName}`}
            />
          )}
          {item.status === "rejected" && (
            <div className="flex flex-col">
              <p className="text-xs text-tx-body-muted break-words">
                No changes made to shift
              </p>
            </div>
          )}
          {item.status === "approved" && (
            <div className="flex flex-col">
              <p className="text-sm text-tx-body-muted break-words">
                {item.pharmacist?.user.firstName}{" "}
                {item.pharmacist?.user.lastName} is no longer assigned to this
                shift
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="p-4 lg:p-8">
      <h1 className={`font-bold mb-4 text-xl md:text-2xl`}>
        Shift Cancellation Requests
      </h1>
      {searchParams.get("status") === "pending" && !searchParams.get("cancellationRequestId") && <p className="mb-4 text-sm">Showing pending requests. <button className="font-semibold text-primary underline" onClick={() => router.push("/dashboard/shifts/cancellation-requests")}>Show all</button></p>}
      {searchParams.get("cancellationRequestId") && <p className="mb-4 text-sm">Showing the selected request. <button className="font-semibold text-primary underline" onClick={() => router.push("/dashboard/shifts/cancellation-requests?status=pending")}>View pending requests</button></p>}
      {selectedError && <p role="alert" className="mb-4 text-sm">This cancellation request could not be found.</p>}
      <div className="bg-surface p-4 rounded-md flex-1 m-4 mt-0">
        {/* LIST */}
        <div className="block lg:hidden mt-6">
          {shiftCancellationRequests.map((item) => (
            <ShiftCancellationRequestCard key={item.id} item={item} />
          ))}
        </div>

        <div className="hidden lg:block">
          <div style={{ overflowX: "scroll" }}>
            <Table
              columns={columns}
              renderRow={renderRow}
              data={shiftCancellationRequests}
            />
          </div>
        </div>
        {/* PAGINATION */}
        {!searchParams.get("cancellationRequestId") && <div className="mt-5 flex w-full justify-center">
          <Pagination totalPages={totalPages} />
        </div>}
      </div>
    </div>
  );
}

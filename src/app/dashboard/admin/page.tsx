import { AuthWrapper } from "@/app/ui/authentication/auth-wrapper";
import ShiftsCalendarContainer from "@/app/ui/dashboard/shifts-calendar-container";
import { MonthShiftCounts } from "@/app/ui/dashboard/monthly-count-chart";
import { WeeklyShiftsChart } from "@/app/ui/dashboard/weekly-shifts-chart";
import AdminOverview from "@/app/ui/dashboard/admin-overview";

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  return (
    <AuthWrapper allowedRoles={["admin"]}>
      <main className="mx-auto w-full max-w-[1600px] space-y-10 p-4 md:p-6 lg:p-8">
        <h1 className="text-2xl font-bold text-tx-primary">Admin Dashboard</h1>
        <AdminOverview />
        <div className="max-w-3xl">
          <ShiftsCalendarContainer searchParams={searchParams} />
        </div>
        <section aria-labelledby="reporting-title">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 id="reporting-title" className="text-xl font-bold text-tx-primary">Reporting</h2>
            <a href="/dashboard/reports" className="text-sm font-semibold text-primary underline underline-offset-2">View reports</a>
          </div>
          <div className="grid items-start gap-6 xl:grid-cols-2">
            <MonthShiftCounts />
            <WeeklyShiftsChart />
          </div>
        </section>
      </main>
    </AuthWrapper>
  );
}

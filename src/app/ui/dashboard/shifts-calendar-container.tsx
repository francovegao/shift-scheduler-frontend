import ShiftsCalendar from "./shifts-calendar";
import ShiftsCalendarList from "./shifts-calendar-list";

export default async function ShiftsCalendarContainer({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { date } = await searchParams;

  return (
    <div className="min-w-0 w-full bg-surface pb-4 px-4 rounded-md shadow-sm">
      <h3 className="text-xl font-semibold my-4">Open shifts by date</h3>
      <p className="text-xs">
        Select a date to view the corresponding open shifts
      </p>
      <ShiftsCalendar />
      <div className="flex flex-col gap-4">
        <ShiftsCalendarList dateParam={date as string} />
      </div>
    </div>
  );
}

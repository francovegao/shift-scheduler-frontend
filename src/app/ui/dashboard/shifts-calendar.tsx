'use client';

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react"
import Calendar from "react-calendar"
import 'react-calendar/dist/Calendar.css';

type ValuePiece = Date | null;

type Value = ValuePiece | [ValuePiece, ValuePiece];


export default function ShiftsCalendar() {
    const params = useSearchParams();
    const pathname = usePathname();
    const initialDate = params.get("date");
    const parsedDate = initialDate && /^\d{4}-\d{2}-\d{2}$/.test(initialDate)
      ? new Date(`${initialDate}T12:00:00`)
      : new Date();
    const [value, onChange] = useState<Value>(Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate);
    const router = useRouter();
    const selectDate = (next: Value) => {
      onChange(next);
      if (!(next instanceof Date)) return;
      const updated = new URLSearchParams(params.toString());
      const date = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-${String(next.getDate()).padStart(2, "0")}`;
      updated.set("date", date);
      router.push(`${pathname}?${updated.toString()}`, { scroll: false });
    };
  return <Calendar onChange={selectDate} value={value} />;
}

export function localDay(date: Date) {
  return [date.getFullYear().toString().padStart(4, "0"), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

export function dueStatus(dueDate: string | null, today: string) {
  if (!dueDate) return "unscheduled";
  if (dueDate === today) return "today";
  return dueDate < today ? "overdue" : "upcoming";
}

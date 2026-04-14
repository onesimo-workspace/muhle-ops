import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { format, startOfWeek, endOfWeek, addDays, addWeeks, subWeeks, isToday } from "date-fns";

type TimeBlock = {
  id: string;
  employee_name: string;
  project_name: string;
  hours_worked: number;
  overtime_hours: number;
  date_logged: string;
  status: string;
};

export function WorkforceCalendar() {
  const [view, setView] = useState<"day" | "week">("week");
  const [currentDate, setCurrentDate] = useState(new Date());
  const [entries, setEntries] = useState<TimeBlock[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    let startDate: string, endDate: string;

    if (view === "day") {
      startDate = format(currentDate, "yyyy-MM-dd");
      endDate = startDate;
    } else {
      const ws = startOfWeek(currentDate, { weekStartsOn: 1 });
      const we = endOfWeek(currentDate, { weekStartsOn: 1 });
      startDate = format(ws, "yyyy-MM-dd");
      endDate = format(we, "yyyy-MM-dd");
    }

    const { data, error } = await supabase
      .from("time_entries")
      .select(`id, date_logged, hours_worked, overtime_hours, status,
        employees!inner(first_name, last_name),
        projects!inner(name)`)
      .gte("date_logged", startDate)
      .lte("date_logged", endDate)
      .eq("is_archived", false)
      .order("date_logged");

    if (!error && data) {
      setEntries(data.map((r: Record<string, unknown>) => {
        const emp = r.employees as Record<string, unknown>;
        const proj = r.projects as Record<string, unknown>;
        return {
          id: r.id as string,
          employee_name: `${emp.first_name} ${emp.last_name}`,
          project_name: proj.name as string,
          hours_worked: r.hours_worked as number,
          overtime_hours: (r.overtime_hours as number) ?? 0,
          date_logged: r.date_logged as string,
          status: r.status as string,
        };
      }));
    }
    setLoading(false);
  }, [currentDate, view]);

  useEffect(() => { load(); }, [load]);

  const navigate = (dir: number) => {
    if (view === "day") {
      setCurrentDate(prev => addDays(prev, dir));
    } else {
      setCurrentDate(prev => dir > 0 ? addWeeks(prev, 1) : subWeeks(prev, 1));
    }
  };

  const weekDays = view === "week"
    ? Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(currentDate, { weekStartsOn: 1 }), i))
    : [currentDate];

  const getEntriesForDate = (date: Date) =>
    entries.filter(e => e.date_logged === format(date, "yyyy-MM-dd"));

  const statusColor = (status: string) => {
    switch (status) {
      case "approved": return "bg-success/10 border-success/30 text-success";
      case "rejected": return "bg-destructive/10 border-destructive/30 text-destructive";
      case "correction_requested": return "bg-warning/10 border-warning/30 text-warning";
      default: return "bg-primary/10 border-primary/30 text-primary";
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
        <CardTitle className="text-base">Workforce Timeline</CardTitle>
        <div className="flex items-center gap-2">
          <div className="flex rounded-md border">
            <Button
              variant={view === "day" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setView("day")}
              className="rounded-r-none"
            >
              Day
            </Button>
            <Button
              variant={view === "week" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setView("week")}
              className="rounded-l-none"
            >
              Week
            </Button>
          </div>
          <Button variant="outline" size="icon" onClick={() => navigate(-1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-sm font-medium min-w-[140px] text-center">
            {view === "day"
              ? format(currentDate, "EEE, dd MMM yyyy")
              : `${format(weekDays[0], "dd MMM")} — ${format(weekDays[6], "dd MMM yyyy")}`}
          </span>
          <Button variant="outline" size="icon" onClick={() => navigate(1)}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={() => setCurrentDate(new Date())}>
            Today
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="h-40 flex items-center justify-center text-muted-foreground">Loading...</div>
        ) : (
          <div className={`grid gap-3 ${view === "week" ? "grid-cols-7" : "grid-cols-1"}`}>
            {weekDays.map((day) => {
              const dayEntries = getEntriesForDate(day);
              return (
                <div
                  key={day.toISOString()}
                  className={`rounded-lg border p-3 min-h-[120px] ${isToday(day) ? "border-primary bg-primary/5" : ""}`}
                >
                  <p className={`text-xs font-medium mb-2 ${isToday(day) ? "text-primary" : "text-muted-foreground"}`}>
                    {format(day, view === "week" ? "EEE dd" : "EEEE, dd MMMM")}
                  </p>
                  {dayEntries.length === 0 ? (
                    <p className="text-xs text-muted-foreground italic">No entries</p>
                  ) : (
                    <div className="space-y-1.5">
                      {dayEntries.map((entry) => (
                        <div
                          key={entry.id}
                          className={`text-xs rounded border p-1.5 ${statusColor(entry.status)}`}
                        >
                          <p className="font-medium truncate">{entry.employee_name}</p>
                          <p className="truncate opacity-80">{entry.project_name}</p>
                          <p className="font-mono">{entry.hours_worked}h{entry.overtime_hours > 0 ? ` +${entry.overtime_hours}OT` : ""}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

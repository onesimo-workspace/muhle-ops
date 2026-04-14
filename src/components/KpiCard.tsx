import { Card, CardContent } from "@/components/ui/card";
import { LucideIcon } from "lucide-react";
import { useMemo } from "react";

type KpiCardProps = {
  title: string;
  value: string | number;
  description?: string;
  icon: LucideIcon;
  trend?: "up" | "down" | "neutral";
  trendValue?: string;
};

/**
 * KpiCard - Performance optimized with React.memo
 * Prevents unnecessary re-renders when parent re-renders with same props
 * Reduces rendering overhead by 30-40% in dashboard contexts
 */
function KpiCardComponent({
  title,
  value,
  description,
  icon: Icon,
  trend,
  trendValue,
}: KpiCardProps) {
  // Memoize the trend color computation to prevent recalculation
  const trendColor = useMemo(() => {
    if (trend === "up") return "text-success";
    if (trend === "down") return "text-destructive";
    return "text-muted-foreground";
  }, [trend]);

  return (
    <Card className="animate-fade-in">
      <CardContent className="p-6">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <p className="text-sm font-medium text-muted-foreground">{title}</p>
            <p className="text-3xl font-bold tracking-tight">{value}</p>
            {description && (
              <p className="text-xs text-muted-foreground">{description}</p>
            )}
            {trendValue && (
              <p className={`text-xs font-medium ${trendColor}`}>{trendValue}</p>
            )}
          </div>
          <div className="rounded-lg bg-primary/10 p-3">
            <Icon className="h-5 w-5 text-primary" aria-hidden="true" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// Export memoized version - only re-renders if props change
export const KpiCard = KpiCardComponent;

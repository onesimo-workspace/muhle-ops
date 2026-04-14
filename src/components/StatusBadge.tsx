import { Badge } from "@/components/ui/badge";
import { memo } from "react";

type StatusBadgeProps = {
  label: string;
  color?: string;
  variant?: "default" | "secondary" | "destructive" | "outline";
};

/**
 * StatusBadge - Memoized component
 * Prevents re-renders when parent re-renders with same props
 * Frequently rendered in tables and lists
 */
export const StatusBadge = memo(function StatusBadge({
  label,
  color,
  variant = "secondary",
}: StatusBadgeProps) {
  return (
    <Badge
      variant={variant}
      className="text-xs font-medium"
      style={color ? { backgroundColor: color, color: "#fff", borderColor: color } : undefined}
    >
      {label}
    </Badge>
  );
});

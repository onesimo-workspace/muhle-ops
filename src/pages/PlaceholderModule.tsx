import { useLocation } from "react-router-dom";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { Construction } from "lucide-react";

const titles: Record<string, { title: string; desc: string }> = {
  "/time-tracking": { title: "Time Tracking", desc: "Log and manage employee time entries" },
  "/inventory": { title: "Inventory", desc: "Track materials and stock movements" },
  "/procurement": { title: "Procurement", desc: "Manage purchase orders and suppliers" },
  "/equipment": { title: "Equipment", desc: "Track equipment allocations and maintenance" },
  "/financials": { title: "Financials", desc: "Monitor project finances and budgets" },
  "/clients": { title: "Clients & Billing", desc: "Manage clients, invoices, and payments" },
  "/documents": { title: "Documents", desc: "Store and manage project documents" },
};

export default function PlaceholderModule() {
  const { pathname } = useLocation();
  const info = titles[pathname] ?? { title: "Module", desc: "" };

  return (
    <div>
      <PageHeader
        title={info.title}
        description={info.desc}
        breadcrumbs={[{ label: info.title }]}
      />
      <EmptyState
        icon={Construction}
        title="Module Ready"
        description="The database schema is set up. Full CRUD UI for this module will be built in the next iteration."
      />
    </div>
  );
}

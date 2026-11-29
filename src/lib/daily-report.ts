import { apiRequest } from "@/lib/api";
import type { RoleId } from "@/lib/workflow";

// Mirrors dto.DailyReportResponse in colabora-be. Power is VA, money rupiah,
// durations working days.
export type DailyReport = {
  generated_at: string;
  period_start: string;
  period_end: string;
  ulp: string;
  units: string[] | null;
  summary: {
    active: number;
    active_at_start: number;
    active_power_va: number;
    completed: number;
    completed_pb: number;
    completed_pd: number;
    connected_va: number;
    connected_va_previous: number;
    payments_received: number;
    overdue: number;
    on_time_rate: number | null;
  };
  attention: {
    overdue_top_ulp: string;
    overdue_top_ulp_count: number;
    overdue_top_owner: RoleId | "";
    overdue_top_owner_count: number;
    overdue_top_vendor: string;
    drafts: number;
    oldest_draft_days: number | null;
    temporary_energize: number;
  };
  stages: Array<{
    stage: number;
    total: number;
    on_time: number;
    due_soon: number;
    overdue: number;
  }>;
  phases: {
    rows: ReportPhaseRow[] | null;
    total: ReportPhaseRow;
    by_connection: Array<{
      jenis_sambungan: string;
      count: number;
      average_days: number;
      target_days: number | null;
    }> | null;
  };
  overdue: Array<{
    id: string;
    no_permohonan: string;
    pelanggan_nama: string;
    ulp_unit: string;
    jenis_sambungan: string;
    power_va: number;
    workflow_node: string;
    stage: number;
    owner_role: RoleId;
    days_late: number;
  }>;
  ulp_rows: ReportUlpRow[] | null;
  ulp_total: ReportUlpRow;
  weeks: Array<{
    start: string;
    end: string;
    received: number;
    completed: number;
    returned: number;
  }>;
  roles: {
    date: string;
    users: number;
    completed: number;
    average: number;
    rows: Array<{
      role: RoleId;
      completed: number;
      average: number;
      open: number;
      overdue: number;
    }> | null;
  };
  profile: {
    ages: Array<{ label: string; count: number }>;
    connections: Array<{ label: string; count: number }>;
    high_priority: number;
    poles_required: number;
    pdkb_required: number;
    payments: number;
  };
};

export type ReportPhaseRow = {
  ulp: string;
  count: number;
  perencanaan: number;
  konstruksi: number;
  penutupan: number;
  total: number;
};

export type ReportUlpRow = {
  ulp: string;
  active: number;
  received: number;
  completed: number;
  connected_va: number;
  payments: number;
  overdue: number;
  on_time_rate: number | null;
};

export async function getDailyReport(ulp: string) {
  const query = ulp ? `?ulp=${encodeURIComponent(ulp)}` : "";
  return (await apiRequest<DailyReport>(`/api/permohonan/laporan-harian${query}`))
    .data;
}

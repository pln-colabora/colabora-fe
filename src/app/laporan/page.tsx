"use client";

import { useEffect, useRef, useState } from "react";

import Link from "next/link";

import {
  ArrowRight,
  CircleCheck,
  Clock3,
  Maximize,
  Minimize,
  TriangleAlert,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";

import { AppShell } from "@/components/dashboard/app-shell";
import { ErrorNotice } from "@/components/dashboard/error-notice";
import { ExportButtons } from "@/components/dashboard/export-buttons";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useApplications } from "@/hooks/use-applications";
import { useSession } from "@/hooks/use-session";
import {
  getDailyReport,
  type DailyReport,
  type ReportPhaseRow,
  type ReportUlpRow,
} from "@/lib/daily-report";
import { cn, formatApiDate } from "@/lib/utils";
import { getRole, stages, type RoleId } from "@/lib/workflow";

const ALL = "all";
const TARGET_ON_TIME = 95;

const number = (value: number, digits = 0) =>
  value.toLocaleString("id-ID", { maximumFractionDigits: digits });
const kva = (va: number) => number(va / 1000, 1);
const percent = (value: number | null) =>
  value === null ? "—" : `${number(value, 1)}%`;
function rupiah(value: number) {
  if (value >= 1e9) return `Rp ${number(value / 1e9, 2)} M`;
  if (value >= 1e6) return `Rp ${number(value / 1e6, 1)} jt`;
  return `Rp ${number(value)}`;
}
const shortDate = (value: string) =>
  formatApiDate(value, { day: "numeric", month: "short" });
// "Bagian Teknik" → "Teknik": the report tables have no room for the prefix.
const roleLabel = (role: RoleId | "") =>
  role ? getRole(role).label.replace(/^Bagian /, "") : "—";

// Status thresholds follow the ULP table legend: ≥95 good, ≥85 attention.
function rateTone(rate: number | null) {
  if (rate === null || rate >= TARGET_ON_TIME)
    return { icon: CircleCheck, text: "text-foreground", bar: "bg-success" };
  if (rate >= 85) return { icon: Clock3, text: "text-warning", bar: "bg-warning" };
  return { icon: TriangleAlert, text: "text-destructive", bar: "bg-destructive" };
}

export default function DailyReportPage() {
  const { user, error: sessionError } = useSession();
  const roleId = user?.role ?? "user";
  const [ulp, setUlp] = useState("");
  const [report, setReport] = useState<DailyReport | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const [version, setVersion] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const area = useRef<HTMLDivElement>(null);
  const { applications } = useApplications(Boolean(user));

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    setLoading(true);
    getDailyReport(ulp)
      .then((data) => {
        if (cancelled) return;
        setReport(data);
        setError(null);
      })
      .catch((requestError: unknown) => {
        if (!cancelled) setError(requestError);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user, ulp, version]);

  useEffect(() => {
    const sync = () => setFullscreen(document.fullscreenElement === area.current);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  function toggleFullscreen() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else
      area.current
        ?.requestFullscreen()
        .catch(() => toast.error("Browser menolak mode layar penuh. Tekan F11 sebagai gantinya."));
  }

  const scopeLabel = ulp || "Semua ULP";
  const exported = ulp
    ? applications.filter((application) => application.unit === ulp)
    : applications;

  return (
    <AppShell active="report" roleId={roleId} user={user}>
      <div
        ref={area}
        className={cn(
          "flex flex-col gap-4",
          fullscreen && "bg-background overflow-auto p-6",
        )}
      >
        <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
              Laporan harian
            </h1>
            <p className="text-muted-foreground mt-1 text-sm">
              {user?.unit ? `PLN ${user.unit} · ` : ""}Permohonan PB/PD ·{" "}
              {report
                ? `${shortDate(report.period_start)}–${formatApiDate(report.period_end, { day: "numeric", month: "long", year: "numeric" })} · data per ${formatApiDate(report.generated_at, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })} WIB`
                : "memuat data…"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="report-ulp" className="sr-only">
              Unit
            </label>
            <Select
              value={ulp || ALL}
              onValueChange={(value) => setUlp(value === ALL ? "" : value)}
            >
              <SelectTrigger id="report-ulp" className="bg-card h-11 w-52">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Semua ULP</SelectItem>
                {(report?.units ?? []).map((unit) => (
                  <SelectItem key={unit} value={unit}>
                    {unit}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {!fullscreen && (
              <ExportButtons
                applications={exported}
                roleId={roleId}
                scope={["Laporan harian", scopeLabel]}
              />
            )}
            <Button type="button" className="min-h-11" onClick={toggleFullscreen}>
              {fullscreen ? <Minimize aria-hidden="true" /> : <Maximize aria-hidden="true" />}
              {fullscreen ? "Keluar layar penuh" : "Layar penuh"}
            </Button>
          </div>
        </header>

        {Boolean(error || sessionError) && (
          <ErrorNotice
            error={error ?? sessionError}
            fallback="Laporan harian gagal dimuat."
            onRetry={() => setVersion((value) => value + 1)}
            retrying={loading}
            backHref="/dashboard"
          />
        )}

        {!report ? (
          !error && !sessionError && <ReportSkeleton />
        ) : (
          <div
            className={cn("flex flex-col gap-4", loading && "opacity-60")}
            aria-busy={loading}
          >
            <Attention report={report} />
            <Summary report={report} />
            <div className="grid gap-4 xl:grid-cols-[1fr_1fr_0.9fr]">
              <StagePanel report={report} />
              <PhasePanel report={report} />
              <OverduePanel report={report} />
            </div>
            <div className="grid gap-4 xl:grid-cols-[1.6fr_0.95fr_0.85fr]">
              <UlpPanel report={report} />
              <RolePanel report={report} />
              <ProfilePanel report={report} />
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}

function ReportSkeleton() {
  return (
    <div role="status" aria-label="Memuat laporan" className="flex flex-col gap-4">
      <Skeleton className="h-16 w-full" />
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <Skeleton key={item} className="h-32" />
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        {[0, 1, 2].map((item) => (
          <Skeleton key={item} className="h-80" />
        ))}
      </div>
    </div>
  );
}

function Attention({ report }: { report: DailyReport }) {
  const { attention, summary } = report;
  const items = [
    summary.overdue > 0 && {
      title: `${number(summary.overdue)} permohonan melewati SLA`,
      detail: attention.overdue_top_ulp
        ? `${number(attention.overdue_top_ulp_count)} di ${attention.overdue_top_ulp}`
        : "Lihat daftar permohonan",
    },
    attention.overdue_top_owner_count > 0 && {
      title: `${number(attention.overdue_top_owner_count)} lewat SLA di ${roleLabel(attention.overdue_top_owner)}`,
      detail: attention.overdue_top_vendor || "Bagian paling banyak terlambat",
    },
    attention.drafts > 0 && {
      title: `${number(attention.drafts)} draft impor EIS`,
      detail:
        attention.oldest_draft_days === null
          ? "Belum dilanjutkan"
          : `Belum dilanjutkan, terlama ${attention.oldest_draft_days} hari kerja`,
    },
    attention.temporary_energize > 0 && {
      title: `${number(attention.temporary_energize)} pelanggan nyala sementara`,
      detail: "Belum dinyalakan tetap",
    },
  ].filter((item): item is { title: string; detail: string } => Boolean(item));

  if (!items.length) {
    return (
      <section
        aria-label="Perlu perhatian"
        className="border-success-border bg-success-surface text-success flex items-center gap-2 rounded-lg border px-5 py-3 text-sm font-semibold"
      >
        <CircleCheck className="size-4" aria-hidden="true" />
        Tidak ada permohonan yang melewati SLA atau tertunda.
      </section>
    );
  }
  return (
    <section
      aria-label="Perlu perhatian"
      className="border-warning-border bg-warning-surface grid gap-x-4 gap-y-3 rounded-lg border py-3 sm:grid-cols-2 xl:grid-cols-4"
    >
      {items.map((item) => (
        <div key={item.title} className="flex gap-2 pr-3 pl-5">
          <TriangleAlert className="text-warning mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <div className="min-w-0 text-sm">
            <p className="font-semibold">{item.title}</p>
            <p className="text-muted-foreground">{item.detail}</p>
          </div>
        </div>
      ))}
    </section>
  );
}

function Metric({
  icon: Icon,
  label,
  value,
  unit,
  caption,
  tone,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  unit: string;
  caption: string;
  tone: string;
}) {
  return (
    <div className="bg-card rounded-lg px-5 py-5">
      <p className="inline-flex items-center gap-2 text-sm font-medium">
        <Icon className={cn("size-4 shrink-0", tone)} aria-hidden="true" />
        {label}
      </p>
      <p className="mt-1.5 flex items-baseline gap-1.5">
        <span className={cn("text-3xl font-semibold tabular-nums", tone)}>{value}</span>
        <span className="text-muted-foreground text-sm font-medium">{unit}</span>
      </p>
      <p className="text-muted-foreground mt-1 text-sm">{caption}</p>
    </div>
  );
}

function Summary({ report }: { report: DailyReport }) {
  const { summary } = report;
  const change = summary.active - summary.active_at_start;
  const growth =
    summary.connected_va_previous > 0
      ? ((summary.connected_va - summary.connected_va_previous) / summary.connected_va_previous) * 100
      : null;
  return (
    <section aria-label="Ringkasan" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Metric
        icon={Clock3}
        tone="text-warning"
        label="Dalam proses"
        value={number(summary.active)}
        unit="permohonan"
        caption={`${change >= 0 ? "+" : ""}${number(change)} sejak ${shortDate(report.period_start)} · ${kva(summary.active_power_va)} kVA menunggu`}
      />
      <Metric
        icon={CircleCheck}
        tone="text-success"
        label="Selesai bulan ini"
        value={number(summary.completed)}
        unit="permohonan"
        caption={`${number(summary.completed_pb)} pasang baru · ${number(summary.completed_pd)} perubahan daya`}
      />
      <Metric
        icon={Zap}
        tone="text-primary"
        label="Daya tersambung"
        value={kva(summary.connected_va)}
        unit="kVA"
        caption={`${growth === null ? "Belum ada pembanding bulan lalu" : `${growth >= 0 ? "+" : ""}${number(growth, 0)}% dari bulan lalu`} · ${rupiah(summary.payments_received)} diterima`}
      />
      <Metric
        icon={TriangleAlert}
        tone={summary.overdue > 0 ? "text-destructive" : "text-foreground"}
        label="Over SLA"
        value={number(summary.overdue)}
        unit="permohonan"
        caption={`${percent(summary.on_time_rate)} tepat SLA · target ${TARGET_ON_TIME}%`}
      />
    </section>
  );
}

function Panel({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="bg-card flex min-w-0 flex-col gap-2.5 rounded-lg border px-5 py-3">
      <div className="flex items-end justify-between gap-3 border-b pb-2">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-semibold whitespace-nowrap">{title}</h2>
          <p className="text-muted-foreground text-sm">{subtitle}</p>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function Legend({ items }: { items: Array<[string, string]> }) {
  return (
    <div className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-sm">
      {items.map(([label, color]) => (
        <span key={label} className="inline-flex items-center gap-1.5">
          <span className={cn("size-2.5 rounded-sm", color)} aria-hidden="true" />
          {label}
        </span>
      ))}
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="text-muted-foreground py-4 text-sm">{children}</p>;
}

function StagePanel({ report }: { report: DailyReport }) {
  const max = Math.max(1, ...report.stages.map((stage) => stage.total));
  return (
    <Panel
      title="Permohonan per tahap"
      subtitle={`${number(report.summary.active)} sedang berjalan`}
      action={
        <Legend
          items={[
            ["Aman", "bg-chart-2"],
            ["≤ 2 hari", "bg-warning-border"],
            ["Lewat SLA", "bg-destructive"],
          ]}
        />
      }
    >
      <ol className="divide-y">
        {report.stages.map((stage) => {
          const label = stages.find((item) => item.id === stage.stage)?.shortLabel ?? `Tahap ${stage.stage}`;
          return (
            <li key={stage.stage} className="flex items-center gap-3 py-0.5 text-sm">
              <span className="text-muted-foreground w-3 tabular-nums">{stage.stage}</span>
              <span className={cn("w-28 truncate", stage.overdue >= 3 ? "font-semibold" : "font-medium")}>{label}</span>
              <span className="flex h-3.5 flex-1 gap-0.5 overflow-hidden" aria-hidden="true">
                {(
                  [
                    [stage.on_time, "bg-chart-2"],
                    [stage.due_soon, "bg-warning-border"],
                    [stage.overdue, "bg-destructive"],
                  ] as const
                ).map(([value, color]) =>
                  value ? (
                    <span key={color} className={color} style={{ width: `${(value / max) * 100}%` }} />
                  ) : null,
                )}
              </span>
              <span className="font-display w-8 text-right font-semibold tabular-nums">{stage.total}</span>
              <span className={cn("w-24 text-right", stage.overdue ? "text-destructive font-medium" : "text-muted-foreground")}>
                {stage.overdue ? `${stage.overdue} lewat SLA` : "–"}
              </span>
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}

function PhaseBar({ row, max }: { row: ReportPhaseRow; max: number }) {
  return (
    <span className="flex h-6 flex-1 gap-0.5 overflow-hidden" aria-hidden="true">
      {(
        [
          [row.perencanaan, "bg-chart-2"],
          [row.konstruksi, "bg-chart-1"],
          [row.penutupan, "bg-chart-3"],
        ] as const
      ).map(([value, color]) =>
        value ? (
          <span
            key={color}
            className={cn("text-primary-foreground flex items-center justify-center text-xs font-semibold", color)}
            style={{ width: `${(value / max) * 100}%` }}
          >
            {value / max > 0.12 ? number(value, 1) : ""}
          </span>
        ) : null,
      )}
    </span>
  );
}

function PhasePanel({ report }: { report: DailyReport }) {
  const rows = report.phases.rows ?? [];
  const all = report.phases.total.count ? [...rows, report.phases.total] : rows;
  const max = Math.max(1, ...all.map((row) => row.total));
  return (
    <Panel
      title="Ke mana waktu habis"
      subtitle={`Rata-rata hari kerja bayar → selesai, ${number(report.phases.total.count)} permohonan`}
    >
      <Legend
        items={[
          ["Perencanaan (1–3)", "bg-chart-2"],
          ["Konstruksi (4–5)", "bg-chart-1"],
          ["Penyalaan (6–7)", "bg-chart-3"],
        ]}
      />
      {all.length === 0 ? (
        <Empty>Belum ada permohonan selesai bulan ini.</Empty>
      ) : (
        <ul className="flex flex-col gap-2">
          {all.map((row) => {
            const total = row === report.phases.total;
            return (
              <li key={row.ulp || "total"} className="flex items-center gap-3 text-sm">
                <span className={cn("w-32 truncate", total ? "font-semibold" : "font-medium")}>
                  {total ? "Total" : row.ulp}
                </span>
                <PhaseBar row={row} max={max} />
                <span className="font-display w-16 text-right font-semibold tabular-nums">
                  {number(row.total, 1)} hari
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {(report.phases.by_connection ?? []).length > 0 && (
        <dl className="grid grid-cols-3 gap-3 border-t pt-2 text-sm">
          {(report.phases.by_connection ?? []).slice(0, 3).map((item) => (
            <div key={item.jenis_sambungan}>
              <dt className="text-muted-foreground truncate">{item.jenis_sambungan}</dt>
              <dd className="font-semibold">
                {number(item.average_days, 1)} hari
                {item.target_days !== null && (
                  <span className="text-muted-foreground font-normal"> · SLA {item.target_days}</span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </Panel>
  );
}

function OverduePanel({ report }: { report: DailyReport }) {
  const items = report.overdue.slice(0, 4);
  return (
    <Panel
      title="Paling lama melewati SLA"
      subtitle={`${items.length} dari ${number(report.summary.overdue)} permohonan`}
      action={
        report.summary.overdue > 0 ? (
          <Link href="/dashboard?view=all" className="text-primary inline-flex min-h-11 items-center gap-1.5 text-sm font-medium hover:underline">
            Lihat semua <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        ) : null
      }
    >
      {items.length === 0 ? (
        <Empty>Tidak ada permohonan yang melewati SLA.</Empty>
      ) : (
        <ul className="divide-y">
          {items.map((item) => (
            <li key={item.id}>
              <Link href={`/permohonan/${item.id}`} className="hover:bg-muted/40 flex items-center gap-3 py-1">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{item.pelanggan_nama}</span>
                  <span className="text-muted-foreground block truncate text-sm">
                    {stages.find((stage) => stage.id === item.stage)?.shortLabel ?? `Tahap ${item.stage}`} ·{" "}
                    {roleLabel(item.owner_role)} · {item.ulp_unit} · {kva(item.power_va)} kVA
                  </span>
                </span>
                <span className="font-display text-destructive shrink-0 font-semibold">{item.days_late} hari</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function UlpPanel({ report }: { report: DailyReport }) {
  const rows: Array<ReportUlpRow & { total?: boolean }> = [
    ...(report.ulp_rows ?? []),
    ...((report.ulp_rows ?? []).length > 1 ? [{ ...report.ulp_total, total: true }] : []),
  ];
  const peak = Math.max(1, ...report.weeks.flatMap((week) => [week.received, week.completed]));
  const returned = report.weeks.reduce((sum, week) => sum + week.returned, 0);
  return (
    <Panel title="Kinerja per ULP" subtitle={`${shortDate(report.period_start)}–${shortDate(report.period_end)} · target tepat SLA ${TARGET_ON_TIME}%`}>
      <div className="overflow-x-auto rounded-md border">
        <table className="w-full text-sm tabular-nums">
          <thead className="bg-muted text-muted-foreground">
            <tr className="[&>th]:px-2 [&>th]:py-1 [&>th]:text-right [&>th]:font-medium">
              <th className="!text-left">Unit</th>
              <th>Proses</th>
              <th>Masuk</th>
              <th>Selesai</th>
              <th>kVA</th>
              <th>Biaya</th>
              <th>Tepat SLA</th>
              <th>Over</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const tone = rateTone(row.on_time_rate);
              return (
                <tr
                  key={row.total ? "total" : row.ulp}
                  className={cn(
                    "border-t [&>td]:px-2 [&>td]:py-0.5 [&>td]:text-right",
                    row.total && "bg-muted border-t-2 font-semibold",
                  )}
                >
                  <td className={cn("!text-left whitespace-nowrap", !row.total && "font-medium")}>
                    {row.total ? "Total" : row.ulp}
                  </td>
                  <td>{number(row.active)}</td>
                  <td>{number(row.received)}</td>
                  <td>{number(row.completed)}</td>
                  <td>{kva(row.connected_va)}</td>
                  <td className="whitespace-nowrap">{rupiah(row.payments)}</td>
                  <td className={cn("font-semibold whitespace-nowrap", tone.text)}>
                    <span className="inline-flex items-center gap-1.5">
                      <tone.icon className="size-3.5" aria-hidden="true" />
                      {percent(row.on_time_rate)}
                    </span>
                  </td>
                  <td className={cn(row.overdue >= 3 && "text-destructive font-semibold")}>{number(row.overdue)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-muted-foreground text-sm font-medium">Arus per minggu</p>
          <div className="flex items-center gap-4">
            <Legend
              items={[
                ["Masuk", "bg-chart-1"],
                ["Selesai", "bg-chart-3"],
              ]}
            />
            {returned > 0 && <span className="text-muted-foreground text-sm">Dikembalikan NPS: {returned}</span>}
          </div>
        </div>
        <ul className="mt-1 grid auto-cols-fr grid-flow-col gap-2">
          {report.weeks.map((week) => (
            <li key={week.start} className="flex flex-col items-center gap-1 text-sm">
              <span className="flex h-9 items-end gap-1" aria-label={`${week.received} masuk, ${week.completed} selesai`}>
                {(
                  [
                    [week.received, "bg-chart-1"],
                    [week.completed, "bg-chart-3"],
                  ] as const
                ).map(([value, color]) => (
                  <span key={color} className="flex flex-col items-center gap-0.5">
                    <span className="text-xs font-semibold tabular-nums">{value}</span>
                    <span className={cn("w-6 rounded-t-sm", color)} style={{ height: `${Math.max(2, (value / peak) * 18)}px` }} />
                  </span>
                ))}
              </span>
              <span className="text-muted-foreground text-xs">
                {week.start === week.end
                  ? shortDate(week.start)
                  : `${formatApiDate(week.start, { day: "numeric" })}–${shortDate(week.end)}`}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </Panel>
  );
}

function RolePanel({ report }: { report: DailyReport }) {
  const rows = report.roles.rows ?? [];
  const shown = rows.slice(0, 5);
  const rest = rows.slice(5);
  const other = rest.length
    ? {
        role: `Lainnya (${rest.length} bagian)`,
        completed: rest.reduce((sum, row) => sum + row.completed, 0),
        average: rest.reduce((sum, row) => sum + row.average, 0),
        open: rest.reduce((sum, row) => sum + row.open, 0),
        overdue: rest.reduce((sum, row) => sum + row.overdue, 0),
      }
    : null;
  const total = {
    role: `Total · ${report.roles.users} pengguna`,
    completed: report.roles.completed,
    average: report.roles.average,
    open: rows.reduce((sum, row) => sum + row.open, 0),
    overdue: rows.reduce((sum, row) => sum + row.overdue, 0),
  };
  const lines = [
    ...shown.map((row) => ({ ...row, role: roleLabel(row.role) })),
    ...(other ? [other] : []),
  ];
  return (
    <Panel
      title="Kinerja harian per bagian"
      subtitle={`${formatApiDate(report.roles.date, { weekday: "long", day: "numeric", month: "short" })} · ± selisih dari rata-rata 5 hari kerja`}
    >
      {lines.length === 0 ? (
        <Empty>Belum ada kegiatan tercatat.</Empty>
      ) : (
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full text-sm tabular-nums">
            <thead className="bg-muted text-muted-foreground">
              <tr className="[&>th]:px-2 [&>th]:py-1 [&>th]:text-right [&>th]:font-medium">
                <th className="!text-left">Bagian</th>
                <th>Kemarin</th>
                <th>Terbuka</th>
                <th>Over</th>
              </tr>
            </thead>
            <tbody>
              {[...lines, { ...total, isTotal: true }].map((row) => {
                const diff = Math.round(row.completed - row.average);
                const isTotal = "isTotal" in row;
                return (
                  <tr
                    key={row.role}
                    className={cn("border-t [&>td]:px-2 [&>td]:py-0.5 [&>td]:text-right", isTotal && "bg-muted border-t-2 font-semibold")}
                  >
                    <td className={cn("!text-left whitespace-nowrap", !isTotal && (row.overdue >= 3 ? "font-semibold" : "font-medium"))}>{row.role}</td>
                    <td className="whitespace-nowrap">
                      <span className="font-semibold">{number(row.completed)}</span>{" "}
                      <span
                        className={cn(
                          "inline-block w-5 text-left text-xs font-medium",
                          diff > 0 ? "text-success" : diff < 0 ? "text-destructive" : "text-muted-foreground",
                        )}
                      >
                        {diff > 0 ? `+${diff}` : diff < 0 ? `−${-diff}` : "0"}
                      </span>
                    </td>
                    <td>{number(row.open)}</td>
                    <td className={cn(row.overdue ? "text-destructive" : "text-muted-foreground", row.overdue >= 3 && "font-semibold")}>
                      {row.overdue || "–"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}

function ProfilePanel({ report }: { report: DailyReport }) {
  const { profile } = report;
  const maxAge = Math.max(1, ...profile.ages.map((age) => age.count));
  const ageColors = ["bg-chart-2", "bg-chart-2", "bg-warning-border", "bg-warning-border", "bg-destructive"];
  return (
    <Panel
      title="Profil permohonan aktif"
      subtitle={`${number(report.summary.active)} aktif · umur sejak bayar (hari kerja)`}
    >
      <ul className="flex flex-col gap-0.5">
        {profile.ages.map((age, index) => (
          <li key={age.label} className="flex items-center gap-2 text-sm">
            <span className="w-14">{age.label}</span>
            <span className="flex-1">
              <span className={cn("block h-2.5 rounded-sm", ageColors[index])} style={{ width: `${Math.max(2, (age.count / maxAge) * 100)}%` }} />
            </span>
            <span className="w-8 text-right font-semibold tabular-nums">{age.count}</span>
          </li>
        ))}
      </ul>
      <dl className="grid grid-cols-4 gap-2 border-t pt-2" aria-label="Jenis sambungan">
        {profile.connections.map((item) => (
          <div key={item.label} className="flex flex-col-reverse">
            <dt className="text-muted-foreground truncate text-sm" title={item.label}>
              {item.label.replace("PLG ", "").replace(" GWNG", "")}
            </dt>
            <dd className="font-display text-base font-semibold">{number(item.count)}</dd>
          </div>
        ))}
      </dl>
      <dl className="grid grid-cols-3 gap-2 border-t pt-2">
        {(
          [
            ["Prioritas tinggi", profile.high_priority],
            ["Butuh tiang", profile.poles_required],
            ["Perlu PDKB", profile.pdkb_required],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="flex flex-col-reverse">
            <dt className="text-muted-foreground text-sm">{label}</dt>
            <dd className="font-display text-base font-semibold">{number(value)}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}

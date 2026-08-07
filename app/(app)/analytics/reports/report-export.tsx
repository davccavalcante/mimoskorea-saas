"use client";

import { Button } from "@/components/ui/button";

export interface ReportRow {
  key: string;
  value: number;
  pct: number;
}

/**
 * Exports the builder's current result (the same rows shown in the table) to
 * CSV or JSON, generated on the client from the already rendered data (no
 * re-fetch). The file name carries dimension/metric/period.
 */
export function ReportExport({
  rows,
  metricLabel,
  dimensionLabel,
  rangeLabel,
}: {
  rows: ReportRow[];
  metricLabel: string;
  dimensionLabel: string;
  rangeLabel: string;
}) {
  if (rows.length === 0) return null;

  const filename = `relatorio-${dimensionLabel}-${metricLabel}-${rangeLabel}`
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

  const download = (content: string, ext: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${filename}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const toCsv = () => {
    const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
    const header = [dimensionLabel, metricLabel, "% do total"]
      .map(esc)
      .join(",");
    const lines = rows.map((r) =>
      [esc(r.key), String(r.value), r.pct.toFixed(1)].join(","),
    );
    download([header, ...lines].join("\n"), "csv", "text/csv;charset=utf-8");
  };

  const toJson = () => {
    download(
      JSON.stringify(
        {
          dimension: dimensionLabel,
          metric: metricLabel,
          range: rangeLabel,
          rows,
        },
        null,
        2,
      ),
      "json",
      "application/json",
    );
  };

  return (
    <div className="flex gap-2">
      <Button size="sm" variant="outline" onClick={toCsv}>
        Exportar CSV
      </Button>
      <Button size="sm" variant="outline" onClick={toJson}>
        Exportar JSON
      </Button>
    </div>
  );
}

import { daysUntil, formatDate, stockStatusLabels } from "@/lib/labels";

export interface ItvReportItem {
  id: string;
  brand: string;
  model: string;
  year?: number | null;
  license_plate?: string | null;
  vin?: string | null;
  location?: string | null;
  status: string;
  next_itv_date?: string | null;
  notes?: string | null;
}

export function getItvSituation(nextItvDate?: string | null): {
  label: string;
  urgency: "expired" | "urgent" | "soon" | "missing" | "ok";
  days: number | null;
} {
  const days = daysUntil(nextItvDate);
  if (days === null) return { label: "Sin fecha de ITV", urgency: "missing", days: null };
  if (days < 0) return { label: `Vencida hace ${Math.abs(days)} d`, urgency: "expired", days };
  if (days === 0) return { label: "Caduca HOY", urgency: "urgent", days };
  if (days <= 7) return { label: `Caduca en ${days} d`, urgency: "urgent", days };
  if (days <= 30) return { label: `Caduca en ${days} d`, urgency: "soon", days };
  return { label: `En ${days} d`, urgency: "ok", days };
}

export function ItvReportSheet({
  items,
  filterLabel,
  summary,
}: {
  items: ItvReportItem[];
  filterLabel: string;
  summary: { expired: number; soon: number; missing: number };
}) {
  const cell = {
    border: "1px solid #ccc",
    padding: "4px 6px",
    textAlign: "left" as const,
    verticalAlign: "top" as const,
  };

  const badgeStyle = (urgency: ReturnType<typeof getItvSituation>["urgency"]) => {
    if (urgency === "expired") return { background: "#fee2e2", color: "#991b1b", fontWeight: 700 };
    if (urgency === "urgent") return { background: "#fef3c7", color: "#92400e", fontWeight: 700 };
    if (urgency === "soon") return { background: "#dbeafe", color: "#1e40af", fontWeight: 600 };
    if (urgency === "missing") return { background: "#f3f4f6", color: "#374151", fontWeight: 600 };
    return {};
  };

  return (
    <div style={{ fontFamily: "Arial, sans-serif", fontSize: 10, color: "#000" }}>
      <style>{`@media print { @page { size: A4 landscape; margin: 10mm; } tr { break-inside: avoid; } thead { display: table-header-group; } }`}</style>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          borderBottom: "2px solid #000",
          paddingBottom: 6,
          marginBottom: 10,
        }}
      >
        <div>
          <div style={{ fontSize: 16, fontWeight: 700 }}>Orlando Cars — Informe de control de ITV</div>
          <div style={{ fontSize: 10, color: "#333", marginTop: 2 }}>Criterio: {filterLabel}</div>
        </div>
        <div style={{ textAlign: "right", fontSize: 10 }}>
          <div>
            <b>Total vehículos:</b> {items.length} &nbsp;|&nbsp; <b>Vencidas:</b> {summary.expired} &nbsp;|&nbsp;{" "}
            <b>Próximas:</b> {summary.soon} &nbsp;|&nbsp; <b>Sin fecha:</b> {summary.missing}
          </div>
          <div style={{ color: "#555", marginTop: 2 }}>Generado: {new Date().toLocaleString("es-ES")}</div>
        </div>
      </div>

      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ background: "#eee" }}>
            {["#", "Matrícula", "Vehículo", "Bastidor (VIN)", "Ubicación", "Estado", "Fecha ITV", "Situación", "Notas / Revisión"].map(
              (h) => (
                <th key={h} style={cell}>
                  {h}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {items.map((v, i) => {
            const sit = getItvSituation(v.next_itv_date);
            return (
              <tr key={v.id}>
                <td style={cell}>{i + 1}</td>
                <td style={{ ...cell, fontWeight: 700, fontFamily: "monospace" }}>{v.license_plate || "—"}</td>
                <td style={cell}>
                  {v.brand} {v.model}
                  {v.year ? ` (${v.year})` : ""}
                </td>
                <td style={{ ...cell, fontFamily: "monospace", fontSize: 9 }}>{v.vin || "—"}</td>
                <td style={cell}>{v.location || "—"}</td>
                <td style={cell}>{(stockStatusLabels as Record<string, string>)[v.status] ?? v.status}</td>
                <td style={cell}>{v.next_itv_date ? formatDate(v.next_itv_date) : "—"}</td>
                <td style={{ ...cell, ...badgeStyle(sit.urgency) }}>{sit.label}</td>
                <td style={{ ...cell, minWidth: 140 }}>{v.notes || ""}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div
        style={{
          marginTop: 18,
          paddingTop: 10,
          borderTop: "1px dashed #999",
          display: "flex",
          justifyContent: "space-between",
          fontSize: 10,
          color: "#333",
        }}
      >
        <div>Entregado a (Responsable): ________________________________________</div>
        <div>Fecha y firma: ____________________________</div>
      </div>
    </div>
  );
}

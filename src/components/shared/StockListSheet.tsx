import { daysUntil, formatCurrency, formatDate, fuelTypeLabels, stockStatusLabels, transmissionLabels } from "@/lib/labels";

export function StockListSheet({ items, filterLabel }: { items: any[]; filterLabel: string }) {
  const cell = { border: "1px solid #ccc", padding: "3px 5px", textAlign: "left" as const, verticalAlign: "top" as const };
  return (
    <div style={{ fontFamily: "Arial, sans-serif", fontSize: 9, color: "#000" }}>
      <style>{"@media print { @page { size: A4 landscape; margin: 10mm; } tr { break-inside: avoid; } thead { display: table-header-group; } }"}</style>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", borderBottom: "2px solid #000", paddingBottom: 4, marginBottom: 8 }}>
        <div>
          <div style={{ fontSize: 16, fontWeight: 700 }}>Orlando Cars — Listado de stock</div>
          <div>Filtro: {filterLabel}</div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div>{items.length} vehículos</div>
          <div>Generado: {new Date().toLocaleString("es-ES")}</div>
        </div>
      </div>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ background: "#eee" }}>
            {["#", "Matrícula", "Vehículo", "Bastidor", "F. matric.", "Km", "CV", "Combustible", "Cambio", "Estado", "ITV", "BATE", "Seguro", "Precio venta"].map((h) => (
              <th key={h} style={cell}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((s, i) => {
            const d = daysUntil(s.next_itv_date);
            return (
              <tr key={s.id}>
                <td style={cell}>{i + 1}</td>
                <td style={{ ...cell, fontWeight: 700 }}>{s.license_plate || "—"}</td>
                <td style={cell}>{s.brand} {s.model}</td>
                <td style={cell}>{s.vin || "—"}</td>
                <td style={cell}>{s.first_registration_date ? formatDate(s.first_registration_date) : s.year || "—"}</td>
                <td style={cell}>{s.mileage != null ? Number(s.mileage).toLocaleString("es-ES") : "—"}</td>
                <td style={cell}>{s.horsepower ?? "—"}</td>
                <td style={cell}>{s.fuel_type ? (fuelTypeLabels as any)[s.fuel_type] : "—"}</td>
                <td style={cell}>{s.transmission ? (transmissionLabels as any)[s.transmission] : "—"}</td>
                <td style={cell}>{(stockStatusLabels as any)[s.status] ?? s.status}</td>
                <td style={cell}>{s.next_itv_date ? `${formatDate(s.next_itv_date)}${d !== null && d < 0 ? " (vencida)" : ""}` : "Sin ITV"}</td>
                <td style={cell}>{s.bate_date ? formatDate(s.bate_date) : "—"}</td>
                <td style={cell}>{s.insured ? "Sí" : "No"}</td>
                <td style={cell}>{formatCurrency(s.selling_price)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

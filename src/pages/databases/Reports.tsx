import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "react-router-dom";
import { Search, Car, Wrench, Package, Calendar, FileText, Download, AlertTriangle, Shield } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { ItvReportSheet, getItvSituation, type ItvReportItem } from "@/components/shared/ItvReportSheet";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useStock, useWorkshop, useSpareParts } from "@/hooks/data/useDealership";
import { usePermissions } from "@/hooks/usePermissions";
import {
  daysUntil,
  formatCurrency,
  formatDate,
  workshopStatusLabels,
  workshopStatusTone,
  sparePartStatusLabels,
  sparePartStatusTone,
  fuelTypeLabels,
  transmissionLabels,
  stockStatusLabels,
  stockStatusTone,
  listingStatusLabels,
  listingStatusTone,
} from "@/lib/labels";

function normalizePlate(s: string) {
  return (s || "").replace(/\s|-/g, "").toUpperCase();
}

export default function ReportsPage({ forceItv = false }: { forceItv?: boolean }) {
  const { canView } = usePermissions();
  const canViewVehicleReports = !forceItv && canView("reports");
  const [searchParams, setSearchParams] = useSearchParams();
  const [tab, setTab] = useState<"vehicle" | "itv">(
    !canViewVehicleReports || searchParams.get("tab") === "itv" ? "itv" : "vehicle",
  );

  useEffect(() => {
    if (!canViewVehicleReports) {
      setTab("itv");
      return;
    }
    const param = searchParams.get("tab");
    if (param === "itv" || param === "vehicle") setTab(param);
  }, [searchParams, canViewVehicleReports]);

  const onTabChange = (next: string) => {
    if (!canViewVehicleReports) return;
    const t = next === "itv" ? "itv" : "vehicle";
    setTab(t);
    setSearchParams(t === "itv" ? { tab: "itv" } : {}, { replace: true });
  };

  const { data: stock = [] } = useStock();
  const { data: workshop = [] } = useWorkshop();
  const { data: spareParts = [] } = useSpareParts();

  const [query, setQuery] = useState("");
  const [searched, setSearched] = useState("");

  // ITV report filters
  const [horizon, setHorizon] = useState<"30" | "60" | "90" | "expired" | "all">("30");
  const [includeMissing, setIncludeMissing] = useState(true);
  const [excludeSold, setExcludeSold] = useState(true);
  const [itvSearch, setItvSearch] = useState("");

  const matches = useMemo(() => {
    const q = normalizePlate(searched);
    if (!q) return [];
    return (stock as any[]).filter((v) => normalizePlate(v.license_plate || "").includes(q));
  }, [stock, searched]);

  const vehicle = matches[0];

  const vehicleWorkshop = useMemo(
    () => (vehicle ? (workshop as any[]).filter((w) => w.vehicle_id === vehicle.id) : []),
    [workshop, vehicle],
  );
  const vehicleSpareParts = useMemo(
    () => (vehicle ? (spareParts as any[]).filter((p) => p.vehicle_id === vehicle.id) : []),
    [spareParts, vehicle],
  );

  const totalWorkshopCost = vehicleWorkshop.reduce((sum, t) => sum + Number(t.cost || 0), 0);
  const totalPartsCost = vehicleSpareParts.reduce((sum, p) => sum + Number(p.cost || 0), 0);
  const totalCost = totalWorkshopCost + totalPartsCost;

  const itvItems = useMemo(() => {
    const q = itvSearch.trim().toLowerCase();
    const maxDays = horizon === "30" ? 30 : horizon === "60" ? 60 : horizon === "90" ? 90 : horizon === "expired" ? -1 : null;

    const list = (stock as ItvReportItem[]).filter((v) => {
      if (excludeSold && v.status === "sold") return false;
      if (q) {
        const hay = `${v.license_plate ?? ""} ${v.brand} ${v.model} ${v.location ?? ""} ${v.vin ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      const d = daysUntil(v.next_itv_date);
      if (d === null) return includeMissing;
      if (horizon === "all") return true;
      if (horizon === "expired") return d < 0;
      return maxDays !== null && d <= maxDays;
    });

    // Sort: expired first (most overdue), then soonest to expire, then missing ITV
    return [...list].sort((a, b) => {
      const da = daysUntil(a.next_itv_date);
      const db = daysUntil(b.next_itv_date);
      if (da === null && db === null) return `${a.brand} ${a.model}`.localeCompare(`${b.brand} ${b.model}`);
      if (da === null) return 1;
      if (db === null) return -1;
      return da - db;
    });
  }, [stock, horizon, includeMissing, excludeSold, itvSearch]);

  const itvSummary = useMemo(() => {
    let expired = 0;
    let urgent = 0;
    let soon = 0;
    let missing = 0;
    for (const v of itvItems) {
      const d = daysUntil(v.next_itv_date);
      if (d === null) missing++;
      else if (d < 0) expired++;
      else {
        soon++;
        if (d <= 7) urgent++;
      }
    }
    return { expired, urgent, soon, missing };
  }, [itvItems]);

  const itvFilterLabel = useMemo(() => {
    const horizonText =
      horizon === "expired"
        ? "Solo ITV vencida"
        : horizon === "all"
          ? "Todo el stock"
          : `ITV vencida o caduca en ≤ ${horizon} días`;
    const extras = [
      excludeSold ? "Excluye vendidos" : "Incluye vendidos",
      includeMissing ? "Incluye sin fecha" : "Solo con fecha",
      itvSearch.trim() ? `Filtro: "${itvSearch.trim()}"` : "",
    ].filter(Boolean);
    return `${horizonText} · ${extras.join(" · ")}`;
  }, [horizon, excludeSold, includeMissing, itvSearch]);

  function downloadItvCsv() {
    if (!itvItems.length) return;
    const esc = (val: unknown) => `"${String(val ?? "").replace(/"/g, '""')}"`;
    const headers = ["#", "Matrícula", "Marca", "Modelo", "Año", "Bastidor", "Ubicación", "Estado", "Fecha ITV", "Situación", "Notas"];
    const rows = itvItems.map((v, i) => {
      const sit = getItvSituation(v.next_itv_date);
      return [
        i + 1,
        v.license_plate ?? "",
        v.brand,
        v.model,
        v.year ?? "",
        v.vin ?? "",
        v.location ?? "",
        (stockStatusLabels as Record<string, string>)[v.status] ?? v.status,
        v.next_itv_date ? formatDate(v.next_itv_date) : "",
        sit.label,
        v.notes ?? "",
      ]
        .map(esc)
        .join(";");
    });
    const csv = "\uFEFF" + [headers.map(esc).join(";"), ...rows].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `informe-itv-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setSearched(query);
  }

  function printReport() {
    setTimeout(() => window.print(), 50);
  }

  const printRoot = typeof document !== "undefined" ? document.getElementById("print-root") : null;

  return (
    <div className="flex h-full flex-col">
      <PageHeader
        title="Informes"
        description={
          tab === "itv"
            ? "Listado de vehículos pendientes de ITV para entregar al responsable."
            : "Consulta el historial completo de un vehículo por su matrícula."
        }
        actions={
          tab === "itv" ? (
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={downloadItvCsv} disabled={!itvItems.length}>
                <Download className="mr-1.5 h-4 w-4" /> Descargar CSV
              </Button>
              <Button size="sm" onClick={printReport} disabled={!itvItems.length}>
                <FileText className="mr-1.5 h-4 w-4" /> Imprimir / PDF ({itvItems.length})
              </Button>
            </div>
          ) : vehicle ? (
            <Button variant="outline" size="sm" onClick={printReport}>
              <FileText className="mr-2 h-4 w-4" /> Imprimir / PDF
            </Button>
          ) : null
        }
      />

      <div className="flex-1 overflow-auto p-6">
        <Tabs value={tab} onValueChange={onTabChange} className="space-y-6">
          <TabsList>
            {canViewVehicleReports && (
              <TabsTrigger value="vehicle" className="gap-1.5">
                <Car className="h-4 w-4" /> Por vehículo (matrícula)
              </TabsTrigger>
            )}
            <TabsTrigger value="itv" className="gap-1.5">
              <Shield className="h-4 w-4" /> Informe de ITV
            </TabsTrigger>
          </TabsList>

          <TabsContent value="vehicle" className="space-y-6">
            <form onSubmit={submit} className="flex max-w-xl items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value.toUpperCase())}
                  placeholder="Introduce la matrícula (ej. 2354LHB)"
                  className="pl-9 uppercase"
                />
              </div>
              <Button type="submit">Buscar</Button>
            </form>

        {!searched && (
          <div className="rounded-lg border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
            Introduce una matrícula para generar el informe del vehículo.
          </div>
        )}

        {searched && !vehicle && (
          <div className="rounded-lg border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
            No se ha encontrado ningún vehículo con la matrícula <span className="font-mono font-medium">{searched}</span>.
          </div>
        )}

        {vehicle && (
          <div className="space-y-6">
            {/* Vehicle summary */}
            <Card>
              <CardHeader className="flex flex-row items-start justify-between gap-4">
                <div>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Car className="h-5 w-5 text-primary" />
                    {vehicle.brand} {vehicle.model}
                    {vehicle.year ? <span className="text-muted-foreground">· {vehicle.year}</span> : null}
                  </CardTitle>
                  <p className="mt-1 font-mono text-sm text-muted-foreground">
                    {vehicle.license_plate || "—"}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <StatusBadge label={stockStatusLabels[vehicle.status] ?? vehicle.status} tone={stockStatusTone[vehicle.status]} />
                  <StatusBadge label={listingStatusLabels[vehicle.listing_status] ?? vehicle.listing_status} tone={listingStatusTone[vehicle.listing_status]} />
                </div>
              </CardHeader>
              <CardContent>
                <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
                  <div>
                    <dt className="text-muted-foreground">Combustible</dt>
                    <dd className="font-medium">{vehicle.fuel_type ? (fuelTypeLabels[vehicle.fuel_type] ?? vehicle.fuel_type) : "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Transmisión</dt>
                    <dd className="font-medium">{vehicle.transmission ? (transmissionLabels[vehicle.transmission] ?? vehicle.transmission) : "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Kilómetros</dt>
                    <dd className="font-medium">{vehicle.mileage ? `${Number(vehicle.mileage).toLocaleString("es-ES")} km` : "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Ubicación</dt>
                    <dd className="font-medium">{vehicle.location || "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Fecha de entrada</dt>
                    <dd className="font-medium">{formatDate(vehicle.entry_date)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Próxima ITV</dt>
                    <dd className="font-medium">{formatDate(vehicle.next_itv_date)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Precio de compra</dt>
                    <dd className="font-medium">{formatCurrency(vehicle.purchase_price)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Precio de venta</dt>
                    <dd className="font-medium">{formatCurrency(vehicle.selling_price)}</dd>
                  </div>
                </dl>
              </CardContent>
            </Card>

            {/* Cost summary */}
            <div className="grid gap-4 sm:grid-cols-3">
              <Card>
                <CardContent className="pt-6">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">Coste taller</p>
                  <p className="mt-1 text-2xl font-semibold">{formatCurrency(totalWorkshopCost)}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{vehicleWorkshop.length} tareas</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">Coste recambios</p>
                  <p className="mt-1 text-2xl font-semibold">{formatCurrency(totalPartsCost)}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{vehicleSpareParts.length} piezas</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">Coste total invertido</p>
                  <p className="mt-1 text-2xl font-semibold text-primary">{formatCurrency(totalCost)}</p>
                  <p className="mt-1 text-xs text-muted-foreground">Taller + recambios</p>
                </CardContent>
              </Card>
            </div>

            {/* Workshop history */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Wrench className="h-4 w-4 text-primary" /> Historial de taller
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {vehicleWorkshop.length === 0 ? (
                  <p className="px-6 pb-6 text-sm text-muted-foreground">Sin tareas registradas.</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Fecha</TableHead>
                        <TableHead>Tarea</TableHead>
                        <TableHead>Descripción</TableHead>
                        <TableHead>Estado</TableHead>
                        <TableHead className="text-right">Coste</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {[...vehicleWorkshop]
                        .sort((a, b) => (a.task_date < b.task_date ? 1 : -1))
                        .map((t) => (
                          <TableRow key={t.id}>
                            <TableCell className="whitespace-nowrap">{formatDate(t.task_date)}</TableCell>
                            <TableCell className="font-medium">{t.task}</TableCell>
                            <TableCell className="max-w-md text-muted-foreground">{t.description || "—"}</TableCell>
                            <TableCell>
                              <StatusBadge label={workshopStatusLabels[t.status] ?? t.status} tone={workshopStatusTone[t.status]} />
                            </TableCell>
                            <TableCell className="text-right">{formatCurrency(t.cost)}</TableCell>
                          </TableRow>
                        ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>

            {/* Spare parts history */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Package className="h-4 w-4 text-primary" /> Recambios
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {vehicleSpareParts.length === 0 ? (
                  <p className="px-6 pb-6 text-sm text-muted-foreground">Sin recambios registrados.</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Pieza</TableHead>
                        <TableHead>Referencia</TableHead>
                        <TableHead>Proveedor</TableHead>
                        <TableHead>Pedido</TableHead>
                        <TableHead>Entrega</TableHead>
                        <TableHead>Estado</TableHead>
                        <TableHead className="text-right">Coste</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {[...vehicleSpareParts]
                        .sort((a, b) => ((a.order_date || "") < (b.order_date || "") ? 1 : -1))
                        .map((p) => (
                          <TableRow key={p.id}>
                            <TableCell className="font-medium">{p.part_name}</TableCell>
                            <TableCell className="font-mono text-xs">{p.part_reference || "—"}</TableCell>
                            <TableCell>{p.supplier || "—"}</TableCell>
                            <TableCell className="whitespace-nowrap">{formatDate(p.order_date)}</TableCell>
                            <TableCell className="whitespace-nowrap">{formatDate(p.delivery_date)}</TableCell>
                            <TableCell>
                              <StatusBadge label={sparePartStatusLabels[p.status] ?? p.status} tone={sparePartStatusTone[p.status]} />
                            </TableCell>
                            <TableCell className="text-right">{formatCurrency(p.cost)}</TableCell>
                          </TableRow>
                        ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>

            {/* Key dates */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Calendar className="h-4 w-4 text-primary" /> Fechas clave
                </CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-3">
                  <div>
                    <dt className="text-muted-foreground">Entrada en stock</dt>
                    <dd className="font-medium">{formatDate(vehicle.entry_date)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Próxima ITV</dt>
                    <dd className="font-medium">{formatDate(vehicle.next_itv_date)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Última intervención taller</dt>
                    <dd className="font-medium">
                      {vehicleWorkshop.length
                        ? formatDate(
                            [...vehicleWorkshop].sort((a, b) => (a.task_date < b.task_date ? 1 : -1))[0].task_date,
                          )
                        : "—"}
                    </dd>
                  </div>
                </dl>
              </CardContent>
            </Card>
          </div>
        )}
          </TabsContent>

          <TabsContent value="itv" className="space-y-6">
            {/* Filters */}
            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card p-4">
              <div className="relative min-w-[220px] flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={itvSearch}
                  onChange={(e) => setItvSearch(e.target.value)}
                  placeholder="Filtrar por matrícula, modelo, ubicación..."
                  className="pl-9"
                />
              </div>

              <Select value={horizon} onValueChange={(v) => setHorizon(v as typeof horizon)}>
                <SelectTrigger className="w-[220px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="30">Vencidas + próximos 30 días</SelectItem>
                  <SelectItem value="60">Vencidas + próximos 60 días</SelectItem>
                  <SelectItem value="90">Vencidas + próximos 90 días</SelectItem>
                  <SelectItem value="expired">Solo ITV vencida</SelectItem>
                  <SelectItem value="all">Todo el stock</SelectItem>
                </SelectContent>
              </Select>

              <div className="flex items-center gap-2">
                <Checkbox id="itv-missing" checked={includeMissing} onCheckedChange={(c) => setIncludeMissing(Boolean(c))} />
                <Label htmlFor="itv-missing" className="cursor-pointer text-sm font-normal">
                  Incluir sin fecha de ITV
                </Label>
              </div>

              <div className="flex items-center gap-2">
                <Checkbox id="itv-sold" checked={excludeSold} onCheckedChange={(c) => setExcludeSold(Boolean(c))} />
                <Label htmlFor="itv-sold" className="cursor-pointer text-sm font-normal">
                  Excluir vendidos
                </Label>
              </div>
            </div>

            {/* Summary KPIs */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardContent className="p-4">
                  <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">ITV vencida</div>
                  <div className="mt-1 text-2xl font-semibold text-destructive">{itvSummary.expired}</div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Caduca en ≤ 7 días</div>
                  <div className="mt-1 text-2xl font-semibold text-amber-600 dark:text-amber-400">{itvSummary.urgent}</div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Próximas (en plazo)</div>
                  <div className="mt-1 text-2xl font-semibold">{itvSummary.soon}</div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Sin fecha registrada</div>
                  <div className="mt-1 text-2xl font-semibold text-muted-foreground">{itvSummary.missing}</div>
                </CardContent>
              </Card>
            </div>

            {/* On-screen table */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-4 py-4">
                <CardTitle className="flex items-center gap-2 text-base">
                  <AlertTriangle className="h-4 w-4 text-warning" />
                  Vehículos para revisión de ITV ({itvItems.length})
                </CardTitle>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={downloadItvCsv} disabled={!itvItems.length}>
                    <Download className="mr-1.5 h-4 w-4" /> CSV
                  </Button>
                  <Button size="sm" onClick={printReport} disabled={!itvItems.length}>
                    <FileText className="mr-1.5 h-4 w-4" /> Imprimir / PDF
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                {itvItems.length === 0 ? (
                  <div className="p-10 text-center text-sm text-muted-foreground">
                    No hay vehículos que cumplan este criterio de ITV.
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-10">#</TableHead>
                        <TableHead>Matrícula</TableHead>
                        <TableHead>Vehículo</TableHead>
                        <TableHead>Ubicación</TableHead>
                        <TableHead>Estado</TableHead>
                        <TableHead>Fecha ITV</TableHead>
                        <TableHead>Situación</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {itvItems.map((v, i) => {
                        const sit = getItvSituation(v.next_itv_date);
                        const sitTone =
                          sit.urgency === "expired"
                            ? "bg-status-red text-status-red-fg"
                            : sit.urgency === "urgent"
                              ? "bg-status-amber text-status-amber-fg"
                              : sit.urgency === "soon"
                                ? "bg-status-blue text-status-blue-fg"
                                : "bg-muted text-muted-foreground";
                        return (
                          <TableRow key={v.id}>
                            <TableCell className="text-muted-foreground">{i + 1}</TableCell>
                            <TableCell className="font-mono font-semibold">{v.license_plate || "—"}</TableCell>
                            <TableCell>
                              <div className="font-medium">
                                {v.brand} {v.model}
                                {v.year ? <span className="text-muted-foreground"> · {v.year}</span> : null}
                              </div>
                              {v.vin && <div className="font-mono text-xs text-muted-foreground">{v.vin}</div>}
                            </TableCell>
                            <TableCell>{v.location || "—"}</TableCell>
                            <TableCell>
                              <StatusBadge
                                label={stockStatusLabels[v.status] ?? v.status}
                                tone={stockStatusTone[v.status] ?? "neutral"}
                              />
                            </TableCell>
                            <TableCell>{v.next_itv_date ? formatDate(v.next_itv_date) : "—"}</TableCell>
                            <TableCell>
                              <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${sitTone}`}>
                                {sit.label}
                              </span>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {tab === "vehicle" &&
        vehicle &&
        printRoot &&
        createPortal(
          <ReportSheet
            vehicle={vehicle}
            workshop={vehicleWorkshop}
            spareParts={vehicleSpareParts}
            totals={{ workshop: totalWorkshopCost, parts: totalPartsCost, total: totalCost }}
          />,
          printRoot,
        )}

      {tab === "itv" &&
        itvItems.length > 0 &&
        printRoot &&
        createPortal(
          <ItvReportSheet items={itvItems} filterLabel={itvFilterLabel} summary={itvSummary} />,
          printRoot,
        )}
    </div>
  );
}

function ReportSheet({
  vehicle,
  workshop,
  spareParts,
  totals,
}: {
  vehicle: any;
  workshop: any[];
  spareParts: any[];
  totals: { workshop: number; parts: number; total: number };
}) {
  return (
    <div style={{ fontFamily: "system-ui, sans-serif", color: "#111", padding: "8mm", fontSize: 11, lineHeight: 1.3 }}>
      <div style={{ borderBottom: "2px solid #222", paddingBottom: 8, marginBottom: 10, display: "flex", justifyContent: "space-between" }}>
        <div>
          <div style={{ fontSize: 18, fontWeight: 700 }}>Informe de vehículo</div>
          <div style={{ fontSize: 10, color: "#555" }}>Orlando Cars · www.orlandocars.es · 961 475 660</div>
        </div>
        <div style={{ textAlign: "right", fontSize: 10 }}>
          <div><b>Fecha:</b> {new Date().toLocaleDateString("es-ES")}</div>
          <div><b>Matrícula:</b> {vehicle.license_plate || "—"}</div>
        </div>
      </div>

      <h3 style={{ fontSize: 13, margin: "8px 0 4px" }}>
        {vehicle.brand} {vehicle.model} {vehicle.year ? `· ${vehicle.year}` : ""}
      </h3>
      <table style={{ width: "100%", fontSize: 10, borderCollapse: "collapse" }}>
        <tbody>
          <PRow k="Combustible" v={vehicle.fuel_type ? (fuelTypeLabels[vehicle.fuel_type] ?? vehicle.fuel_type) : "—"} />
          <PRow k="Transmisión" v={vehicle.transmission ? (transmissionLabels[vehicle.transmission] ?? vehicle.transmission) : "—"} />
          <PRow k="Kilómetros" v={vehicle.mileage ? `${Number(vehicle.mileage).toLocaleString("es-ES")} km` : "—"} />
          <PRow k="Ubicación" v={vehicle.location || "—"} />
          <PRow k="Fecha de entrada" v={formatDate(vehicle.entry_date)} />
          <PRow k="Próxima ITV" v={formatDate(vehicle.next_itv_date)} />
          <PRow k="Precio de compra" v={formatCurrency(vehicle.purchase_price)} />
          <PRow k="Precio de venta" v={formatCurrency(vehicle.selling_price)} />
        </tbody>
      </table>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginTop: 12 }}>
        <SumBox label="Coste taller" value={formatCurrency(totals.workshop)} sub={`${workshop.length} tareas`} />
        <SumBox label="Coste recambios" value={formatCurrency(totals.parts)} sub={`${spareParts.length} piezas`} />
        <SumBox label="Coste total invertido" value={formatCurrency(totals.total)} sub="Taller + recambios" />
      </div>

      <h4 style={{ fontSize: 12, margin: "14px 0 4px" }}>Historial de taller</h4>
      {workshop.length === 0 ? (
        <div style={{ fontSize: 10, color: "#666" }}>Sin tareas registradas.</div>
      ) : (
        <table style={{ width: "100%", fontSize: 10, borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ borderBottom: "1px solid #999", textAlign: "left" }}>
              <th style={{ padding: 2 }}>Fecha</th>
              <th style={{ padding: 2 }}>Tarea</th>
              <th style={{ padding: 2 }}>Descripción</th>
              <th style={{ padding: 2 }}>Estado</th>
              <th style={{ padding: 2, textAlign: "right" }}>Coste</th>
            </tr>
          </thead>
          <tbody>
            {[...workshop].sort((a, b) => (a.task_date < b.task_date ? 1 : -1)).map((t) => (
              <tr key={t.id} style={{ borderBottom: "1px solid #eee" }}>
                <td style={{ padding: 2 }}>{formatDate(t.task_date)}</td>
                <td style={{ padding: 2 }}>{t.task}</td>
                <td style={{ padding: 2, color: "#555" }}>{t.description || "—"}</td>
                <td style={{ padding: 2 }}>{workshopStatusLabels[t.status] ?? t.status}</td>
                <td style={{ padding: 2, textAlign: "right" }}>{formatCurrency(t.cost)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h4 style={{ fontSize: 12, margin: "14px 0 4px" }}>Recambios</h4>
      {spareParts.length === 0 ? (
        <div style={{ fontSize: 10, color: "#666" }}>Sin recambios registrados.</div>
      ) : (
        <table style={{ width: "100%", fontSize: 10, borderCollapse: "collapse" }}>
          <thead>
            <tr style={{ borderBottom: "1px solid #999", textAlign: "left" }}>
              <th style={{ padding: 2 }}>Pieza</th>
              <th style={{ padding: 2 }}>Referencia</th>
              <th style={{ padding: 2 }}>Proveedor</th>
              <th style={{ padding: 2 }}>Pedido</th>
              <th style={{ padding: 2 }}>Entrega</th>
              <th style={{ padding: 2 }}>Estado</th>
              <th style={{ padding: 2, textAlign: "right" }}>Coste</th>
            </tr>
          </thead>
          <tbody>
            {[...spareParts].sort((a, b) => ((a.order_date || "") < (b.order_date || "") ? 1 : -1)).map((p) => (
              <tr key={p.id} style={{ borderBottom: "1px solid #eee" }}>
                <td style={{ padding: 2 }}>{p.part_name}</td>
                <td style={{ padding: 2, fontFamily: "monospace" }}>{p.part_reference || "—"}</td>
                <td style={{ padding: 2 }}>{p.supplier || "—"}</td>
                <td style={{ padding: 2 }}>{formatDate(p.order_date)}</td>
                <td style={{ padding: 2 }}>{formatDate(p.delivery_date)}</td>
                <td style={{ padding: 2 }}>{sparePartStatusLabels[p.status] ?? p.status}</td>
                <td style={{ padding: 2, textAlign: "right" }}>{formatCurrency(p.cost)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function PRow({ k, v }: { k: string; v: any }) {
  return (
    <tr style={{ borderBottom: "1px solid #eee" }}>
      <td style={{ padding: "2px 4px", color: "#666", width: "35%" }}>{k}</td>
      <td style={{ padding: "2px 4px", fontWeight: 500 }}>{v ?? "—"}</td>
    </tr>
  );
}

function SumBox({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div style={{ border: "1px solid #ccc", borderRadius: 6, padding: 8 }}>
      <div style={{ fontSize: 9, textTransform: "uppercase", color: "#666" }}>{label}</div>
      <div style={{ fontSize: 16, fontWeight: 600, marginTop: 2 }}>{value}</div>
      <div style={{ fontSize: 9, color: "#888", marginTop: 2 }}>{sub}</div>
    </div>
  );
}
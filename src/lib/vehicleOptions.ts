export interface VehicleOption {
  value: string;
  label: string;
  hint: string;
}

/**
 * Builds the options for the "Vehículo de interés" picker in Ventas.
 * The label carries brand + model and the hint carries year + plate, so the
 * searchable text covers both searches the team asks for: by plate and by
 * brand/model name.
 */
export function buildVehicleOptions(stock: Array<Record<string, any>>): VehicleOption[] {
  return stock.map((v) => ({
    value: String(v.id),
    label: `${v.brand ?? ""} ${v.model ?? ""}`.replace(/\s+/g, " ").trim(),
    hint: [v.year, v.license_plate].filter(Boolean).join(" · "),
  }));
}

/** Text a search query is matched against for a given option. */
export function vehicleSearchText(option: VehicleOption): string {
  return `${option.label} ${option.hint}`.toLowerCase();
}

/** Lowercases, drops accents and removes spaces, dashes and other separators. */
export function normalizeSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

/**
 * Strict matcher for the vehicle picker: a car shows up only when the whole
 * query appears in its name, year or plate. Avoids the fuzzy matches that
 * bring unrelated cars into a short search like "8975".
 */
export function vehicleSearchFilter(value: string, search: string): number {
  const query = normalizeSearch(search);
  if (!query) return 1;
  return normalizeSearch(value).includes(query) ? 1 : 0;
}

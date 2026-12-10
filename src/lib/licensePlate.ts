import { normalizePlate } from "@/lib/vehicleImport";

export type PlateRecord = {
  id: string;
  license_plate?: string | null;
  brand?: string | null;
  model?: string | null;
};

/** Finds an existing vehicle with the same normalized registration plate. */
export function findDuplicatePlate<T extends PlateRecord>(
  records: T[],
  plate: string,
  excludeId?: string,
): T | null {
  const normalized = normalizePlate(plate);
  if (!normalized) return null;

  return records.find((record) =>
    record.id !== excludeId && normalizePlate(record.license_plate) === normalized
  ) ?? null;
}

export function duplicatePlateMessage(duplicate: PlateRecord, section: "Stock" | "Subastas"): string {
  const vehicle = [duplicate.brand, duplicate.model].filter(Boolean).join(" ").trim();
  return `Esta matrícula ya está registrada en ${section}${vehicle ? `: ${vehicle}` : ""}.`;
}

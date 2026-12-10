export type WarrantyVehicleDetails = {
  is_warranty: boolean;
  warranty_brand: string;
  warranty_model: string;
  warranty_license_plate: string;
};

/** Warranty vehicles must be identifiable by brand, model and registration plate. */
export function warrantyVehicleComplete(details: WarrantyVehicleDetails): boolean {
  if (!details.is_warranty) return true;
  return [
    details.warranty_brand,
    details.warranty_model,
    details.warranty_license_plate,
  ].every((value) => value.trim().length > 0);
}

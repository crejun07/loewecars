import { describe, expect, it } from "vitest";
import { warrantyVehicleComplete } from "./sparePartWarranty";

const completeVehicle = {
  is_warranty: true,
  warranty_brand: "Seat",
  warranty_model: "León",
  warranty_license_plate: "1234 ABC",
};

describe("warrantyVehicleComplete", () => {
  it("exige marca, modelo y matrícula cuando es un coche de garantía", () => {
    expect(warrantyVehicleComplete(completeVehicle)).toBe(true);
    expect(warrantyVehicleComplete({ ...completeVehicle, warranty_brand: " " })).toBe(false);
    expect(warrantyVehicleComplete({ ...completeVehicle, warranty_model: "" })).toBe(false);
    expect(warrantyVehicleComplete({ ...completeVehicle, warranty_license_plate: "" })).toBe(false);
  });

  it("no exige esos datos cuando no es un coche de garantía", () => {
    expect(warrantyVehicleComplete({
      is_warranty: false,
      warranty_brand: "",
      warranty_model: "",
      warranty_license_plate: "",
    })).toBe(true);
  });
});

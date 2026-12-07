import { describe, expect, it, vi } from "vitest";
import { deleteSaleAndRestoreVehicle } from "./saleDeletion";

function clientMock(deleteError: unknown = null, stockError: unknown = null) {
  const salesEq = vi.fn().mockResolvedValue({ error: deleteError });
  const salesDelete = vi.fn(() => ({ eq: salesEq }));
  const stockEq = vi.fn().mockResolvedValue({ error: stockError });
  const stockUpdate = vi.fn(() => ({ eq: stockEq }));
  const from = vi.fn((table: string) => {
    if (table === "sales") return { delete: salesDelete };
    if (table === "vehicle_stock") return { update: stockUpdate };
    throw new Error(`Unexpected table: ${table}`);
  });
  return { from, salesEq, stockEq, stockUpdate };
}

describe("deleteSaleAndRestoreVehicle", () => {
  it("deletes the sale and leaves its linked vehicle available", async () => {
    const client = clientMock();

    const result = await deleteSaleAndRestoreVehicle(client, { id: "sale-1", vehicle_id: "vehicle-1" });

    expect(client.salesEq).toHaveBeenCalledWith("id", "sale-1");
    expect(client.stockUpdate).toHaveBeenCalledWith({ status: "available" });
    expect(client.stockEq).toHaveBeenCalledWith("id", "vehicle-1");
    expect(result).toEqual({ vehicleRestored: true, stockError: null });
  });

  it("does not touch stock when the sale has no linked vehicle", async () => {
    const client = clientMock();

    const result = await deleteSaleAndRestoreVehicle(client, { id: "sale-2", vehicle_id: null });

    expect(client.stockUpdate).not.toHaveBeenCalled();
    expect(result.vehicleRestored).toBe(false);
  });

  it("does not change the vehicle when deleting the sale fails", async () => {
    const client = clientMock(new Error("No se pudo eliminar"));

    await expect(
      deleteSaleAndRestoreVehicle(client, { id: "sale-3", vehicle_id: "vehicle-3" }),
    ).rejects.toThrow("No se pudo eliminar");
    expect(client.stockUpdate).not.toHaveBeenCalled();
  });
});

type SaleForDeletion = {
  id: string;
  vehicle_id?: string | null;
};

type SaleDeletionClient = {
  from: (table: string) => any;
};

export async function deleteSaleAndRestoreVehicle(
  client: SaleDeletionClient,
  sale: SaleForDeletion,
) {
  const { error: deleteError } = await client.from("sales").delete().eq("id", sale.id);
  if (deleteError) throw deleteError;

  if (!sale.vehicle_id) return { vehicleRestored: false, stockError: null };

  const { error: stockError } = await client
    .from("vehicle_stock")
    .update({ status: "available" })
    .eq("id", sale.vehicle_id);

  return { vehicleRestored: !stockError, stockError };
}

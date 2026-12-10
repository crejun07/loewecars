import type { PlateRecord } from "@/lib/licensePlate";
import { duplicatePlateMessage, findDuplicatePlate } from "@/lib/licensePlate";

type Props = {
  plate: string;
  records: PlateRecord[];
  excludeId?: string;
  section: "Stock" | "Subastas";
};

export function DuplicatePlateHint({ plate, records, excludeId, section }: Props) {
  const duplicate = findDuplicatePlate(records, plate, excludeId);
  if (!duplicate) return null;

  return (
    <p role="alert" className="text-xs font-medium text-destructive">
      {duplicatePlateMessage(duplicate, section)}
    </p>
  );
}

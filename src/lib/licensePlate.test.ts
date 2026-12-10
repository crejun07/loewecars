import { describe, expect, it } from "vitest";
import { duplicatePlateMessage, findDuplicatePlate } from "./licensePlate";

const records = [
  { id: "vehicle-1", license_plate: "1234-ABC", brand: "Seat", model: "León" },
  { id: "vehicle-2", license_plate: "9876 XYZ", brand: "Ford", model: "Focus" },
];

describe("findDuplicatePlate", () => {
  it("detecta la misma matrícula aunque cambien espacios, guiones y mayúsculas", () => {
    expect(findDuplicatePlate(records, "1234abc")?.id).toBe("vehicle-1");
    expect(findDuplicatePlate(records, " 1234 ABC ")?.id).toBe("vehicle-1");
  });

  it("no marca como duplicado el vehículo que se está editando", () => {
    expect(findDuplicatePlate(records, "1234ABC", "vehicle-1")).toBeNull();
  });

  it("no avisa cuando la matrícula está vacía o no existe", () => {
    expect(findDuplicatePlate(records, "")).toBeNull();
    expect(findDuplicatePlate(records, "0000 BBB")).toBeNull();
  });
});

describe("duplicatePlateMessage", () => {
  it("identifica la sección y el vehículo que ya tiene la matrícula", () => {
    expect(duplicatePlateMessage(records[0], "Stock")).toBe(
      "Esta matrícula ya está registrada en Stock: Seat León.",
    );
  });
});

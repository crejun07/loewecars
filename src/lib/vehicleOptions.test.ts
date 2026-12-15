import { describe, expect, it } from "vitest";
import { buildVehicleOptions, vehicleSearchFilter, vehicleSearchText } from "./vehicleOptions";

const stock = [
  { id: "a1", brand: "VOLKSWAGEN", model: "GOLF", year: 2001, license_plate: "3935BHN" },
  { id: "b2", brand: "MERCEDES-BENZ", model: "CLASE C", year: 2008, license_plate: "7817MCF" },
  { id: "c3", brand: "PEUGEOT", model: "208", year: null, license_plate: null },
];

describe("buildVehicleOptions", () => {
  it("puts the plate in the searchable text so a plate search finds the car", () => {
    const options = buildVehicleOptions(stock);
    expect(vehicleSearchText(options[0])).toContain("3935bhn");
    expect(vehicleSearchText(options[1])).toContain("7817mcf");
  });

  it("puts the brand and model in the searchable text so a name search finds the car", () => {
    const options = buildVehicleOptions(stock);
    expect(vehicleSearchText(options[0])).toContain("volkswagen golf");
    expect(vehicleSearchText(options[1])).toContain("mercedes-benz clase c");
  });

  it("keeps the year and plate in the hint shown next to the name", () => {
    const options = buildVehicleOptions(stock);
    expect(options[0].hint).toBe("2001 · 3935BHN");
  });

  it("does not leave stray separators when year or plate are missing", () => {
    const options = buildVehicleOptions(stock);
    expect(options[2].hint).toBe("");
    expect(options[2].label).toBe("PEUGEOT 208");
  });
});

describe("vehicleSearchFilter", () => {
  const expert = "PEUGEOT EXPERT 2018 · 8975KRG";
  const proace = "TOYOTA PROACE 2023 · 6869MKG";
  const cayenne = "PORSCHE CAYENNE 2012 · 6133HJS";

  it("keeps a car when the query is part of its plate", () => {
    expect(vehicleSearchFilter(expert, "8975")).toBe(1);
  });

  it("keeps a car when the query is part of its brand or model", () => {
    expect(vehicleSearchFilter(proace, "proace")).toBe(1);
    expect(vehicleSearchFilter(proace, "toyota proace")).toBe(1);
  });

  it("hides cars that do not contain the query", () => {
    expect(vehicleSearchFilter(cayenne, "proace")).toBe(0);
    expect(vehicleSearchFilter(expert, "zzzz")).toBe(0);
  });

  it("ignores accents, spaces and dashes in the query", () => {
    expect(vehicleSearchFilter("MERCEDES-BENZ CLASE C 2008 · 7817MCF", "mercedes benz")).toBe(1);
    expect(vehicleSearchFilter("MERCEDES-BENZ CLASE C 2008 · 7817MCF", "clase c")).toBe(1);
  });

  it("shows every car when the search is empty", () => {
    expect(vehicleSearchFilter(cayenne, "")).toBe(1);
  });
});

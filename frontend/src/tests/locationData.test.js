import { describe, it, expect } from "vitest";
import { COUNTRIES, getStates, getCities, LOCATION_DATA } from "@/utils/locationData";

describe("COUNTRIES", () => {
  it("contains India", () => {
    expect(COUNTRIES).toContain("India");
  });
  it("is an array", () => {
    expect(Array.isArray(COUNTRIES)).toBe(true);
  });
});

describe("getStates", () => {
  it("returns 16 states for India", () => {
    expect(getStates("India").length).toBe(16);
  });
  it("returns empty array for unknown country", () => {
    expect(getStates("Mars")).toEqual([]);
  });
  it("returns empty array for null/undefined", () => {
    expect(getStates(null)).toEqual([]);
    expect(getStates(undefined)).toEqual([]);
    expect(getStates("")).toEqual([]);
  });
  it("includes known states", () => {
    const states = getStates("India");
    expect(states).toContain("Maharashtra");
    expect(states).toContain("Karnataka");
    expect(states).toContain("Delhi");
    expect(states).toContain("Tamil Nadu");
  });
});

describe("getCities", () => {
  it("returns cities for a valid country+state", () => {
    const cities = getCities("India", "Maharashtra");
    expect(cities).toContain("Mumbai");
    expect(cities).toContain("Pune");
    expect(cities.length).toBeGreaterThan(0);
  });
  it("returns empty array for unknown state", () => {
    expect(getCities("India", "Atlantis")).toEqual([]);
  });
  it("returns empty array when country is missing", () => {
    expect(getCities(null, "Maharashtra")).toEqual([]);
    expect(getCities("", "Maharashtra")).toEqual([]);
  });
  it("returns empty array when state is missing", () => {
    expect(getCities("India", null)).toEqual([]);
    expect(getCities("India", "")).toEqual([]);
  });
  it("returns cities for Delhi", () => {
    const cities = getCities("India", "Delhi");
    expect(cities).toContain("New Delhi");
  });
  it("returns cities for Karnataka", () => {
    const cities = getCities("India", "Karnataka");
    expect(cities).toContain("Bengaluru");
  });
  it("returns cities for Telangana", () => {
    const cities = getCities("India", "Telangana");
    expect(cities).toContain("Hyderabad");
  });
});

describe("LOCATION_DATA structure", () => {
  it("every state has at least 5 cities", () => {
    const states = LOCATION_DATA["India"];
    for (const [state, cities] of Object.entries(states)) {
      expect(cities.length, `${state} should have >= 5 cities`).toBeGreaterThanOrEqual(5);
    }
  });
  it("all city entries are non-empty strings", () => {
    const states = LOCATION_DATA["India"];
    for (const cities of Object.values(states)) {
      for (const city of cities) {
        expect(typeof city).toBe("string");
        expect(city.trim().length).toBeGreaterThan(0);
      }
    }
  });
});

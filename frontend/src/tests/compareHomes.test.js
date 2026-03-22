import { describe, it, expect, beforeEach } from "vitest";
import {
  getComparedHomes,
  isHomeCompared,
  toggleComparedHome,
  removeComparedHome,
  clearComparedHomes,
} from "@/services/compareHomes";

const USER_A = "user_001";
const USER_B = "user_002";

const mockProperty = (id = "prop_1") => ({
  id,
  title: `Property ${id}`,
  description: "desc",
  city: "Pune",
  area_name: "Kothrud",
  bhk: 3,
  bathrooms: 2,
  square_feet: 1100,
  price: 7000000,
  image_url: "/img/test.jpg",
  gallery_image_urls: [],
  lifestyle_tags: [],
  current_owner_id: "owner_1",
  status: "available",
  view_count: 30,
});

beforeEach(() => {
  localStorage.clear();
});

describe("getComparedHomes", () => {
  it("returns empty array initially", () => {
    expect(getComparedHomes(USER_A)).toEqual([]);
  });
});

describe("isHomeCompared", () => {
  it("returns false when not compared", () => {
    expect(isHomeCompared("prop_1", USER_A)).toBe(false);
  });
  it("returns true after adding", () => {
    toggleComparedHome(mockProperty("prop_1"), USER_A);
    expect(isHomeCompared("prop_1", USER_A)).toBe(true);
  });
  it("isolated between users", () => {
    toggleComparedHome(mockProperty("prop_1"), USER_A);
    expect(isHomeCompared("prop_1", USER_B)).toBe(false);
  });
});

describe("toggleComparedHome", () => {
  it("adds property and returns compared: true", () => {
    const r = toggleComparedHome(mockProperty("prop_1"), USER_A);
    expect(r.compared).toBe(true);
    expect(r.limitReached).toBe(false);
  });
  it("removes property on second toggle", () => {
    toggleComparedHome(mockProperty("prop_1"), USER_A);
    const r = toggleComparedHome(mockProperty("prop_1"), USER_A);
    expect(r.compared).toBe(false);
    expect(getComparedHomes(USER_A)).toHaveLength(0);
  });
  it("enforces 3-property limit", () => {
    toggleComparedHome(mockProperty("prop_1"), USER_A);
    toggleComparedHome(mockProperty("prop_2"), USER_A);
    toggleComparedHome(mockProperty("prop_3"), USER_A);
    const r = toggleComparedHome(mockProperty("prop_4"), USER_A);
    expect(r.limitReached).toBe(true);
    expect(r.compared).toBe(false);
    expect(getComparedHomes(USER_A)).toHaveLength(3);
  });
  it("does nothing for null userId", () => {
    toggleComparedHome(mockProperty("prop_1"), null);
    expect(getComparedHomes(null)).toEqual([]);
  });
});

describe("removeComparedHome", () => {
  it("removes a specific property", () => {
    toggleComparedHome(mockProperty("prop_1"), USER_A);
    toggleComparedHome(mockProperty("prop_2"), USER_A);
    removeComparedHome("prop_1", USER_A);
    expect(isHomeCompared("prop_1", USER_A)).toBe(false);
    expect(isHomeCompared("prop_2", USER_A)).toBe(true);
  });
});

describe("clearComparedHomes", () => {
  it("clears all compared homes for user", () => {
    toggleComparedHome(mockProperty("prop_1"), USER_A);
    clearComparedHomes(USER_A);
    expect(getComparedHomes(USER_A)).toEqual([]);
  });
  it("does not affect other users", () => {
    toggleComparedHome(mockProperty("prop_1"), USER_A);
    toggleComparedHome(mockProperty("prop_1"), USER_B);
    clearComparedHomes(USER_A);
    expect(getComparedHomes(USER_B)).toHaveLength(1);
  });
});

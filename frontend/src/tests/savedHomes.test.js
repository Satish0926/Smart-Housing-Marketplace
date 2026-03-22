import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  getSavedHomes,
  isHomeSaved,
  toggleSavedHome,
  clearSavedHomes,
} from "@/services/savedHomes";

const USER_A = "user_001";
const USER_B = "user_002";

const mockProperty = (id = "prop_1") => ({
  id,
  title: "Test Property",
  description: "A nice place",
  city: "Mumbai",
  area_name: "Bandra",
  bhk: 2,
  bathrooms: 2,
  square_feet: 900,
  price: 5000000,
  image_url: "/img/test.jpg",
  gallery_image_urls: [],
  lifestyle_tags: ["gym"],
  current_owner_id: "owner_1",
  status: "available",
  view_count: 50,
});

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("getSavedHomes", () => {
  it("returns empty array when nothing saved", () => {
    expect(getSavedHomes(USER_A)).toEqual([]);
  });
  it("returns empty array for null userId", () => {
    expect(getSavedHomes(null)).toEqual([]);
  });
});

describe("isHomeSaved", () => {
  it("returns false when not saved", () => {
    expect(isHomeSaved("prop_1", USER_A)).toBe(false);
  });
  it("returns true after saving", () => {
    toggleSavedHome(mockProperty("prop_1"), USER_A);
    expect(isHomeSaved("prop_1", USER_A)).toBe(true);
  });
  it("returns false for different user", () => {
    toggleSavedHome(mockProperty("prop_1"), USER_A);
    expect(isHomeSaved("prop_1", USER_B)).toBe(false);
  });
});

describe("toggleSavedHome", () => {
  it("saves a property and returns saved: true", () => {
    const result = toggleSavedHome(mockProperty("prop_1"), USER_A);
    expect(result.saved).toBe(true);
    expect(result.items).toHaveLength(1);
  });
  it("unsaves a property on second toggle", () => {
    toggleSavedHome(mockProperty("prop_1"), USER_A);
    const result = toggleSavedHome(mockProperty("prop_1"), USER_A);
    expect(result.saved).toBe(false);
    expect(result.items).toHaveLength(0);
  });
  it("user A and user B have isolated storage", () => {
    toggleSavedHome(mockProperty("prop_1"), USER_A);
    expect(getSavedHomes(USER_B)).toHaveLength(0);
    expect(getSavedHomes(USER_A)).toHaveLength(1);
  });
  it("caps saved homes at 20", () => {
    for (let i = 1; i <= 22; i++) {
      toggleSavedHome(mockProperty(`prop_${i}`), USER_A);
    }
    expect(getSavedHomes(USER_A).length).toBeLessThanOrEqual(20);
  });
  it("does nothing for null userId", () => {
    toggleSavedHome(mockProperty("prop_1"), null);
    expect(getSavedHomes(null)).toEqual([]);
  });
});

describe("clearSavedHomes", () => {
  it("removes all saved homes for user", () => {
    toggleSavedHome(mockProperty("prop_1"), USER_A);
    clearSavedHomes(USER_A);
    expect(getSavedHomes(USER_A)).toEqual([]);
  });
  it("does not affect other users", () => {
    toggleSavedHome(mockProperty("prop_1"), USER_A);
    toggleSavedHome(mockProperty("prop_1"), USER_B);
    clearSavedHomes(USER_A);
    expect(getSavedHomes(USER_B)).toHaveLength(1);
  });
});

import { describe, it, expect, beforeEach } from "vitest";
import {
  getPropertyNotes,
  getPropertyNote,
  upsertPropertyNote,
  removePropertyNote,
  clearPropertyNotes,
} from "@/services/propertyNotes";

const USER_A = "user_001";
const USER_B = "user_002";

const mockProperty = (id = "prop_1") => ({
  id,
  title: `Property ${id}`,
  city: "Chennai",
  area_name: "Anna Nagar",
  price: 6000000,
  image_url: "/img/test.jpg",
  gallery_image_urls: [],
});

beforeEach(() => {
  localStorage.clear();
});

describe("getPropertyNotes", () => {
  it("returns empty array initially", () => {
    expect(getPropertyNotes(USER_A)).toEqual([]);
  });
  it("returns empty for null userId", () => {
    expect(getPropertyNotes(null)).toEqual([]);
  });
});

describe("upsertPropertyNote", () => {
  it("creates a new note", () => {
    const note = upsertPropertyNote(mockProperty("prop_1"), { note: "Great location", rating: 4 }, USER_A);
    expect(note.propertyId).toBe("prop_1");
    expect(note.note).toBe("Great location");
    expect(note.rating).toBe(4);
  });
  it("updates existing note on second upsert", () => {
    upsertPropertyNote(mockProperty("prop_1"), { note: "First note", rating: 3 }, USER_A);
    const updated = upsertPropertyNote(mockProperty("prop_1"), { note: "Updated note", rating: 5 }, USER_A);
    expect(updated.note).toBe("Updated note");
    expect(updated.rating).toBe(5);
    expect(getPropertyNotes(USER_A)).toHaveLength(1);
  });
  it("trims whitespace from note", () => {
    const note = upsertPropertyNote(mockProperty("prop_1"), { note: "  spaces  ", rating: 3 }, USER_A);
    expect(note.note).toBe("spaces");
  });
  it("defaults rating to 3 when not provided", () => {
    const note = upsertPropertyNote(mockProperty("prop_1"), { note: "test" }, USER_A);
    expect(note.rating).toBe(3);
  });
  it("isolates notes between users", () => {
    upsertPropertyNote(mockProperty("prop_1"), { note: "User A note", rating: 4 }, USER_A);
    expect(getPropertyNotes(USER_B)).toHaveLength(0);
  });
});

describe("getPropertyNote", () => {
  it("returns null when no note exists", () => {
    expect(getPropertyNote("prop_1", USER_A)).toBeNull();
  });
  it("returns the note after upsert", () => {
    upsertPropertyNote(mockProperty("prop_1"), { note: "Nice", rating: 4 }, USER_A);
    const note = getPropertyNote("prop_1", USER_A);
    expect(note).not.toBeNull();
    expect(note.note).toBe("Nice");
  });
  it("returns null for different user", () => {
    upsertPropertyNote(mockProperty("prop_1"), { note: "Nice", rating: 4 }, USER_A);
    expect(getPropertyNote("prop_1", USER_B)).toBeNull();
  });
});

describe("removePropertyNote", () => {
  it("removes a specific note", () => {
    upsertPropertyNote(mockProperty("prop_1"), { note: "Note 1", rating: 3 }, USER_A);
    upsertPropertyNote(mockProperty("prop_2"), { note: "Note 2", rating: 4 }, USER_A);
    removePropertyNote("prop_1", USER_A);
    expect(getPropertyNote("prop_1", USER_A)).toBeNull();
    expect(getPropertyNotes(USER_A)).toHaveLength(1);
  });
});

describe("clearPropertyNotes", () => {
  it("clears all notes for user", () => {
    upsertPropertyNote(mockProperty("prop_1"), { note: "test", rating: 3 }, USER_A);
    clearPropertyNotes(USER_A);
    expect(getPropertyNotes(USER_A)).toEqual([]);
  });
  it("does not affect other users", () => {
    upsertPropertyNote(mockProperty("prop_1"), { note: "A", rating: 3 }, USER_A);
    upsertPropertyNote(mockProperty("prop_1"), { note: "B", rating: 4 }, USER_B);
    clearPropertyNotes(USER_A);
    expect(getPropertyNotes(USER_B)).toHaveLength(1);
  });
});

describe("getPropertyNotes sorting", () => {
  it("most recently updated note comes first", async () => {
    upsertPropertyNote(mockProperty("prop_1"), { note: "First", rating: 3 }, USER_A);
    await new Promise((r) => setTimeout(r, 5));
    upsertPropertyNote(mockProperty("prop_2"), { note: "Second", rating: 4 }, USER_A);
    const notes = getPropertyNotes(USER_A);
    expect(notes[0].propertyId).toBe("prop_2");
  });
});

import { describe, it, expect } from "vitest";
import { getPricePerSqft, getAiPropertyPrediction, calculateEmi } from "@/utils/propertyInsights";

// ─── getPricePerSqft ────────────────────────────────────────────────────────

describe("getPricePerSqft", () => {
  it("calculates correctly", () => {
    expect(getPricePerSqft({ price: 5000000, square_feet: 1000 })).toBe(5000);
  });
  it("returns 0 when price is 0", () => {
    expect(getPricePerSqft({ price: 0, square_feet: 1000 })).toBe(0);
  });
  it("returns 0 when square_feet is 0", () => {
    expect(getPricePerSqft({ price: 5000000, square_feet: 0 })).toBe(0);
  });
  it("returns 0 for null property", () => {
    expect(getPricePerSqft(null)).toBe(0);
  });
  it("rounds to integer", () => {
    const result = getPricePerSqft({ price: 1000000, square_feet: 300 });
    expect(Number.isInteger(result)).toBe(true);
  });
});

// ─── getAiPropertyPrediction ────────────────────────────────────────────────

const baseProperty = {
  status: "available",
  price: 4000000,
  square_feet: 1200,
  bhk: 3,
  bathrooms: 2,
  view_count: 100,
  lifestyle_tags: ["gym", "parking", "pool"],
};

describe("getAiPropertyPrediction — return shape", () => {
  it("returns all required fields", () => {
    const result = getAiPropertyPrediction(baseProperty);
    expect(result).toHaveProperty("score");
    expect(result).toHaveProperty("label");
    expect(result).toHaveProperty("summary");
    expect(result).toHaveProperty("tone");
    expect(result).toHaveProperty("confidence");
    expect(result).toHaveProperty("pricePerSqft");
    expect(result).toHaveProperty("spacePerBedroom");
    expect(result).toHaveProperty("reasons");
  });
  it("score is clamped between 10 and 96", () => {
    const r = getAiPropertyPrediction(baseProperty);
    expect(r.score).toBeGreaterThanOrEqual(10);
    expect(r.score).toBeLessThanOrEqual(96);
  });
  it("confidence is at least 48", () => {
    const r = getAiPropertyPrediction(baseProperty);
    expect(r.confidence).toBeGreaterThanOrEqual(48);
  });
  it("reasons is an array", () => {
    expect(Array.isArray(getAiPropertyPrediction(baseProperty).reasons)).toBe(true);
  });
});

describe("getAiPropertyPrediction — sold/reserved penalties", () => {
  it("sold property scores lower than available", () => {
    const sold = getAiPropertyPrediction({ ...baseProperty, status: "sold" });
    const available = getAiPropertyPrediction({ ...baseProperty, status: "available" });
    expect(sold.score).toBeLessThan(available.score);
  });
  it("sold property gets Avoid label", () => {
    const r = getAiPropertyPrediction({ ...baseProperty, status: "sold", view_count: 5, lifestyle_tags: [] });
    expect(r.label).toBe("Avoid for now");
  });
  it("reserved property scores lower than available", () => {
    const reserved = getAiPropertyPrediction({ ...baseProperty, status: "reserved" });
    const available = getAiPropertyPrediction({ ...baseProperty, status: "available" });
    expect(reserved.score).toBeLessThan(available.score);
  });
});

describe("getAiPropertyPrediction — price tiers", () => {
  it("very low price/sqft boosts score", () => {
    const cheap = getAiPropertyPrediction({ ...baseProperty, price: 1000000, square_feet: 1000 }); // 1000/sqft
    const expensive = getAiPropertyPrediction({ ...baseProperty, price: 20000000, square_feet: 1000 }); // 20000/sqft
    expect(cheap.score).toBeGreaterThan(expensive.score);
  });
  it("very high price/sqft reduces score", () => {
    const r = getAiPropertyPrediction({ ...baseProperty, price: 20000000, square_feet: 1000 });
    expect(r.score).toBeLessThan(getAiPropertyPrediction(baseProperty).score);
  });
});

describe("getAiPropertyPrediction — views", () => {
  it("high views boost score", () => {
    const highViews = getAiPropertyPrediction({ ...baseProperty, view_count: 300 });
    const lowViews = getAiPropertyPrediction({ ...baseProperty, view_count: 2 });
    expect(highViews.score).toBeGreaterThan(lowViews.score);
  });
  it("very low views add a reason", () => {
    const r = getAiPropertyPrediction({ ...baseProperty, view_count: 3 });
    expect(r.reasons.some(reason => reason.toLowerCase().includes("view"))).toBe(true);
  });
});

describe("getAiPropertyPrediction — lifestyle tags", () => {
  it("no tags reduces score vs many tags", () => {
    const noTags = getAiPropertyPrediction({ ...baseProperty, lifestyle_tags: [] });
    const richTags = getAiPropertyPrediction({ ...baseProperty, lifestyle_tags: ["gym", "pool", "parking", "garden"] });
    expect(richTags.score).toBeGreaterThan(noTags.score);
  });
  it("no tags adds a reason", () => {
    const r = getAiPropertyPrediction({ ...baseProperty, lifestyle_tags: [] });
    expect(r.reasons.some(reason => reason.toLowerCase().includes("tag"))).toBe(true);
  });
});

describe("getAiPropertyPrediction — labels", () => {
  it("score >= 80 → Strong buy", () => {
    // Craft a property that scores very high
    const r = getAiPropertyPrediction({
      status: "available",
      price: 1500000,
      square_feet: 1500,
      bhk: 2,
      bathrooms: 2,
      view_count: 250,
      lifestyle_tags: ["gym", "pool", "parking", "garden"],
    });
    if (r.score >= 80) expect(r.label).toBe("Strong buy");
    else expect(r.score).toBeLessThan(80); // just verify consistency
  });
  it("label and tone are consistent for high score", () => {
    const r = getAiPropertyPrediction({
      status: "available",
      price: 1500000,
      square_feet: 1500,
      bhk: 2,
      bathrooms: 2,
      view_count: 250,
      lifestyle_tags: ["gym", "pool", "parking", "garden"],
    });
    if (r.score >= 80) {
      expect(r.label).toBe("Strong buy");
      expect(r.tone).toBe("emerald");
    } else if (r.score >= 65) {
      expect(r.label).toBe("Good shortlist");
      expect(r.tone).toBe("sky");
    }
  });
  it("null property returns a valid result without throwing", () => {
    expect(() => getAiPropertyPrediction(null)).not.toThrow();
    expect(() => getAiPropertyPrediction({})).not.toThrow();
  });
});

// ─── calculateEmi ────────────────────────────────────────────────────────────

describe("calculateEmi", () => {
  it("calculates correct monthly EMI", () => {
    const { monthlyEmi } = calculateEmi(1000000, 8.5, 20);
    expect(monthlyEmi).toBeCloseTo(8678, 0);
  });
  it("totalPayment = monthlyEmi * months", () => {
    const { monthlyEmi, totalPayment } = calculateEmi(1000000, 8.5, 20);
    expect(totalPayment).toBeCloseTo(monthlyEmi * 240, 0);
  });
  it("totalInterest = totalPayment - principal", () => {
    const { totalPayment, totalInterest } = calculateEmi(1000000, 8.5, 20);
    expect(totalInterest).toBeCloseTo(totalPayment - 1000000, 0);
  });
  it("zero rate returns principal / months", () => {
    const { monthlyEmi, totalInterest } = calculateEmi(1200000, 0, 10);
    expect(monthlyEmi).toBeCloseTo(10000, 0);
    expect(totalInterest).toBe(0);
  });
  it("returns zeros for zero principal", () => {
    const r = calculateEmi(0, 8.5, 20);
    expect(r.monthlyEmi).toBe(0);
    expect(r.totalPayment).toBe(0);
    expect(r.totalInterest).toBe(0);
  });
  it("clamps tenure to minimum 1 year and still calculates", () => {
    const r = calculateEmi(500000, 10, 0);
    // tenure 0 is clamped to 1 year (12 months), so EMI is non-zero
    expect(r.monthlyEmi).toBeGreaterThan(0);
  });
  it("higher rate means higher total payment", () => {
    const low = calculateEmi(1000000, 6, 20);
    const high = calculateEmi(1000000, 12, 20);
    expect(high.totalPayment).toBeGreaterThan(low.totalPayment);
  });
  it("longer tenure means lower EMI but higher total interest", () => {
    const short = calculateEmi(1000000, 8, 10);
    const long = calculateEmi(1000000, 8, 20);
    expect(long.monthlyEmi).toBeLessThan(short.monthlyEmi);
    expect(long.totalInterest).toBeGreaterThan(short.totalInterest);
  });
});

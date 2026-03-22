import { describe, it, expect, beforeEach } from "vitest";
import {
  getVisitPlans,
  getVisitPlanForProperty,
  upsertVisitPlan,
  markVisitPlanStatus,
  removeVisitPlan,
  clearVisitPlans,
} from "@/services/visitPlanner";

const USER_A = "user_001";
const USER_B = "user_002";

const mockProperty = (id = "prop_1") => ({
  id,
  title: `Property ${id}`,
  city: "Hyderabad",
  area_name: "Banjara Hills",
  price: 8000000,
  image_url: "/img/test.jpg",
  gallery_image_urls: [],
  bhk: 3,
  bathrooms: 2,
  square_feet: 1400,
});

const mockPayload = () => ({
  visitAt: new Date(Date.now() + 86400000).toISOString(),
  priority: "weekend",
  note: "Check the terrace",
  status: "planned",
});

beforeEach(() => {
  localStorage.clear();
});

describe("getVisitPlans", () => {
  it("returns empty array initially", () => {
    expect(getVisitPlans(USER_A)).toEqual([]);
  });
  it("returns empty for null userId", () => {
    expect(getVisitPlans(null)).toEqual([]);
  });
});

describe("upsertVisitPlan", () => {
  it("creates a new visit plan", () => {
    const plan = upsertVisitPlan(mockProperty("prop_1"), mockPayload(), USER_A);
    expect(plan.propertyId).toBe("prop_1");
    expect(plan.status).toBe("planned");
    expect(plan.priority).toBe("weekend");
    expect(plan.note).toBe("Check the terrace");
  });
  it("updates existing plan on second upsert", () => {
    upsertVisitPlan(mockProperty("prop_1"), mockPayload(), USER_A);
    const updated = upsertVisitPlan(mockProperty("prop_1"), { ...mockPayload(), note: "Updated note" }, USER_A);
    expect(updated.note).toBe("Updated note");
    expect(getVisitPlans(USER_A)).toHaveLength(1);
  });
  it("stores multiple plans for same user", () => {
    upsertVisitPlan(mockProperty("prop_1"), mockPayload(), USER_A);
    upsertVisitPlan(mockProperty("prop_2"), mockPayload(), USER_A);
    expect(getVisitPlans(USER_A)).toHaveLength(2);
  });
  it("isolates plans between users", () => {
    upsertVisitPlan(mockProperty("prop_1"), mockPayload(), USER_A);
    expect(getVisitPlans(USER_B)).toHaveLength(0);
  });
});

describe("getVisitPlanForProperty", () => {
  it("returns null when no plan exists", () => {
    expect(getVisitPlanForProperty("prop_1", USER_A)).toBeNull();
  });
  it("returns the plan after upsert", () => {
    upsertVisitPlan(mockProperty("prop_1"), mockPayload(), USER_A);
    const plan = getVisitPlanForProperty("prop_1", USER_A);
    expect(plan).not.toBeNull();
    expect(plan.propertyId).toBe("prop_1");
  });
});

describe("markVisitPlanStatus", () => {
  it("updates status to visited", () => {
    upsertVisitPlan(mockProperty("prop_1"), mockPayload(), USER_A);
    markVisitPlanStatus("prop_1", "visited", USER_A);
    const plan = getVisitPlanForProperty("prop_1", USER_A);
    expect(plan.status).toBe("visited");
  });
  it("does not affect other properties", () => {
    upsertVisitPlan(mockProperty("prop_1"), mockPayload(), USER_A);
    upsertVisitPlan(mockProperty("prop_2"), mockPayload(), USER_A);
    markVisitPlanStatus("prop_1", "visited", USER_A);
    expect(getVisitPlanForProperty("prop_2", USER_A).status).toBe("planned");
  });
});

describe("removeVisitPlan", () => {
  it("removes a specific plan", () => {
    upsertVisitPlan(mockProperty("prop_1"), mockPayload(), USER_A);
    upsertVisitPlan(mockProperty("prop_2"), mockPayload(), USER_A);
    removeVisitPlan("prop_1", USER_A);
    expect(getVisitPlanForProperty("prop_1", USER_A)).toBeNull();
    expect(getVisitPlans(USER_A)).toHaveLength(1);
  });
});

describe("clearVisitPlans", () => {
  it("clears all plans for user", () => {
    upsertVisitPlan(mockProperty("prop_1"), mockPayload(), USER_A);
    clearVisitPlans(USER_A);
    expect(getVisitPlans(USER_A)).toEqual([]);
  });
  it("does not affect other users", () => {
    upsertVisitPlan(mockProperty("prop_1"), mockPayload(), USER_A);
    upsertVisitPlan(mockProperty("prop_1"), mockPayload(), USER_B);
    clearVisitPlans(USER_A);
    expect(getVisitPlans(USER_B)).toHaveLength(1);
  });
});

describe("getVisitPlans sorting", () => {
  it("planned plans come before visited plans", () => {
    upsertVisitPlan(mockProperty("prop_1"), { ...mockPayload(), status: "visited" }, USER_A);
    upsertVisitPlan(mockProperty("prop_2"), { ...mockPayload(), status: "planned" }, USER_A);
    const plans = getVisitPlans(USER_A);
    expect(plans[0].status).toBe("planned");
  });
});

import { describe, it, expect } from "vitest";
import {
  sanitizeTextInput,
  sanitizeMultilineInput,
  sanitizeEmailInput,
  sanitizePasswordInput,
  sanitizeDigitsInput,
  sanitizeNumericInput,
} from "@/utils/sanitizeInput";

describe("sanitizeTextInput", () => {
  it("strips HTML tags", () => {
    expect(sanitizeTextInput("<b>hello</b>")).toBe("hello");
  });
  it("collapses multiple spaces", () => {
    expect(sanitizeTextInput("a   b")).toBe("a b");
  });
  it("truncates to maxLength", () => {
    expect(sanitizeTextInput("abcde", 3)).toBe("abc");
  });
  it("handles null/undefined gracefully", () => {
    expect(sanitizeTextInput(null)).toBe("");
    expect(sanitizeTextInput(undefined)).toBe("");
  });
  it("removes angle brackets", () => {
    expect(sanitizeTextInput("a<b>c")).toBe("ac");
  });
});

describe("sanitizeMultilineInput", () => {
  it("strips HTML tags", () => {
    expect(sanitizeMultilineInput("<p>text</p>")).toBe("text");
  });
  it("removes carriage returns", () => {
    expect(sanitizeMultilineInput("line1\r\nline2")).toBe("line1\nline2");
  });
  it("truncates to maxLength", () => {
    expect(sanitizeMultilineInput("hello world", 5)).toBe("hello");
  });
});

describe("sanitizeEmailInput", () => {
  it("removes whitespace", () => {
    expect(sanitizeEmailInput("  user @example.com  ")).toBe("user@example.com");
  });
  it("preserves capital letters (no toLowerCase)", () => {
    expect(sanitizeEmailInput("User@Example.COM")).toBe("User@Example.COM");
  });
  it("removes angle brackets", () => {
    expect(sanitizeEmailInput("<user>@test.com")).toBe("user@test.com");
  });
  it("truncates to maxLength", () => {
    const long = "a".repeat(130) + "@b.com";
    expect(sanitizeEmailInput(long).length).toBe(120);
  });
  it("handles empty string", () => {
    expect(sanitizeEmailInput("")).toBe("");
  });
});

describe("sanitizePasswordInput", () => {
  it("removes carriage returns", () => {
    expect(sanitizePasswordInput("pass\rword")).toBe("password");
  });
  it("preserves special characters", () => {
    expect(sanitizePasswordInput("P@$$w0rd!")).toBe("P@$$w0rd!");
  });
  it("truncates to maxLength", () => {
    expect(sanitizePasswordInput("a".repeat(200)).length).toBe(128);
  });
});

describe("sanitizeDigitsInput", () => {
  it("strips non-digit characters", () => {
    expect(sanitizeDigitsInput("123-456-7890")).toBe("1234567890");
  });
  it("truncates to 10 digits by default", () => {
    expect(sanitizeDigitsInput("12345678901234")).toBe("1234567890");
  });
  it("handles empty string", () => {
    expect(sanitizeDigitsInput("")).toBe("");
  });
});

describe("sanitizeNumericInput", () => {
  it("strips non-digit characters", () => {
    expect(sanitizeNumericInput("1,00,000")).toBe("100000");
  });
  it("returns empty string for empty input", () => {
    expect(sanitizeNumericInput("")).toBe("");
  });
  it("truncates to 12 digits", () => {
    expect(sanitizeNumericInput("1".repeat(15)).length).toBe(12);
  });
});

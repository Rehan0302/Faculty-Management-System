import { describe, expect, it } from "vitest";
import { availableDays, leaveDays, overallScore } from "./leave";
import { toCSV } from "./csv";
import { currentAcademicYear } from "./constants";

describe("leave rules", () => {
  it("counts leave days inclusively", () => {
    expect(leaveDays("2026-03-02", "2026-03-04")).toBe(3);
    expect(leaveDays("2026-03-02", "2026-03-02")).toBe(1);
  });
  it("rejects an end date before the start date", () => {
    expect(leaveDays("2026-03-05", "2026-03-04")).toBe(0);
  });
  it("deducts used and pending days from the allotment", () => {
    expect(availableDays({ allotted: 12, used: 4 }, 3)).toBe(5);
    expect(availableDays({ allotted: 2, used: 2 }, 1)).toBe(0);
  });
});

describe("appraisal scoring", () => {
  it("weights teaching 50%, research 30%, service 20%", () => {
    expect(overallScore(80, 60, 90)).toBe(76);
    expect(overallScore(100, 100, 100)).toBe(100);
  });
});

describe("csv export", () => {
  it("quotes commas and neutralises formulas", () => {
    expect(toCSV(["a", "b"], [["x,y", "=SUM(A1)"]])).toBe('a,b\r\n"x,y",\'=SUM(A1)');
  });
});

describe("academic year", () => {
  it("starts in July", () => {
    expect(currentAcademicYear(new Date(2026, 6, 1))).toBe("2026-27");
    expect(currentAcademicYear(new Date(2026, 5, 30))).toBe("2025-26");
  });
});

import { accessState } from "./auth";

describe("account approval", () => {
  it("keeps a newly registered, unapproved account on the waiting screen", () => {
    expect(accessState({ profile: { approved: false } as never })).toBe("pending");
  });
  it("lets an approved account into the app", () => {
    expect(accessState({ profile: { approved: true } as never })).toBe("active");
  });
  it("treats a missing profile as pending, never as access", () => {
    expect(accessState({ profile: null })).toBe("pending");
  });
});

import { durationMinutes, average } from "./schedule";
import { scoreBand } from "./leave";

describe("timetable and appraisal rules", () => {
  it("measures a class length in minutes and rejects an end before the start", () => {
    expect(durationMinutes("09:00", "10:30")).toBe(90);
    expect(durationMinutes("11:00:00", "10:00:00")).toBe(0);
  });
  it("weights appraisal scores 50/30/20", () => {
    expect(overallScore(80, 70, 90)).toBe(79);
  });
  it("bands an overall score of 85 as Outstanding and 49 as Needs improvement", () => {
    expect(scoreBand(85).label).toBe("Outstanding");
    expect(scoreBand(49).label).toBe("Needs improvement");
  });
  it("averages scores to one decimal and returns null for none", () => {
    expect(average([70, 80, 85])).toBe(78.3);
    expect(average([])).toBeNull();
  });
});

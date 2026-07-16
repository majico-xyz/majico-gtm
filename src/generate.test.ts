import { describe, it, expect } from "vitest";
import {
  parseBlueprint,
  parseJtbdStories,
  parseJtbdOutcomes,
} from "./generate.js";

describe("parseBlueprint", () => {
  it("returns null when targetMarket or positioning missing", () => {
    expect(parseBlueprint({})).toBeNull();
    expect(parseBlueprint({ targetMarket: "B2B" })).toBeNull();
    expect(parseBlueprint({ positioning: "Best tool" })).toBeNull();
  });

  it("returns blueprint with required and optional fields", () => {
    const out = parseBlueprint({
      targetMarket: " SMBs ",
      positioning: " Save time ",
      primaryChannel: "X",
      contentEngineFocus: ["Quote-Mining", "Evergreen"],
    });
    expect(out).not.toBeNull();
    expect(out!.targetMarket).toBe("SMBs");
    expect(out!.positioning).toBe("Save time");
    expect(out!.primaryChannel).toBe("X");
    expect(out!.contentEngineFocus).toEqual(["Quote-Mining", "Evergreen"]);
  });

  it("defaults primaryChannel to LinkedIn when not X", () => {
    expect(
      parseBlueprint({ targetMarket: "x", positioning: "y" })!.primaryChannel
    ).toBe("LinkedIn");
    expect(
      parseBlueprint({
        targetMarket: "x",
        positioning: "y",
        primaryChannel: "X",
      })!.primaryChannel
    ).toBe("X");
  });

  it("parses onePageStyle when present", () => {
    const out = parseBlueprint({
      targetMarket: "a",
      positioning: "b",
      onePageStyle: { prospects: "P", leads: "L", customers: "C" },
    });
    expect(out!.onePageStyle).toEqual({
      prospects: "P",
      leads: "L",
      customers: "C",
    });
  });

  it("defaults contentEngineFocus to empty when missing or not array", () => {
    expect(
      parseBlueprint({ targetMarket: "a", positioning: "b" })!
        .contentEngineFocus
    ).toEqual([]);
    expect(
      parseBlueprint({
        targetMarket: "a",
        positioning: "b",
        contentEngineFocus: "not-an-array",
      })!.contentEngineFocus
    ).toEqual([]);
  });
});

describe("parseJtbdStories", () => {
  it("returns null when jobPerformer or focusJob missing", () => {
    expect(parseJtbdStories({})).toBeNull();
    expect(parseJtbdStories({ jobPerformer: "PM" })).toBeNull();
    expect(parseJtbdStories({ focusJob: "Ship faster" })).toBeNull();
  });

  it("returns stories with default jobStories when fewer than 2", () => {
    const out = parseJtbdStories({
      jobPerformer: "Product manager",
      focusJob: "Ship on time",
    });
    expect(out).not.toBeNull();
    expect(out!.jobPerformer).toBe("Product manager");
    expect(out!.focusJob).toBe("Ship on time");
    expect(out!.jobStories.length).toBeGreaterThanOrEqual(1);
    const first = out!.jobStories[0];
    expect(first).toHaveProperty("when");
    expect(first).toHaveProperty("wantTo");
    expect(first).toHaveProperty("soICan");
  });

  it("uses provided jobStories when at least 2 valid", () => {
    const out = parseJtbdStories({
      jobPerformer: "Dev",
      focusJob: "Deploy",
      jobStories: [
        {
          when: "When I deploy",
          wantTo: "I want it fast",
          soICan: "So I can ship",
        },
        { when: "When I debug", wantTo: "I want logs", soICan: "So I can fix" },
      ],
    });
    expect(out!.jobStories).toHaveLength(2);
    expect(out!.jobStories[0].when).toBe("When I deploy");
  });
});

describe("parseJtbdOutcomes", () => {
  it("returns default successCriteria when missing or too few", () => {
    const out = parseJtbdOutcomes({});
    expect(out.successCriteria.length).toBeGreaterThanOrEqual(3);
    expect(out.circumstances).toBeUndefined();
    expect(out.aspirations).toBeUndefined();
  });

  it("parses successCriteria, circumstances, aspirations", () => {
    const out = parseJtbdOutcomes({
      successCriteria: ["Fast", "Reliable", "Clear"],
      circumstances: ["Remote team"],
      aspirations: ["Scale"],
    });
    expect(out.successCriteria).toEqual(["Fast", "Reliable", "Clear"]);
    expect(out.circumstances).toEqual(["Remote team"]);
    expect(out.aspirations).toEqual(["Scale"]);
  });

  it("truncates arrays to max lengths", () => {
    const out = parseJtbdOutcomes({
      successCriteria: ["a", "b", "c", "d", "e", "f", "g"],
      circumstances: ["c1", "c2", "c3", "c4", "c5"],
      aspirations: ["a1", "a2", "a3"],
    });
    expect(out.successCriteria).toHaveLength(6);
    expect(out.circumstances).toHaveLength(4);
    expect(out.aspirations).toHaveLength(2);
  });
});

import { describe, expect, it } from "vitest";
import { currentDoc, neighbours } from "./nav";

describe("docs nav", () => {
  it("collapses the Getting started anchors into one page", () => {
    expect(neighbours("/docs/")).toEqual({ previous: undefined, next: { href: "/docs/integration/", label: "Integration" } });
    expect(neighbours("/docs/integration/").previous).toEqual({ href: "/docs/", label: "Getting started" });
  });

  it("follows sidebar order through the Performance page", () => {
    expect(neighbours("/docs/validation/").next?.href).toBe("/performance/");
    expect(neighbours("/docs/licenses/")).toEqual({ previous: { href: "/performance/", label: "Performance" }, next: undefined });
  });

  it("marks the first matching sidebar item, with or without a trailing slash", () => {
    expect(currentDoc("/docs")?.item.label).toBe("What is an Agent Skill");
    expect(currentDoc("/docs/colours/")).toMatchObject({ section: "Guides", item: { label: "Colours" } });
    expect(currentDoc("/components/")).toBeUndefined();
  });
});

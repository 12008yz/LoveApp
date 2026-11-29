import { describe, expect, it } from "vitest";
import { MORE_NAV, PRIMARY_NAV } from "@/lib/constants";
import { HOME_SHORTCUTS } from "@/lib/home-shortcuts";

describe("home-shortcuts", () => {
  it("lists every nav section except home", () => {
    const expected = [
      ...PRIMARY_NAV.filter((i) => i.href !== "/home"),
      ...MORE_NAV,
    ].map((i) => i.href);
    expect(HOME_SHORTCUTS.map((s) => s.href)).toEqual(expected);
  });

  it("includes purchases", () => {
    expect(HOME_SHORTCUTS.some((s) => s.href === "/purchases" && s.label === "Покупки")).toBe(true);
  });

  it("includes ideas", () => {
    expect(HOME_SHORTCUTS.some((s) => s.href === "/ideas" && s.label === "Идеи")).toBe(true);
  });
});
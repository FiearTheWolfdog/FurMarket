import { describe, expect, it } from "vitest";
import { readForm } from "./form";

describe("readForm", () => {
  it("returns only the named string fields", () => {
    const form = new FormData();
    form.set("email", "a@b.co");
    form.set("$ACTION_ID_abc", "hidden");
    form.set("role", "admin");

    expect(readForm(form, ["email", "password"])).toEqual({ email: "a@b.co" });
  });

  it("ignores file uploads", () => {
    const form = new FormData();
    form.set("avatar", new File(["x"], "a.png"));
    expect(readForm(form, ["avatar"])).toEqual({});
  });

  it("reads anything that is not a form as an empty form, instead of throwing", () => {
    for (const notAForm of [undefined, null, "email=a@b.co", 42, { get: () => "a@b.co" }, []]) {
      expect(readForm(notAForm, ["email"])).toEqual({});
    }
  });
});

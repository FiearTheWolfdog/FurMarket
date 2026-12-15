import { describe, expect, it } from "vitest";
import { escapeHtml } from "./html";

describe("escapeHtml", () => {
  it("escapes the characters that can break out of text and attributes", () => {
    expect(escapeHtml(`<script>alert("x")</script> & 'y'`)).toBe(
      "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;y&#39;",
    );
  });

  it("leaves safe text alone", () => {
    expect(escapeHtml("Fox 🦊 & friends".replace("&", "and"))).toBe("Fox 🦊 and friends");
  });
});

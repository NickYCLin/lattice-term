// @vitest-environment happy-dom

import { describe, expect, it } from "vitest";
import { artifactDocument } from "./artifactDocument";

describe("artifactDocument", () => {
  it("removes executable and navigation content", () => {
    const document = artifactDocument(`
      <script>alert(1)</script>
      <a href="https://example.com" onclick="alert(2)">open</a>
      <form action="https://example.com"><input></form>
      <iframe src="https://example.com"></iframe>
    `);

    expect(document).not.toContain("<script");
    expect(document).not.toContain("href=");
    expect(document).not.toContain("onclick=");
    expect(document).not.toContain("<form");
    expect(document).not.toContain("<iframe");
  });

  it("keeps text, inline styling and approved data images", () => {
    const document = artifactDocument(`
      <p style="color: red">Safe text</p>
      <img src="data:image/png;base64,AAAA" alt="pixel">
      <img src="https://example.com/pixel.png" alt="remote">
    `);

    expect(document).toContain("Safe text");
    expect(document).toContain('src="data:image/png;base64,AAAA"');
    expect(document).not.toContain("https://example.com/pixel.png");
  });
});

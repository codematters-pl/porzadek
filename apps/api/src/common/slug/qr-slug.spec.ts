import { generateQrSlug } from "./qr-slug";

describe("generateQrSlug", () => {
  it("produces URL-safe unique slugs", () => {
    const a = generateQrSlug();
    expect(a).toMatch(/^[A-Za-z0-9_-]{8,}$/);
    expect(generateQrSlug()).not.toBe(a);
  });
});

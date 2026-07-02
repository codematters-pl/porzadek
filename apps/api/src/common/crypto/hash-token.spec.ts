import { generateUrlToken, hashUrlToken } from "./hash-token";

describe("hash-token", () => {
  it("generates a URL-safe token with sufficient entropy", () => {
    const token = generateUrlToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(token.length).toBeGreaterThanOrEqual(43);
    expect(generateUrlToken()).not.toBe(token);
  });

  it("hashes deterministically to 64-char hex", () => {
    const hash = hashUrlToken("abc");
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hashUrlToken("abc")).toBe(hash);
    expect(hashUrlToken("abd")).not.toBe(hash);
  });
});

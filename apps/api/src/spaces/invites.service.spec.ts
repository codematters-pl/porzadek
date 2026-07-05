import { BadRequestException } from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import type { PrismaService } from "../database/prisma.service";
import { InvitesService } from "./invites.service";
import { hashUrlToken } from "../common/crypto/hash-token";

const config = { getOrThrow: () => "https://app.test" } as unknown as ConfigService;

describe("InvitesService", () => {
  it("stores only the token hash and returns a URL with the plaintext", async () => {
    const created: { tokenHash?: string } = {};
    const prisma = {
      spaceInvite: {
        create: vi.fn(async ({ data }: { data: { tokenHash: string } }) => {
          created.tokenHash = data.tokenHash;
          return { id: "i1", ...data };
        }),
      },
    } as unknown as PrismaService;

    const service = new InvitesService(prisma, config);
    const { inviteUrl } = await service.create("s1", { role: "editor" });

    const token = new URL(inviteUrl).searchParams.get("token");
    expect(token).toBeTruthy();
    // The stored hash must equal the hash of the plaintext in the URL, and must not be the plaintext.
    expect(created.tokenHash).toBe(hashUrlToken(token!));
    expect(created.tokenHash).not.toBe(token);
  });

  it("rejects an expired or unknown token on accept", async () => {
    const prisma = {
      spaceInvite: { findFirst: vi.fn().mockResolvedValue(null) },
    } as unknown as PrismaService;
    const service = new InvitesService(prisma, config);
    await expect(service.accept("u1", "whatever")).rejects.toBeInstanceOf(BadRequestException);
  });

  it("creates a membership with the invited role on accept", async () => {
    const invite = {
      id: "i1",
      spaceId: "s1",
      role: "editor",
      expiresAt: new Date(Date.now() + 60_000),
      acceptedAt: null,
    };
    const tx = {
      spaceMember: {
        upsert: vi.fn().mockResolvedValue({ id: "m1", role: "editor" }),
      },
      spaceInvite: { update: vi.fn().mockResolvedValue({ ...invite, acceptedAt: new Date() }) },
    };
    const prisma = {
      spaceInvite: { findFirst: vi.fn().mockResolvedValue(invite) },
      $transaction: vi.fn(async (cb: (t: typeof tx) => unknown) => cb(tx)),
    } as unknown as PrismaService;

    const service = new InvitesService(prisma, config);
    const result = await service.accept("u1", "plaintext");
    expect(result).toEqual({ id: "m1", role: "editor" });
    expect(tx.spaceMember.upsert).toHaveBeenCalledWith({
      where: { spaceId_userId: { spaceId: "s1", userId: "u1" } },
      create: { spaceId: "s1", userId: "u1", role: "editor" },
      update: { role: "editor", deletedAt: null },
    });
  });
});

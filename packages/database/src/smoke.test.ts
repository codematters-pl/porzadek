import { execSync } from "node:child_process";
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, expect, test } from "vitest";

let container: StartedPostgreSqlContainer;
let prisma: PrismaClient;

beforeAll(async () => {
  container = await new PostgreSqlContainer("postgres:16-alpine").start();
  const url = container.getConnectionUri();
  // Apply the committed migrations to the ephemeral DB.
  execSync("pnpm prisma migrate deploy", {
    cwd: new URL("..", import.meta.url).pathname,
    env: { ...process.env, DATABASE_URL: url },
    stdio: "inherit",
  });
  prisma = new PrismaClient({ datasourceUrl: url });
}, 180_000);

afterAll(async () => {
  await prisma?.$disconnect();
  await container?.stop();
});

test("round-trips a space, location tree, item, and favorite", async () => {
  const user = await prisma.user.create({
    data: { authId: "auth-1", email: "u1@test.dev" },
  });

  const space = await prisma.space.create({
    data: { name: "Home", ownerId: user.id },
  });

  await prisma.spaceMember.create({
    data: { spaceId: space.id, userId: user.id, role: "owner" },
  });

  const roomType = await prisma.locationType.create({
    data: { spaceId: space.id, name: "Room" },
  });

  const room = await prisma.location.create({
    data: {
      spaceId: space.id,
      locationTypeId: roomType.id,
      name: "Garage",
      qrCode: "qr-room-1",
    },
  });

  const box = await prisma.location.create({
    data: { spaceId: space.id, parentId: room.id, name: "Box 3", qrCode: "qr-box-1" },
  });

  const item = await prisma.item.create({
    data: { spaceId: space.id, locationId: box.id, name: "Drill", quantity: 1 },
  });

  await prisma.favorite.create({
    data: { spaceId: space.id, userId: user.id, itemId: item.id },
  });

  const found = await prisma.item.findUniqueOrThrow({
    where: { id: item.id },
    include: { location: { include: { parent: true } }, favorites: true },
  });

  expect(found.name).toBe("Drill");
  expect(found.location?.name).toBe("Box 3");
  expect(found.location?.parent?.name).toBe("Garage");
  expect(found.favorites).toHaveLength(1);

  // Verify cascade: deleting the space removes its locations, items, members, favorites.
  await prisma.space.delete({ where: { id: space.id } });
  expect(await prisma.item.findUnique({ where: { id: item.id } })).toBeNull();
});

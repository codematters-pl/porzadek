import { execSync } from "node:child_process";
import { resolve } from "node:path";
import { INestApplication, ValidationPipe, VersioningType } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import request from "supertest";
import { AppModule } from "../src/app.module";

let container: StartedPostgreSqlContainer;
let app: INestApplication;
const prevNodeEnv = process.env.NODE_ENV;

beforeAll(async () => {
  container = await new PostgreSqlContainer("postgres:16-alpine").start();
  const url = container.getConnectionUri();
  process.env.DATABASE_URL = url;
  process.env.NODE_ENV = "development"; // enable X-Dev-User-Email bypass
  process.env.SUPABASE_URL = "https://stub.supabase.co";
  process.env.SUPABASE_SECRET_KEY = "stub";
  process.env.APP_PUBLIC_URL = "https://app.test";

  execSync("pnpm prisma migrate deploy", {
    cwd: resolve(__dirname, "../../../packages/database"),
    env: { ...process.env, DATABASE_URL: url },
    stdio: "inherit",
  });

  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = moduleRef.createNestApplication();
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.setGlobalPrefix("api");
  app.enableVersioning({ type: VersioningType.URI, prefix: "v" });
  await app.init();

  // Seed two users directly via Prisma (the dev bypass resolves by email).
  const { PrismaClient } = await import("@porzadek/database");
  const prisma = new PrismaClient({ datasourceUrl: url });
  await prisma.user.create({ data: { authId: "auth-owner", email: "owner@test.dev", name: "Owner" } });
  await prisma.user.create({ data: { authId: "auth-guest", email: "guest@test.dev", name: "Guest" } });
  await prisma.$disconnect();
}, 180_000);

afterAll(async () => {
  await app?.close();
  await container?.stop();
  process.env.NODE_ENV = prevNodeEnv;
});

it("health is public", async () => {
  await request(app.getHttpServer()).get("/api/v1/health").expect(200).expect({ status: "ok" });
});

it("owner creates a space, invites a guest, guest accepts and gains access", async () => {
  const srv = app.getHttpServer();
  const ownerEmail = "owner@test.dev";
  const guestEmail = "guest@test.dev";

  const created = await request(srv)
    .post("/api/v1/spaces")
    .set("X-Dev-User-Email", ownerEmail)
    .send({ name: "Dom" })
    .expect(201);
  const spaceId = created.body.id;

  // Guest cannot see the space yet.
  await request(srv).get(`/api/v1/spaces/${spaceId}`).set("X-Dev-User-Email", guestEmail).expect(404);

  const invite = await request(srv)
    .post(`/api/v1/spaces/${spaceId}/invites`)
    .set("X-Dev-User-Email", ownerEmail)
    .send({ role: "editor" })
    .expect(201);
  const token = new URL(invite.body.inviteUrl).searchParams.get("token");

  await request(srv)
    .post("/api/v1/invites/accept")
    .set("X-Dev-User-Email", guestEmail)
    .send({ token })
    .expect(201);

  // Now the guest can see the space and is listed as an editor member.
  await request(srv).get(`/api/v1/spaces/${spaceId}`).set("X-Dev-User-Email", guestEmail).expect(200);
  const members = await request(srv)
    .get(`/api/v1/spaces/${spaceId}/members`)
    .set("X-Dev-User-Email", ownerEmail)
    .expect(200);
  const roles = members.body.map((m: { role: string }) => m.role).sort();
  expect(roles).toEqual(["editor", "owner"]);

  // Negative RBAC: editor (guest) must not be able to delete the space (owner-only).
  await request(srv)
    .delete(`/api/v1/spaces/${spaceId}`)
    .set("X-Dev-User-Email", guestEmail)
    .expect(403);
});

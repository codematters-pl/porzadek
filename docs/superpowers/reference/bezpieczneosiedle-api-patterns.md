# Reference: bezpieczneosiedle NestJS API patterns

> Extracted from `/Users/rafalwent/private_workspace/bezpieczneosiedle/apps/api` to guide
> Porządek's API. Porządek MVP simplifications are noted at the end.

## Bootstrap (`src/main.ts`)
- `NestFactory.create<NestExpressApplication>(AppModule)`.
- Global `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true, transformOptions: { enableImplicitConversion: true } })`. (bezpieczneosiedle uses `I18nValidationPipe`; Porządek uses stock ValidationPipe.)
- CORS: dev → all origins; prod → `CORS_ORIGINS` comma-split. `credentials: true`.
- `app.setGlobalPrefix('api')`.
- URI versioning: `app.enableVersioning({ type: VersioningType.URI, prefix: 'v' })` → `/api/v1/...`.
- Swagger via `DocumentBuilder().addBearerAuth().build()`, `SwaggerModule.setup('docs', app, doc)`.
- `app.listen(process.env.PORT ?? 3000, process.env.HOST ?? '0.0.0.0')`.

## App module
- `ConfigModule.forRoot({ isGlobal: true, envFilePath: ['.env.local', '.env'] })`.
- `EventEmitterModule.forRoot()`, `ScheduleModule.forRoot()` (add when needed).
- `DatabaseModule` (@Global), `IdentityModule` (@Global, registers AuthGuard as APP_GUARD), feature modules.
- BullMQ via `QueueModule` `BullModule.forRootAsync` using `REDIS_HOST`/`REDIS_PORT` (Photo plan).
- Feature-folder convention: `src/<feature>/<feature>.module.ts`; sub-resources nested; `dto/` barrels; `decorators/`, `guards/` subfolders; shared in `src/common/`.

## Supabase Auth
- Client: `createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, { auth: { autoRefreshToken: false, persistSession: false } })`.
- Validate: `supabase.auth.getUser(accessToken)` (HTTP call, no local JWT parse). Throw `UnauthorizedException` on error.
- Guard flow: `@Public()` passthrough → dev bypass `X-Dev-User-Email` (non-prod) → extract `Bearer` → `validateToken` → `usersService.getOrCreateFromAuth(providerUser)` (upsert local User by `authId`) → attach `request.user: AuthUser`.
- `AuthUser` interface: `{ id, authId, email, name, isAdmin }`. Param decorator `@AuthUser()` / `@AuthUser('id')`.
- `@Public()` = `SetMetadata('isPublic', true)`.
- Env: `SUPABASE_URL`, `SUPABASE_SECRET_KEY` (service-role), plus (admin panel, not needed for Porządek MVP) `ADMIN_SUPABASE_URL`/`ADMIN_SUPABASE_SECRET_KEY`. `APP_PUBLIC_URL` for invite links. `CORS_ORIGINS` (prod).

## Prisma in Nest
- `src/database/prisma.service.ts`:
  ```ts
  @Injectable()
  export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
    constructor() { super({ log: process.env.NODE_ENV === 'development' ? ['query','error','warn'] : ['error'] }); }
    async onModuleInit() { await this.$connect(); }
    async onModuleDestroy() { await this.$disconnect(); }
  }
  ```
  `PrismaClient` imported from `@porzadek/database`. `DatabaseModule` is `@Global()`, exports `PrismaService`. Services inject `PrismaService` (not the singleton).

## DTOs & validation
- class-validator decorators; Swagger `@ApiProperty()` on every DTO field (Porządek annotates all DTOs since no i18n).
- Controllers: `@ApiTags(...)`, `@ApiBearerAuth()`, `@ApiOperation({ summary })`.

## Invite / token hashing
- Generate: `randomBytes(32).toString('base64url')` (43-char URL-safe plaintext).
- Hash: `createHash('sha256').update(plaintext).digest('hex')` (64-char hex) → `hashUrlToken()` in `src/common/crypto/hash-token.ts`. Store ONLY the hash. Unsalted SHA-256 OK (256-bit input entropy).
- Verify: re-hash incoming plaintext, DB lookup by hash, check expiry/state. Accept → link user to membership.

## Scoping & roles
- `SpaceGuard` (per-route `@UseGuards(SpaceGuard)`): read `params.spaceId` → validate space → find `SpaceMember{userId,spaceId}` → check not soft-deleted → read `@SpaceRoles(...)` metadata (Reflector) → enforce → attach `request.spaceMembership`.
- `@SpaceRoles(...Role[])` = `SetMetadata('space:roles', roles)`. `@SpaceMembership()` param decorator for context.
- Service queries scoped to the validated `spaceId`; no extra in-service guard layer.

## Testing convention
- `Test.createTestingModule({ providers: [Service, { provide: PrismaService, useValue: mockObj }, ...] })`.
- Mock PrismaService as plain object with only the model methods used; `jest.fn()`; no module-level `jest.mock()`. Mock `$transaction` to invoke callback with a hand-crafted tx object. (Porządek uses Vitest, same shape with `vi.fn()`.)

## Dockerfile (for deployment plan, not API-core plan)
- 3-stage `node:24-alpine`: builder (corepack pnpm, install frozen, prisma generate, build database+api), deps (`--prod`), runtime (copy node_modules + patched `.prisma/client` + `dist/`, non-root `nodejs:1001`, `CMD ["node","dist/main"]`).

## Porządek MVP simplifications vs reference
- No `nestjs-i18n` (stock ValidationPipe + Swagger on all DTOs).
- No admin Supabase project / admin panel in API core.
- Vitest instead of Jest (matches `@porzadek/database`).
- Roles are `owner | editor | viewer` (Porządek Prisma `Role` enum), not MANAGER/etc.

# Porządek — dokumentacja techniczna (design)

> Aplikacja do uporządkowania domu: oznaczanie gdzie co leży, szybkie odnajdywanie
> przedmiotów, dodawanie zdjęć (kompresowanych i uporządkowanych).
>
> Data: 2026-06-30 · Status: zatwierdzony design, przed planem implementacji

## 1. Cel i zakres

Aplikacja pozwala użytkownikom katalogować zawartość domu: tworzyć drzewo lokalizacji
(pomieszczenia, meble, pojemniki), przypisywać do nich przedmioty ze zdjęciami i metadanymi,
a następnie **szybko znajdować** rzeczy — przez wyszukiwanie pełnotekstowe, kody QR na
pudełkach i kody kreskowe na produktach.

Wzorzec architektoniczny i znaczną część kodu kopiujemy z istniejącego monorepo
`bezpieczneosiedle` (NestJS + Prisma + Supabase Auth + BullMQ; Expo + NativeWind +
TanStack Query + Zustand).

### Główne scenariusze
- „Gdzie położyłem rzecz X?" → wyszukanie → pełna ścieżka lokalizacji (Dom › Garaż › Regał › Pudełko 3).
- „Co jest w tym pudełku?" → skan QR pudełka → lista zawartości.
- Porządkowanie: zaznacz przedmioty → skanuj QR docelowego pudełka → „przenieś tutaj".
- Szybki dostęp do często potrzebnych rzeczy → ulubione + ostatnio oglądane.

## 2. Architektura

Monorepo **pnpm + turbo** (jak w bezpieczneosiedle).

| Pakiet | Stack | Rola |
|---|---|---|
| `apps/api` | NestJS 11, Swagger, BullMQ, Prisma, Supabase Auth | REST API + worker zdjęć |
| `apps/mobile` | Expo 55, expo-router, NativeWind, TanStack Query, Zustand | aplikacja mobilna (iOS + Android) |
| `packages/database` | Prisma (schema + migracje) | model danych |
| `packages/types` | TypeScript | wspólne typy/DTO API ↔ mobile |
| `packages/eslint-config`, `packages/typescript-config` | — | współdzielone configi |
| `docker/` | Postgres + Redis | środowisko lokalne i VPS dev |

Mobile dodatkowo: `expo-camera` (skan QR/kodów), `expo-image-manipulator` (wstępny resize zdjęć),
`expo-image` (cache i wyświetlanie), `expo-secure-store` (sesja).

### Założenia „offline-ready" (bez offline-write w MVP)
Wszystkie encje mają `id: uuid` (generowalne po stronie klienta w przyszłości),
`createdAt`, `updatedAt` oraz soft-delete `deletedAt`. Dzięki temu pełny offline-write
(kolejka mutacji, sync) da się dołożyć później bez przepisywania modelu.

## 3. Model danych (Prisma)

Wszystkie encje należące do przestrzeni są scope'owane przez `spaceId` i izolowane między
przestrzeniami na poziomie zapytań + guardów.

- **User** — konto Supabase Auth (lustrzane minimum w naszej bazie: `id`, `email`).
- **Space** — przestrzeń/dom: `name`, `ownerId`.
- **SpaceMember** — `userId`, `spaceId`, `role` (`owner` | `editor` | `viewer`).
- **SpaceInvite** — `spaceId`, `tokenHash`, `role`, `expiresAt`, `acceptedAt` (token hashowany — wzorzec z bezpieczneosiedle).
- **LocationType** — *definiowany przez użytkownika* typ poziomu (np. „Piętro", „Pokój", „Szafa", „Pudełko"), per space: `name`, `icon?`.
- **Location** — węzeł drzewa lokalizacji:
  - `parentId` (self-reference, dowolne zagnieżdżenie), `locationTypeId`, `spaceId`, `name`,
  - `coverPhotoId?` (foto-okładka), `qrCode` (unikalny slug do skanowania).
- **Item** — przedmiot:
  - podstawowe: `name`, `description?`, `quantity`, `locationId`,
  - zaawansowane (opcjonalne): `brand?`, `model?`, `value?`, `barcode?`, `warrantyUntil?`, `documents?`,
  - relacje: `tags[]`, `categoryId?`.
- **Tag** — etykieta per space (`name`).
- **Category** — kategoria per space (`name`).
- **Photo** — `itemId?` | `locationId?`, `originalPath`, `thumbPath?`, `previewPath?`, `status` (`pending` | `processed` | `failed`).
- **Favorite** — `userId`, `itemId`, `spaceId` (ulubione, ręcznie oznaczane).
- **ActivityLog** — `spaceId`, `actorId`, `entityType`, `entityId`, `action`, `from?`, `to?`, `createdAt` (historia ruchu przedmiotów i zmian — wzorzec z bezpieczneosiedle).

> Uwaga: „ostatnio oglądane" trzymane lokalnie na urządzeniu (mobile), nie wymaga encji w bazie.

## 4. Pipeline zdjęć (kompresja + warianty)

Strategia hybrydowa (klient ścina, backend dorabia warianty):

1. **Telefon**: resize do max ~2000 px + kompresja JPEG/WebP (`expo-image-manipulator`).
2. **Upload** prosto do storage przez signed upload URL wydany przez API.
3. **API** tworzy `Photo { status: pending }` i wrzuca job do **BullMQ**.
4. **Worker** (`sharp`): generuje `thumb` (do list) + `preview` (do szczegółów), zapisuje do storage, ustawia `status: processed` (lub `failed`).
5. **Mobile**: `thumb` w listach, `preview` w szczegółach; `expo-image` cache'uje.

### Abstrakcja storage (wybór backendu)
Port `StorageProvider` w NestJS z dwiema implementacjami, wybór przez ENV `STORAGE_PROVIDER`:

- `supabase` — **Supabase Storage** (bucket prywatny, signed URL).
- `do_spaces` — **DigitalOcean Spaces** (S3-compatible, `@aws-sdk/client-s3`, signed URL).

Interfejs portu: `getUploadUrl()`, `getSignedReadUrl()`, `putObject()` (worker), `deleteObject()`.
Worker i wydawanie URL-i działają wyłącznie przez port — reszta kodu nie zna konkretnego backendu.
Mobile otrzymuje gotowe signed URL z API, więc jest niezależny od wyboru storage.

## 5. Auth, przestrzenie i współdzielenie

- **Supabase Auth**: e-mail/hasło + Google + Apple.
  - Mobile trzyma sesję w `expo-secure-store`; API weryfikuje JWT (wzorzec `supabase-auth.provider.ts`).
- Użytkownik może mieć **wiele przestrzeni**; w aplikacji przełącznik aktywnej przestrzeni.
- **Zaproszenia**: owner generuje link/token (hashowany), zapraszany dołącza jako `editor`/`viewer`.
- Role pilnowane guardem w API; każde zapytanie scope'owane do `spaceId` + sprawdzenie członkostwa.

## 6. Wyszukiwanie, QR i kody kreskowe

### Wyszukiwanie
- Pełnotekstowe (Postgres `tsvector` po `name` + `description` + `brand` + `model`).
- Filtry: przestrzeń, lokalizacja (z poddrzewem), tag, kategoria.
- Każdy wynik zwraca przedmiot + **pełną ścieżkę lokalizacji** (breadcrumb).

### QR na lokalizacjach
- API generuje unikalny `qrCode` slug dla lokalizacji.
- Mobile renderuje i pozwala wydrukować etykietę (np. „Pudełko #3").
- Skan QR → otwarcie lokalizacji: nazwa, ścieżka, lista zawartości.
- Tryb **„przenieś tutaj"**: zaznacz przedmioty → skanuj QR celu → przeniesienie + wpis w `ActivityLog`.

### Kody kreskowe / QR na produktach
- Skan produktu zapisuje `barcode` przy przedmiocie.
- Ponowny skan tego samego kodu → odnalezienie istniejącego przedmiotu („masz to już w Pudełku 3").
- Bez zewnętrznej bazy produktów w MVP.

## 7. Funkcje „szybkiej lokalizacji" w MVP

- **Ulubione** — ręczne oznaczanie gwiazdką + dedykowana lista (`Favorite`).
- **Ostatnio oglądane / przypięte** — szybki dostęp (stan lokalny na urządzeniu).
- **Historia ruchu przedmiotu** — z `ActivityLog` („był w Pudełku 3, przeniesiony do Szafy").
- **Foto-okładka lokalizacji** — zdjęcie regału/szafy jako wizualna pomoc.
- **Szybkie „przenieś tutaj"** — przenoszenie zaznaczonych przedmiotów przez skan QR celu.

## 8. UX: dodawanie przedmiotu (progresywne ujawnianie)

Domyślny formularz podstawowy: **nazwa, zdjęcie, tag, ilość, krótki opis**.
Przełącznik „zaawansowane" odsłania: marka/model, wartość, paragon/dokument, kod kreskowy, ważność/gwarancja.

## 9. Poza zakresem MVP (backlog)

- **Offline-write** (lokalna baza, kolejka mutacji, rozwiązywanie konfliktów, sync zdjęć).
  Architektura przygotowana (UUID, soft-delete, `updatedAt`), ale niewdrożona.
- Zewnętrzna baza produktów po kodzie kreskowym (Open Food Facts / UPC, auto-uzupełnianie).
- Nawigacja krok-po-kroku („ciepło/zimno").
- Wyszukiwanie głosem.
- Sugestie miejsca przy dodawaniu („podobne rzeczy trzymasz w Pudełku z narzędziami").
- NFC zamiast/obok QR (sprzęt jest w bezpieczneosiedle).

## 10. Deployment i sekrety (wzorzec z bezpieczneosiedle)

### Sekrety: SOPS + age
- Sekrety trzymane jako zaszyfrowane `*.enc.env` w `infra/secrets/{local,dev,prod}/`.
- Szyfrowanie **SOPS** z kluczami **age**; reguły per środowisko w `infra/secrets/.sops.yaml`
  (`path_regex` → klucz publiczny age dla `local|dev` vs `prod`).
- Klucze prywatne age poza repo; pliki odszyfrowywane do zwykłych `.env` skryptem
  `generate-all-envs.sh` tuż przed deployem.
- Sekrety obejmują m.in.: `DATABASE_URL`, `SUPABASE_URL` / `SUPABASE_*_KEY`,
  konfigurację storage (`STORAGE_PROVIDER` + klucze Supabase **lub** DO Spaces), `REDIS_URL`.

### Deploy: ten sam host Docker co bezpieczneosiedle (na razie)
- **Na start backend ląduje na tym samym hoście Docker / VPS dev co bezpieczneosiedle** —
  współdzielony Traefik (reverse proxy + Let's Encrypt), bez osobnej infrastruktury.
  Usługi Porządku dokładamy jako kolejne kontenery: **api**, **worker** (zdjęcia/BullMQ), **redis**
  (lub współdzielony Redis, do decyzji przy implementacji).
- Definicja w `infra/deployment/docker-compose.yml`; skrypty w `infra/scripts/deploy/`:
  `build-images.sh` → `deploy-images.sh` → `deploy-backend.sh`
  (kopiuje config, odszyfrowuje SOPS, startuje kontenery).
- W sesji dostępne są skille `deploy-backend` i `deploy-admin` (z bezpieczneosiedle) — używamy ich wzorca.
- **Później**: ewentualne rozdzielenie na własny host/architekturę backendu (osobne klucze age
  pod `prod` już przewidziane w `.sops.yaml`). Decyzja odłożona.

## 11. Kolejność budowy (skrót)

1. Szkielet monorepo (skopiowane configi, `database`, `types`, docker Postgres+Redis).
2. Auth + Space/Member/Invite (przestrzenie i współdzielenie).
3. LocationType + Location (drzewo, QR slug) + Item (podstawowe pola).
4. Pipeline zdjęć (StorageProvider + BullMQ worker + sharp).
5. Wyszukiwanie pełnotekstowe + filtry + breadcrumb.
6. Skan QR/kodów (mobile) + tryb „przenieś tutaj".
7. Ulubione, ostatnio oglądane, historia ruchu, foto-okładki.
8. Pola zaawansowane przedmiotu + tagi/kategorie.

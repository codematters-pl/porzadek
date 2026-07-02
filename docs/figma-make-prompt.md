# Figma Make prompt — Porządek

> Paste the block below into Figma Make to generate a visual prototype of the app.
> No color palette is specified on purpose — let Figma Make choose the colors.

---

Build a **web app that looks and behaves like a native mobile app** (a mobile-framed, single-column responsive web UI — phone-sized viewport, bottom tab bar, touch-style controls). It is called "Porządek" (Polish for "Order/Tidiness") — a home inventory app that helps households catalog where their belongings are stored and find any item in seconds. Make it feel like a polished production mobile app, rendered in the browser. UI copy is in Polish.

## Product concept
Users build a tree of locations (rooms → furniture → boxes, freely nestable), put items into locations with photos, and then locate anything fast via search, QR codes on boxes, and barcodes on products. Multiple people can share a "space" (home).

## Design direction
- Calm, friendly, organized. Generous whitespace, soft rounded cards, gentle shadows, clear hierarchy.
- **Do not fix a color palette — choose a warm, tidy, trustworthy scheme yourself.**
- Typography: clean, readable sans; large friendly headings, comfortable body text.
- Rounded line icons. Photo thumbnails everywhere, with graceful placeholders when no photo exists.
- Bottom tab navigation with 4 tabs: Home, Locations, Search, Scan. A floating "+" action to add an item.
- Keep everything inside a phone-width frame so it clearly reads as a mobile app even though it runs on the web.

## Screens to design

1. **Auth / Sign in** — email+password plus "Continue with Google" and "Continue with Apple". Centered, with the app logo (a stylized labeled box).

2. **Home (dashboard)** — top bar with an active-space switcher (dropdown: "Dom", "Działka", "Garaż rodziców"). Sections: "Ulubione" (starred items as horizontal cards: photo + name + location path), "Ostatnio oglądane" (recent items), and quick actions (Skanuj kod, Dodaj przedmiot).

3. **Locations (tree browser)** — breadcrumb at top (Dom › Garaż › Regał). A list of child locations as cards with a cover photo, type label (e.g. "Szafa", "Pudełko") and item count. Tapping drills deeper. Include an empty state.

4. **Location detail** — large cover-photo header, breadcrumb path, a QR label chip ("Pudełko #3") with a "Pokaż/Drukuj QR" action, and a list of items inside. Buttons: "Dodaj przedmiot tutaj", "Przenieś tutaj (skanuj)".

5. **Item detail** — hero photo carousel, name, quantity badge, tag chips, category, full location-path breadcrumb. A collapsible "Zaawansowane" section: brand/model, value, barcode, warranty date, receipt/document. A star button to favorite. A "move history" timeline ("było w Pudełku 3 → przeniesiono do Szafy").

6. **Add / Edit item (progressive form)** — default simple form: photo picker (camera/gallery), name, tag chips, quantity stepper, short description. A toggle "Pokaż zaawansowane" expanding to brand, model, value, barcode (with a "Skanuj" button), warranty date, documents. A primary "Zapisz" button.

7. **Search** — search bar with full-text results; filter chips (przestrzeń, lokalizacja, tag, kategoria). Each result row: thumbnail, item name, and the FULL location path (Dom › Garaż › Regał › Pudełko 3) so the user instantly knows where it is.

8. **Scan (camera)** — a camera viewfinder with a scanning frame. Two modes: scanning a location QR opens that location; scanning a product barcode finds the existing item or offers to add it. Include a "Przenieś tutaj" mode where selected items are moved to the scanned box (confirmation toast + activity-log entry).

9. **Members & sharing** — list of space members with role badges (Właściciel/Edytor/Widz) and an "Zaproś osobę" button that generates a share link.

## Interactions / prototype flow
Wire the flow: Sign in → Home → tap a favorite → Item detail → back → Search "wiertarka" → result shows path → open Location detail → "Przenieś tutaj" scan flow. Use realistic Polish sample content (rooms: Kuchnia, Garaż, Piwnica; items: Wiertarka, Ozdoby świąteczne, Baterie AA, Dokumenty).

Make it feel warm, tidy, and effortless — the emotional promise is "everything in its place, findable in seconds."

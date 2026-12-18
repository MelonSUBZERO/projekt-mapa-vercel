# Zgadnij miasto

Gra: losujemy polskie miasto (min. 40 000 mieszkańców), gracz klika na mapie, gdzie ono leży.
Po zatwierdzeniu widzi prawdziwe położenie, odległość (haversine) i punkty `5000 * exp(-km/150)`.
Gra ma 5 rund, wyniki trafiają do rankingu Top 20. Dodatkowo: limit czasu na rundę (60 s) wpływa na punkty.

Stack: Next.js (App Router, TypeScript), Supabase (PostgreSQL), Leaflet + react-leaflet,
kafelki CARTO `light_nolabels` (mapa bez nazw miast).

## Uruchomienie

1. `npm install`
2. Skopiuj `.env.example` do `.env.local` i uzupełnij:
   - `SUPABASE_URL` – np. `https://hgzmrixomumfbiuuyqsn.supabase.co` (bez `/rest/v1/`)
   - `SUPABASE_SERVICE_ROLE_KEY` – Supabase → Project Settings → API → `service_role`
3. W Supabase → SQL Editor uruchom `supabase/schema.sql` (tabele `games`, `rounds` oraz transakcyjną funkcję zapisu wyniku). Przy istniejącej bazie uruchom skrypt ponownie, aby dodać funkcję.
4. `npm run dev` i otwórz http://localhost:3000

Klucz `service_role` jest używany tylko po stronie serwera (route handlers) i nie trafia do
przeglądarki ani do repozytorium (`.env.local` jest w `.gitignore`).

## Tabele

- `cities` (istniejąca): `id`, `country`, `name`, `lat`, `lng`.
- Funkcja `random_city()` (istniejąca): zwraca `name`, `lat`, `lng` losowego miasta.
- `games`: `id` (uuid), `nick` (2–20 znaków), `total_score`, `rounds_played`, `finished`, `created_at`, `finished_at`.
- `rounds`: `id`, `game_id` → `games`, `round_number` (1–5), `city_name`, `city_lat`, `city_lng`,
  `guess_lat`, `guess_lng`, `distance_km`, `score`, `started_at`, `answered_at`;
  `unique (game_id, round_number)`.

## API (wszystko liczy serwer)

- `POST /api/games` `{nick}` – tworzy grę i 1. rundę; zwraca id gry oraz id rundy i nazwę miasta (bez współrzędnych).
- `GET /api/games/:id` – stan gry (po odświeżeniu strony).
- `POST /api/games/:id/guess` `{lat,lng}` – ocenia strzał; zwraca prawdziwe położenie, km i punkty.
- `POST /api/games/:id/next` – następna runda (nie pozwala pominąć nieodegranej).
- `GET /api/ranking` – Top 20 zakończonych gier.

Walidacja: nick 2–20 znaków, współrzędne sprawdzane względem uproszczonego obrysu Polski z danych Natural Earth, drugi strzał w tę samą rundę → 409,
nowa runda dopiero po rozegraniu poprzedniej, miasta w jednej grze się nie powtarzają.

## Limit czasu

60 s na rundę. Mnożnik punktów wynosi ×1 przez pierwsze 15 s, następnie ×0.75, ×0.5 i ×0.25 w kolejnych przedziałach 15-sekundowych.
Po upływie czasu przeglądarka wysyła zaznaczoną lokację; bez zaznaczenia runda kończy się wynikiem 0 pkt. Czas i punktację liczy serwer.

Test wzorów: `npm run test:geo` (Warszawa–Kraków ≈ 252 km).

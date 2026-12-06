**📊 Bemutató:** https://nani0911-rgb.github.io/SmartFridge/bemutato/

# SmartFridge

![CI](https://github.com/Nani0911-rgb/SmartFridge/actions/workflows/ci.yml/badge.svg?branch=develop)

Többfelhasználós okoshűtő webalkalmazás. Nyilvántartja, mi van a hűtőben és mikor jár le,
receptet ajánl a meglévő alapanyagokból, kiszámolja a hiányzó hozzávalókat és a kalóriát,
a hiányzókat bevásárlólistára teszi, és értesít a hamarosan lejáró élelmiszerekről.
A felület teljesen magyar nyelvű.

## Funkciók

- **Felhasználók:** regisztráció, bejelentkezés, kijelentkezés (sütis munkamenet); mindenki csak a saját adatait látja.
- **Hűtő:** élelmiszerek hozzáadása, módosítása és törlése mennyiséggel, mértékegységgel
  és lejárati dátummal; keresés, állapot szerinti szűrés (lejárt / hamarosan lejár / rendben)
  és rendezés.
- **Mértékegységek:** tömeg: kg, dkg, g · térfogat: l (liter), dl, cl, ml · darab: db. A „liter”
  írásmódot a backend elfogadja, de `l`-ként menti. Az egység kategóriájának illenie kell az
  alapanyaghoz (pl. vaj csak tömegben, tojás csak darabban adható meg) – a hűtőben és a
  bevásárlólistán is.
- **Receptek:** böngészés, a hűtő tartalma alapján a hiányzó hozzávalók kiszámítása, kalóriatartalom.
- **Bevásárlólista:** a recept hiányzó hozzávalói egy gombnyomással a listára kerülnek; tételek kipipálása, szerkesztése, törlése.
- **Lejárati értesítések:** a backend naponta ellenőrzi a 3 napon belül lejáró és a már lejárt
  élelmiszereket; az értesítések olvasottnak jelölhetők és elvethetők. A szöveg mindig a tétel aktuális
  lejárati dátumát mutatja; ha a dátum módosul, az új dátumra új értesítés jön, az elvetett nem jön vissza.

## Technológiák

| Réteg      | Technológia                                                          |
| ---------- | -------------------------------------------------------------------- |
| Frontend   | React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Vitest    |
| Backend    | ASP.NET Core Web API (.NET 11), Entity Framework Core, Quartz.NET    |
| Adatbázis  | PostgreSQL 16                                                        |
| Futtatás   | Docker, Docker Compose (a frontendet nginx szolgálja ki)             |
| CI         | GitHub Actions                                                       |

## Projektszerkezet

```
SmartFridge/
├── frontend/            # React + TypeScript kliens (Vite), Dockerfile + nginx.conf
├── backend/             # ASP.NET Core Web API (kontrollerek, DTO-k, EF Core, migrációk, Quartz job)
├── backend.Tests/       # a backend tesztjei (xUnit)
├── docker-compose.yml   # postgres + backend + frontend együtt
└── .github/workflows/   # CI pipeline (ci.yml)
```

A frontend részletes fejlesztési szabályai: [frontend/CLAUDE.md](frontend/CLAUDE.md).

## Indítás Dockerrel

Szükséges: Docker (Docker Compose-zal).

```bash
docker compose up --build
```

| Szolgáltatás | Cím                     |
| ------------ | ----------------------- |
| Frontend     | <http://localhost:5173> |
| Backend API  | <http://localhost:5216> |
| PostgreSQL   | `localhost:5432` (adatbázis: `smartfridge`, felhasználó: `postgres`) |

**Tesztfiók** (a seed hozza létre): `teszt@smartfridge.hu` / `HutoTeszt#2026`

A backend induláskor lefuttatja a migrációkat és feltölti a mintaadatokat. Az adatbázis tartalma
a `pgdata` kötetben megmarad; a teljes törléshez: `docker compose down -v`.

> A frontendnek az **5173-as porton** kell futnia: a backend CORS-beállítása csak a
> `http://localhost:5173` címet engedi. Ezért a Dockeres frontend és az `npm run dev` nem futhat egyszerre.

## Fejlesztői indítás (mock mód, backend nélkül)

A frontend mintaadatokkal, backend nélkül is futtatható. Szükséges: Node.js 22+.

```bash
cd frontend
cp .env.example .env      # VITE_USE_MOCK=true az alapértelmezés
npm install
npm run dev               # http://localhost:5173
```

Mock demófiók: `demo@smartfridge.hu` / `Demo1234` (a bejelentkezési oldalon egy gombbal kitölthető).

A valódi backendhez a `.env`-ben `VITE_USE_MOCK=false` és `VITE_API_URL=http://localhost:5216`
kell, majd a dev szervert újra kell indítani. A backend és az adatbázis ilyenkor futhat Dockerben:
`docker compose up --build postgres backend`.

## Parancsok

**Frontend** (`frontend/` mappában):

| Parancs                 | Leírás                                                  |
| ----------------------- | ------------------------------------------------------- |
| `npm run dev`           | fejlesztői szerver (<http://localhost:5173>)            |
| `npm run test`          | tesztek egyszeri futtatása (Vitest)                     |
| `npm run test:coverage` | tesztek lefedettséggel; riport: `frontend/coverage/`    |
| `npm run lint`          | ESLint                                                  |
| `npm run build`         | típusellenőrzés + éles build (`frontend/dist/`)         |

**Backend** (a repó gyökeréből; .NET 11 SDK és futó PostgreSQL szükséges):

| Parancs                                         | Leírás                                       |
| ----------------------------------------------- | -------------------------------------------- |
| `dotnet run --project backend`                  | API indítása (<http://localhost:5216>)       |
| `dotnet test backend.Tests/SmartFridge.Tests.csproj` | backend tesztek                         |

A backend tesztjei nem igényelnek PostgreSQL-t. Az egységtesztek mellett az `Integration/` mappa
integrációs tesztjei (`WebApplicationFactory`, „Testing” környezet) a teljes HTTP-folyamatot
ellenőrzik, minden teszt saját memóriabeli SQLite adatbázissal, Quartz nélkül.

## API végpontok

Minden végpont a `/api` előtag alatt van, JSON-t fogad és ad. A hitelesítés sütivel történik
(`SmartFridge.Auth`); a 🔒 jelű végpontok bejelentkezést igényelnek.

| Metódus | Útvonal                                         | Leírás                                                   |
| ------- | ----------------------------------------------- | -------------------------------------------------------- |
| POST    | `/api/auth/register`                            | regisztráció (és bejelentkezés)                          |
| POST    | `/api/auth/login`                               | bejelentkezés                                            |
| POST    | `/api/auth/logout`                              | kijelentkezés                                            |
| GET     | `/api/auth/me` 🔒                               | a bejelentkezett felhasználó adatai                      |
| GET     | `/api/fridge` 🔒                                | a felhasználó hűtőjének tartalma                         |
| POST    | `/api/fridge` 🔒                                | új élelmiszer                                            |
| PUT     | `/api/fridge/{id}` 🔒                           | élelmiszer módosítása                                    |
| DELETE  | `/api/fridge/{id}` 🔒                           | élelmiszer törlése                                       |
| GET     | `/api/fridge/convert?quantity=&unit=`           | mennyiség átváltása alapegységre                         |
| GET     | `/api/ingredients?search=`                      | alapanyagok (opcionális kereséssel)                      |
| POST    | `/api/ingredients` 🔒                           | új alapanyag                                             |
| GET     | `/api/recipes`                                  | receptek; bejelentkezve a hiányzó hozzávalókkal          |
| GET     | `/api/recipes/{id}`                             | egy recept részletei                                     |
| POST    | `/api/recipes/{id}/add-missing-to-shopping-list` 🔒 | a hiányzó hozzávalók bevásárlólistára tétele         |
| GET     | `/api/shoppinglist` 🔒                          | bevásárlólista                                           |
| POST    | `/api/shoppinglist` 🔒                          | új tétel                                                 |
| PUT     | `/api/shoppinglist/{id}` 🔒                     | tétel módosítása                                         |
| PATCH   | `/api/shoppinglist/{id}/toggle` 🔒              | tétel kipipálása / visszavonása                          |
| DELETE  | `/api/shoppinglist/{id}` 🔒                     | tétel törlése                                            |
| GET     | `/api/notifications` 🔒                         | lejárati értesítések                                     |
| PATCH   | `/api/notifications/{id}/read` 🔒               | értesítés olvasottnak jelölése                           |
| DELETE  | `/api/notifications/{id}` 🔒                    | értesítés elvetése                                       |

## CI/CD

A [GitHub Actions pipeline](.github/workflows/ci.yml) a `main` / `develop` felé nyitott **pull
requesteknél** és a `develop` / `main` ágra **pusholáskor** fut, valamint **kézzel is indítható** az
Actions fülről (*Run workflow*). Ugyanazon az ágon egy új futás leállítja a még futó régit.

1. **Frontend** – ESLint, Vitest tesztek coverage-dzsel, éles build (TypeScript + Vite).
2. **Backend** – .NET build, xUnit tesztek (`backend.Tests`) coverage-dzsel.
3. **Docker** – a teljes rendszer (adatbázis + backend + frontend) felépítése és elindítása
   `docker compose`-zal, majd füstteszt:
   - a frontend betölt (`http://localhost:5173/` → 200),
   - SPA útvonal közvetlenül is megnyílik (`/hutom` → 200),
   - a receptek API az adatbázisból válaszol (`/api/recipes` → 200),
   - védett végpont bejelentkezés nélkül elutasít (`/api/shoppinglist` → 401),
   - a hűtő bejelentkezés nélkül nem érhető el (`/api/fridge` → 401).

   A Docker szakasz **csak akkor fut, ha az első kettő zöld**; a végén a konténerek leállnak és törlődnek.

**Eredmények:** a futás *Summary* oldalán táblázatokban látszanak a teszteredmények (frontend és
backend), a coverage-összesítők és a füstteszt ellenőrzései. A teszteredmények pull requestben külön
check-ként is megjelennek. A részletes coverage HTML riport a futás oldaláról **artifactként
letölthető** (`frontend-coverage`, `backend-coverage`).

A README tetején lévő badge a `develop` ág állapotát mutatja.

## Munkafolyamat

1. **Issue:** minden feladathoz issue készül (pl. `#12 Hűtő szűrése`).
2. **Ág:** a `develop`-ból `feature/<szám>-<név>` ág, pl. `feature/12-huto-szures`.
3. **Pull request** a `develop`-ba; a leírásban `Closes #12`, így a merge lezárja az issue-t.
4. **CI zöld:** a pipeline mindhárom szakasza sikeres.
5. **Merge** a `develop`-ba (review után); a `main`-be a kiadásra kész `develop` kerül.

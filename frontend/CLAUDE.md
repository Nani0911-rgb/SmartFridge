# SmartFridge – Frontend

A SmartFridge többfelhasználós okoshűtő webalkalmazás frontendje. Háromfős csapat dolgozik rajta:
egy fejlesztő a frontendért, kettő a backendért és az adatbázisért felel.

## Technológiák

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4 (`@tailwindcss/vite` plugin),
  React Router, lucide-react ikonok
- **Tesztelés:** Vitest, React Testing Library, jest-dom, user-event, jsdom
- **Backend:** ASP.NET Core Web API (külön csapattag fejleszti)
- **Adatbázis:** PostgreSQL (külön csapattag fejleszti)
- **Futtatás:** Docker Compose
- **Verziókezelés:** GitHub

## Az alkalmazás követelményei

- Teljesen **magyar nyelvű** felület (minden felirat, hibaüzenet, dátum- és számformátum).
- Többfelhasználós működés: regisztráció és bejelentkezés.
- Saját hűtő tartalmának nyilvántartása.
- Élelmiszerek hozzáadása, módosítása és törlése.
- Mennyiségek és lejárati dátumok kezelése.
- Mértékegységek: **kg, dkg, g, l, dl, cl**, valamint a backend által támogatott **ml** és **db**
  (a literre mindig `l`-t használunk, a backend által elfogadott `liter` írásmódot nem).
- Receptek böngészése.
- Receptekhez hiányzó hozzávalók kiszámítása.
- Hiányzó hozzávalók hozzáadása a bevásárlólistához.
- Receptek kalóriatartalmának megjelenítése.
- Lejárati értesítések kezelése és elvetése.
- **Nem** szükséges statisztikai felület.

## Fejlesztési szabályok

- Kizárólag a `frontend` mappában dolgozz.
- Ne módosítsd a backend vagy az adatbázis fájljait.
- Ne hozz létre saját backendet. Backend nélküli fejlesztéshez a mock szolgáltatásokat használd
  (`VITE_USE_MOCK=true`, lásd „Környezeti változók”).
- A kód legyen átlátható, moduláris és könnyen karbantartható.
- A felület legyen modern és reszponzív (mobil-első megközelítés).
- Ne végezz automatikus Git commitot vagy push-t.
- Minden módosítás után röviden magyarázd el magyarul, mit csináltál.
- Lépésenként haladunk: csak az aktuálisan kért feladatot valósítsd meg.

## Parancsok

```bash
npm run dev      # fejlesztői szerver – mindig a http://localhost:5173 címen
npm run build    # típusellenőrzés (tsc -b) + éles build
npm run lint     # ESLint
npm run preview  # az éles build előnézete
npm run test     # tesztek egyszeri futtatása (Vitest)
```

Minden módosítás után ellenőrizd, hogy a `npm run test`, a `npm run build` és a `npm run lint` hibamentesen lefut.

**Az 5173-as port kötelező.** A backend CORS-beállítása csak a `http://localhost:5173` címet engedi
(sütivel együtt), ezért a `vite.config.ts`-ben `port: 5173` és `strictPort: true` van: ha a port
foglalt, a Vite nem indul el, nem lép át másik portra. Ilyenkor állítsd le a másik folyamatot –
ne írd át a portot és ne kapcsold ki a `strictPort`-ot.

## Futtatás Dockerrel

A repó gyökerében a `docker compose up --build` a teljes alkalmazást elindítja:

| Szolgáltatás | Cím                     | Megjegyzés                                     |
| ------------ | ----------------------- | ---------------------------------------------- |
| `frontend`   | `http://localhost:5173` | nginx, a lefordított frontend (`dist`)         |
| `backend`    | `http://localhost:5216` | ASP.NET Core API                               |
| `postgres`   | `localhost:5432`        | adatbázis (seed fiók: `teszt@smartfridge.hu` / `HutoTeszt#2026`) |

- **Build:** `frontend/Dockerfile` – a `node:22-alpine` lefuttatja az `npm ci` + `npm run build`-et,
  a kész `dist`-et az `nginx:alpine` szolgálja ki. Az `nginx.conf` minden ismeretlen útvonalat az
  `index.html`-re irányít, így pl. a `/hutom?q=tej` frissítéskor is működik.
- **Környezeti változók:** a `VITE_*` értékek a **build idején** égnek a kódba, ezért a
  `docker-compose.yml` `build.args`-ában vannak (`VITE_API_URL=http://localhost:5216`,
  `VITE_USE_MOCK=false`), nem futásidejű `environment`-ben. Módosítás után újra kell buildelni
  (`docker compose up --build`). A helyi `.env` nem kerül az image-be (`.dockerignore`).
- **Port:** a konténer a 80-as porton fut, kifelé az **5173**-ra van kötve – a böngésző innen hívja a
  backendet, és a CORS csak ezt az origint engedi. Ezért a Dockeres frontend és a `npm run dev` nem
  futhat egyszerre (mindkettő az 5173-at használja).
- Ha a frontend Dockerben megy, a felület valódi backenddel dolgozik (mock nincs a buildben).

## Tesztelés

Vitest + React Testing Library + jest-dom, jsdom környezetben. A konfiguráció a `vitest.config.ts`
(a `vite.config.ts`-re épül, így az `@` alias működik), a közös beállítás a `src/test/setup.ts`.

```bash
npm run test           # egyszeri futtatás
npm run test:watch     # figyelő mód fejlesztés közben
npm run test:coverage  # lefedettség; HTML riport: frontend/coverage/index.html (nincs a gitben)
```

- **Hely:** a teszt a tesztelt fájl mellett van, `*.test.ts` / `*.test.tsx` néven
  (pl. `expiration.ts` → `expiration.test.ts`).
- **Új logikához tesztet kell írni** (segédfüggvény, hook, szolgáltatás, mock, nem triviális komponens),
  és a meglévő teszteket a változással együtt frissíteni kell.
- Komponenst a felhasználó szemével tesztelj: szerep, felirat, szöveg alapján
  (`getByRole`, `getByText`), ne CSS-osztály vagy belső állapot alapján, ha nem muszáj.
- Dátumfüggő kódnál rögzítsd az időt (`vi.useFakeTimers()` + `vi.setSystemTime()`). A tesztek
  `Europe/Budapest` időzónában futnak (a `vitest.config.ts` állítja be).
- A mock szolgáltatások késleltetését hamis időzítőkkel ugord át (lásd `mockFoodService.test.ts`);
  mock felhasználóként csak létező (pl. regisztrált) felhasználóval lehet „bejelentkezni”.
- Minden teszt után automatikusan ürül a `localStorage`, a `sessionStorage`, és visszaállnak a valódi időzítők.
- **Windows:** a Vitestet nagybetűs meghajtójelű munkakönyvtárból indítsd (`C:\...`, pl. PowerShellből).
  Kisbetűs `c:\...` munkakönyvtárból (pl. Git Bash a VS Code-ban) minden tesztfájl
  „Vitest failed to find the current suite” hibával elbukik, mert a Vitest két példányban töltődik be.

## Környezeti változók

A `frontend/.env` fájlból olvasódnak (minta: `.env.example`; a `.env` nincs a gitben).

| Változó         | Példa                   | Jelentés                                                          |
| --------------- | ----------------------- | ----------------------------------------------------------------- |
| `VITE_USE_MOCK` | `true`                  | `true`: mock szolgáltatások, backend nélkül; `false`: valódi backend |
| `VITE_API_URL`  | `http://localhost:5216` | a backend címe, záró perjel nélkül                                |

- Csak a kifejezett `VITE_USE_MOCK=false` kapcsolja be a valódi backendet; hiányzó változónál mock fut.
- Az értékeket a kód csak a `src/api/config.ts`-en keresztül éri el (`API_URL`, `USE_MOCK`),
  `import.meta.env`-et máshol ne olvass. Új változót a `src/vite-env.d.ts`-ben és a `.env.example`-ben is vegyél fel.
- **Váltás után a Vite-ot újra kell indítani** (`npm run dev`), mert a `.env`-et csak induláskor olvassa be.

## Mappaszerkezet

```
src/
├── api/            # szolgáltatásréteg: apiClient, http* megvalósítások, USE_MOCK szerinti exportok
├── assets/         # képek, ikonok, statikus fájlok
├── components/
│   ├── ui/         # általános, újrahasznosítható UI elemek (gomb, input, modal, kártya)
│   └── layout/     # oldalváz elemei (fejléc, navigáció, lábléc)
├── constants/      # állandók (pl. mértékegységek listája, útvonalnevek)
├── features/       # funkciónkénti modulok (saját komponensek, hookok, logika)
│   ├── auth/           # regisztráció, bejelentkezés
│   ├── fridge/         # hűtő tartalma, élelmiszerek CRUD
│   ├── recipes/        # receptek, hiányzó hozzávalók, kalória
│   ├── shopping-list/  # bevásárlólista
│   └── notifications/  # lejárati értesítések
├── hooks/          # közös, funkciófüggetlen React hookok
├── layouts/        # oldalelrendezések (pl. bejelentkezett felhasználó elrendezése)
├── mocks/          # mock* szolgáltatások és mintaadatok (csak fejlesztéshez)
├── pages/          # útvonalakhoz tartozó oldal-komponensek (vékonyak, a features-t használják)
├── routes/         # útvonal-definíciók, védett útvonalak
├── services/       # böngészőtárolás segédfüggvényei (storage.ts: readJson / writeJson)
├── test/           # közös tesztbeállítás (setup.ts); a tesztek a tesztelt fájl mellett vannak
├── types/          # TypeScript típusok és szolgáltatás-interfészek (a backend DTO-it követik)
├── utils/          # tiszta segédfüggvények (dátum, mértékegység-átváltás, formázás)
├── main.tsx        # belépési pont (RouterProvider)
└── index.css       # Tailwind import és globális stílusok
```

## Konvenciók

- Import alias: `@/` → `src/` (pl. `import { Button } from '@/components/ui/Button'`).
- Komponensfájlok PascalCase névvel (`FoodItemCard.tsx`), hookok `use` előtaggal (`useFridgeItems.ts`).
- Stílusozás Tailwind utility osztályokkal; egyedi témaértékek az `index.css` `@theme` blokkjában.
- Feltételes osztálynevekhez a `cn()` segédfüggvényt használd (`@/utils/cn`).
- Komponensfájlból csak komponenst exportálj (React Fast Refresh); a nem komponens
  exportok (pl. `buttonStyles`) külön `.ts` fájlba kerüljenek.
- Az adatelérés mindig a `src/api/` exportjain keresztül történjen (lásd „Szolgáltatásréteg”).
- Alapanyag-név, mennyiség, mértékegység mezők: a logika a `features/ingredients/ingredientFields.ts`-ben,
  a név mező (datalist-ajánlással) az `IngredientNameField`; a Hűtőm és a Bevásárlólista űrlapja is ezt használja.
- Listák keresése: `src/utils/search.ts` (`matchesSearch`, ékezet- és kisbetű-független).
  URL-ben tárolt szűrők: `src/hooks/useUrlFilters.ts` (a keresést késleltetve írja az URL-be,
  hogy gyors gépelésnél ne vesszenek el betűk); a Hűtőm és a Receptek oldal is erre épül.
- Dátum a mai naphoz képest: `getDateFromToday(napok)` (`features/fridge/expiration.ts`, helyi dátum, `ÉÉÉÉ-HH-NN`).
- **Áthelyezés a hűtőbe** (bevásárlólista → hűtő): nincs rá backend-végpont, a
  `features/shopping-list/moveToFridge.ts` rakja össze tételenként `foodService.addFoodItem` +
  `shoppingListService.deleteItem` hívásokból (sorban; egy hiba nem állítja meg a többit; a kalória az
  alapanyagé, ismeretlennél 0). Eredmény tételenként: `moved` / `failed` / `left-on-list` (a hűtőbe került,
  de a listáról nem törlődött). A javasolt lejárati dátum: `features/shopping-list/expirationSuggestion.ts`
  (név alapú kulcsszótáblázat, alapértelmezés 7 nap). Felület: `MoveToFridgeDialog`.
- Lejárati jelvény: `features/fridge/components/ExpirationBadge` (a Hűtőm kártyái és a kezdőlap is ezt használja).
- **Kezdőlap:** a logika a `features/home/homeDashboard.ts`-ben (`selectExpiringItems`, `recommendRecipes`,
  `buildSummarySentence`, a szűrt Hűtőm/Receptek címek). Az adatokat a meglévő hookok adják (`useFoodItems`,
  `useRecipes`, `useShoppingList`), forrásonként külön betöltés- és hibaállapottal. A blokk-komponensek a
  `features/home/components/HomeBlocks.tsx`-ben vannak; a `RecipeCard` `highlight` propja a „Felhasználja: …” sor.
- **Profil:** avatar (`features/profile/avatar.ts`: kezdőbetűk, névből számolt pasztellszín), a hűtő becsült
  kalóriája (`fridgeCalories.ts`; a `db` tételek az alapanyag `gramsPerPiece` értékével számolnak, ismeretlen darabtömegnél kimaradnak – #12). Adatmódosító űrlap nincs, mert a backend
  csak register/login/logout/me végpontot ad. A „Demóadatok visszaállítása” csak akkor látszik, ha
  `demoDataService !== null` (mock mód). Dátum: `formatLongDate`, `calendarDaysBetween` (`utils/relativeTime.ts`).
- **Értesítések:** közös állapot a `NotificationsProvider`-ben (`features/notifications`), amely az
  `AppLayout` része, így csak bejelentkezve kérdez le. Frissít az elrendezés megjelenésekor, oldalváltáskor,
  60 másodpercenként (csak látható lapon) és a lap újra láthatóvá válásakor. Az oldal és a menü jelzője
  (`UnreadBadge`, 9 felett „9+”) ugyanezt használja: `useNotifications()`, illetve `useUnreadNotificationCount()`.
  Az olvasás és az elvetés optimista, hibánál visszaáll. Relatív idő: `utils/relativeTime.ts`
  (`formatRelativeTime`: „most”, „5 perce”, „2 órája”, „tegnap”, „3 napja”, régebben dátum).
- **Hiányzók a bevásárlólistára** (recept részletes oldal): a végpont (#27 javítása, PR #33) a listán már
  fent lévő, ki nem pipált, azonos alapanyagú és kategóriájú mennyiséget levonja, és csak a különbséget adja
  az első egyező tételhez; ha nincs különbség, üres listát ad. Az előrejelzés és a visszajelzés a
  `features/recipes/missingOnShoppingList.ts`-ben van (`getMissingShoppingInfo`: `new` / `partial` / `on-list`,
  `describeAddResult`); a megerősítő ablak ebből mutatja, mi kerül fel, mi nő és mennyivel, miből van elég.

## Típusok és a backend

- A `src/types/` típusai a backend DTO-it követik (`backend/DTOs/*.cs`), **camelCase** mezőnevekkel,
  ahogy az ASP.NET Core JSON-ban küldi őket. **Eltérés esetén a backend az irányadó:** a frontend
  típusát igazítsd a DTO-hoz, ne fordítva. Ha a DTO-val gond van, jelezd a backendes kollégának.
- Típusfájlok: `auth.ts` (User, Login/Register), `food.ts` (Unit, Ingredient, FoodItem, FoodItemInput,
  FoodService), `recipe.ts`, `shopping.ts`, `notification.ts` (`AppNotification`), `common.ts` (ISO dátumok).
- Az azonosítók számok (`id: number`); a dátumok ISO szövegek (`IsoDateString` = `ÉÉÉÉ-HH-NN`,
  `IsoDateTimeString` = időbélyeg).
- A backend a repó `backend/` mappájában van (csak olvasd, ne módosítsd). Egy backend-változás
  megnézése: `git show <commit>` (pl. `git show f83e56e`).
- **A mockoknak követniük kell a backend változásait.** Ha a backend viselkedése változik (új
  végpont, más válasz, hibajavítás), ugyanabban a körben igazítsd hozzá a megfelelő `mock*`
  szolgáltatást, a tesztjét és – ha kell – a felületet, hogy mock és valódi módban ugyanúgy
  működjön. A mock fejléc-kommentje írja le, melyik backend-viselkedést követi (hivatkozással a
  PR-ra / issue-ra), és ne maradjon benne elavult kerülő megoldás.
- A backend lokálisan a `http://localhost:5216` címen fut (a repó gyökerében `docker compose up --build`).

## Szolgáltatásréteg

```
src/api/
├── config.ts          # API_URL, USE_MOCK (a .env-ből)
├── errors.ts          # ApiError (message, code, status), getErrorMessage, isUnauthorizedError
├── apiClient.ts       # fetch-burkoló: credentials: 'include', JSON, 204 kezelés, ApiError
├── authService.ts     # export authService = USE_MOCK ? mockAuthService : httpAuthService
├── httpAuthService.ts # /api/auth/login, register, logout, me
├── foodService.ts     # export foodService = USE_MOCK ? mockFoodService : httpFoodService
├── httpFoodService.ts # /api/fridge (GET, POST, PUT, DELETE), /api/ingredients (GET)
├── recipeService.ts   # export recipeService = USE_MOCK ? mockRecipeService : httpRecipeService
├── httpRecipeService.ts # /api/recipes, /api/recipes/{id} (GET), …/{id}/add-missing-to-shopping-list (POST)
├── shoppingListService.ts     # export shoppingListService = USE_MOCK ? mock… : http…
├── httpShoppingListService.ts # /api/shoppinglist (GET, POST, PUT, PATCH …/toggle, DELETE)
├── notificationService.ts     # export notificationService = USE_MOCK ? mock… : http…
├── httpNotificationService.ts # /api/notifications (GET), …/{id}/read (PATCH), …/{id} (DELETE)
└── demoDataService.ts         # csak mock módban: demóadatok visszaállítása (valódi backendnél null)
src/mocks/
├── mockAuthService.ts   # mock hitelesítés + getMockSessionUserId()
├── mockFoodService.ts   # mock hűtő, localStorage-ban (getMockFoodItems: más mockoknak)
├── mockRecipeService.ts # receptek a mock hűtővel összevetve (a backend RecipesController logikája)
├── mockShoppingListService.ts # bevásárlólista (a backend ShoppingListController viselkedése, 403-mal)
├── mockDemoDataService.ts     # a bejelentkezett felhasználó hűtője, listája, értesítései vissza a mintaadatokra
├── mockNotificationService.ts # értesítések: a lekérdezés hozza létre őket a mock hűtőből (tételenként és lejárati dátumonként egyet), a szöveg a mai naphoz számolódik, az elavultak rejtve; a törlés elvetettnek jelöl (#11, #45)
├── shoppingListStore.ts # a bevásárlólista tárolása; más mockok (#4, #5) is ezt használják
├── ingredientStore.ts   # összes alapanyag: beépített + a mockban létrehozott (minden mock ezt használja)
├── ingredients.ts       # alapanyag-mintaadatok (INGREDIENT_IDS)
├── foodItems.ts         # hűtőtétel-mintaadatok (a mai naphoz képest számolt lejárattal)
└── recipes.ts           # recept-mintaadatok (elkészíthető / kevés hiányzik / sok hiányzik)
```

- **A komponensek csak a `src/api/` USE_MOCK szerinti exportjait importálják** (`authService`,
  `foodService`, `recipeService`, `shoppingListService`), sosem közvetlenül a `mock*` vagy a `http*` változatot.
- **Új szolgáltatásnál ugyanezt a mintát kövesd:**
  1. interfész a `src/types/<terület>.ts` fájlban (pl. `RecipeService`),
  2. `src/mocks/mock<Név>Service.ts` – a backend viselkedését és magyar hibaüzeneteit utánozza,
  3. `src/api/http<Név>Service.ts` – az `api` (apiClient) segítségével hívja a végpontokat,
  4. `src/api/<név>Service.ts` – `USE_MOCK` alapján exportálja az egyiket.
- **A szolgáltatások nem kapnak `userId`-t.** A backend a bejelentkezett felhasználót a sütiből
  azonosítja; a mock a mock munkamenetből (`getMockSessionUserId()`). A felület ezért pl. egyszerűen
  `foodService.getFoodItems()`-t hív.
- **Hibák:** minden szolgáltatás `ApiError`-t dob magyar üzenettel. A `code` értékei: `validation` (400),
  `unauthorized` (401), `forbidden` (403), `not_found` (404), `conflict` (409), `server_error` (5xx),
  `network` (a backend nem érhető el, egységes szöveg: `NETWORK_ERROR_MESSAGE`). Az üzenet a backend `{ message }` mezőjéből, vagy az ASP.NET
  validációs válaszából (ProblemDetails) jön. Megjelenítéshez: `getErrorMessage(error)`.

## Útvonalak és navigáció

- Könyvtár: **React Router** (`react-router` csomag, adat-router API).
- Útvonalak szövegei: `src/constants/routes.ts` (`ROUTES`) – soha ne írj be kézzel útvonalszöveget.
  Paraméteres útvonalhoz segédfüggvény tartozik (pl. `getRecipePath(id)` → `/receptek/3`).
- Útvonal-definíciók: `src/routes/routes.tsx`; a router létrehozása: `src/routes/router.ts`.
- Minden útvonal kapjon `handle: { title }` mezőt; ebből jön a fejléc és a böngészőfül címe
  (`usePageTitle` hook).
- Menüpontok: `src/constants/navigation.ts` (`MAIN_NAV_ITEMS`, `ACCOUNT_NAV_ITEMS`).
  Új oldalnál itt is vedd fel, így az asztali és a mobil menüben is megjelenik.

| Oldal          | Útvonal           | Elrendezés   |
| -------------- | ----------------- | ------------ |
| Kezdőlap       | `/`               | `AppLayout`  |
| Hűtőm          | `/hutom`          | `AppLayout`  |
| Receptek       | `/receptek`       | `AppLayout`  |
| Recept         | `/receptek/:id`   | `AppLayout`  |
| Bevásárlólista | `/bevasarlolista` | `AppLayout`  |
| Értesítések    | `/ertesitesek`    | `AppLayout`  |
| Profilom       | `/profil`         | `AppLayout`  |
| Bejelentkezés  | `/bejelentkezes`  | `AuthLayout` |
| Regisztráció   | `/regisztracio`   | `AuthLayout` |
| 404            | `*`               | `AppLayout`  |

- `AppLayout`: bal oldali menü (`Sidebar`, `lg` felett) + fejléc + tartalom. `lg` alatt a menü
  a fejléc menügombjával nyitható oldalsó panel (`MobileNav`), Esc-re és háttérkattintásra záródik.
- `AuthLayout`: középre igazított kártya, oldalsó navigáció nélkül.
- **Hibahatár:** a `RouteErrorPage` (`pages/`) az `errorElement`: az oldalak szintjén az `AppLayout`-on
  belül (a menü megmarad), a gyökéren teljes oldalas változatban (`fullPage`).
- **Fókusz oldalváltáskor:** a `useFocusMainOnNavigate` hook a `main`-re viszi (csak útvonalváltáskor,
  szűrésnél nem).

## Hitelesítés

- **Működés:** sütis munkamenet, nem JWT. A backend bejelentkezéskor `SmartFridge.Auth` nevű
  HttpOnly sütit állít be; a frontend tokent nem kap és nem tárol, csak `credentials: 'include'`-dal
  küldi a kéréseket. Induláskor a `/api/auth/me` mondja meg, ki van bejelentkezve (401 = senki).
- **Szolgáltatás:** `authService` (`src/api/authService.ts`), az `AuthService` interfész szerint
  (`src/types/auth.ts`); valódi: `httpAuthService`, fejlesztői: `mockAuthService`.
- **Tesztfiókok:**
  - valódi backend (`VITE_USE_MOCK=false`): a seed fiókja, `teszt@smartfridge.hu` / `HutoTeszt#2026`;
  - mock (`VITE_USE_MOCK=true`): demófiók, `demo@smartfridge.hu` / `Demo1234`. Ezt a bejelentkezési
    oldal egy kitöltő gombbal mutatja, de csak `npm run dev` alatt és mock módban.
- **Mock sajátosságai (csak fejlesztéshez):** a felhasználók a memóriában élnek (új regisztráció
  oldal-újratöltéskor elvész), a hibaüzenetek a backend `AuthController`-éével egyeznek.
- **Lejárt munkamenet:** az adatszolgáltatások `withSessionExpiry`-vel vannak becsomagolva
  (`api/sessionExpiry.ts`, az `authService` nem): 401-nél az `AuthProvider` kijelentkezett állapotba vált
  (`sessionExpired: true`), a `ProtectedRoute` a bejelentkezésre visz („A munkameneted lejárt…” üzenettel),
  belépés után vissza az eredeti oldalra.
- **Tárolás:** jelszót, tokent vagy személyes adatot **tilos** `localStorage`-ba/`sessionStorage`-ba írni.
  A mock a `sessionStorage`-ban csak a felhasználó azonosítóját tartja; a mock hűtőtartalom (nem
  érzékeny mintaadat) a `localStorage`-ban van `smartfridge:` előtaggal.
- **Állapot:** `AuthProvider` (`src/features/auth/AuthProvider.tsx`) + `useAuth()` hook;
  `status`: `loading` | `authenticated` | `unauthenticated`.
- **Útvonalvédelem:** `ProtectedRoute` (kijelentkezve → `/bejelentkezes`, a kért oldal megjegyzésével),
  `GuestRoute` (bejelentkezve → a kért oldal vagy a kezdőlap). Az átirányítást ezek végzik, nem az űrlapok.
- **Űrlapok:** a `useForm` hook (`src/hooks/useForm.ts`) kezeli az értékeket, a mezőnkénti hibákat,
  a betöltési állapotot és a szerverhibát. A validáció tiszta függvény (`features/auth/validation.ts`),
  minden hibaüzenet magyar. Az űrlapok `noValidate` attribútummal, saját ellenőrzéssel működnek.

## Dizájnrendszer

Hangulat: **minimalista, pasztell, természetes, otthonos.**

### Színpaletta (`src/index.css` → `@theme`)

| Token               | Érték     | Tailwind osztály példa           | Használat                                   |
| ------------------- | --------- | -------------------------------- | ------------------------------------------- |
| `canvas`            | `#F7F5EF` | `bg-canvas`                      | oldalháttér                                 |
| `surface`           | `#FFFFFF` | `bg-surface`                     | kártyák, panelek, beviteli mezők            |
| `sage`              | `#A8B5A2` | `bg-sage`, `border-sage`         | díszítés, hover szegély – **szövegnek nem** |
| `sage-soft`         | `#E9EDE6` | `bg-sage-soft`                   | aktív menüpont, ikonháttér, másodlagos gomb |
| `primary`           | `#526B50` | `bg-primary`, `text-primary`     | elsődleges gombok, linkek, aktív elemek     |
| `primary-hover`     | `#435942` | `hover:bg-primary-hover`         | elsődleges gomb hover                       |
| `peach`             | `#E6B8A2` | `bg-peach`                       | kiemelés, lejáró tételek                    |
| `peach-soft`        | `#F8E9E1` | `bg-peach-soft`                  | figyelmeztető háttér, avatar                |
| `ink`               | `#303A32` | `text-ink`                       | fő szöveg                                   |
| `ink-muted`         | `#5E6A60` | `text-ink-muted`                 | másodlagos szöveg                           |
| `line`              | `#E7E3D9` | `border-line`                    | szegélyek, elválasztók                      |
| `danger` / `-soft`  | `#984C41` | `bg-danger`, `text-danger`       | hibák, törlés                               |

Ne használj nyers hex kódot vagy a Tailwind alapszíneit (`slate`, `green` stb.) – csak a fenti tokeneket.

### Szabályok

- **Betűtípus:** Nunito (Google Fonts, `index.html`), tartalék: rendszer sans-serif.
  Címek `font-extrabold`/`font-bold`, szöveg normál, címkék/gombok `font-semibold`.
- **Lekerekítés:** kártyák `rounded-2xl`, gombok és beviteli mezők `rounded-xl`, avatar `rounded-full`.
- **Árnyék:** csak `shadow-soft` (kártya, gomb) és `shadow-raised` (lebegő panel, mobil menü).
- **Térköz:** szellős elrendezés – oldaltartalom `py-8`/`lg:py-10`, kártyák között `gap-4`,
  oldalcím alatt `mb-8`. Tartalom max. szélessége `max-w-6xl`.
- **Ikonok:** kizárólag `lucide-react`. Méret: menüben 20, gombban 18 (kis gombnál 16),
  kiemelt ikon 22–26. Díszítő ikon mindig `aria-hidden="true"`; csak ikonos gombnál kötelező az `aria-label`.
- **Animáció:** csak finom színátmenet (`transition-colors duration-150`) és a betöltésjelző forgása.
  **Tilos:** színátmenetes (gradient) háttér, mozgó/ugráló animációk, transzformációs hover effektek.
- **Reszponzivitás:** mobil-első; töréspontok: `sm` (640px), `lg` (1024px – itt jelenik meg az oldalsáv),
  `xl` (1280px). Minden oldalt ellenőrizz kb. 375px szélességen is.
- **Akadálymentesség:** minden beviteli mezőnek legyen címkéje (`Input` `label` propja kötelező),
  a fókusz legyen látható (globális `:focus-visible` körvonal). Oldalanként pontosan egy `h1`, a címsorok
  nem ugranak szintet (szükség esetén `sr-only` `h2`). Szövegszín csak WCAG AA kontraszttal (4,5:1);
  halványításra ne használj `opacity`-t szövegen.
- **Érintési célterület:** `lg` alatt minden kattintható elem legalább 44×44 px (`min-h-11`, `size-11`);
  a `Button` `sm` és `icon` mérete ezért mobilon 44 px, `lg` felett kisebb. Számmezőn `inputMode="decimal"`.
- **Állapotok egységesen:** betöltés `LoadingState` + `Skeleton` (a valódi elrendezést követve, hogy ne
  ugorjon), hiba `LoadError` (Újrapróbálás gombbal), üres lista `EmptyState` értelmes teendővel.

### Közös komponensek (`src/components`)

| Komponens       | Fájl                          | Leírás                                                                 |
| --------------- | ----------------------------- | ---------------------------------------------------------------------- |
| `Button`        | `ui/Button.tsx`               | `variant`: primary, secondary, accent, ghost, danger; `size`: sm, md, lg, icon; `icon`, `isLoading`, `fullWidth` |
| `buttonStyles`  | `ui/buttonStyles.ts`          | gombstílus linkekhez (`<Link className={buttonStyles()}>`)             |
| `Card`, `CardHeader` | `ui/Card.tsx`            | fehér, lekerekített doboz; `padding`: none, sm, md, lg                 |
| `Input`         | `ui/Input.tsx`                | címke, `hint`, `error`, bal oldali `icon`, jobb oldali `endAdornment`, akadálymentes hibaüzenet |
| `EmptyState`    | `ui/EmptyState.tsx`           | üres lista / még el nem készült funkció jelzése; `headingLevel` (`h2`, önálló oldalon `h1`) |
| `LoadError`     | `ui/LoadError.tsx`            | betöltési hiba: Alert címmel, üzenettel és „Újrapróbálás” gombbal       |
| `LoadingState`, `Skeleton` | `ui/Skeleton.tsx`  | betöltési állapot (`role="status"`) és pulzáló helykitöltő               |
| `PasswordInput` | `ui/PasswordInput.tsx`        | jelszómező megjelenítés/elrejtés gombbal                               |
| `Select`        | `ui/Select.tsx`               | legördülő lista az `Input` megjelenésével (címke, `hint`, `error`)     |
| `ConfirmDialog` | `ui/ConfirmDialog.tsx`        | megerősítés (általában törlés) Modalban, hibaüzenettel; törlés előtt ezt használd |
| `Modal`         | `ui/Modal.tsx`                | akadálymentes párbeszédablak (fókuszcsapda, Esc, háttér; mobilon alsó lap); `dismissible={false}` mentés közben. Megerősítéshez ezt használd, ne a `confirm()`-ot |
| `Alert`         | `ui/Alert.tsx`                | üzenetdoboz (`error`, `info`)                                          |
| `FullPageLoader`| `ui/FullPageLoader.tsx`       | teljes képernyős betöltésjelző                                         |
| `PageHeader`    | `layout/PageHeader.tsx`       | oldalcím, leírás, jobb oldali műveletek                                |
| `SkipLink`      | `layout/SkipLink.tsx`         | „Ugrás a tartalomra” link a `MAIN_CONTENT_ID` (`fo-tartalom`) `main`-re; mindkét elrendezésben |
| `Sidebar`, `MobileNav`, `NavMenu`, `Header`, `Logo` | `layout/` | oldalváz elemei                                   |

Új UI elem előtt nézd meg, hogy a meglévő komponensekből összerakható-e.

using Microsoft.AspNetCore.Identity;
using SmartFridge.Api.Models;

namespace SmartFridge.Api.Data;

/// <summary>
/// Mintaadatok üres adatbázishoz (bemutató és fejlesztés). Az első 8 alapanyag, a két első recept és a
/// tesztfiók adatait tesztek használják – ezeket ne módosítsd, csak bővíts.
/// <para>
/// A tesztfiók hűtőjéhez képest: elkészíthető a Sajtos rántotta, a Sült burgonya hagymával és a Sonkás
/// omlett; 1-2 hozzávaló hiányzik a Csirkemell rizzsel, az Almás zabkása és a Palacsinta receptjéhez;
/// sok hiányzik a Paradicsomos tésztához és a Gyümölcssalátához. A hűtőben 1 lejárt és 3 napon belül
/// 3 lejáró tétel van – ezekre az első lekérdezés (vagy a Quartz-job) értesítést hoz létre.
/// </para>
/// </summary>
public static class DbSeeder
{
    public static void Seed(AppDbContext context)
    {
        if (context.Users.Any() || context.Ingredients.Any())
        {
            return;
        }

        var testUser = new User
        {
            UserName = "teszt_elek",
            Email = "teszt@smartfridge.hu",
            PasswordHash = new PasswordHasher<User>().HashPassword(null!, "HutoTeszt#2026")
        };
        context.Users.Add(testUser);

        var ingredients = new List<Ingredient>
        {
            new() { Name = "Tojás", DefaultUnit = "db", CaloriesPer100 = 155, GramsPerPiece = 55 },
            new() { Name = "Tej", DefaultUnit = "ml", CaloriesPer100 = 42 },
            new() { Name = "Liszt", DefaultUnit = "g", CaloriesPer100 = 364 },
            new() { Name = "Csirkemell", DefaultUnit = "g", CaloriesPer100 = 165 },
            new() { Name = "Rizs", DefaultUnit = "g", CaloriesPer100 = 130 },
            new() { Name = "Sajt", DefaultUnit = "g", CaloriesPer100 = 402 },
            new() { Name = "Paradicsom", DefaultUnit = "g", CaloriesPer100 = 18 },
            new() { Name = "Vaj", DefaultUnit = "g", CaloriesPer100 = 717 }
        };
        context.Ingredients.AddRange(ingredients);

        // Bővítés a bemutatóhoz (kcal / 100 g, illetve 100 ml; darabosnál egy darab tömege is).
        var vorosHagyma = new Ingredient { Name = "Vöröshagyma", DefaultUnit = "db", CaloriesPer100 = 40, GramsPerPiece = 100 };
        var fokhagyma = new Ingredient { Name = "Fokhagyma", DefaultUnit = "g", CaloriesPer100 = 149 };
        var burgonya = new Ingredient { Name = "Burgonya", DefaultUnit = "g", CaloriesPer100 = 77 };
        var sargarepa = new Ingredient { Name = "Sárgarépa", DefaultUnit = "g", CaloriesPer100 = 41 };
        var teszta = new Ingredient { Name = "Tészta", DefaultUnit = "g", CaloriesPer100 = 371 };
        var tejfol = new Ingredient { Name = "Tejföl", DefaultUnit = "g", CaloriesPer100 = 193 };
        var joghurt = new Ingredient { Name = "Joghurt", DefaultUnit = "g", CaloriesPer100 = 61 };
        var alma = new Ingredient { Name = "Alma", DefaultUnit = "db", CaloriesPer100 = 52, GramsPerPiece = 180 };
        var banan = new Ingredient { Name = "Banán", DefaultUnit = "db", CaloriesPer100 = 89, GramsPerPiece = 120 };
        var kenyer = new Ingredient { Name = "Kenyér", DefaultUnit = "g", CaloriesPer100 = 265 };
        var sonka = new Ingredient { Name = "Sonka", DefaultUnit = "g", CaloriesPer100 = 145 };
        var olivaolaj = new Ingredient { Name = "Olívaolaj", DefaultUnit = "ml", CaloriesPer100 = 820 };
        var cukor = new Ingredient { Name = "Cukor", DefaultUnit = "g", CaloriesPer100 = 387 };
        var zabpehely = new Ingredient { Name = "Zabpehely", DefaultUnit = "g", CaloriesPer100 = 379 };
        context.Ingredients.AddRange(
            vorosHagyma, fokhagyma, burgonya, sargarepa, teszta, tejfol, joghurt,
            alma, banan, kenyer, sonka, olivaolaj, cukor, zabpehely);
        context.SaveChanges();

        var tojas = ingredients[0];
        var tej = ingredients[1];
        var liszt = ingredients[2];
        var csirke = ingredients[3];
        var rizs = ingredients[4];
        var sajt = ingredients[5];
        var paradicsom = ingredients[6];
        var vaj = ingredients[7];

        var foodItems = new List<FridgeItem>
        {
            new()
            {
                Name = tojas.Name,
                Quantity = 6,
                Unit = "db",
                ExpirationDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(5)),
                CaloriesPer100 = tojas.CaloriesPer100,
                UserId = testUser.Id,
                IngredientId = tojas.Id
            },
            new()
            {
                Name = tej.Name,
                Quantity = 1000,
                Unit = "ml",
                ExpirationDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(2)),
                CaloriesPer100 = tej.CaloriesPer100,
                UserId = testUser.Id,
                IngredientId = tej.Id
            },
            new()
            {
                Name = csirke.Name,
                Quantity = 500,
                Unit = "g",
                ExpirationDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(3)),
                CaloriesPer100 = csirke.CaloriesPer100,
                UserId = testUser.Id,
                IngredientId = csirke.Id
            }
        };

        // Bővítés: vegyes egységek (kg, dkg, g, l, dl, db); 1 lejárt, 3 napon belül még a Sonka jár le.
        foodItems.AddRange(
        [
            FridgeItemFor(testUser, joghurt, 150, "g", daysFromToday: -1),
            FridgeItemFor(testUser, sonka, 10, "dkg", daysFromToday: 1),
            FridgeItemFor(testUser, sajt, 25, "dkg", daysFromToday: 9),
            FridgeItemFor(testUser, burgonya, 2, "kg", daysFromToday: 20),
            FridgeItemFor(testUser, vorosHagyma, 3, "db", daysFromToday: 25),
            FridgeItemFor(testUser, olivaolaj, 5, "dl", daysFromToday: 180),
            // Egy második doboz tej literben: a receptek összevetése a két tételt összeadja.
            FridgeItemFor(testUser, tej, 1, "l", daysFromToday: 8),
            FridgeItemFor(testUser, alma, 4, "db", daysFromToday: 12),
            FridgeItemFor(testUser, vaj, 250, "g", daysFromToday: 30)
        ]);
        context.FoodItems.AddRange(foodItems);

        var rantotta = new Recipe
        {
            Title = "Sajtos rántotta",
            Description = "Gyors, fehérjedús reggeli.",
            Instructions = "Verd fel a tojásokat, süsd meg, a végén szórd meg reszelt sajttal.",
            Servings = 1,
            RecipeIngredients =
            [
                new RecipeIngredient { IngredientId = tojas.Id, Quantity = 3, Unit = "db" },
                new RecipeIngredient { IngredientId = sajt.Id, Quantity = 50, Unit = "g" }
            ]
        };

        var csirkeRizs = new Recipe
        {
            Title = "Csirkemell rizzsel",
            Description = "Egyszerű ebéd alapanyagokból.",
            Instructions = "Süsd meg a csirkemellet, főzd meg a rizst, majd tálald együtt.",
            Servings = 2,
            RecipeIngredients =
            [
                new RecipeIngredient { IngredientId = csirke.Id, Quantity = 300, Unit = "g" },
                new RecipeIngredient { IngredientId = rizs.Id, Quantity = 200, Unit = "g" }
            ]
        };
        context.Recipes.AddRange(rantotta, csirkeRizs);

        // Bővítés a bemutatóhoz – egységátváltással (pl. a hűtőben kg / l / dl, a receptben g / dl / cl).
        context.Recipes.AddRange(
            new Recipe
            {
                Title = "Sült burgonya hagymával",
                Description = "Ropogós köret vagy könnyű vacsora, kevés olajjal.",
                Instructions = Steps(
                    "Melegítsd elő a sütőt 200 fokra.",
                    "A burgonyát mosd meg, és vágd cikkekre.",
                    "A hagymát vágd karikára, és keverd össze a burgonyával és az olívaolajjal.",
                    "Sózd, borsozd, majd süsd 35–40 percig, félidőben megforgatva."),
                Servings = 2,
                RecipeIngredients =
                [
                    new RecipeIngredient { IngredientId = burgonya.Id, Quantity = 600, Unit = "g" },
                    new RecipeIngredient { IngredientId = vorosHagyma.Id, Quantity = 1, Unit = "db" },
                    new RecipeIngredient { IngredientId = olivaolaj.Id, Quantity = 3, Unit = "cl" }
                ]
            },
            new Recipe
            {
                Title = "Sonkás omlett",
                Description = "Laktató reggeli öt perc alatt.",
                Instructions = Steps(
                    "Verd fel a tojásokat egy csipet sóval.",
                    "A sonkát vágd csíkokra, a sajtot reszeld le.",
                    "Olvaszd fel a vajat egy serpenyőben, és öntsd bele a tojást.",
                    "Amikor az alja megkocsonyásodott, szórd rá a sonkát és a sajtot, majd hajtsd félbe."),
                Servings = 1,
                RecipeIngredients =
                [
                    new RecipeIngredient { IngredientId = tojas.Id, Quantity = 3, Unit = "db" },
                    new RecipeIngredient { IngredientId = sonka.Id, Quantity = 5, Unit = "dkg" },
                    new RecipeIngredient { IngredientId = sajt.Id, Quantity = 30, Unit = "g" },
                    new RecipeIngredient { IngredientId = vaj.Id, Quantity = 10, Unit = "g" }
                ]
            },
            new Recipe
            {
                Title = "Almás zabkása",
                Description = "Meleg, rostban gazdag reggeli fahéjjal.",
                Instructions = Steps(
                    "A tejet forrald fel egy kis lábasban.",
                    "Szórd bele a zabpelyhet, és kevergetve főzd 4–5 percig.",
                    "Az almát reszeld bele, és ízesítsd fahéjjal."),
                Servings = 1,
                RecipeIngredients =
                [
                    new RecipeIngredient { IngredientId = zabpehely.Id, Quantity = 60, Unit = "g" },
                    new RecipeIngredient { IngredientId = tej.Id, Quantity = 2, Unit = "dl" },
                    new RecipeIngredient { IngredientId = alma.Id, Quantity = 1, Unit = "db" }
                ]
            },
            new Recipe
            {
                Title = "Palacsinta",
                Description = "Klasszikus, vékony palacsinta lekvárral vagy kakaóval.",
                Instructions = Steps(
                    "A lisztet, a cukrot, a tojásokat és a tej felét keverd csomómentesre.",
                    "Add hozzá a maradék tejet és az olvasztott vajat, majd pihentesd 15 percig.",
                    "Forró serpenyőben, vékonyan kisütve süsd meg a palacsintákat.",
                    "Töltsd tetszés szerint."),
                Servings = 4,
                RecipeIngredients =
                [
                    new RecipeIngredient { IngredientId = liszt.Id, Quantity = 200, Unit = "g" },
                    new RecipeIngredient { IngredientId = tej.Id, Quantity = 3, Unit = "dl" },
                    new RecipeIngredient { IngredientId = tojas.Id, Quantity = 2, Unit = "db" },
                    new RecipeIngredient { IngredientId = cukor.Id, Quantity = 20, Unit = "g" },
                    new RecipeIngredient { IngredientId = vaj.Id, Quantity = 2, Unit = "dkg" }
                ]
            },
            new Recipe
            {
                Title = "Paradicsomos tészta",
                Description = "Egyszerű olasz ihletésű tészta friss paradicsomból.",
                Instructions = Steps(
                    "Főzd ki a tésztát bő, sós vízben.",
                    "Az olívaolajon pirítsd meg az apróra vágott hagymát és fokhagymát.",
                    "Add hozzá a felkockázott paradicsomot, és főzd szószosra 10 perc alatt.",
                    "Forgasd össze a tésztával, és tálald reszelt sajttal."),
                Servings = 4,
                RecipeIngredients =
                [
                    new RecipeIngredient { IngredientId = teszta.Id, Quantity = 400, Unit = "g" },
                    new RecipeIngredient { IngredientId = paradicsom.Id, Quantity = 400, Unit = "g" },
                    new RecipeIngredient { IngredientId = fokhagyma.Id, Quantity = 10, Unit = "g" },
                    new RecipeIngredient { IngredientId = vorosHagyma.Id, Quantity = 1, Unit = "db" },
                    new RecipeIngredient { IngredientId = olivaolaj.Id, Quantity = 3, Unit = "cl" },
                    new RecipeIngredient { IngredientId = sajt.Id, Quantity = 5, Unit = "dkg" }
                ]
            },
            new Recipe
            {
                Title = "Gyümölcssaláta joghurttal",
                Description = "Friss desszert vagy uzsonna, ropogós zabpehellyel.",
                Instructions = Steps(
                    "Az almát és a banánt vágd falatnyi darabokra.",
                    "A joghurtot keverd ki a cukorral.",
                    "Forgasd össze a gyümölcsöt a joghurttal, és szórd meg zabpehellyel."),
                Servings = 2,
                RecipeIngredients =
                [
                    new RecipeIngredient { IngredientId = alma.Id, Quantity = 2, Unit = "db" },
                    new RecipeIngredient { IngredientId = banan.Id, Quantity = 2, Unit = "db" },
                    new RecipeIngredient { IngredientId = joghurt.Id, Quantity = 300, Unit = "g" },
                    new RecipeIngredient { IngredientId = cukor.Id, Quantity = 2, Unit = "dkg" },
                    new RecipeIngredient { IngredientId = zabpehely.Id, Quantity = 3, Unit = "dkg" }
                ]
            });

        context.ShoppingListItems.Add(new ShoppingListItem
        {
            UserId = testUser.Id,
            IngredientId = liszt.Id,
            Quantity = 1000,
            Unit = "g",
            IsChecked = false
        });

        // Bővítés: további tételek, egy már kipipálva.
        context.ShoppingListItems.AddRange(
            new ShoppingListItem { UserId = testUser.Id, IngredientId = banan.Id, Quantity = 6, Unit = "db", IsChecked = false },
            new ShoppingListItem { UserId = testUser.Id, IngredientId = tejfol.Id, Quantity = 330, Unit = "g", IsChecked = false },
            new ShoppingListItem { UserId = testUser.Id, IngredientId = kenyer.Id, Quantity = 500, Unit = "g", IsChecked = true });

        context.SaveChanges();
    }

    private static FridgeItem FridgeItemFor(User user, Ingredient ingredient, double quantity, string unit, int daysFromToday) => new()
    {
        Name = ingredient.Name,
        Quantity = quantity,
        Unit = unit,
        ExpirationDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(daysFromToday)),
        CaloriesPer100 = ingredient.CaloriesPer100,
        UserId = user.Id,
        IngredientId = ingredient.Id
    };

    /// <summary>Az elkészítés lépései soronként.</summary>
    private static string Steps(params string[] steps) => string.Join("\n", steps);
}
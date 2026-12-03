using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Migrations;
using Microsoft.EntityFrameworkCore.Migrations.Operations;
using Microsoft.EntityFrameworkCore.Storage;
using SmartFridge.Api.Data;
using SmartFridge.Api.Migrations;
using SmartFridge.Api.Models;
using SmartFridge.Api.Services;

namespace SmartFridge.Tests;

/// <summary>Darabos hozzávalók kalóriája (#12): GramsPerPiece a modellben, a seedben, a migrációban és a számításban.</summary>
public class GramsPerPieceTests
{
    [Fact]
    public void CalculateIngredientCalories_Pieces_UseGramsPerPiece()
    {
        // 3 tojás × 55 g = 165 g; 165 / 100 × 155 kcal = 255,75 kcal (a régi képlet 465-öt adott).
        Assert.Equal(255.75, CalorieCalculator.CalculateIngredientCalories(3, "db", 155, 55), precision: 6);
    }

    [Fact]
    public void CalculateIngredientCalories_PiecesWithoutGramsPerPiece_ReturnsZero()
    {
        Assert.Equal(0, CalorieCalculator.CalculateIngredientCalories(3, "db", 155, null));
        Assert.Equal(0, CalorieCalculator.CalculateIngredientCalories(3, "db", 155, 0));
    }

    [Theory]
    [InlineData(250, "g", 717, 1792.5)]   // tömeg: 100 g-ra vetítve
    [InlineData(2, "dl", 42, 84)]         // térfogat: 100 ml-re vetítve
    [InlineData(1, "csomag", 100, 0)]     // ismeretlen egység
    public void CalculateIngredientCalories_MassAndVolume_Unchanged(double quantity, string unit, double caloriesPer100, double expected)
    {
        Assert.Equal(expected, CalorieCalculator.CalculateIngredientCalories(quantity, unit, caloriesPer100, gramsPerPiece: 55), precision: 6);
    }

    [Fact]
    public void DbSeeder_EggHasGramsPerPiece()
    {
        using var testDb = new TestDatabase();

        DbSeeder.Seed(testDb.Context);

        Assert.Equal(55, testDb.Context.Ingredients.Single(i => i.Name == "Tojás").GramsPerPiece);
        // A nem darabos alapanyagoknál nincs értelme.
        Assert.All(testDb.Context.Ingredients.Where(i => i.DefaultUnit != "db"), i => Assert.Null(i.GramsPerPiece));
    }

    [Fact]
    public void Migration_SetsEggGramsPerPieceInExistingDatabase()
    {
        using var testDb = new TestDatabase();
        var context = testDb.Context;
        // A migráció előtti állapot: a Tojás már az adatbázisban van, darabtömeg nélkül.
        context.Ingredients.AddRange(
            new Ingredient { Name = "Tojás", DefaultUnit = "db", CaloriesPer100 = 155 },
            new Ingredient { Name = "Vaj", DefaultUnit = "g", CaloriesPer100 = 717 });
        context.SaveChanges();

        // A migráció adatlépéseit (UpdateData) erre az adatbázisra generáljuk és lefuttatjuk.
        var migration = new _20261203203309_AddGramsPerPieceToIngredient { ActiveProvider = context.Database.ProviderName! };
        var dataOperations = migration.UpOperations.OfType<UpdateDataOperation>().ToList();
        Assert.NotEmpty(dataOperations);
        var commands = context.GetService<IMigrationsSqlGenerator>()
            .Generate(dataOperations, context.GetService<IDesignTimeModel>().Model);
        context.GetService<IMigrationCommandExecutor>()
            .ExecuteNonQuery(commands, context.GetService<IRelationalConnection>());

        context.ChangeTracker.Clear();
        Assert.Equal(55, context.Ingredients.Single(i => i.Name == "Tojás").GramsPerPiece);
        Assert.Null(context.Ingredients.Single(i => i.Name == "Vaj").GramsPerPiece);
    }
}

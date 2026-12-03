namespace SmartFridge.Api.Services;

/// <summary>
/// Hozzávalók kalóriája. A CaloriesPer100 tömegnél 100 g-ra, térfogatnál 100 ml-re vonatkozik;
/// darabos (db) hozzávalónál az alapanyag GramsPerPiece értékével (egy darab tömege) váltjuk grammra.
/// </summary>
public static class CalorieCalculator
{
    public static double CalculateIngredientCalories(double quantity, string unit, double caloriesPer100, double? gramsPerPiece)
    {
        if (!UnitConverter.IsSupportedUnit(unit))
        {
            return 0;
        }

        if (UnitConverter.GetUnitCategory(unit) == "count")
        {
            // Ismeretlen darabtömegnél nem becsülünk: 0 kcal. (A korábbi képlet egy darabot 100 g-nak
            // vett, ami pl. 3 tojásra 465 kcal-t adott – #12.)
            return gramsPerPiece is > 0
                ? quantity * gramsPerPiece.Value / 100.0 * caloriesPer100
                : 0;
        }

        return UnitConverter.ToBaseUnit(quantity, unit) / 100.0 * caloriesPer100;
    }
}

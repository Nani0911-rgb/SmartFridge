using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SmartFridge.Api.Migrations;

/// <inheritdoc />
public partial class _20261203203309_AddGramsPerPieceToIngredient : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<double>(
            name: "GramsPerPiece",
            table: "Ingredients",
            type: "double precision",
            nullable: true);

        // A seed csak üres adatbázisba ír, ezért a meglévő adatbázisokban itt állítjuk be
        // a darabos alapanyag egy darabjának tömegét (#12).
        migrationBuilder.UpdateData(
            table: "Ingredients",
            keyColumn: "Name",
            keyValue: "Tojás",
            column: "GramsPerPiece",
            value: 55.0);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(
            name: "GramsPerPiece",
            table: "Ingredients");
    }
}

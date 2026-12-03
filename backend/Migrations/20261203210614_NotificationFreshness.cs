using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SmartFridge.Api.Migrations;

/// <inheritdoc />
public partial class _20261203210614_NotificationFreshness : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<DateOnly>(
            name: "ExpirationDate",
            table: "Notifications",
            type: "date",
            nullable: true);

        migrationBuilder.AddColumn<bool>(
            name: "IsDismissed",
            table: "Notifications",
            type: "boolean",
            nullable: false,
            defaultValue: false);

        // Adatmigráció (#45, #11). Korrelált allekérdezésekkel, hogy PostgreSQL-en és SQLite-on is fusson.
        // 1. A meglévő értesítések a kapcsolódó tétel jelenlegi lejárati dátumára szólnak
        //    (törölt tételnél null marad: ott a tárolt szöveg jelenik meg).
        migrationBuilder.Sql(
            """
            UPDATE "Notifications"
            SET "ExpirationDate" = (SELECT f."ExpirationDate" FROM "FoodItems" AS f WHERE f."Id" = "Notifications"."FoodItemId")
            WHERE "FoodItemId" IS NOT NULL;
            """);

        // 2. A korábbi „__DISMISSED__” üzenetjelölő helyett IsDismissed; a szöveg az élelmiszer nevéből
        //    készül (ha a tétel már nem létezik, üres marad – elvetett értesítés úgysem jelenik meg).
        migrationBuilder.Sql(
            """
            UPDATE "Notifications"
            SET "IsDismissed" = TRUE,
                "Message" = COALESCE(
                    (SELECT 'A(z) ' || f."Name" || ' lejárati értesítése.' FROM "FoodItems" AS f WHERE f."Id" = "Notifications"."FoodItemId"),
                    '')
            WHERE "Message" = '__DISMISSED__';
            """);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        // Visszaállításkor az elvetett értesítések újra a régi üzenetjelölőt kapják.
        migrationBuilder.Sql(
            """
            UPDATE "Notifications" SET "Message" = '__DISMISSED__' WHERE "IsDismissed" = TRUE;
            """);

        migrationBuilder.DropColumn(
            name: "ExpirationDate",
            table: "Notifications");

        migrationBuilder.DropColumn(
            name: "IsDismissed",
            table: "Notifications");
    }
}

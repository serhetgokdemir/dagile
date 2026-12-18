using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Dagile.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class NoteVersionAndUniqueTags : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "Version",
                table: "agenda_notes",
                type: "uuid",
                nullable: false,
                defaultValueSql: "gen_random_uuid()");

            migrationBuilder.AddColumn<string>(
                name: "NameKey",
                table: "agenda_tags",
                type: "text",
                nullable: true,
                computedColumnSql: "lower(translate(normalize(btrim(\"Name\")), 'İı', 'ii') COLLATE \"und-x-icu\")",
                stored: true);

            // Legacy single-tag writes allowed duplicates. Keep every ID and note link.
            migrationBuilder.Sql("""
                DO $$
                DECLARE
                    duplicate record;
                    n integer;
                    suffix text;
                    prefix text;
                    candidate_key text;
                BEGIN
                    FOR duplicate IN
                        SELECT * FROM (
                            SELECT "Id", "Name", row_number() OVER (PARTITION BY "NameKey" ORDER BY "Id") AS rank
                            FROM agenda_tags
                        ) AS ranked WHERE rank > 1 ORDER BY "Id"
                    LOOP
                        n := 2;
                        LOOP
                            suffix := ' (' || n || ')';
                            -- .NET and input maxlength count supplementary characters twice.
                            SELECT string_agg(ch, '' ORDER BY pos) INTO prefix
                            FROM (
                                SELECT ch, pos, sum(CASE WHEN octet_length(ch) = 4 THEN 2 ELSE 1 END)
                                    OVER (ORDER BY pos) AS units
                                FROM string_to_table(duplicate."Name", NULL) WITH ORDINALITY AS chars(ch, pos)
                            ) AS sized WHERE units <= 100 - length(suffix);
                            UPDATE agenda_tags
                            SET "Name" = prefix || suffix
                            WHERE "Id" = duplicate."Id" RETURNING "NameKey" INTO candidate_key;
                            EXIT WHEN NOT EXISTS (
                                SELECT 1 FROM agenda_tags WHERE "NameKey" = candidate_key AND "Id" <> duplicate."Id"
                            );
                            n := n + 1;
                        END LOOP;
                    END LOOP;
                END $$;
                """);

            // A batch can swap two names. Only the final catalog must be unique.
            migrationBuilder.Sql("""
                ALTER TABLE agenda_tags ADD CONSTRAINT "UQ_agenda_tags_NameKey"
                UNIQUE ("NameKey") DEFERRABLE INITIALLY DEFERRED
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""ALTER TABLE agenda_tags DROP CONSTRAINT "UQ_agenda_tags_NameKey" """);
            migrationBuilder.DropColumn(
                name: "NameKey",
                table: "agenda_tags");

            migrationBuilder.DropColumn(
                name: "Version",
                table: "agenda_notes");
        }
    }
}

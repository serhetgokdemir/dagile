using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Dagile.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class InitialCreate : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "agenda_notes",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    NoteDate = table.Column<DateOnly>(type: "date", nullable: false),
                    SortOrder = table.Column<int>(type: "integer", nullable: false, defaultValue: 0),
                    Title = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    Content = table.Column<string>(type: "text", nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "timestamptz", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_agenda_notes", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "agenda_tags",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    Color = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_agenda_tags", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "agenda_note_tags",
                columns: table => new
                {
                    NoteId = table.Column<Guid>(type: "uuid", nullable: false),
                    TagId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_agenda_note_tags", x => new { x.NoteId, x.TagId });
                    table.ForeignKey(
                        name: "FK_agenda_note_tags_agenda_notes_NoteId",
                        column: x => x.NoteId,
                        principalTable: "agenda_notes",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_agenda_note_tags_agenda_tags_TagId",
                        column: x => x.TagId,
                        principalTable: "agenda_tags",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_agenda_note_tags_TagId",
                table: "agenda_note_tags",
                column: "TagId");

            migrationBuilder.InsertData(
                table: "agenda_tags",
                columns: ["Id", "Name", "Color"],
                values: new object[,]
                {
                    { new Guid("11111111-1111-1111-1111-111111111101"), "Toplantı", "#f7d7d9" },
                    { new Guid("11111111-1111-1111-1111-111111111102"), "Task", "#d9ecff" },
                    { new Guid("11111111-1111-1111-1111-111111111103"), "Hatırlatma", "#dcf4da" },
                    { new Guid("11111111-1111-1111-1111-111111111104"), "To Do", "#fbe8c7" },
                    { new Guid("11111111-1111-1111-1111-111111111105"), "Mail", "#eadcff" }
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "agenda_note_tags");

            migrationBuilder.DropTable(
                name: "agenda_notes");

            migrationBuilder.DropTable(
                name: "agenda_tags");
        }
    }
}

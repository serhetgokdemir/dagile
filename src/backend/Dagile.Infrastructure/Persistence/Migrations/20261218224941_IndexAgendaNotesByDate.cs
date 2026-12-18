using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Dagile.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class IndexAgendaNotesByDate : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateIndex(
                name: "IX_agenda_notes_NoteDate",
                table: "agenda_notes",
                column: "NoteDate");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_agenda_notes_NoteDate",
                table: "agenda_notes");
        }
    }
}

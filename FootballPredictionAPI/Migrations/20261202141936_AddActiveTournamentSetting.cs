using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace FootballPredictionAPI.Migrations
{
    /// <inheritdoc />
    public partial class AddActiveTournamentSetting : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "ActiveTournamentSettings",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false),
                    TournamentId = table.Column<int>(type: "integer", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ActiveTournamentSettings", x => x.Id);
                    table.CheckConstraint("CK_ActiveTournamentSettings_SingleRow", "\"Id\" = 1");
                    table.ForeignKey(
                        name: "FK_ActiveTournamentSettings_Tournaments_TournamentId",
                        column: x => x.TournamentId,
                        principalTable: "Tournaments",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.InsertData(
                table: "ActiveTournamentSettings",
                columns: new[] { "Id", "TournamentId" },
                values: new object[] { 1, null });

            migrationBuilder.CreateIndex(
                name: "IX_ActiveTournamentSettings_TournamentId",
                table: "ActiveTournamentSettings",
                column: "TournamentId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ActiveTournamentSettings");
        }
    }
}

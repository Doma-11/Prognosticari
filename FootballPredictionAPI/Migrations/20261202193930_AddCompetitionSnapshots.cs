using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace FootballPredictionAPI.Migrations
{
    /// <inheritdoc />
    public partial class AddCompetitionSnapshots : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "CompetitionSnapshots",
                columns: table => new
                {
                    SeasonId = table.Column<int>(type: "integer", nullable: false),
                    Resource = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    Payload = table.Column<string>(type: "text", nullable: false),
                    UpdatedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CompetitionSnapshots", x => new { x.SeasonId, x.Resource });
                    table.ForeignKey(
                        name: "FK_CompetitionSnapshots_Seasons_SeasonId",
                        column: x => x.SeasonId,
                        principalTable: "Seasons",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "CompetitionSnapshots");
        }
    }
}

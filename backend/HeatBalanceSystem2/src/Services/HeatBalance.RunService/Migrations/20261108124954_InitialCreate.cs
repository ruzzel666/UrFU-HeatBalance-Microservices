using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace HeatBalance.RunService.Migrations
{
    /// <inheritdoc />
    public partial class InitialCreate : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "CalculationRuns",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    InputDataSetId = table.Column<Guid>(type: "TEXT", nullable: false),
                    OwnerId = table.Column<string>(type: "TEXT", nullable: false),
                    ExecutedAt = table.Column<DateTimeOffset>(type: "TEXT", nullable: false),
                    ResultJson = table.Column<string>(type: "TEXT", nullable: false),
                    Notes = table.Column<string>(type: "TEXT", maxLength: 2000, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CalculationRuns", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_CalculationRuns_InputDataSetId_ExecutedAt",
                table: "CalculationRuns",
                columns: new[] { "InputDataSetId", "ExecutedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_CalculationRuns_OwnerId",
                table: "CalculationRuns",
                column: "OwnerId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "CalculationRuns");
        }
    }
}

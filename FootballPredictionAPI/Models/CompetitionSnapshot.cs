using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using Microsoft.EntityFrameworkCore;

namespace FootballPredictionAPI.Models;

[Table("CompetitionSnapshots")]
[PrimaryKey(nameof(SeasonId), nameof(Resource))]
public sealed class CompetitionSnapshot
{
    public int SeasonId { get; set; }
    public Season Season { get; set; } = null!;

    [MaxLength(20)]
    public string Resource { get; set; } = string.Empty;

    public string Payload { get; set; } = string.Empty;
    public DateTime UpdatedAtUtc { get; set; }
}
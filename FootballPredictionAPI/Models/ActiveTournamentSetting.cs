namespace FootballPredictionAPI.Models;

public sealed class ActiveTournamentSetting
{
    public const int DefaultId = 1;

    public int Id { get; set; }
    public int? TournamentId { get; set; }
    public Tournament? Tournament { get; set; }
}
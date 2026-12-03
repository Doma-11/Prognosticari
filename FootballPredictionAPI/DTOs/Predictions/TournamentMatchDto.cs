namespace FootballPredictionAPI.DTOs.Predictions
{
    public class TournamentMatchDto
    {
        public int Id { get; set; }

        public int HomeTeamId { get; set; }
        public string HomeTeamName { get; set; } = string.Empty;
        public string HomeTeamLogoUrl { get; set; } = string.Empty;

        public int AwayTeamId { get; set; }
        public string AwayTeamName { get; set; } = string.Empty;
        public string AwayTeamLogoUrl { get; set; } = string.Empty;

        public DateTime MatchDate { get; set; }
        public string Status { get; set; } = string.Empty;
        public int? HomeTeamScore { get; set; }
        public int? AwayTeamScore { get; set; }
    }
}
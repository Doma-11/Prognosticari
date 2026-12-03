namespace FootballPredictionAPI.DTOs.Seasons
{
    public class SeasonOptionDto
    {
        public int Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public string LeagueName { get; set; } = string.Empty;
        public DateOnly StartDate { get; set; }
        public DateOnly EndDate { get; set; }
    }
}
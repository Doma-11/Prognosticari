using FootballPredictionAPI.Data;
using FootballPredictionAPI.DTOs.Seasons;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace FootballPredictionAPI.Controllers
{
    [ApiController]
    [Route("api/seasons")]
    [Authorize]
    public class SeasonsController : ControllerBase
    {
        private readonly AppDbContext _context;

        public SeasonsController(AppDbContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<ActionResult<List<SeasonOptionDto>>> GetSeasons(
            CancellationToken cancellationToken)
        {
            var seasons = await _context.Seasons
                .AsNoTracking()
                .OrderByDescending(season => season.StartDate)
                .ThenBy(season => season.League.Name)
                .ThenBy(season => season.Id)
                .Select(season => new SeasonOptionDto
                {
                    Id = season.Id,
                    Name = season.Name,
                    LeagueName = season.League.Name,
                    StartDate = season.StartDate,
                    EndDate = season.EndDate
                })
                .ToListAsync(cancellationToken);

            return Ok(seasons);
        }
    }
}
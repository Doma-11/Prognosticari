using System.Security.Claims;
using FootballPredictionAPI.Data;
using FootballPredictionAPI.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace FootballPredictionAPI.Controllers;

[ApiController]
[Authorize]
[Route("api/tournaments/{tournamentId:int}/matches/{matchId:int}/form")]
public class MatchFormController : ControllerBase
{
    private readonly AppDbContext _context;

    public MatchFormController(AppDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<IActionResult> GetForm(
        int tournamentId,
        int matchId,
        CancellationToken cancellationToken)
    {
        if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out int userId))
        {
            return Unauthorized();
        }

        var tournament = await _context.Tournaments
            .AsNoTracking()
            .Where(item => item.Id == tournamentId)
            .Select(item => new { item.SeasonId, item.StartDate, item.EndDate })
            .SingleOrDefaultAsync(cancellationToken);

        if (tournament == null)
        {
            return NotFound();
        }

        bool isParticipant = await _context.TournamentParticipants
            .AnyAsync(
                participant => participant.TournamentId == tournamentId &&
                               participant.UserId == userId,
                cancellationToken);

        if (!isParticipant)
        {
            return Forbid();
        }

        var fixture = await _context.Matches
            .AsNoTracking()
            .Where(match => match.Id == matchId && match.SeasonId == tournament.SeasonId)
            .Select(match => new
            {
                match.SeasonId,
                match.MatchDate,
                match.HomeTeamId,
                match.AwayTeamId
            })
            .SingleOrDefaultAsync(cancellationToken);

        if (fixture == null)
        {
            return NotFound();
        }

        var fixtureDate = DateOnly.FromDateTime(fixture.MatchDate);

        if (fixtureDate < tournament.StartDate || fixtureDate > tournament.EndDate)
        {
            return NotFound();
        }

        var finishedMatches = _context.Matches
            .AsNoTracking()
            .Where(match =>
                match.SeasonId == fixture.SeasonId &&
                match.MatchDate < fixture.MatchDate &&
                match.Status == MatchStatus.Finished &&
                match.HomeTeamScore.HasValue &&
                match.AwayTeamScore.HasValue);

        async Task<string[]> GetTeamFormAsync(int teamId)
        {
            var results = await finishedMatches
                .Where(match => match.HomeTeamId == teamId || match.AwayTeamId == teamId)
                .OrderByDescending(match => match.MatchDate)
                .ThenByDescending(match => match.Id)
                .Take(5)
                .Select(match => new
                {
                    GoalsFor = match.HomeTeamId == teamId
                        ? match.HomeTeamScore!.Value
                        : match.AwayTeamScore!.Value,
                    GoalsAgainst = match.HomeTeamId == teamId
                        ? match.AwayTeamScore!.Value
                        : match.HomeTeamScore!.Value
                })
                .ToListAsync(cancellationToken);

            results.Reverse();

            return results.Select(result =>
                result.GoalsFor > result.GoalsAgainst ? "W" :
                result.GoalsFor < result.GoalsAgainst ? "L" : "D"
            ).ToArray();
        }

        var homeForm = await GetTeamFormAsync(fixture.HomeTeamId);
        var awayForm = await GetTeamFormAsync(fixture.AwayTeamId);

        return Ok(new { homeForm, awayForm });
    }
}
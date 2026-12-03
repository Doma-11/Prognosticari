using FootballPredictionAPI.Data;
using FootballPredictionAPI.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace FootballPredictionAPI.Controllers;

[ApiController]
[Authorize]
[Route("api/tournaments/active")]
public sealed class ActiveTournamentController : ControllerBase
{
    private readonly AppDbContext _db;

    public ActiveTournamentController(AppDbContext db)
    {
        _db = db;
    }

    [HttpGet]
    public async Task<ActionResult<ActiveTournamentResponse>> GetActive(
        CancellationToken cancellationToken)
    {
        var activeTournament = await _db.ActiveTournamentSettings
            .AsNoTracking()
            .Where(setting => setting.Id == ActiveTournamentSetting.DefaultId)
            .Select(setting => new ActiveTournamentResponse(
                setting.TournamentId,
                setting.Tournament == null
                    ? null
                    : setting.Tournament.Name,
                setting.Tournament == null
                    ? null
                    : setting.Tournament.Season.League.Name))
            .SingleAsync(cancellationToken);

        return Ok(activeTournament);
    }

    [HttpGet("options")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<List<TournamentOption>>> GetOptions(
        CancellationToken cancellationToken)
    {
        var tournaments = await _db.Tournaments
            .AsNoTracking()
            .OrderBy(tournament => tournament.Name)
            .ThenBy(tournament => tournament.Id)
            .Select(tournament => new TournamentOption(
                tournament.Id,
                tournament.Name))
            .ToListAsync(cancellationToken);

        return Ok(tournaments);
    }

    [HttpPut]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult<ActiveTournamentResponse>> SetActive(
        [FromBody] SetActiveTournamentRequest request,
        CancellationToken cancellationToken)
    {
        var tournament = await _db.Tournaments
            .AsNoTracking()
            .Where(item => item.Id == request.TournamentId)
            .Select(item => new
            {
                item.Id,
                item.Name,
                CompetitionName = item.Season.League.Name
            })
            .SingleOrDefaultAsync(cancellationToken);

        if (tournament is null)
        {
            return NotFound(new ProblemDetails
            {
                Title = "Tournament not found",
                Status = StatusCodes.Status404NotFound
            });
        }

        var setting = await _db.ActiveTournamentSettings
            .SingleAsync(
                row => row.Id == ActiveTournamentSetting.DefaultId,
                cancellationToken);

        setting.TournamentId = tournament.Id;
        await _db.SaveChangesAsync(cancellationToken);

        return Ok(new ActiveTournamentResponse(
            tournament.Id,
            tournament.Name,
            tournament.CompetitionName));
    }
}

public sealed record SetActiveTournamentRequest(int TournamentId);

public sealed record ActiveTournamentResponse(
    int? TournamentId,
    string? TournamentName,
    string? CompetitionName);

public sealed record TournamentOption(int Id, string Name);
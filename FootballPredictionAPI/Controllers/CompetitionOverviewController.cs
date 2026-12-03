using System.Text.Json;
using FootballPredictionAPI.Data;
using FootballPredictionAPI.Enums;
using FootballPredictionAPI.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace FootballPredictionAPI.Controllers;

[ApiController]
[Authorize]
[Route("api/tournaments/active/competition")]
public sealed class CompetitionOverviewController : ControllerBase
{
    private readonly AppDbContext _db;

    public CompetitionOverviewController(AppDbContext db)
    {
        _db = db;
    }

    [HttpGet]
    public async Task<IActionResult> Get(CancellationToken cancellationToken)
    {
        var activeTournamentId = await _db.ActiveTournamentSettings
            .Where(setting => setting.Id == ActiveTournamentSetting.DefaultId)
            .Select(setting => setting.TournamentId)
            .SingleOrDefaultAsync(cancellationToken);

        if (activeTournamentId is null)
        {
            return NoContent();
        }

        var tournament = await _db.Tournaments
            .AsNoTracking()
            .Where(item => item.Id == activeTournamentId.Value)
            .Select(item => new
            {
                item.Id,
                item.Name,
                item.SeasonId,
                SeasonName = item.Season.Name,
                ProviderSeasonId = item.Season.ExternalApiId,
                ProviderCompetitionId = item.Season.League.ExternalApiId,
                CompetitionName = item.Season.League.Name,
                CompetitionLogo = item.Season.League.LogoUrl
            })
            .SingleOrDefaultAsync(cancellationToken);

        if (tournament is null)
        {
            return NoContent();
        }

        var hasProviderSeason =
            tournament.ProviderSeasonId is > 0 && tournament.ProviderCompetitionId > 0;

        var snapshots = await _db.CompetitionSnapshots
            .AsNoTracking()
            .Where(snapshot => snapshot.SeasonId == tournament.SeasonId)
            .ToListAsync(cancellationToken);

        var standings = snapshots.Find(snapshot => snapshot.Resource == "standings");
        var scorers = snapshots.Find(snapshot => snapshot.Resource == "scorers");

        var finishedMatches = await _db.Matches
            .AsNoTracking()
            .Where(match =>
                hasProviderSeason &&
                match.SeasonId == tournament.SeasonId &&
                match.ExternalApiId > 0 &&
                match.Status == MatchStatus.Finished &&
                match.HomeTeamScore.HasValue &&
                match.AwayTeamScore.HasValue)
            .Select(match => new
            {
                match.HomeTeamScore,
                match.AwayTeamScore,
                HomeId = match.HomeTeamId,
                HomeName = match.HomeTeam.Name,
                HomeLogo = match.HomeTeam.LogoUrl,
                AwayId = match.AwayTeamId,
                AwayName = match.AwayTeam.Name,
                AwayLogo = match.AwayTeam.LogoUrl
            })
            .ToListAsync(cancellationToken);

        var cleanSheets = finishedMatches
            .Where(match => match.AwayTeamScore == 0)
            .Select(match => new
            {
                Id = match.HomeId,
                Name = match.HomeName,
                Crest = match.HomeLogo
            })
            .Concat(finishedMatches
                .Where(match => match.HomeTeamScore == 0)
                .Select(match => new
                {
                    Id = match.AwayId,
                    Name = match.AwayName,
                    Crest = match.AwayLogo
                }))
            .GroupBy(team => team.Id)
            .Select(group => new
            {
                Team = group.First(),
                Value = group.Count()
            })
            .OrderByDescending(entry => entry.Value)
            .ThenBy(entry => entry.Team.Name)
            .Take(5)
            .ToArray();

        return Ok(new
        {
            TournamentId = tournament.Id,
            TournamentName = tournament.Name,
            tournament.CompetitionName,
            tournament.CompetitionLogo,
            tournament.SeasonName,
            HasProviderSeason = hasProviderSeason,
            Standings = ReadSnapshot(standings),
            StandingsUpdatedAt = standings?.UpdatedAtUtc,
            Scorers = ReadSnapshot(scorers),
            ScorersUpdatedAt = scorers?.UpdatedAtUtc,
            CleanSheets = cleanSheets
        });
    }

    private static JsonElement? ReadSnapshot(CompetitionSnapshot? snapshot)
    {
        if (snapshot is null)
        {
            return null;
        }

        using var document = JsonDocument.Parse(snapshot.Payload);
        return document.RootElement.Clone();
    }
}
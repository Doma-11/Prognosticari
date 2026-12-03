using System.Text.Json;
using FootballPredictionAPI.Data;
using FootballPredictionAPI.Models;
using Microsoft.EntityFrameworkCore;

namespace FootballPredictionAPI.BackgroundServices;

public sealed class CompetitionStatsBackgroundService : BackgroundService
{
    private static readonly string[] Resources = ["standings", "scorers"];
    private static readonly TimeSpan RefreshInterval = TimeSpan.FromMinutes(15);

    private readonly IServiceScopeFactory _scopeFactory;
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly ILogger<CompetitionStatsBackgroundService> _logger;

    public CompetitionStatsBackgroundService(
        IServiceScopeFactory scopeFactory,
        IHttpClientFactory httpClientFactory,
        ILogger<CompetitionStatsBackgroundService> logger)
    {
        _scopeFactory = scopeFactory;
        _httpClientFactory = httpClientFactory;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(RefreshInterval);

        try
        {
            do
            {
                try
                {
                    await RefreshActiveSeasonAsync(stoppingToken);
                }
                catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
                {
                    _logger.LogWarning(ex, "Competition stats sync failed.");
                }
            }
            while (await timer.WaitForNextTickAsync(stoppingToken));
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // Normal application shutdown.
        }
    }

    private async Task RefreshActiveSeasonAsync(CancellationToken cancellationToken)
    {
        await using var scope = _scopeFactory.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        var activeTournamentId = await db.ActiveTournamentSettings
            .Where(setting => setting.Id == ActiveTournamentSetting.DefaultId)
            .Select(setting => setting.TournamentId)
            .SingleOrDefaultAsync(cancellationToken);

        if (activeTournamentId is null)
        {
            return;
        }

        var season = await db.Tournaments
            .Where(tournament => tournament.Id == activeTournamentId.Value)
            .Select(tournament => new
            {
                Id = tournament.SeasonId,
                ProviderSeasonId = tournament.Season.ExternalApiId,
                ProviderCompetitionId = tournament.Season.League.ExternalApiId,
                Year = tournament.Season.StartDate.Year
            })
            .SingleOrDefaultAsync(cancellationToken);

        if (season is null ||
            season.ProviderSeasonId is not int providerSeasonId ||
            providerSeasonId <= 0 ||
            season.ProviderCompetitionId <= 0)
        {
            return;
        }

        var recentlyUpdated = await db.CompetitionSnapshots
            .Where(snapshot =>
                snapshot.SeasonId == season.Id &&
                snapshot.UpdatedAtUtc > DateTime.UtcNow - RefreshInterval)
            .Select(snapshot => snapshot.Resource)
            .ToListAsync(cancellationToken);

        using var client = _httpClientFactory.CreateClient("FootballData");

        foreach (var resource in Resources.Except(recentlyUpdated))
        {
            try
            {
                var requestedAt = DateTime.UtcNow;
                var path =
                    $"competitions/{season.ProviderCompetitionId}/{resource}?season={season.Year}";

                using var response = await client.GetAsync(path, cancellationToken);
                response.EnsureSuccessStatusCode();

                await using var stream =
                    await response.Content.ReadAsStreamAsync(cancellationToken);
                using var document =
                    await JsonDocument.ParseAsync(stream, cancellationToken: cancellationToken);

                var root = document.RootElement;

                if (!root.TryGetProperty("season", out var responseSeason) ||
                    !responseSeason.TryGetProperty("id", out var responseSeasonId) ||
                    responseSeasonId.GetInt32() != providerSeasonId ||
                    !root.TryGetProperty(resource, out var payload) ||
                    payload.ValueKind != JsonValueKind.Array)
                {
                    _logger.LogWarning(
                        "Unexpected {Resource} response for provider season {SeasonId}.",
                        resource,
                        providerSeasonId);
                    continue;
                }

                var json = payload.GetRawText();

                await db.Database.ExecuteSqlInterpolatedAsync(
                    $"""
                    INSERT INTO "CompetitionSnapshots"
                        ("SeasonId", "Resource", "Payload", "UpdatedAtUtc")
                    VALUES ({season.Id}, {resource}, {json}, {requestedAt})
                    ON CONFLICT ("SeasonId", "Resource")
                    DO UPDATE SET
                        "Payload" = EXCLUDED."Payload",
                        "UpdatedAtUtc" = EXCLUDED."UpdatedAtUtc"
                    WHERE "CompetitionSnapshots"."UpdatedAtUtc" <= EXCLUDED."UpdatedAtUtc"
                    """,
                    cancellationToken);
            }
            catch (Exception ex) when (!cancellationToken.IsCancellationRequested)
            {
                _logger.LogWarning(
                    ex,
                    "Could not refresh {Resource} for provider season {SeasonId}.",
                    resource,
                    providerSeasonId);
            }
        }
    }
}
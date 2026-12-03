using System.Security.Claims;
using FootballPredictionAPI.Data;
using FootballPredictionAPI.DTOs.Predictions;
using FootballPredictionAPI.Exceptions;
using FootballPredictionAPI.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace FootballPredictionAPI.Controllers
{
    [ApiController]
    [Authorize]
    [Route("api/tournaments/{tournamentId:int}/players")]
    public class TournamentPlayersController : ControllerBase
    {
        private readonly AppDbContext _context;
        private readonly IPredictionService _predictionService;

        public TournamentPlayersController(
            AppDbContext context,
            IPredictionService predictionService)
        {
            _context = context;
            _predictionService = predictionService;
        }

        [HttpGet("{userId:int}/predictions")]
        public async Task<ActionResult<List<PredictionResponseDto>>> GetPredictions(
            int tournamentId,
            int userId,
            CancellationToken cancellationToken)
        {
            if (!int.TryParse(
                User.FindFirstValue(ClaimTypes.NameIdentifier),
                out int viewerId))
            {
                return Unauthorized();
            }

            bool viewerIsParticipant = await _context.TournamentParticipants
                .AnyAsync(
                    participant =>
                        participant.TournamentId == tournamentId &&
                        participant.UserId == viewerId,
                    cancellationToken);

            if (!viewerIsParticipant)
            {
                throw new ForbiddenException(
                    "You must join this tournament to view its players' predictions.");
            }

            var predictions = await _predictionService
                .GetMyPredictionsAsync(tournamentId, userId);

            return Ok(predictions);
        }
    }
}
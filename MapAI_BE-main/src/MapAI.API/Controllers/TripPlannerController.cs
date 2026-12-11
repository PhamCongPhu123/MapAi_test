using MapAI.Application.Services;
using MapAI.Domain.Exceptions;
using MapAI.Domain.Models.Trips;
using MapAI.Domain.Ports;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MapAI.API.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/trip-planner")]
public sealed class TripPlannerController(
    ITripMapRepository osm, ITripSyncRepository sync, ILogger<TripPlannerController> logger)
    : ControllerBase
{
    [HttpPost("generate")]
    [RequestSizeLimit(8192)]
    public async Task<IActionResult> Generate(TripPreferences preferences, [FromServices] TripPlannerService planner, CancellationToken ct)
    {
        if (!TripRules.ValidPreferences(preferences))
            return BadRequest(new { message = "Kiểm tra số ngày, số người, ngân sách và sở thích." });
        try
        {
            return Ok(await planner.GenerateAsync(preferences, ct));
        }
        catch (AiProviderException error)
        {
            logger.LogWarning("Trip generation could not complete with Gemini: {Code}", error.Code);
            return StatusCode(error.StatusCode, new { code = error.Code, message = error.Message });
        }
        catch (InvalidDataException error)
        {
            logger.LogWarning("Trip plan rejected: {Reason}", error.Message);
            return UnprocessableEntity(new { message = "Chưa tạo được lịch trình phù hợp. Thử đổi nhu cầu hoặc ngân sách." });
        }
        catch (Exception error) when (!ct.IsCancellationRequested)
        {
            logger.LogWarning("Trip generation failed: {ErrorType}", error.GetType().Name);
            return StatusCode(503, new { message = "Dịch vụ lập lịch trình đang gián đoạn. Hãy thử lại." });
        }
    }

    [HttpGet("graph")]
    public async Task<IActionResult> Graph(CancellationToken ct)
    {
        try
        {
            return Ok((await osm.GetAsync(ct)).Graph);
        }
        catch (Exception error) when (!ct.IsCancellationRequested)
        {
            logger.LogWarning("Trip map unavailable: {ErrorType}", error.GetType().Name);
            return StatusCode(503, new { message = "Chưa tải được đường đi bộ ngoại tuyến từ OpenStreetMap." });
        }
    }

    [HttpPost("sync")]
    [RequestSizeLimit(4 * 1024 * 1024)]
    public async Task<IActionResult> Sync(TripSyncRequest request, CancellationToken ct)
    {
        var owner = User.FindFirst("id")?.Value;
        if (string.IsNullOrWhiteSpace(owner)) return Unauthorized();
        if (request.Changes is not { Length: <= 40 } changes ||
            changes.Any(change => change is null || change.Id == Guid.Empty || change.MutationId == Guid.Empty ||
                change.Revision < 0 || (change.Deleted ? change.Plan is not null : !TripRules.ValidPlan(change.Plan))) ||
            changes.Select(change => change.Id).Distinct().Count() != changes.Length)
        {
            return BadRequest(new { message = "Không đọc được thay đổi cần đồng bộ." });
        }

        return Ok(await sync.SyncAsync(owner, changes, ct));
    }
}

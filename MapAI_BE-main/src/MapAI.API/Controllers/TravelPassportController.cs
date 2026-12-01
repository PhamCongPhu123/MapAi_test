using MapAI.Application.Services;
using MapAI.Domain.Models.Passport;
using MapAI.Infrastructure.Repositories;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MapAI.API.Controllers;

[ApiController]
[Route("api/v1/travel-passport")]
public sealed class TravelPassportController(PassportCatalogService catalog, PassportRepository passports) : ControllerBase
{
    [HttpGet("destinations")]
    public async Task<ActionResult<IReadOnlyList<PassportDestination>>> Destinations(CancellationToken ct) =>
        Ok(await catalog.GetDestinationsAsync(ct));

    [Authorize]
    [HttpPost("sync")]
    [RequestSizeLimit(32 * 1024)]
    public async Task<ActionResult<PassportSyncResponse>> Sync(PassportSyncRequest request, CancellationToken ct)
    {
        var ownerId = User.FindFirst("id")?.Value;
        if (string.IsNullOrWhiteSpace(ownerId)) return Unauthorized();

        if (request.Stamps is not { Length: <= PassportRules.MaxBatch } submissions ||
            submissions.Any(stamp => string.IsNullOrWhiteSpace(stamp?.LocationId) || stamp.LocationId.Length > 160 ||
                stamp.CheckedInAt < DateTimeOffset.UnixEpoch) ||
            submissions.Select(stamp => stamp!.LocationId).Distinct(StringComparer.Ordinal).Count() != submissions.Length)
            return BadRequest(new { message = "Dữ liệu con dấu cần đồng bộ không hợp lệ." });

        var now = DateTimeOffset.UtcNow;
        var sanitized = submissions.Select(submission =>
            submission!.CheckedInAt <= now ? submission : submission with { CheckedInAt = now }).ToArray();
        var places = sanitized.Length == 0 ? [] : await catalog.GetDestinationsAsync(ct);
        var index = places.ToDictionary(place => place.Id, StringComparer.Ordinal);
        return Ok(await passports.SyncAsync(ownerId, sanitized, index, ct));
    }
}

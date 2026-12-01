using MapAI.Domain.Models.Passport;

namespace MapAI.Domain.Ports;

public interface IPassportRepository
{
    Task<PassportSyncResponse> SyncAsync(string ownerId, IReadOnlyList<PassportStampSubmission> submissions,
        IReadOnlyDictionary<string, PassportDestination> catalog, CancellationToken ct);
}

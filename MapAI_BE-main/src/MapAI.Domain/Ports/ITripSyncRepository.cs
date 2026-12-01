using MapAI.Domain.Models.Trips;

namespace MapAI.Domain.Ports;

public interface ITripSyncRepository
{
    Task<TripSyncResponse> SyncAsync(string owner, IReadOnlyList<TripRevision> changes, CancellationToken cancellationToken);
}

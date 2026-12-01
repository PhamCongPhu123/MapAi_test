using MapAI.Domain.Models.Trips;

namespace MapAI.Domain.Ports;

public interface ITripMapRepository
{
    Task<TripMapData> GetAsync(CancellationToken cancellationToken);
}

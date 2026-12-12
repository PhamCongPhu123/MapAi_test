using System.IO.Compression;
using System.Text.Json;
using MapAI.Domain.Models.Osm;

namespace MapAI.Infrastructure.Repositories;

internal static class BundledOsmPlaces
{
    private sealed record Entry(string Id, string Name, string? Address, double Lat, double Lng, string Category, string SnapshotDate);
    private sealed record Snapshot(Entry[] Places);

    private static readonly Lazy<Snapshot> Data = new(() =>
    {
        using var resource = typeof(BundledOsmPlaces).Assembly.GetManifestResourceStream("MapAI.DaNangNearbyOsm")
            ?? throw new InvalidDataException("The bundled Da Nang place index is missing.");
        using var json = new GZipStream(resource, CompressionMode.Decompress);
        return JsonSerializer.Deserialize<Snapshot>(json, new JsonSerializerOptions(JsonSerializerDefaults.Web))
            ?? throw new InvalidDataException("The bundled Da Nang place index is invalid.");
    });

    public static List<MapPlaceResult> Find(double lat, double lng, string category, int radius) =>
        Data.Value.Places
            .Where(place => place.Category == category && MapDistance.Meters(lat, lng, place.Lat, place.Lng) <= radius)
            .Select(place => new MapPlaceResult
            {
                Id = place.Id,
                Name = place.Name,
                Address = place.Address,
                Lat = place.Lat,
                Lng = place.Lng,
                Category = place.Category,
                Source = "openstreetmap",
                SnapshotDate = place.SnapshotDate
            }).ToList();
}

using System.Globalization;
using System.IO.Compression;
using System.Text.Json;
using MapAI.Domain.Models.Trips;
using MapAI.Domain.Ports;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace MapAI.Infrastructure.Repositories;

public sealed class OsmTripMapRepository(
    IHttpClientFactory clients, IMemoryCache cache, IConfiguration configuration, ILogger<OsmTripMapRepository> logger) : ITripMapRepository
{
    private readonly SemaphoreSlim _loadLock = new(1);
    private const string CacheKey = "trip-planner:danang:v1";
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public async Task<TripMapData> GetAsync(CancellationToken cancellationToken)
    {
        if (cache.TryGetValue<TripMapData>(CacheKey, out var cached) && cached is not null)
            return cached;

        await _loadLock.WaitAsync(cancellationToken);
        try
        {
            if (cache.TryGetValue<TripMapData>(CacheKey, out cached) && cached is not null)
                return cached;

            try
            {
                var map = await LoadLiveMapAsync(cancellationToken);
                cache.Set(CacheKey, map, TimeSpan.FromHours(12));
                return map;
            }
            catch (Exception error) when (!cancellationToken.IsCancellationRequested &&
                error is HttpRequestException or OperationCanceledException or JsonException or InvalidDataException)
            {
                logger.LogWarning("Overpass was unavailable ({ErrorType}); loading the bundled Da Nang walking map.",
                    error.GetType().Name);
                var map = await LoadBundledMapAsync(cancellationToken);
                cache.Set(CacheKey, map, TimeSpan.FromMinutes(15));
                return map;
            }
        }
        finally
        {
            _loadLock.Release();
        }
    }

    private async Task<TripMapData> LoadLiveMapAsync(CancellationToken cancellationToken)
    {
        using var client = clients.CreateClient();
        client.Timeout = TimeSpan.FromSeconds(12);
        client.MaxResponseContentBufferSize = 24 * 1024 * 1024;
        client.DefaultRequestHeaders.UserAgent.ParseAdd("MapAI-TripPlanner/1.0");
        var endpoint = configuration["TripPlanner:OverpassUrl"] ?? "https://overpass-api.de/api/interpreter";
        using var body = new FormUrlEncodedContent(new Dictionary<string, string> { ["data"] = Query() });
        using var response = await client.PostAsync(endpoint, body, cancellationToken);
        response.EnsureSuccessStatusCode();
        await using var stream = await response.Content.ReadAsStreamAsync(cancellationToken);
        var data = await JsonSerializer.DeserializeAsync<OsmExtract>(stream, JsonOptions, cancellationToken);
        if (data?.Elements is null || !string.IsNullOrWhiteSpace(data.Remark))
            throw new InvalidDataException("OpenStreetMap returned an incomplete extract.");

        return BuildMap(data.Elements);
    }

    private static async Task<TripMapData> LoadBundledMapAsync(CancellationToken cancellationToken)
    {
        await using var resource = typeof(OsmTripMapRepository).Assembly.GetManifestResourceStream("MapAI.DaNangTripMap")
            ?? throw new InvalidDataException("The bundled Da Nang walking map was not packaged.");
        await using var uncompressed = new GZipStream(resource, CompressionMode.Decompress);
        return await JsonSerializer.DeserializeAsync<TripMapData>(uncompressed, JsonOptions, cancellationToken)
            ?? throw new InvalidDataException("The bundled Da Nang walking map could not be read.");
    }

    private static string Query()
    {
        var box = FormattableString.Invariant($"({TripRules.South},{TripRules.West},{TripRules.North},{TripRules.East})");
        return $"""
            [out:json][timeout:10];
            way["highway"~"^(footway|pedestrian|path|steps|living_street|residential|service|unclassified|tertiary|secondary|primary|track)$"]["area"!="yes"]{box};
            out geom;
            (
              nwr["name"]["amenity"~"^(restaurant|cafe|food_court|fast_food|marketplace)$"]{box};
              nwr["name"]["tourism"~"^(attraction|viewpoint|museum|gallery|artwork)$"]{box};
              nwr["name"]["leisure"~"^(park|garden)$"]{box};
              nwr["name"]["natural"="beach"]{box};
              nwr["name"]["historic"]{box};
            );
            out center;
            """;
    }

    private static TripMapData BuildMap(OsmElement[] elements)
    {
        var nodeIndices = new Dictionary<long, int>();
        var nodes = new List<double[]>();
        var roads = new List<TripRoad>();
        var places = new Dictionary<string, TripPlace>(StringComparer.Ordinal);
        foreach (var element in elements)
        {
            var tags = element.Tags;
            if (tags is null) continue;
            if (element.Nodes is { Length: >= 2 } ids &&
                element.Geometry is { } geometry && geometry.Length == ids.Length &&
                AllowsWalking(tags))
            {
                var path = new List<int>();
                var name = Limit(tags.GetValueOrDefault("name"), 100);
                void AddRoad()
                {
                    if (path.Count >= 2) roads.Add(new TripRoad(path.ToArray(), name));
                    path.Clear();
                }

                for (var i = 0; i < ids.Length; i++)
                {
                    var position = geometry[i];
                    if (position is null || !TripRules.InBounds(position.Lat, position.Lon))
                    {
                        AddRoad();
                        continue;
                    }
                    if (!nodeIndices.TryGetValue(ids[i], out var index))
                    {
                        index = nodes.Count;
                        nodeIndices.Add(ids[i], index);
                        nodes.Add([position.Lon, position.Lat]);
                    }
                    if (path.Count == 0 || path[^1] != index) path.Add(index);
                }
                AddRoad();
            }

            var kind = Classify(tags);
            var title = Limit(tags.GetValueOrDefault("name:vi") ?? tags.GetValueOrDefault("name"), 150);
            var lat = element.Lat ?? element.Center?.Lat;
            var lng = element.Lon ?? element.Center?.Lon;
            if (kind is null || string.IsNullOrWhiteSpace(title) ||
                lat is null || lng is null || !TripRules.InBounds(lat.Value, lng.Value)) continue;

            var id = $"osm:{element.Type}:{element.Id.ToString(CultureInfo.InvariantCulture)}";
            var address = Limit(string.Join(" ", new[] { tags.GetValueOrDefault("addr:housenumber"),
                tags.GetValueOrDefault("addr:street") }.OfType<string>()), 240);
            places.TryAdd(id, new TripPlace(id, title, kind, "OSM", lat.Value, lng.Value, address));
        }

        if (nodes.Count is < 2 or > 120_000 || roads.Count == 0 || places.Count == 0)
            throw new InvalidDataException("OpenStreetMap did not provide a usable walking graph and catalog.");

        return new TripMapData(ConnectedGraph(nodes, roads), places.Values.ToArray());
    }

    private static TripGraph ConnectedGraph(List<double[]> nodes, List<TripRoad> roads)
    {
        var parent = Enumerable.Range(0, nodes.Count).ToArray();
        var size = Enumerable.Repeat(1, nodes.Count).ToArray();
        int Find(int node)
        {
            while (node != parent[node])
            {
                parent[node] = parent[parent[node]];
                node = parent[node];
            }
            return node;
        }

        foreach (var road in roads)
        {
            for (var i = 1; i < road.Nodes.Length; i++)
            {
                int left = Find(road.Nodes[i - 1]), right = Find(road.Nodes[i]);
                if (left == right) continue;
                if (size[left] < size[right]) (left, right) = (right, left);
                parent[right] = left;
                size[left] += size[right];
            }
        }

        var largest = Enumerable.Range(0, nodes.Count).MaxBy(i => size[i]);
        var mapping = new int[nodes.Count];
        var connected = new List<double[]>();
        for (var i = 0; i < nodes.Count; i++)
        {
            if (Find(i) == largest)
            {
                mapping[i] = connected.Count;
                connected.Add(nodes[i]);
            }
            else mapping[i] = -1;
        }

        var connectedRoads = roads.Where(road => mapping[road.Nodes[0]] >= 0)
            .Select(road => new TripRoad(road.Nodes.Select(i => mapping[i]).ToArray(), road.Name)).ToArray();
        return new TripGraph("danang-walking", DateTimeOffset.UtcNow, connected.ToArray(), connectedRoads);
    }

    private static bool AllowsWalking(Dictionary<string, string> tags)
    {
        if (!tags.ContainsKey("highway") || tags.GetValueOrDefault("motorroad") == "yes" ||
            tags.GetValueOrDefault("oneway:foot") is "yes" or "1" or "-1") return false;

        var foot = tags.GetValueOrDefault("foot");
        return foot switch
        {
            "no" or "private" or "use_sidepath" => false,
            "yes" or "designated" or "permissive" => true,
            _ => tags.GetValueOrDefault("access") is not ("no" or "private" or "customers" or "destination")
        };
    }

    private static string? Classify(Dictionary<string, string> tags)
    {
        if (tags.GetValueOrDefault("amenity") is "restaurant" or "cafe" or "food_court" or "fast_food" or "marketplace")
            return "food";
        if (tags.GetValueOrDefault("natural") == "beach" || tags.GetValueOrDefault("leisure") is "park" or "garden")
            return "nature";
        if (tags.ContainsKey("historic") || tags.GetValueOrDefault("tourism") is "museum" or "gallery")
            return "culture";
        return tags.GetValueOrDefault("tourism") is "attraction" or "viewpoint" or "artwork" ? "photos" : null;
    }

    private static string? Limit(string? value, int maximum)
    {
        var text = value?.Trim();
        return string.IsNullOrEmpty(text) ? null : text[..Math.Min(text.Length, maximum)];
    }

    private sealed record OsmExtract(OsmElement[]? Elements, string? Remark);
    private sealed record OsmElement(string Type, long Id, double? Lat, double? Lon, OsmPoint? Center,
        long[]? Nodes, OsmPoint?[]? Geometry, Dictionary<string, string>? Tags);
    private sealed record OsmPoint(double Lat, double Lon);
}

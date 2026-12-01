namespace MapAI.Domain.Models.Trips;

public sealed record TripPreferences(int Days, int Travelers, int BudgetVnd, string[]? Interests, string? Note, string? Language = null);

public sealed record TripPlace(string Id, string Name, string Kind, string Source, double Lat, double Lng, string? Address);
public sealed record TripStop(int Slot, TripPlace Place, int Minutes, int CostVnd, string Reason, int? WalkMeters);
public sealed record TripDay(TripStop[] Stops);
public sealed record TripPlan(string Title, int Travelers, int BudgetVnd, TripDay[] Days);

public sealed record TripRoad(int[] Nodes, string? Name);
public sealed record TripGraph(string Id, DateTimeOffset DownloadedAt, double[][] Nodes, TripRoad[] Roads);
public sealed record TripMapData(TripGraph Graph, IReadOnlyList<TripPlace> Places);
public sealed record GeneratedTrip(TripPlan Plan, TripGraph Graph);

public sealed record TripRevision(Guid Id, int Revision, Guid MutationId, bool Deleted, TripPlan? Plan);
public sealed record TripSyncRequest(TripRevision[]? Changes);
public sealed record TripSyncResponse(string OwnerId, IReadOnlyList<TripRevision> Trips);

public static class TripRules
{
    public const int MaxDays = 4;
    public const int MaxTravelers = 20;
    public const int MaxBudget = 1_000_000_000;
    public const double South = 15.966;
    public const double West = 108.150;
    public const double North = 16.142;
    public const double East = 108.307;

    public static bool InBounds(double lat, double lng) =>
        lat >= South && lat <= North && lng >= West && lng <= East;

    public static bool ValidKind(string? kind) =>
        kind is "food" or "nature" or "culture" or "photos" or "relax";

    public static bool ValidPreferences(TripPreferences request) =>
        request.Days is >= 1 and <= MaxDays &&
        request.Travelers is >= 1 and <= MaxTravelers &&
        request.BudgetVnd is >= 0 and <= MaxBudget &&
        (request.Note?.Length ?? 0) <= 240 &&
        request.Interests is { Length: >= 1 and <= 5 } && request.Interests.All(ValidKind);

    public static bool ValidPlan(TripPlan? plan)
    {
        if (plan is null ||
            !ValidText(plan.Title, 120) ||
            plan.Travelers is < 1 or > MaxTravelers ||
            plan.BudgetVnd is < 0 or > MaxBudget ||
            plan.Days is not { Length: >= 1 and <= MaxDays }) return false;

        var places = new HashSet<string>(StringComparer.Ordinal);
        long total = 0;
        foreach (var day in plan.Days)
        {
            if (day?.Stops is not { Length: 4 }) return false;
            for (var slot = 0; slot < day.Stops.Length; slot++)
            {
                var stop = day.Stops[slot];
                if (stop?.Place is null || stop.Slot != slot ||
                    stop.Minutes is < 15 or > 120 || stop.CostVnd is < 0 or > MaxBudget ||
                    !ValidText(stop.Reason, 240) ||
                    !ValidText(stop.Place.Id, 160) || !places.Add(stop.Place.Id) ||
                    !ValidText(stop.Place.Name, 150) || (stop.Place.Address?.Length ?? 0) > 240 ||
                    !ValidKind(stop.Place.Kind) || stop.Place.Source is not ("MapAI" or "OSM") ||
                    !InBounds(stop.Place.Lat, stop.Place.Lng) ||
                    (slot == 0 ? stop.WalkMeters is not null : stop.WalkMeters is null or < 0 or > 200_000))
                {
                    return false;
                }
                total += stop.CostVnd;
            }
        }
        return total * plan.Travelers <= plan.BudgetVnd;
    }

    private static bool ValidText(string? text, int limit) =>
        !string.IsNullOrWhiteSpace(text) && text.Length <= limit;
}

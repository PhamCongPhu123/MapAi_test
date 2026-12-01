namespace MapAI.Domain.Models.Passport;

public sealed record PassportDestination(string Id, string Name, string Theme, double Lat, double Lng, string? Address);

public sealed record PassportStamp(string LocationId, string Name, string Theme, DateTimeOffset CheckedInAt);
public sealed record PassportBadge(string Id, DateTimeOffset EarnedAt);

public sealed record PassportStampSubmission(string? LocationId, DateTimeOffset CheckedInAt);
public sealed record PassportSyncRequest(PassportStampSubmission?[]? Stamps);
public sealed record PassportSyncResponse(string OwnerId, PassportStamp[] Stamps, PassportBadge[] Badges,
    string[] UnavailableLocations);

public static class PassportRules
{
    public const string Food = "food";
    public const string Sea = "sea";
    public const string Culture = "culture";
    public const int MaxBatch = 50;

    private static readonly (string Theme, int Goal)[] BadgeGoals = [(Food, 5), (Sea, 3), (Culture, 3)];

    public static PassportBadge[] EarnedBadges(IEnumerable<PassportStamp> stamps)
    {
        var ordered = stamps.OrderBy(stamp => stamp.CheckedInAt).ToLookup(stamp => stamp.Theme);
        var earned = new List<PassportBadge>();
        foreach (var (theme, goal) in BadgeGoals)
        {
            var milestone = ordered[theme].Skip(goal - 1).FirstOrDefault();
            if (milestone is not null) earned.Add(new PassportBadge(theme, milestone.CheckedInAt));
        }
        return earned.ToArray();
    }
}

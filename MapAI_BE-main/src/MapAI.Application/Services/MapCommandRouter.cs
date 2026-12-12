using System.Globalization;
using System.Text.RegularExpressions;
using MapAI.Domain.Models.Ai;
using MapAI.Domain.Models.Osm;

namespace MapAI.Application.Services;

// Unambiguous common commands work without a model call. More complex language
// still uses the Gemini router; neither path generates executable browser code.
public static class MapCommandRouter
{
    private static readonly IReadOnlyDictionary<string, string> Commands = new Dictionary<string, string>
    {
        ["zoom in"] = "ZoomIn", ["zoom out"] = "ZoomOut", ["my location"] = "Locate", ["where am i"] = "Locate", ["reset north"] = "ResetNorth", ["clear search results"] = "ClearResults", ["clear route"] = "ClearRoute", ["directions there"] = "DirectionSelected", ["navigate there"] = "DirectionSelected",
        ["phong to"] = "ZoomIn", ["phong to ban do"] = "ZoomIn", ["thu nho"] = "ZoomOut", ["thu nho ban do"] = "ZoomOut",
        ["ve vi tri cua toi"] = "Locate", ["vi tri cua toi"] = "Locate", ["toi dang o dau"] = "Locate",
        ["quay ve huong bac"] = "ResetNorth", ["dat lai huong bac"] = "ResetNorth",
        ["xoa ket qua tim kiem"] = "ClearResults", ["xoa tuyen duong"] = "ClearRoute",
        ["chi duong den do"] = "DirectionSelected", ["chi duong toi do"] = "DirectionSelected"
    };

    private static readonly HashSet<string> ImplicitNearbyPhrases = ["do xang", "rut tien", "chua benh", "kham benh", "di an"];

    private static int DefaultNearbyRadius(string category) => category is "restaurant" or "cafe" ? 2000 : 5000;

    public static RouterResponse? TryParse(string input)
    {
        var normalized = MapPlaceCategories.Normalize(input).Trim(' ', '.', '!', '?');
        if (Commands.TryGetValue(normalized, out var action)) return new() { Category = "action_map", ActionType = action };
        var english = Regex.Match(normalized, @"^(?:(?<direction>get directions to|directions to|navigate to|take me to)|find|show|search for)?\s*(?:the )?(?:(?<nearest>nearest|closest)\s+)?(?<category>.+?)(?:\s+(?<near>near me|nearby|around me))?(?:\s+within\s+(?<radius>\d+(?:[.]\d+)?)\s*(?<unit>km|m))?$", RegexOptions.CultureInvariant, TimeSpan.FromMilliseconds(100));
        if (english.Success && (english.Groups["nearest"].Success || english.Groups["near"].Success)) {
            var phrase = english.Groups["category"].Value;
            phrase = phrase switch { "gas stations" => "gas station", "bus stops" => "bus stop", "pharmacies" => "pharmacy", "hospitals" => "hospital", "universities" => "university", "restaurants" => "restaurant", "cafes" => "cafe", "schools" => "school", "atms" => "atm", _ => phrase };
            if (MapPlaceCategories.Find(phrase) is { } category) {
                var englishRadius = english.Groups["radius"].Success ? double.Parse(english.Groups["radius"].Value, CultureInfo.InvariantCulture) * (english.Groups["unit"].Value == "km" ? 1000 : 1) : DefaultNearbyRadius(category.Id);
                return new() { Category = "action_map", ActionType = english.Groups["direction"].Success ? "NearestDirection" : english.Groups["nearest"].Success ? "Nearest" : "Nearby", SearchQuery = category.Id, RadiusMeters = (int)Math.Min(int.MaxValue, englishRadius), TravelMode = "driving" };
            }
        }
        var aliases = MapPlaceCategories.All.SelectMany(category => category.Aliases.Append(category.Id).Append(MapPlaceCategories.Normalize(category.Name)))
            .Distinct().OrderByDescending(s => s.Length).Select(Regex.Escape);
        var pattern = @"^(?:(?:toi muon|hay|vui long|ban oi)\s+)*(?<verb>tim giup toi|tim cho toi|tim|cho toi|co|chi duong den|chi duong toi|dan duong den|dan duong toi)?\s*(?:(?:cac|nhung|mot vai)\s+)?(?<category>"
            + string.Join("|", aliases) + @")(?:\s+(?:nao\s+)?(?:o\s+)?(?<near>gan nhat|gan day nhat|gan day|quanh day|gan toi|quanh toi|gan vi tri cua toi|gan vi tri hien tai)(?:\s+(?:voi toi|o day|nao))?)?(?:\s+(?:trong ban kinh|ban kinh|trong pham vi)\s+(?<radius>\d+(?:[.,]\d+)?)\s*(?<unit>km|m))?(?:\s+(?<mode>di bo|bang xe dap|di xe dap|bang o to|di o to|bang xe may))?$";
        var match = Regex.Match(normalized, pattern, RegexOptions.CultureInvariant, TimeSpan.FromMilliseconds(100));
        if (!match.Success || (!match.Groups["near"].Success && !ImplicitNearbyPhrases.Contains(match.Groups["category"].Value))) return null;
        var verb = match.Groups["verb"].Value;
        var direction = verb.StartsWith("chi duong") || verb.StartsWith("dan duong");
        var categoryId = MapPlaceCategories.Find(match.Groups["category"].Value)!.Id;
        var radius = DefaultNearbyRadius(categoryId);
        if (match.Groups["radius"].Success)
        {
            if (!double.TryParse(match.Groups["radius"].Value.Replace(',', '.'), CultureInfo.InvariantCulture, out var requested)) return null;
            requested *= match.Groups["unit"].Value == "km" ? 1000 : 1;
            radius = requested > int.MaxValue ? int.MaxValue : (int)requested;
        }
        return new()
        {
            Category = "action_map", ActionType = direction ? "NearestDirection" : match.Groups["near"].Value.Contains("nhat") ? "Nearest" : "Nearby",
            SearchQuery = categoryId, RadiusMeters = radius,
            TravelMode = match.Groups["mode"].Value.Contains("bo") ? "foot" : match.Groups["mode"].Value.Contains("xe dap") ? "bicycle" : "driving"
        };
    }
}

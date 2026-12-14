using System.Text.Json.Serialization;
using System.ComponentModel.DataAnnotations;

namespace MapAI.Domain.Models.Ai
{
    public class RouterResponse
    {
        [JsonPropertyName("category")]
        public string Category { get; set; } = string.Empty;

        [JsonPropertyName("action_type")]
        public string? ActionType { get; set; }

        [JsonPropertyName("target_location")]
        public string? TargetLocation { get; set; }

        [JsonPropertyName("search_query")]
        public string? SearchQuery { get; set; }

        [JsonPropertyName("radius_meters")]
        public int? RadiusMeters { get; set; }
        [JsonPropertyName("result_index")]
        public int? ResultIndex { get; set; }
        [JsonPropertyName("travel_mode")]
        public string? TravelMode { get; set; }
        [JsonPropertyName("reference_location")]
        public string? ReferenceLocation { get; set; }
        [JsonPropertyName("steps")]
        public AiSearchStep[]? Steps { get; set; }
    }

    public sealed record AiSearchStep(
        [property: JsonPropertyName("category")] string Category,
        [property: JsonPropertyName("query")] string? Query,
        [property: JsonPropertyName("radius_meters")] int? RadiusMeters,
        [property: JsonPropertyName("around_previous")] bool AroundPrevious);

    public sealed record AiComparisonPlace(
        [property: Range(1, 10)] int Index,
        [property: Required, StringLength(255)] string Name,
        [property: StringLength(240)] string? Address,
        [property: Range(0, 20000)] int? DistanceMeters,
        [property: Range(0.0, 5.0)] double? Rating);

    public class PlaceDetailResponse
    {
        [JsonPropertyName("message")]
        public string Message { get; set; } = string.Empty;

        [JsonPropertyName("suggestions")]
        public List<string> Suggestions { get; set; } = new();
    }

    public class LocationPickerResponse
    {
        [JsonPropertyName("selected_index")]
        public int SelectedIndex { get; set; }

        [JsonPropertyName("reason")]
        public string Reason { get; set; } = string.Empty;
    }

    public class AiFinalResponse
    {
        public string Message { get; set; } = string.Empty;
        public string Language { get; set; } = "vi-VN";
        public List<string> Suggestions { get; set; } = new();
        public AiAction? Action { get; set; }
        public AiLocation? Location { get; set; }
        public List<MapAI.Domain.Models.Places.UnifiedPlace>? Places { get; set; }
        public List<string>? Warnings { get; set; }
    }

    public class AiAction
    {
        public string Type { get; set; } = string.Empty;
        public object? Value { get; set; }
        public object? Destination { get; set; }
    }

    public class AiLocation
    {
        public string Name { get; set; } = string.Empty;
        public double Lat { get; set; }
        public double Lng { get; set; }
        public string Address { get; set; } = string.Empty;
    }

    public class AiRequest
    {
        public bool HasSearchContext { get; set; }
        public bool SequenceSearch { get; set; }
        [MaxLength(10)]
        public AiComparisonPlace[]? ComparisonPlaces { get; set; }
        [Required, StringLength(2000)]
        public string UserInput { get; set; } = string.Empty;
        [RegularExpression("^(vi-VN|en-US)$")]
        public string Language { get; set; } = "vi-VN";
        public List<ChatMessage> ChatHistory { get; set; } = new();
        public AiLocation? SelectedLocation { get; set; }
    }
}

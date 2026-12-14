using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using MapAI.Application.Services;
using MapAI.Domain.Entities;
using MapAI.Domain.Exceptions;
using MapAI.Domain.Models.Ai;
using MapAI.Domain.Models.Trips;
using MapAI.Domain.Ports;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Moq;
using Xunit;

namespace MapAI.Tests;

public sealed class TripPlannerTests
{
    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task RevisionCanMoveLunchAndAddAStopButRejectsOverlappingTimes(bool overlap)
    {
        var places = Enumerable.Range(0, 5).Select(index => new TripPlace(
            $"osm:{index}", $"Điểm {index}", "culture", "OSM", 16.061, 108.220 + index * .0006, null)).ToArray();
        var graph = new TripGraph("danang-walking", DateTimeOffset.UtcNow,
            places.Select(place => new[] { place.Lng, place.Lat }).ToArray(), [new([0, 1, 2, 3, 4], "Đường demo")]);
        var original = new TripPlan("Một ngày tại Đà Nẵng", 2, 600_000,
            [new(places.Take(4).Select((place, index) => new TripStop(index, place, 30, 10000, "Điểm đã lưu.", index == 0 ? null : 64)).ToArray())]);
        var osm = new Mock<ITripMapRepository>();
        osm.Setup(repo => repo.GetAsync(It.IsAny<CancellationToken>())).ReturnsAsync(new TripMapData(graph, places));
        var locations = new Mock<ILocationRepository>();
        locations.Setup(repo => repo.GetAllAsync()).ReturnsAsync(Array.Empty<LocationEntity>());
        var ai = new Mock<IAiRepository>();
        int[] starts = [480, 750, overlap ? 760 : 840, 960, 1080];
        var output = JsonSerializer.Serialize(new
        {
            title = original.Title,
            days = new[] { new { stops = places.Select((place, index) => new
            {
                placeId = place.Id, minutes = 30, costVnd = 10000, reason = "Ghé điểm này.", startMinute = starts[index]
            }) } }
        });
        ai.Setup(repo => repo.CallGeminiAsync(It.IsAny<string>(), It.IsAny<object>(), It.IsAny<string>(),
            It.IsAny<List<ChatMessage>>(), It.IsAny<double>(), It.IsAny<CancellationToken>(), It.IsAny<GeminiImage>()))
            .ReturnsAsync(output);
        var planner = new TripPlannerService(osm.Object, locations.Object, ai.Object);
        var edit = planner.ReviseAsync(original, "Dời bữa trưa đến 12:30 và thêm một điểm.", "vi", CancellationToken.None);
        if (overlap)
        {
            await Assert.ThrowsAsync<InvalidDataException>(() => edit);
            return;
        }
        var revision = await edit;
        Assert.True(TripRules.ValidPlan(revision.Plan));
        Assert.Equal(5, revision.Plan.Days[0].Stops.Length);
        Assert.Equal(750, revision.Plan.Days[0].Stops[1].StartMinute);
        Assert.Equal(places[0], revision.Plan.Days[0].Stops[0].Place);
        Assert.Equal(4, original.Days[0].Stops.Length);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task OverpassOutageUsesBundledGraphAndPreservesGeminiErrors(bool geminiTimesOut)
    {
        using var factory = new MapAiFactory();
        var ai = new Mock<IAiRepository>(MockBehavior.Strict);
        ai.Setup(repo => repo.CallGeminiAsync(It.IsAny<string>(), It.IsAny<object>(), It.IsAny<string>(),
                It.IsAny<List<ChatMessage>>(), It.IsAny<double>(), It.IsAny<CancellationToken>(), It.IsAny<GeminiImage>()))
            .ReturnsAsync((string _, object _, string payload, List<ChatMessage>? _, double _, CancellationToken _, GeminiImage? _) =>
            {
                if (geminiTimesOut) throw new AiProviderException(504, "AI_TIMEOUT", "Gemini timed out.");
                using var document = JsonDocument.Parse(payload);
                var stops = document.RootElement.GetProperty("places").EnumerateArray().Take(16).Select(place => new
                {
                    placeId = place.GetProperty("id").GetString(), minutes = 30, costVnd = 0, reason = "A stop in Da Nang."
                });
                return JsonSerializer.Serialize(new { title = "Explore Da Nang", days = stops.Chunk(4).Select(day => new { stops = day }) });
            });
        using var app = factory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            services.AddHttpClient(string.Empty).ConfigurePrimaryHttpMessageHandler(() => new UnavailableOverpass());
            services.RemoveAll<IAiRepository>();
            services.AddSingleton(ai.Object);
        }));
        using var client = app.CreateClient();
        var login = await client.PostAsJsonAsync("/api/v1/auth/login", new { email = factory.Account.Email, password = "old-password" });
        login.EnsureSuccessStatusCode();
        var token = (await login.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("accessToken").GetString();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        var preferences = new TripPreferences(4, 2, 500_000, ["food", "culture"], null);
        using var response = await client.PostAsJsonAsync("/api/v1/trip-planner/generate", preferences);

        if (geminiTimesOut)
        {
            Assert.Equal(HttpStatusCode.GatewayTimeout, response.StatusCode);
            var error = await response.Content.ReadFromJsonAsync<JsonElement>();
            Assert.Equal("AI_TIMEOUT", error.GetProperty("code").GetString());
            return;
        }

        response.EnsureSuccessStatusCode();
        var trip = await response.Content.ReadFromJsonAsync<GeneratedTrip>();
        Assert.NotNull(trip);
        Assert.True(TripRules.ValidPlan(trip.Plan));
        Assert.Equal(4, trip.Plan.Days.Length);
        Assert.NotEmpty(trip.Graph.Roads);
    }

    private sealed class UnavailableOverpass : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
            => Task.FromResult(new HttpResponseMessage(HttpStatusCode.ServiceUnavailable));
    }
}

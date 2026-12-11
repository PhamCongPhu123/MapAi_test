using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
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

using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using MapAI.Infrastructure.Interfaces;
using MapAI.Domain.Models.Ai;
using System.Text;
using System.Text.Json;

namespace MapAI.Infrastructure.Repositories
{
    public class GeminiRepository : IAiRepository
    {
        private readonly HttpClient _httpClient;
        private readonly string? _apiKey;
        private readonly ILogger<GeminiRepository> _logger;
        private readonly string _modelId;
        private readonly string _visionModelId;

        public GeminiRepository(HttpClient httpClient, IConfiguration config, ILogger<GeminiRepository> logger)
        {
            _httpClient = httpClient;
            _httpClient.Timeout = TimeSpan.FromSeconds(120);
            _apiKey = config["GeminiConfig:ApiKey"]?.Trim();
            _modelId = config["GeminiConfig:Model"]?.Trim() ?? "gemini-2.5-flash"; 
            _visionModelId = config["GeminiConfig:VisionModel"]?.Trim() is { Length: > 0 } visionModel
                ? visionModel : _modelId;
            _logger = logger;
        }

        public async Task<string> CallGeminiAsync(
            string systemPrompt, 
            object responseSchema, 
            string userMessage, 
            List<ChatMessage>? chatHistory = null, 
            double temperature = 0.3,
            CancellationToken cancellationToken = default,
            GeminiImage? image = null)
        {
            if (string.IsNullOrWhiteSpace(_apiKey)) throw new InvalidOperationException("Gemini API key is missing.");
            var contents = new List<object>();

            // Thêm lịch sử nếu có
            if (chatHistory != null)
            {
                foreach (var msg in chatHistory)
                {
                    contents.Add(new
                    {
                        role = msg.Role == "ai" ? "model" : "user",
                        parts = new[] { new { text = msg.Text } }
                    });
                }
            }

            var parts = new List<object> { new { text = userMessage } };
            if (image is not null)
            {
                parts.Add(new { inline_data = new { mime_type = image.MimeType, data = image.Base64 } });
            }
            contents.Add(new
            {
                role = "user",
                parts
            });

            var payload = new
            {
                contents = contents,
                system_instruction = new
                {
                    parts = new[] { new { text = systemPrompt } }
                },
                generationConfig = new
                {
                    temperature = temperature,
                    response_mime_type = "application/json",
                    response_schema = responseSchema
                }
            };

            var model = image is null ? _modelId : _visionModelId;
            var requestUri = new Uri($"https://generativelanguage.googleapis.com/v1beta/models/{Uri.EscapeDataString(model)}:generateContent");
            
            return await CallGeminiApiWithRetryAsync(payload, requestUri, cancellationToken);
        }

        private async Task<string> CallGeminiApiWithRetryAsync(object payload, Uri requestUri, CancellationToken cancellationToken)
        {
            var jsonOptions = new JsonSerializerOptions 
            { 
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
                DefaultIgnoreCondition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull
            };
            var jsonBody = JsonSerializer.Serialize(payload, jsonOptions);
            int maxRetries = 2;
            int delayMs = 2000;

            for (int i = 0; i <= maxRetries; i++)
            {
                try
                {
                    if (i > 0)
                    {
                        await Task.Delay(delayMs, cancellationToken);
                        delayMs *= 2;
                    }
                    using var request = new HttpRequestMessage(HttpMethod.Post, requestUri);
                    request.Headers.Add("x-goog-api-key", _apiKey);
                    request.Content = new StringContent(jsonBody, Encoding.UTF8, "application/json");
                    using var response = await _httpClient.SendAsync(request, cancellationToken);

                    if (response.IsSuccessStatusCode)
                    {
                        var responseString = await response.Content.ReadAsStringAsync(cancellationToken);
                        return ExtractTextFromResponse(responseString);
                    }

                    _logger.LogError("Gemini API error. HTTP status: {Status}", (int)response.StatusCode);

                    if ((int)response.StatusCode == 429 || (int)response.StatusCode >= 500) continue;

                    throw new HttpRequestException("Gemini API returned an error.", null, response.StatusCode);
                }
                catch (Exception ex) when (!cancellationToken.IsCancellationRequested &&
                    (ex is HttpRequestException { StatusCode: null } or TaskCanceledException))
                {
                    _logger.LogError(ex, "Error calling Gemini API");
                    if (i == maxRetries) throw;
                }
            }
            throw new Exception("Failed to get response from Gemini API after retries.");
        }

        private string ExtractTextFromResponse(string jsonResponse)
        {
            using var doc = JsonDocument.Parse(jsonResponse);
            if (doc.RootElement.TryGetProperty("candidates", out var candidates) && candidates.GetArrayLength() > 0 &&
                candidates[0].TryGetProperty("content", out var content) && content.TryGetProperty("parts", out var parts))
            {
                var text = new StringBuilder();
                foreach (var part in parts.EnumerateArray())
                {
                    if (part.TryGetProperty("thought", out var thought) && thought.ValueKind == JsonValueKind.True) continue;
                    if (part.TryGetProperty("text", out var value) && value.ValueKind == JsonValueKind.String)
                        text.Append(value.GetString());
                }
                if (text.Length > 0) return text.ToString();
            }
            throw new InvalidDataException("Gemini did not return a text response.");
        }
    }
}

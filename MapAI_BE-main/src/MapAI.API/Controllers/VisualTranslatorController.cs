using MapAI.Application.Services;
using MapAI.Domain.Models.Ai;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace MapAI.API.Controllers;

[ApiController]
[Route("api/v1/visual-translator")]
public sealed class VisualTranslatorController(
    VisualTranslationService translator, ILogger<VisualTranslatorController> logger) : ControllerBase
{
    public const string RateLimitPolicy = "visual-translator";

    [HttpPost("scan")]
    [EnableRateLimiting(RateLimitPolicy)]
    [RequestSizeLimit(4 * 1024 * 1024 + 4096)]
    public async Task<IActionResult> Scan(VisualScanRequest request, CancellationToken cancellationToken)
    {
        if (!VisualTranslationService.TryReadImage(request, out var image))
            return BadRequest(new { message = "Hãy chọn chế độ quét và gửi ảnh JPEG hợp lệ, tối đa 3 MB." });

        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeout.CancelAfter(TimeSpan.FromSeconds(65));
        try
        {
            var result = await translator.TranslateAsync(request.Mode!, image, timeout.Token);
            if (result.Entries.Length == 0)
                return UnprocessableEntity(new { message = "Không đọc được chữ trong ảnh. Hãy chụp lại gần hơn hoặc chọn ảnh sáng, rõ chữ." });
            return Ok(result);
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested && timeout.IsCancellationRequested)
        {
            return StatusCode(504, new { message = "Dịch ảnh mất quá nhiều thời gian. Hãy thử lại." });
        }
        catch (Exception error) when (!cancellationToken.IsCancellationRequested)
        {
            logger.LogWarning("Visual translation failed: {ErrorType}", error.GetType().Name);
            return StatusCode(503, new { message = "Dịch vụ dịch ảnh đang gián đoạn. Hãy thử lại sau." });
        }
    }
}

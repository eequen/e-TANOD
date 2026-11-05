using System;
using System.Net.Http;
using System.Net.Http.Json;
using System.Threading;
using System.Threading.Tasks;
using BackendApi.Models;
using Microsoft.Extensions.Configuration;

namespace BackendApi.Services;

/// <summary>Raised when the ai-service cannot produce a situation brief.</summary>
public sealed class AiBriefException : Exception
{
    public bool ServiceUnavailable { get; }

    public AiBriefException(string message, bool serviceUnavailable, Exception? innerException = null)
        : base(message, innerException)
    {
        ServiceUnavailable = serviceUnavailable;
    }
}

/// <summary>
/// Posts the situation context gathered by the API to the FastAPI ai-service
/// (POST /brief), which answers with either an AI-written brief or a data draft.
/// </summary>
public sealed class AiBriefService
{
    public const string DefaultBaseUrl = "http://localhost:8000";

    private readonly IHttpClientFactory _httpClientFactory;
    private readonly IConfiguration _configuration;

    public AiBriefService(IHttpClientFactory httpClientFactory, IConfiguration configuration)
    {
        _httpClientFactory = httpClientFactory;
        _configuration = configuration;
    }

    public string BaseUrl
    {
        get
        {
            var configured = _configuration["AiService:BaseUrl"];
            return string.IsNullOrWhiteSpace(configured) ? DefaultBaseUrl : configured.Trim().TrimEnd('/');
        }
    }

    public async Task<SituationReportDto> GenerateAsync(SituationContext context, CancellationToken cancellationToken = default)
    {
        var client = _httpClientFactory.CreateClient("ai-brief");

        HttpResponseMessage response;
        try
        {
            response = await client.PostAsJsonAsync($"{BaseUrl}/brief", context, cancellationToken);
        }
        catch (HttpRequestException exception)
        {
            // Keep internal addresses (localhost/ports) out of the message the
            // dashboard shows; the configured URL lives in AiService:BaseUrl.
            throw new AiBriefException(
                "The AI service is not reachable. Start it first (./dev-ai.ps1), then try again.",
                serviceUnavailable: true, exception);
        }
        catch (TaskCanceledException exception) when (!cancellationToken.IsCancellationRequested)
        {
            throw new AiBriefException(
                "The AI service did not respond in time. Try again in a moment.",
                serviceUnavailable: true, exception);
        }

        using (response)
        {
            if (!response.IsSuccessStatusCode)
            {
                var detail = await response.Content.ReadAsStringAsync(cancellationToken);
                throw new AiBriefException(
                    $"AI service returned HTTP {(int)response.StatusCode}. {Truncate(detail)}",
                    serviceUnavailable: false);
            }

            SituationReportDto? brief;
            try
            {
                brief = await response.Content.ReadFromJsonAsync<SituationReportDto>(cancellationToken: cancellationToken);
            }
            catch (System.Text.Json.JsonException exception)
            {
                throw new AiBriefException("AI service returned an unreadable response.", serviceUnavailable: false, exception);
            }

            if (brief is null || string.IsNullOrWhiteSpace(brief.Brief))
                throw new AiBriefException("AI service returned an empty brief.", serviceUnavailable: false);

            return brief;
        }
    }

    private static string Truncate(string value)
    {
        value = value.Trim();
        return value.Length <= 160 ? value : value[..157] + "...";
    }
}

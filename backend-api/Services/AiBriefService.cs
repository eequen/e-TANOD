using System;
using System.Net.Http;
using System.Net.Http.Json;
using System.Threading;
using System.Threading.Tasks;
using BackendApi.Models;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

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
    private readonly ILogger<AiBriefService> _logger;

    public AiBriefService(
        IHttpClientFactory httpClientFactory,
        IConfiguration configuration,
        ILogger<AiBriefService> logger)
    {
        _httpClientFactory = httpClientFactory;
        _configuration = configuration;
        _logger = logger;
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
            _logger.LogError(exception, "The AI service request failed.");
            throw new AiBriefException(
                "The AI brief could not be generated. Please try again later.",
                serviceUnavailable: true, exception);
        }
        catch (TaskCanceledException exception) when (!cancellationToken.IsCancellationRequested)
        {
            _logger.LogError(exception, "The AI service request timed out.");
            throw new AiBriefException(
                "The AI brief could not be generated. Please try again later.",
                serviceUnavailable: true, exception);
        }

        using (response)
        {
            if (!response.IsSuccessStatusCode)
            {
                _logger.LogWarning("The AI service returned status code {StatusCode}.", (int)response.StatusCode);
                throw new AiBriefException(
                    "The AI brief could not be generated. Please try again later.",
                    serviceUnavailable: false);
            }

            SituationReportDto? brief;
            try
            {
                brief = await response.Content.ReadFromJsonAsync<SituationReportDto>(cancellationToken: cancellationToken);
            }
            catch (System.Text.Json.JsonException exception)
            {
                _logger.LogError(exception, "The AI service returned an unreadable response.");
                throw new AiBriefException("The AI brief could not be generated. Please try again later.", serviceUnavailable: false, exception);
            }

            if (brief is null || string.IsNullOrWhiteSpace(brief.Brief))
            {
                _logger.LogWarning("The AI service returned an empty brief.");
                throw new AiBriefException("The AI brief could not be generated. Please try again later.", serviceUnavailable: false);
            }

            return brief;
        }
    }
}

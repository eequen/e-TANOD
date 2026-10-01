using System;
using System.Security.Cryptography;
using System.Text;

namespace BackendApi.Services;

public sealed class AdminTokenService
{
    private readonly byte[] _key;

    public AdminTokenService(string? secret)
    {
        _key = string.IsNullOrWhiteSpace(secret) ? RandomNumberGenerator.GetBytes(32) : Encoding.UTF8.GetBytes(secret);
    }

    public string Issue(int accountId, DateTimeOffset expiresAt)
    {
        var payload = $"{accountId}.{expiresAt.ToUnixTimeSeconds()}";
        return $"{payload}.{Sign(payload)}";
    }

    public int? Validate(string? token, DateTimeOffset? now = null)
    {
        var parts = token?.Split('.');
        if (parts is not { Length: 3 } || !int.TryParse(parts[0], out var accountId) || !long.TryParse(parts[1], out var expiry))
            return null;

        byte[] given;
        byte[] expected;
        try
        {
            given = Convert.FromBase64String(Pad(parts[2]));
            expected = Convert.FromBase64String(Pad(Sign($"{parts[0]}.{parts[1]}")));
        }
        catch (FormatException)
        {
            return null;
        }

        if (!CryptographicOperations.FixedTimeEquals(given, expected)) return null;
        return (now ?? DateTimeOffset.UtcNow).ToUnixTimeSeconds() > expiry ? null : accountId;
    }

    private string Sign(string payload)
    {
        using var hmac = new HMACSHA256(_key);
        return Convert.ToBase64String(hmac.ComputeHash(Encoding.UTF8.GetBytes(payload)))
            .TrimEnd('=').Replace('+', '-').Replace('/', '_');
    }

    private static string Pad(string value)
    {
        value = value.Replace('-', '+').Replace('_', '/');
        return value.PadRight(value.Length + (4 - value.Length % 4) % 4, '=');
    }
}

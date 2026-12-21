using Microsoft.AspNetCore.DataProtection;
using Microsoft.Extensions.DependencyInjection;

namespace HeatBalance.ServiceDefaults;

public static class DataProtectionExtensions
{
    public static IServiceCollection AddHeatBalanceDataProtection(
        this IServiceCollection services,
        string applicationName = "HeatBalance")
    {
        var configuredPath = Environment.GetEnvironmentVariable("DATA_PROTECTION_KEYS_PATH");
        var keysPath = !string.IsNullOrWhiteSpace(configuredPath)
            ? configuredPath
            : Path.Combine(AppContext.BaseDirectory, "App_Data", "dataprotection-keys");

        try
        {
            Directory.CreateDirectory(keysPath);
            services.AddDataProtection()
                .SetApplicationName(applicationName)
                .PersistKeysToFileSystem(new DirectoryInfo(keysPath));
        }
        catch
        {
            // Fallback to default DataProtection if directory is not writable in a constrained test environment
            services.AddDataProtection().SetApplicationName(applicationName);
        }

        return services;
    }
}

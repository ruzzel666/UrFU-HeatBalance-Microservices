using HeatBalance.Contracts;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using OpenIddict.Abstractions;
using static OpenIddict.Abstractions.OpenIddictConstants;

namespace HeatBalance.Auth;

public static class OpenIddictSeed
{
    public static async Task InitializeAsync(IServiceProvider services, IConfiguration config, ILogger logger)
    {
        await using var scope = services.CreateAsyncScope();
        var provider = scope.ServiceProvider;

        var db = provider.GetRequiredService<AuthDbContext>();
        await db.Database.EnsureCreatedAsync();

        try
        {
            if (db.Database.IsNpgsql() || db.Database.ProviderName?.Contains("Npgsql", StringComparison.OrdinalIgnoreCase) == true)
            {
                await db.Database.ExecuteSqlRawAsync(@"ALTER TABLE ""AspNetUsers"" ADD COLUMN IF NOT EXISTS ""PreferredTwoFactorMethod"" text;");
                await db.Database.ExecuteSqlRawAsync(@"
                    CREATE TABLE IF NOT EXISTS ""UserDeviceSessions"" (
                        ""Id"" SERIAL PRIMARY KEY,
                        ""UserId"" text NOT NULL,
                        ""DeviceId"" text NOT NULL,
                        ""DeviceName"" text NOT NULL,
                        ""IpAddress"" text NULL,
                        ""CreatedAt"" timestamp with time zone NOT NULL,
                        ""LastActiveAt"" timestamp with time zone NOT NULL
                    );
                    CREATE INDEX IF NOT EXISTS ""IX_UserDeviceSessions_UserId_DeviceId"" ON ""UserDeviceSessions"" (""UserId"", ""DeviceId"");
                ");
            }
            else if (db.Database.IsSqlite() || db.Database.ProviderName?.Contains("Sqlite", StringComparison.OrdinalIgnoreCase) == true)
            {
                try
                {
                    await db.Database.ExecuteSqlRawAsync(@"ALTER TABLE AspNetUsers ADD COLUMN PreferredTwoFactorMethod TEXT;");
                }
                catch
                {
                    // Column already exists
                }

                await db.Database.ExecuteSqlRawAsync(@"
                    CREATE TABLE IF NOT EXISTS UserDeviceSessions (
                        Id INTEGER PRIMARY KEY AUTOINCREMENT,
                        UserId TEXT NOT NULL,
                        DeviceId TEXT NOT NULL,
                        DeviceName TEXT NOT NULL,
                        IpAddress TEXT NULL,
                        CreatedAt TEXT NOT NULL,
                        LastActiveAt TEXT NOT NULL
                    );
                    CREATE INDEX IF NOT EXISTS IX_UserDeviceSessions_UserId_DeviceId ON UserDeviceSessions (UserId, DeviceId);
                ");
            }
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Could not ensure PreferredTwoFactorMethod column or UserDeviceSessions table.");
        }

        var roleManager = provider.GetRequiredService<RoleManager<IdentityRole>>();
        if (!await roleManager.RoleExistsAsync(AuthConstants.AdminRole))
            await roleManager.CreateAsync(new IdentityRole(AuthConstants.AdminRole));

        var userManager = provider.GetRequiredService<UserManager<ApplicationUser>>();
        var adminEmail = config["Seed:AdminEmail"] ?? "admin@example.com";
        var adminPassword = config["Seed:AdminPassword"] ?? "Admin123$";

        var adminUser = await userManager.FindByEmailAsync(adminEmail);
        if (adminUser is null)
        {
            adminUser = new ApplicationUser
            {
                UserName = adminEmail,
                Email = adminEmail,
                EmailConfirmed = true,
                DisplayName = "Administrator"
            };
            await userManager.CreateAsync(adminUser, adminPassword);
        }

        if (!await userManager.IsInRoleAsync(adminUser, AuthConstants.AdminRole))
            await userManager.AddToRoleAsync(adminUser, AuthConstants.AdminRole);

        var manager = provider.GetRequiredService<IOpenIddictApplicationManager>();
        var scopeManager = provider.GetRequiredService<IOpenIddictScopeManager>();

        foreach (var apiScope in AuthConstants.ApiScopes)
        {
            if (await scopeManager.FindByNameAsync(apiScope) is null)
            {
                await scopeManager.CreateAsync(new OpenIddictScopeDescriptor
                {
                    Name = apiScope,
                    DisplayName = apiScope,
                    Resources = { AuthConstants.ApiAudience }
                });
            }
        }

        await EnsureClientAsync(manager, new OpenIddictApplicationDescriptor
        {
            ClientId = AuthConstants.WebClientId,
            ClientType = ClientTypes.Public,
            ConsentType = ConsentTypes.Implicit,
            DisplayName = "HeatBalance Web BFF",
            RedirectUris =
            {
                new Uri("http://localhost:5262/signin-oidc"),
                new Uri("http://127.0.0.1:5262/signin-oidc")
            },
            PostLogoutRedirectUris =
            {
                new Uri("http://localhost:5262/signout-callback-oidc"),
                new Uri("http://127.0.0.1:5262/signout-callback-oidc")
            },
            Permissions =
            {
                Permissions.Endpoints.Authorization,
                Permissions.Endpoints.Token,
                Permissions.GrantTypes.AuthorizationCode,
                Permissions.GrantTypes.Password,
                Permissions.GrantTypes.RefreshToken,
                Permissions.ResponseTypes.Code,
                Permissions.Scopes.Email,
                Permissions.Scopes.Profile,
                Permissions.Scopes.Roles
            }
        }, AuthConstants.WebScopes);

        await EnsureClientAsync(manager, new OpenIddictApplicationDescriptor
        {
            ClientId = AuthConstants.RunServiceClientId,
            ClientSecret = AuthConstants.RunServiceClientSecret,
            ClientType = ClientTypes.Confidential,
            DisplayName = "HeatBalance Run Service",
            Permissions =
            {
                Permissions.Endpoints.Token,
                Permissions.GrantTypes.ClientCredentials
            }
        }, AuthConstants.RunServiceScopes);

        logger.LogInformation("OpenIddict seed completed.");
    }

    private static async Task EnsureClientAsync(
        IOpenIddictApplicationManager manager,
        OpenIddictApplicationDescriptor descriptor,
        IEnumerable<string> scopes)
    {
        foreach (var scope in scopes)
        {
            var permission = Permissions.Prefixes.Scope + scope;
            if (!descriptor.Permissions.Contains(permission))
            {
                descriptor.Permissions.Add(permission);
            }
        }

        var client = await manager.FindByClientIdAsync(descriptor.ClientId!);
        if (client is null)
        {
            await manager.CreateAsync(descriptor);
        }
        else
        {
            await manager.UpdateAsync(client, descriptor);
        }
    }
}

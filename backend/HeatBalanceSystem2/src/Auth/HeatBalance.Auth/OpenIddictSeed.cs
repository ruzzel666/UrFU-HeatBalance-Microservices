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
        try
        {
            await db.Database.MigrateAsync();
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Auth database migration skipped or already applied.");
        }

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
                        ""LastActiveAt"" timestamp with time zone NOT NULL,
                        ""LoginCount"" integer NOT NULL DEFAULT 1,
                        ""IsPrimary"" boolean NOT NULL DEFAULT false
                    );
                    ALTER TABLE ""UserDeviceSessions"" ADD COLUMN IF NOT EXISTS ""LoginCount"" integer NOT NULL DEFAULT 1;
                    ALTER TABLE ""UserDeviceSessions"" ADD COLUMN IF NOT EXISTS ""IsPrimary"" boolean NOT NULL DEFAULT false;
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
                        LastActiveAt TEXT NOT NULL,
                        LoginCount INTEGER NOT NULL DEFAULT 1,
                        IsPrimary INTEGER NOT NULL DEFAULT 0
                    );
                    CREATE INDEX IF NOT EXISTS IX_UserDeviceSessions_UserId_DeviceId ON UserDeviceSessions (UserId, DeviceId);
                ");

                try
                {
                    await db.Database.ExecuteSqlRawAsync(@"ALTER TABLE UserDeviceSessions ADD COLUMN LoginCount INTEGER NOT NULL DEFAULT 1;");
                }
                catch
                {
                    // Column already exists
                }

                try
                {
                    await db.Database.ExecuteSqlRawAsync(@"ALTER TABLE UserDeviceSessions ADD COLUMN IsPrimary INTEGER NOT NULL DEFAULT 0;");
                }
                catch
                {
                    // Column already exists
                }
            }

            // Инициализация основного устройства для существующих сессий
            var existingSessions = await db.UserDeviceSessions.ToListAsync();
            if (existingSessions.Count > 0)
            {
                foreach (var group in existingSessions.GroupBy(s => s.UserId))
                {
                    var primary = group.OrderByDescending(s => s.LoginCount).ThenByDescending(s => s.LastActiveAt).FirstOrDefault();
                    if (primary != null)
                    {
                        foreach (var s in group)
                        {
                            s.IsPrimary = (s.Id == primary.Id);
                        }
                    }
                }
                await db.SaveChangesAsync();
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
        var adminPassword = config["Seed:AdminPassword"];

        var adminUser = await userManager.FindByEmailAsync(adminEmail);
        if (adminUser is null)
        {
            if (string.IsNullOrWhiteSpace(adminPassword))
            {
                logger.LogWarning("Seed:AdminPassword is not configured. Administrator account '{Email}' will not be seeded automatically without an explicit password.", adminEmail);
            }
            else
            {
                adminUser = new ApplicationUser
                {
                    UserName = adminEmail,
                    Email = adminEmail,
                    EmailConfirmed = true,
                    DisplayName = "Administrator"
                };
                var createResult = await userManager.CreateAsync(adminUser, adminPassword);
                if (createResult.Succeeded)
                {
                    logger.LogInformation("Administrator account '{Email}' successfully created.", adminEmail);
                }
                else
                {
                    logger.LogError("Failed to create seed administrator: {Errors}", string.Join(", ", createResult.Errors.Select(e => e.Description)));
                }
            }
        }

        if (adminUser is not null && !await userManager.IsInRoleAsync(adminUser, AuthConstants.AdminRole))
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
            ClientSecret = config["Clients:RunService:Secret"] ?? AuthConstants.RunServiceClientSecret,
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

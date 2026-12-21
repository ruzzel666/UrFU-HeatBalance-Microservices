using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using HeatBalance.ServiceDefaults;
using HeatBalance.Auth;
using HeatBalance.Contracts;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using OpenIddict.Abstractions;
using static OpenIddict.Abstractions.OpenIddictConstants;

var builder = WebApplication.CreateBuilder(args);
builder.AddHeatBalanceSerilog("Auth");
builder.Services.AddHeatBalanceDataProtection("HeatBalance.Auth");

var dbProvider = builder.Configuration["Database:Provider"] ?? "Sqlite";
var isPostgres = dbProvider.Equals("Postgres", StringComparison.OrdinalIgnoreCase) || 
                 dbProvider.Equals("Npgsql", StringComparison.OrdinalIgnoreCase);

var connectionString = isPostgres 
    ? (builder.Configuration.GetConnectionString("Postgres") ?? "Host=localhost;Port=5432;Database=heat_balance_auth;Username=postgres;Password=postgres")
    : (builder.Configuration.GetConnectionString("Sqlite") ?? "Data Source=App_Data/auth.db");

if (!isPostgres)
{
    Directory.CreateDirectory(Path.Combine(builder.Environment.ContentRootPath, "App_Data"));
}

builder.Services.AddDbContext<AuthDbContext>(options =>
{
    if (isPostgres)
    {
        options.UseNpgsql(connectionString);
    }
    else
    {
        options.UseSqlite(connectionString);
    }
    options.UseOpenIddict();
});

builder.Services
    .AddDefaultIdentity<ApplicationUser>(options =>
    {
        options.SignIn.RequireConfirmedAccount = false;
        options.User.RequireUniqueEmail = true;
    })
    .AddRoles<IdentityRole>()
    .AddEntityFrameworkStores<AuthDbContext>();

builder.Services.AddOpenIddict()
    .AddCore(options => options.UseEntityFrameworkCore().UseDbContext<AuthDbContext>())
    .AddServer(options =>
    {
        options.SetAuthorizationEndpointUris("/connect/authorize")
               .SetTokenEndpointUris("/connect/token")
               .SetUserInfoEndpointUris("/connect/userinfo")
               .AllowAuthorizationCodeFlow()
               .AllowClientCredentialsFlow()
               .AllowPasswordFlow()
               .AllowRefreshTokenFlow()
               .RegisterScopes(Scopes.OpenId, Scopes.Email, Scopes.Profile, Scopes.Roles)
               .RegisterScopes(AuthConstants.ApiScopes);

        var certPath = builder.Configuration["Auth:Certificate:Path"];
        var certPassword = builder.Configuration["Auth:Certificate:Password"];

        if (!string.IsNullOrEmpty(certPath) && File.Exists(certPath))
        {
            var cert = X509CertificateLoader.LoadPkcs12FromFile(certPath, certPassword, X509KeyStorageFlags.MachineKeySet | X509KeyStorageFlags.EphemeralKeySet);
            options.AddSigningCertificate(cert);
            options.AddEncryptionCertificate(cert);
        }
        else if (builder.Environment.IsDevelopment())
        {
            options.AddDevelopmentEncryptionCertificate()
                   .AddDevelopmentSigningCertificate();
        }
        else
        {
            var persistentCertPath = Path.Combine(builder.Environment.ContentRootPath, "App_Data", "auth-token-cert.pfx");
            var cert = GetOrCreatePersistentCertificate(persistentCertPath);
            options.AddSigningCertificate(cert);
            options.AddEncryptionCertificate(cert);
        }

        options.DisableAccessTokenEncryption();

        options.UseAspNetCore()
               .EnableAuthorizationEndpointPassthrough()
               .EnableTokenEndpointPassthrough()
               .EnableUserInfoEndpointPassthrough()
               .DisableTransportSecurityRequirement();
    })
    .AddValidation(options =>
    {
        options.UseLocalServer();
        options.UseAspNetCore();
    });

builder.Services.AddHttpClient();
builder.Services.AddMemoryCache();
builder.Services.AddScoped<HeatBalance.Auth.Services.IEmailSender, HeatBalance.Auth.Services.SmtpEmailSender>();
builder.Services.AddControllersWithViews();
builder.Services.AddRazorPages();

var app = builder.Build();

app.UseStaticFiles();
app.UseRouting();
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
app.MapRazorPages();
app.MapGet("/health", async (AuthDbContext db) =>
{
    var canConnect = await db.Database.CanConnectAsync();
    return canConnect
        ? Results.Ok(new { status = "Healthy", service = "auth", database = "Connected" })
        : Results.Problem(statusCode: 503, title: "Database connection failed", detail: "Cannot connect to auth database");
});

await OpenIddictSeed.InitializeAsync(app.Services, app.Configuration, app.Logger);

app.Run();

static X509Certificate2 GetOrCreatePersistentCertificate(string path)
{
    var dir = Path.GetDirectoryName(path);
    if (!string.IsNullOrEmpty(dir) && !Directory.Exists(dir))
    {
        Directory.CreateDirectory(dir);
    }

    if (File.Exists(path))
    {
        return X509CertificateLoader.LoadPkcs12FromFile(path, "heatbalance-auth-secret", X509KeyStorageFlags.MachineKeySet | X509KeyStorageFlags.EphemeralKeySet);
    }

    using var rsa = RSA.Create(2048);
    var request = new CertificateRequest(
        "CN=HeatBalance Auth Token Signing",
        rsa,
        HashAlgorithmName.SHA256,
        RSASignaturePadding.Pkcs1);

    request.CertificateExtensions.Add(
        new X509KeyUsageExtension(
            X509KeyUsageFlags.DigitalSignature | X509KeyUsageFlags.KeyEncipherment,
            critical: true));

    var certificate = request.CreateSelfSigned(
        DateTimeOffset.UtcNow.AddDays(-1),
        DateTimeOffset.UtcNow.AddYears(5));

    var pfxBytes = certificate.Export(X509ContentType.Pfx, "heatbalance-auth-secret");
    File.WriteAllBytes(path, pfxBytes);

    return X509CertificateLoader.LoadPkcs12(pfxBytes, "heatbalance-auth-secret", X509KeyStorageFlags.MachineKeySet | X509KeyStorageFlags.EphemeralKeySet);
}

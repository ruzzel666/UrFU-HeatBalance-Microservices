using FluentAssertions;
using HeatBalance.Contracts;
using HeatBalance.RunService.Controllers;
using HeatBalance.ServiceDefaults;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Xunit;

namespace HeatBalance.Services.Tests;

public class ResilienceAndAudienceTests
{
    [Fact]
    public void AddHeatBalanceJwtAuth_ConfiguresStrictAudienceValidation()
    {
        var services = new ServiceCollection();
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Auth:Authority"] = "http://127.0.0.1:5001"
            })
            .Build();

        services.AddHeatBalanceJwtAuth(config);
        var provider = services.BuildServiceProvider();

        var jwtOptions = provider.GetRequiredService<IOptionsMonitor<JwtBearerOptions>>()
            .Get(JwtBearerDefaults.AuthenticationScheme);

        jwtOptions.TokenValidationParameters.ValidateAudience.Should().BeTrue();
        jwtOptions.TokenValidationParameters.ValidAudience.Should().Be(AuthConstants.ApiAudience);
        jwtOptions.TokenValidationParameters.ValidAudiences.Should().Contain(AuthConstants.ApiAudience);
    }

    [Fact]
    public void AddHeatBalanceJwtAuth_ConfiguresRunsDeletePolicy()
    {
        var services = new ServiceCollection();
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Auth:Authority"] = "http://127.0.0.1:5001"
            })
            .Build();

        services.AddHeatBalanceJwtAuth(config);
        var provider = services.BuildServiceProvider();

        var authOptions = provider.GetRequiredService<IOptions<AuthorizationOptions>>().Value;
        var runsDeletePolicy = authOptions.GetPolicy(AuthPolicies.RunsDelete);
        runsDeletePolicy.Should().NotBeNull();
    }

    [Fact]
    public void RunsController_DeleteEndpoints_RequireRunsDeletePolicy()
    {
        var deleteMethod = typeof(RunsController).GetMethod(nameof(RunsController.Delete));
        var authAttr = deleteMethod!.GetCustomAttributes(typeof(AuthorizeAttribute), false)
            .Cast<AuthorizeAttribute>()
            .FirstOrDefault();

        authAttr.Should().NotBeNull();
        authAttr!.Policy.Should().Be(AuthPolicies.RunsDelete);

        var deleteByOwnerMethod = typeof(RunsController).GetMethod(nameof(RunsController.DeleteByOwner));
        var authAttrOwner = deleteByOwnerMethod!.GetCustomAttributes(typeof(AuthorizeAttribute), false)
            .Cast<AuthorizeAttribute>()
            .FirstOrDefault();

        authAttrOwner.Should().NotBeNull();
        authAttrOwner!.Policy.Should().Be(AuthPolicies.RunsDelete);
    }

    [Fact]
    public void AddHeatBalanceResilience_RegistersResiliencePipeline()
    {
        var services = new ServiceCollection();

        services.AddHttpClient("TestResilientClient")
            .AddHeatBalanceResilience();

        var provider = services.BuildServiceProvider();
        var factory = provider.GetRequiredService<IHttpClientFactory>();

        var client = factory.CreateClient("TestResilientClient");
        client.Should().NotBeNull();
    }
}

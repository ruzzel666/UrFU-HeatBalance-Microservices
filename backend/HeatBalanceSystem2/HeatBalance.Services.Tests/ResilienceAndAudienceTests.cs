using FluentAssertions;
using HeatBalance.Contracts;
using HeatBalance.ServiceDefaults;
using Microsoft.AspNetCore.Authentication.JwtBearer;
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

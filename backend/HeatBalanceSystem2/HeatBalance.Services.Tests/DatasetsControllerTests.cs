using System.Security.Claims;
using FluentAssertions;
using HeatBalance.Contracts;
using HeatBalance.Contracts.Events;
using HeatBalance.DatasetService.Controllers;
using HeatBalance.DatasetService.Data;
using MassTransit;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Distributed;
using Microsoft.Extensions.Logging;
using Moq;
using Xunit;

namespace HeatBalance.Services.Tests;

public class DatasetsControllerTests
{
    private readonly DatasetDbContext _db;
    private readonly Mock<IDistributedCache> _cacheMock;
    private readonly Mock<IPublishEndpoint> _publishMock;
    private readonly Mock<ILogger<DatasetsController>> _loggerMock;
    private readonly DatasetsController _controller;

    public DatasetsControllerTests()
    {
        var options = new DbContextOptionsBuilder<DatasetDbContext>()
            .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
            .Options;
        _db = new DatasetDbContext(options);

        _cacheMock = new Mock<IDistributedCache>();
        _publishMock = new Mock<IPublishEndpoint>();
        _loggerMock = new Mock<ILogger<DatasetsController>>();

        _controller = new DatasetsController(_db, _cacheMock.Object, _publishMock.Object, _loggerMock.Object);
        SetUser("user-123", isAdmin: false);
    }

    private void SetUser(string userId, bool isAdmin = false)
    {
        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, userId),
            new("sub", userId)
        };
        if (isAdmin)
        {
            claims.Add(new Claim(ClaimTypes.Role, AuthConstants.AdminRole));
        }

        var identity = new ClaimsIdentity(claims, "TestAuth");
        _controller.ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext { User = new ClaimsPrincipal(identity) }
        };
    }

    [Fact]
    public async Task Create_ValidRequest_PersistsAndReturnsDto()
    {
        var request = new CreateDatasetRequest
        {
            Name = "Тестовый набор Chamber",
            CalculationType = CalculationType.ChamberKiln,
            Comment = "Тест юнит",
            InputJson = "{\"test\": 123}"
        };

        var actionResult = await _controller.Create(request, CancellationToken.None);

        var createdAt = actionResult.Result.Should().BeOfType<CreatedAtActionResult>().Subject;
        var dto = createdAt.Value.Should().BeOfType<DatasetDto>().Subject;
        dto.Name.Should().Be("Тестовый набор Chamber");
        dto.OwnerId.Should().Be("user-123");

        var inDb = await _db.InputDataSets.FirstOrDefaultAsync(x => x.Id == dto.Id);
        inDb.Should().NotBeNull();
        inDb!.Name.Should().Be("Тестовый набор Chamber");
    }

    [Fact]
    public async Task GetMine_FiltersByUser_WhenNotAdmin()
    {
        _db.InputDataSets.AddRange(
            new InputDataSetEntity { Id = Guid.NewGuid(), Name = "Mine", OwnerId = "user-123", InputJson = "{}" },
            new InputDataSetEntity { Id = Guid.NewGuid(), Name = "Other", OwnerId = "other-user", InputJson = "{}" }
        );
        await _db.SaveChangesAsync();

        var result = await _controller.GetMine(all: false, CancellationToken.None);

        result.Value.Should().NotBeNull();
        result.Value!.Should().HaveCount(1);
        result.Value![0].Name.Should().Be("Mine");
    }

    [Fact]
    public async Task GetById_NonOwner_ReturnsForbid()
    {
        var otherId = Guid.NewGuid();
        _db.InputDataSets.Add(new InputDataSetEntity
        {
            Id = otherId,
            Name = "Secret Dataset",
            OwnerId = "other-owner",
            InputJson = "{}"
        });
        await _db.SaveChangesAsync();

        var result = await _controller.GetById(otherId, CancellationToken.None);

        result.Result.Should().BeOfType<ForbidResult>();
    }

    [Fact]
    public async Task Delete_Owner_RemovesDatasetAndPublishesEvent()
    {
        var id = Guid.NewGuid();
        _db.InputDataSets.Add(new InputDataSetEntity
        {
            Id = id,
            Name = "To Delete",
            OwnerId = "user-123",
            InputJson = "{}"
        });
        await _db.SaveChangesAsync();

        var result = await _controller.Delete(id, CancellationToken.None);

        result.Should().BeOfType<NoContentResult>();
        var inDb = await _db.InputDataSets.FirstOrDefaultAsync(x => x.Id == id);
        inDb.Should().BeNull();

        _publishMock.Verify(x => x.Publish(
            It.Is<DatasetDeletedEvent>(e => e.DatasetId == id),
            It.IsAny<CancellationToken>()), Times.Once);
    }
}

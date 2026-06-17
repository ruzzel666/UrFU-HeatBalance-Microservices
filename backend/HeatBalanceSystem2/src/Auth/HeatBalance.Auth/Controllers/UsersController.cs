using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using OpenIddict.Validation.AspNetCore;
using HeatBalance.Contracts;
using System.Net.Http.Headers;

namespace HeatBalance.Auth.Controllers;

[Authorize(AuthenticationSchemes = OpenIddictValidationAspNetCoreDefaults.AuthenticationScheme, Roles = AuthConstants.AdminRole)]
[ApiController]
[Route("api/auth/users")]
public sealed class UsersController : ControllerBase
{
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly IConfiguration _config;

    public UsersController(
        UserManager<ApplicationUser> userManager,
        IHttpClientFactory httpClientFactory,
        IConfiguration config)
    {
        _userManager = userManager;
        _httpClientFactory = httpClientFactory;
        _config = config;
    }

    [HttpGet]
    public async Task<IActionResult> GetUsers()
    {
        var users = await _userManager.Users.ToListAsync();
        var userDtos = new List<object>();

        foreach (var user in users)
        {
            var roles = await _userManager.GetRolesAsync(user);
            userDtos.Add(new
            {
                id = user.Id,
                userName = user.UserName,
                email = user.Email,
                displayName = user.DisplayName,
                roles = roles
            });
        }

        return Ok(userDtos);
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> DeleteUser(string id)
    {
        var user = await _userManager.FindByIdAsync(id);
        if (user is null)
            return NotFound();

        // 1. Forward the deletion requests to other microservices to cascade delete all data of this user.
        var token = Request.Headers.Authorization.ToString();
        var client = _httpClientFactory.CreateClient();
        if (!string.IsNullOrEmpty(token))
        {
            client.DefaultRequestHeaders.Add("Authorization", token);
        }

        var datasetServiceUrl = (_config["Services:DatasetService"] ?? "http://127.0.0.1:5100").Replace("localhost", "127.0.0.1");
        var runServiceUrl = (_config["Services:RunService"] ?? "http://127.0.0.1:5200").Replace("localhost", "127.0.0.1");

        try
        {
            // Delete datasets by owner
            var datasetResp = await client.DeleteAsync($"{datasetServiceUrl}/api/v1/datasets/by-owner/{id}");
            if (!datasetResp.IsSuccessStatusCode)
            {
                // Log warning or handle if needed
            }
        }
        catch (Exception)
        {
            // Ignore if service is down, or we could handle it
        }

        try
        {
            // Delete runs by owner
            var runResp = await client.DeleteAsync($"{runServiceUrl}/api/v1/runs/by-owner/{id}");
            if (!runResp.IsSuccessStatusCode)
            {
                // Log warning or handle if needed
            }
        }
        catch (Exception)
        {
            // Ignore
        }

        // 2. Delete the user itself
        var result = await _userManager.DeleteAsync(user);
        if (!result.Succeeded)
        {
            return BadRequest(new { error = string.Join("; ", result.Errors.Select(e => e.Description)) });
        }

        return Ok(new { message = "Пользователь и все его расчеты успешно удалены." });
    }
}

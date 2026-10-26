namespace HeatBalance.Auth.Services;

public interface IEmailSender
{
    Task SendEmailConfirmationCodeAsync(string toEmail, string userName, string code, CancellationToken cancellationToken = default);
    Task SendTwoFactorCodeAsync(string toEmail, string userName, string code, CancellationToken cancellationToken = default);
}


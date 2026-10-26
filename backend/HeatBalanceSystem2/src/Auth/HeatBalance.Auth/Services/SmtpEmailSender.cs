using System.Net;
using System.Text;
using MailKit.Net.Smtp;
using MailKit.Security;
using MimeKit;

namespace HeatBalance.Auth.Services;

public sealed class SmtpEmailSender : IEmailSender
{
    private readonly IConfiguration _config;
    private readonly ILogger<SmtpEmailSender> _logger;

    public SmtpEmailSender(IConfiguration config, ILogger<SmtpEmailSender> logger)
    {
        _config = config;
        _logger = logger;
    }

    public async Task SendEmailConfirmationCodeAsync(string toEmail, string userName, string code, CancellationToken cancellationToken = default)
    {
        var subject = $"[UrFU HeatBalance] Код подтверждения учётной записи: {code}";
        var htmlBody = GenerateHtmlTemplate(userName, code);
        await SendInternalEmailAsync(toEmail, userName, subject, htmlBody, cancellationToken);
    }

    public async Task SendTwoFactorCodeAsync(string toEmail, string userName, string code, CancellationToken cancellationToken = default)
    {
        var subject = $"[UrFU HeatBalance] Код двухфакторной аутентификации: {code}";
        var htmlBody = GenerateTwoFactorHtmlTemplate(userName, code);
        await SendInternalEmailAsync(toEmail, userName, subject, htmlBody, cancellationToken);
    }

    private async Task SendInternalEmailAsync(string toEmail, string userName, string subject, string htmlBody, CancellationToken cancellationToken)
    {
        var smtpHost = _config["Email:SmtpHost"] ?? "127.0.0.1";
        var smtpPortStr = _config["Email:SmtpPort"] ?? "1025";
        var smtpPort = int.TryParse(smtpPortStr, out var p) ? p : 1025;
        var senderEmail = _config["Email:SenderEmail"] ?? "noreply@heatbalance.urfu.ru";
        var senderName = _config["Email:SenderName"] ?? "UrFU HeatBalance";
        var smtpUser = _config["Email:Username"];
        var smtpPass = _config["Email:Password"];
        var enableSsl = bool.TryParse(_config["Email:EnableSsl"], out var ssl) ? ssl : (smtpPort == 465 || smtpPort == 587);

        var message = new MimeMessage();
        message.From.Add(new MailboxAddress(senderName, senderEmail));
        message.To.Add(new MailboxAddress(string.IsNullOrWhiteSpace(userName) ? toEmail : userName, toEmail));
        message.Subject = subject;

        var bodyBuilder = new BodyBuilder
        {
            HtmlBody = htmlBody
        };
        message.Body = bodyBuilder.ToMessageBody();

        SecureSocketOptions secureOption;
        if (!enableSsl)
        {
            secureOption = SecureSocketOptions.None;
        }
        else if (smtpPort == 465)
        {
            secureOption = SecureSocketOptions.SslOnConnect;
        }
        else if (smtpPort == 587)
        {
            secureOption = SecureSocketOptions.StartTls;
        }
        else
        {
            secureOption = SecureSocketOptions.Auto;
        }

        using var client = new SmtpClient();
        client.Timeout = 15000;

        try
        {
            await client.ConnectAsync(smtpHost, smtpPort, secureOption, cancellationToken);

            if (!string.IsNullOrWhiteSpace(smtpUser) && !string.IsNullOrWhiteSpace(smtpPass))
            {
                await client.AuthenticateAsync(smtpUser, smtpPass, cancellationToken);
            }

            await client.SendAsync(message, cancellationToken);
            await client.DisconnectAsync(true, cancellationToken);

            _logger.LogInformation("Email message successfully dispatched via SMTP {Host}:{Port} to recipient {Email}", smtpHost, smtpPort, toEmail);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to send email via SMTP {Host}:{Port} to {Email}", smtpHost, smtpPort, toEmail);
            throw new InvalidOperationException($"Не удалось отправить письмо на адрес {toEmail}. Проверьте доступность почтового сервиса.", ex);
        }
    }

    private static string GenerateHtmlTemplate(string userName, string code)
    {
        return $@"<!DOCTYPE html>
<html lang=""ru"">
<head>
  <meta charset=""UTF-8"">
  <meta name=""viewport"" content=""width=device-width, initial-scale=1.0"">
  <title>Код подтверждения UrFU HeatBalance</title>
  <style>
    body {{
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      background-color: #0f172a;
      margin: 0;
      padding: 32px 16px;
      color: #f8fafc;
    }}
    .container {{
      max-width: 560px;
      margin: 0 auto;
      background: #1e293b;
      border-radius: 16px;
      border: 1px solid #334155;
      overflow: hidden;
      box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.4);
    }}
    .header {{
      background: linear-gradient(135deg, #e8590c 0%, #fa8c16 100%);
      padding: 28px 24px;
      text-align: center;
    }}
    .header h1 {{
      margin: 0;
      color: #ffffff;
      font-size: 22px;
      font-weight: 700;
      letter-spacing: -0.02em;
    }}
    .header p {{
      margin: 6px 0 0;
      color: rgba(255, 255, 255, 0.9);
      font-size: 13px;
    }}
    .content {{
      padding: 32px 28px;
    }}
    .greeting {{
      font-size: 16px;
      color: #f8fafc;
      margin-bottom: 16px;
      line-height: 1.5;
    }}
    .desc {{
      font-size: 14px;
      color: #94a3b8;
      line-height: 1.6;
      margin-bottom: 24px;
    }}
    .code-box {{
      background: rgba(15, 23, 42, 0.85);
      border: 2px dashed #e8590c;
      border-radius: 12px;
      padding: 24px;
      text-align: center;
      margin-bottom: 24px;
    }}
    .code {{
      font-family: 'Consolas', 'Courier New', monospace;
      font-size: 38px;
      font-weight: 700;
      color: #ff7a45;
      letter-spacing: 8px;
      margin: 0;
    }}
    .expiry {{
      font-size: 12px;
      color: #64748b;
      margin-top: 10px;
    }}
    .security-notice {{
      background: rgba(234, 179, 8, 0.1);
      border-left: 4px solid #eab308;
      padding: 12px 16px;
      border-radius: 4px;
      font-size: 12px;
      color: #fef08a;
      line-height: 1.5;
      margin-bottom: 24px;
    }}
    .footer {{
      padding: 20px 28px;
      background: #0f172a;
      border-top: 1px solid #334155;
      text-align: center;
      font-size: 12px;
      color: #64748b;
      line-height: 1.6;
    }}
  </style>
</head>
<body>
  <div class=""container"">
    <div class=""header"">
      <h1>UrFU HeatBalance</h1>
      <p>Платформа теплотехнических расчётов и промышленного мониторинга</p>
    </div>
    <div class=""content"">
      <div class=""greeting"">Здравствуйте, <strong>{WebUtility.HtmlEncode(userName)}</strong>!</div>
      <div class=""desc"">
        Вы запросили код подтверждения для активации вашей учётной записи инженера в системе «UrFU HeatBalance». Введите указанный ниже 6-значный цифровой код в настройках вашего профиля:
      </div>
      <div class=""code-box"">
        <div class=""code"">{code}</div>
        <div class=""expiry"">⏱ Код действителен в течение 15 минут</div>
      </div>
      <div class=""security-notice"">
        <strong>Безопасность:</strong> Никогда и никому не сообщайте этот код. Администрация системы никогда не запрашивает коды верификации. Если вы не запрашивали подтверждение, проигнорируйте данное письмо.
      </div>
    </div>
    <div class=""footer"">
      ФГАОУ ВО «Уральский федеральный университет имени первого Президента России Б.Н. Ельцина» (УрФУ)<br/>
      Кафедра «Теплофизика и информатика в металлургии» · 2026 г.
    </div>
  </div>
</body>
</html>";
    }

    private static string GenerateTwoFactorHtmlTemplate(string userName, string code)
    {
        return $@"<!DOCTYPE html>
<html lang=""ru"">
<head>
  <meta charset=""UTF-8"">
  <meta name=""viewport"" content=""width=device-width, initial-scale=1.0"">
  <title>Код двухфакторной аутентификации UrFU HeatBalance</title>
  <style>
    body {{
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      background-color: #0f172a;
      margin: 0;
      padding: 32px 16px;
      color: #f8fafc;
    }}
    .container {{
      max-width: 560px;
      margin: 0 auto;
      background: #1e293b;
      border-radius: 16px;
      border: 1px solid #334155;
      overflow: hidden;
      box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.4);
    }}
    .header {{
      background: linear-gradient(135deg, #0284c7 0%, #0369a1 100%);
      padding: 28px 24px;
      text-align: center;
    }}
    .header h1 {{
      margin: 0;
      color: #ffffff;
      font-size: 22px;
      font-weight: 700;
      letter-spacing: -0.02em;
    }}
    .header p {{
      margin: 6px 0 0;
      color: rgba(255, 255, 255, 0.9);
      font-size: 13px;
    }}
    .content {{
      padding: 32px 28px;
    }}
    .greeting {{
      font-size: 16px;
      color: #f8fafc;
      margin-bottom: 16px;
      line-height: 1.5;
    }}
    .desc {{
      font-size: 14px;
      color: #94a3b8;
      line-height: 1.6;
      margin-bottom: 24px;
    }}
    .code-box {{
      background: rgba(15, 23, 42, 0.85);
      border: 2px dashed #0284c7;
      border-radius: 12px;
      padding: 24px;
      text-align: center;
      margin-bottom: 24px;
    }}
    .code {{
      font-family: 'Consolas', 'Courier New', monospace;
      font-size: 38px;
      font-weight: 700;
      color: #38bdf8;
      letter-spacing: 8px;
      margin: 0;
    }}
    .expiry {{
      font-size: 12px;
      color: #64748b;
      margin-top: 10px;
    }}
    .security-notice {{
      background: rgba(239, 68, 68, 0.1);
      border-left: 4px solid #ef4444;
      padding: 12px 16px;
      border-radius: 4px;
      font-size: 12px;
      color: #fca5a5;
      line-height: 1.5;
      margin-bottom: 24px;
    }}
    .footer {{
      padding: 20px 28px;
      background: #0f172a;
      border-top: 1px solid #334155;
      text-align: center;
      font-size: 12px;
      color: #64748b;
      line-height: 1.6;
    }}
  </style>
</head>
<body>
  <div class=""container"">
    <div class=""header"">
      <h1>UrFU HeatBalance</h1>
      <p>Двухфакторная защита учётной записи (2FA)</p>
    </div>
    <div class=""content"">
      <div class=""greeting"">Здравствуйте, <strong>{WebUtility.HtmlEncode(userName)}</strong>!</div>
      <div class=""desc"">
        Зафиксирован запрос на подтверждение входа в систему инженерных расчётов «UrFU HeatBalance». Введите указанный ниже 6-значный одноразовый код безопасности:
      </div>
      <div class=""code-box"">
        <div class=""code"">{code}</div>
        <div class=""expiry"">⏱ Код действителен в течение 10 минут</div>
      </div>
      <div class=""security-notice"">
        <strong>Внимание:</strong> Никогда не передавайте этот код третьим лицам. Если вы не запрашивали вход в систему в данный момент, немедленно войдите в аккаунт и смените пароль — возможно, ваши данные были скомпрометированы.
      </div>
    </div>
    <div class=""footer"">
      ФГАОУ ВО «Уральский федеральный университет имени первого Президента России Б.Н. Ельцина» (УрФУ)<br/>
      Служба безопасности платформы «UrFU HeatBalance» · 2026 г.
    </div>
  </div>
</body>
</html>";
    }
}


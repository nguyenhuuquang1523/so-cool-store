
using System.Net;
using System.Net.Mail;

namespace SoCool.Api.Services;

public class EmailService
{
    private readonly IConfiguration _configuration;

    public EmailService(IConfiguration configuration)
    {
        _configuration = configuration;
    }

    public async Task SendOtpEmailAsync(string toEmail, string otp)
    {
        var host = _configuration["Smtp:Host"];
        var port = int.Parse(_configuration["Smtp:Port"] ?? "587");
        var username = _configuration["Smtp:Username"];
        var password = _configuration["Smtp:Password"];
        var fromEmail = _configuration["Smtp:FromEmail"];
        var fromName = _configuration["Smtp:FromName"];

        if (string.IsNullOrWhiteSpace(host) ||
            string.IsNullOrWhiteSpace(username) ||
            string.IsNullOrWhiteSpace(password) ||
            string.IsNullOrWhiteSpace(fromEmail))
        {
            throw new InvalidOperationException(
                "Cấu hình SMTP chưa đầy đủ.");
        }

        using var message = new MailMessage();

        message.From = new MailAddress(
            fromEmail,
            fromName ?? "So-Cool Fashion");

        message.To.Add(toEmail);
        message.Subject = "Mã xác thực đặt lại mật khẩu - So-Cool";
        message.IsBodyHtml = true;

        message.Body = $"""
        <!DOCTYPE html>
        <html>
        <body style="font-family: Arial, sans-serif; color: #333;">
            <div style="max-width: 500px; margin: auto; padding: 25px;
                        border: 1px solid #eee; border-radius: 10px;">
                <h2 style="color: #222;">SO-COOL FASHION</h2>

                <p>Xin chào,</p>

                <p>Bạn vừa yêu cầu đặt lại mật khẩu tài khoản So-Cool.</p>

                <p>Mã xác thực OTP của bạn là:</p>

                <div style="font-size: 32px; font-weight: bold;
                            letter-spacing: 8px; text-align: center;
                            padding: 20px; background: #f5f5f5;">
                    {otp}
                </div>

                <p>Mã OTP có hiệu lực trong <b>5 phút</b>.</p>

                <p>Không chia sẻ mã này với bất kỳ ai.</p>

                <p>Nếu bạn không thực hiện yêu cầu này,
                   vui lòng bỏ qua email.</p>

                <hr />

                <p style="font-size: 12px; color: #888;">
                    Email tự động từ hệ thống So-Cool.
                    Vui lòng không trả lời email này.
                </p>
            </div>
        </body>
        </html>
        """;

        using var smtp = new SmtpClient(host, port);

        smtp.EnableSsl = true;
        smtp.UseDefaultCredentials = false;
        smtp.Credentials = new NetworkCredential(
            username,
            password);

        await smtp.SendMailAsync(message);
    }
}

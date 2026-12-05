
namespace SoCool.Api.DatabaseModels;

public class PasswordResetToken
{
    public int Id { get; set; }

    public int UserId { get; set; }

    // OTP đã được băm bằng BCrypt
    public string OtpHash { get; set; } = null!;

    // Thời điểm OTP hết hạn
    public DateTime ExpiresAt { get; set; }

    // OTP đã được sử dụng hay chưa
    public bool IsUsed { get; set; } = false;

    // Số lần nhập OTP sai
    public int FailedAttempts { get; set; } = 0;

    public DateTime CreatedAt { get; set; }

    public virtual User User { get; set; } = null!;
}

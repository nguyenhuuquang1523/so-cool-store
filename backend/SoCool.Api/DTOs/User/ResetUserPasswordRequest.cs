namespace SoCool.Api.DTOs.User;

public class ResetUserPasswordRequest
{
    public string NewPassword { get; set; } = string.Empty;

    public string ConfirmPassword { get; set; } = string.Empty;
}
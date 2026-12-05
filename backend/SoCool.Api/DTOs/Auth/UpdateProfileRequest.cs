
using System.ComponentModel.DataAnnotations;

namespace SoCool.Api.DTOs.Auth;

public class UpdateProfileRequest
{
    [Required(ErrorMessage = "Họ tên không được để trống.")]
    [StringLength(100)]
    public string FullName { get; set; } = string.Empty;

    [Required(ErrorMessage = "Email không được để trống.")]
    [EmailAddress(ErrorMessage = "Email không hợp lệ.")]
    [StringLength(150)]
    public string Email { get; set; } = string.Empty;

    [Phone(ErrorMessage = "Số điện thoại không hợp lệ.")]
    [StringLength(20)]
    public string? Phone { get; set; }

    [StringLength(500)]
    public string? Avatar { get; set; }

    [StringLength(20)]
    public string? Gender { get; set; }

    public DateTime? DateOfBirth { get; set; }

    // Giữ lại để tương thích với AuthController hiện tại
    [StringLength(255)]
    public string? Address { get; set; }
}

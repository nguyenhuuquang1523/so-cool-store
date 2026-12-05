using System.ComponentModel.DataAnnotations;

namespace SoCool.Api.DTOs.Address;

public class AddressRequest
{
    [Required(ErrorMessage = "Tên người nhận không được để trống.")]
    [StringLength(100)]
    public string RecipientName { get; set; } = string.Empty;

    [Required(ErrorMessage = "Số điện thoại không được để trống.")]
    [Phone(ErrorMessage = "Số điện thoại không hợp lệ.")]
    [StringLength(20)]
    public string Phone { get; set; } = string.Empty;

    [Required(ErrorMessage = "Địa chỉ không được để trống.")]
    [StringLength(255)]
    public string AddressLine { get; set; } = string.Empty;

    [StringLength(100)]
    public string? Ward { get; set; }

    [StringLength(100)]
    public string? District { get; set; }

    [Required(ErrorMessage = "Tỉnh/thành phố không được để trống.")]
    [StringLength(100)]
    public string City { get; set; } = string.Empty;

    public bool IsDefault { get; set; }
}   
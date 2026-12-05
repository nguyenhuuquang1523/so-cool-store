using System.ComponentModel.DataAnnotations;

namespace SoCool.Api.DTOs.Variant;

public class VariantRequest
{
    [Required(ErrorMessage = "Vui lòng nhập màu sắc.")]
    [StringLength(
        50,
        ErrorMessage = "Tên màu không được vượt quá 50 ký tự."
    )]
    public string Color { get; set; } = string.Empty;

    [Required(ErrorMessage = "Vui lòng nhập kích thước.")]
    [StringLength(
        20,
        ErrorMessage = "Kích thước không được vượt quá 20 ký tự."
    )]
    public string Size { get; set; } = string.Empty;

    [Range(
        0,
        int.MaxValue,
        ErrorMessage = "Số lượng tồn kho không được âm."
    )]
    public int StockQuantity { get; set; }
}
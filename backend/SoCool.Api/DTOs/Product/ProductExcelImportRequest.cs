
using System.ComponentModel.DataAnnotations;

namespace SoCool.Api.DTOs.Product;

public class ProductExcelImportRequest
{
    [Required]
    [MinLength(1, ErrorMessage = "File Excel không có dữ liệu.")]
    public List<ProductExcelRowDto> Rows { get; set; } = new();
}

public class ProductExcelRowDto
{
    // Thông tin chung: chỉ cần nhập ở dòng đầu tiên của sản phẩm
    [StringLength(200)]
    public string? ProductName { get; set; }

    [StringLength(1000)]
    public string? Description { get; set; }

    [Range(0, double.MaxValue, ErrorMessage = "Giá sản phẩm không được âm.")]
    public decimal? Price { get; set; }

    [Range(1, int.MaxValue)]
    public int? CategoryId { get; set; }

    [StringLength(500)]
    public string? ProductImageUrl { get; set; }

    // Mỗi dòng phải có màu sắc
    [Required]
    [StringLength(50)]
    public string Color { get; set; } = string.Empty;

    // Để trống thì kế thừa size dòng đầu tiên
    [StringLength(20)]
    public string? Size { get; set; }

    // Để trống thì kế thừa tồn kho dòng đầu tiên
    [Range(0, int.MaxValue, ErrorMessage = "Số lượng tồn kho không được âm.")]
    public int? StockQuantity { get; set; }

    [StringLength(500)]
    public string? VariantImageUrl { get; set; }
}

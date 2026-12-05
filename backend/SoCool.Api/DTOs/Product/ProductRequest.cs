using System.ComponentModel.DataAnnotations;

namespace SoCool.Api.DTOs.Product;

public class ProductRequest
{
    [Required(ErrorMessage = "Vui lòng nhập tên sản phẩm.")]
    [StringLength(200)]
    public string ProductName { get; set; } = string.Empty;

    [StringLength(1000)]
    public string? Description { get; set; }

    [Range(0, double.MaxValue, ErrorMessage = "Giá sản phẩm không hợp lệ.")]
    public decimal Price { get; set; }

    [Range(0, int.MaxValue)]
    public int StockQuantity { get; set; }

    [StringLength(500)]
    public string? ImageUrl { get; set; }

    public int? CategoryId { get; set; }
}

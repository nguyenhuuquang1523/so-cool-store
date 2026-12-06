using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using SoCool.Api.Data;
using SoCool.Api.DatabaseModels;
using SoCool.Api.DTOs.Variant;
using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace SoCool.Api.Controllers;

[Route("api/[controller]")]
[ApiController]
public class VariantsController : ControllerBase
{
    private readonly SoCoolDbContext _context;

    public VariantsController(SoCoolDbContext context)
    {
        _context = context;
    }

    private static string GenerateVariantSku(
    int productId,
    string color,
    string size)
{
    static string NormalizeText(string value)
    {
        value = value.Trim().ToLowerInvariant()
            .Replace("đ", "d");

        string normalized = value.Normalize(NormalizationForm.FormD);

        var builder = new StringBuilder();

        foreach (char character in normalized)
        {
            if (CharUnicodeInfo.GetUnicodeCategory(character)
                != UnicodeCategory.NonSpacingMark)
            {
                builder.Append(character);
            }
        }

        return Regex.Replace(
                builder.ToString(),
                @"[^a-z0-9]+",
                "-"
            )
            .Trim('-')
            .ToUpperInvariant();
    }

    return $"SC-{productId}-{NormalizeText(color)}-{NormalizeText(size)}";
}

// GET: api/variants/product/23/admin
// Lấy tất cả biến thể của sản phẩm, bao gồm cả biến thể đã ẩn
[Authorize(Roles = "Admin")]
[HttpGet("product/{productId:int}/admin")]
public async Task<IActionResult> GetAllVariantsByProduct(int productId)
{
    // Kiểm tra sản phẩm có tồn tại không
    var productExists = await _context.Products
        .AnyAsync(p => p.ProductId == productId);

    if (!productExists)
    {
        return NotFound(new
        {
            message = "Không tìm thấy sản phẩm."
        });
    }

    // Lấy tất cả biến thể, không lọc IsActive
    var variants = await _context.Variants
        .Where(v => v.ProductId == productId)
        .OrderBy(v => v.VariantId)
        .Select(v => new
        {
            v.VariantId,
            v.ProductId,
            v.Size,
            v.Color,
            v.StockQuantity,
            v.SKU,
            v.ImageUrl,
            v.IsActive
        })
        .ToListAsync();

    return Ok(variants);
}

// POST: api/variants/391/image
// Upload ảnh cho một màu của sản phẩm
[Authorize(Roles = "Admin")]
[HttpPost("{id:int}/image")]
[Consumes("multipart/form-data")]
public async Task<IActionResult> UploadVariantImage(
    int id,
    IFormFile image)
{
    var variant = await _context.Variants
        .FirstOrDefaultAsync(v => v.VariantId == id);

    if (variant == null)
    {
        return NotFound(new
        {
            message = "Không tìm thấy biến thể."
        });
    }

    if (image == null || image.Length == 0)
    {
        return BadRequest(new
        {
            message = "Vui lòng chọn ảnh."
        });
    }

    // Giới hạn ảnh 5 MB
    if (image.Length > 5 * 1024 * 1024)
    {
        return BadRequest(new
        {
            message = "Ảnh không được vượt quá 5 MB."
        });
    }

    // Chỉ cho phép các định dạng ảnh phổ biến
    var extension = Path.GetExtension(image.FileName).ToLowerInvariant();

    var allowedExtensions = new[] { ".jpg", ".jpeg", ".png", ".webp" };

    if (!allowedExtensions.Contains(extension))
    {
        return BadRequest(new
        {
            message = "Chỉ chấp nhận ảnh JPG, JPEG, PNG hoặc WEBP."
        });
    }

    // Tạo thư mục lưu ảnh
    var uploadFolder = Path.Combine(
        Directory.GetCurrentDirectory(),
        "wwwroot",
        "uploads",
        "variants"
    );

    Directory.CreateDirectory(uploadFolder);

    // Tạo tên file ngẫu nhiên để tránh trùng
    var fileName = $"{Guid.NewGuid()}{extension}";
    var filePath = Path.Combine(uploadFolder, fileName);

    // Lưu ảnh vào thư mục
    using (var stream = new FileStream(filePath, FileMode.Create))
    {
        await image.CopyToAsync(stream);
    }

    // Đường dẫn ảnh được lưu vào database
    var imageUrl = $"/uploads/variants/{fileName}";

    // Cập nhật ảnh cho tất cả size cùng màu
    var sameColorVariants = await _context.Variants
        .Where(v =>
            v.ProductId == variant.ProductId &&
            v.Color == variant.Color)
        .ToListAsync();

    foreach (var item in sameColorVariants)
    {
        item.ImageUrl = imageUrl;
    }

    await _context.SaveChangesAsync();

    return Ok(new
    {
        message = "Tải ảnh biến thể thành công.",
        imageUrl = imageUrl
    });
}

    // PUT: api/variants/1
    // Sửa thông tin biến thể
    [Authorize(Roles = "Admin")]
    [HttpPut("{id:int}")]
    public async Task<IActionResult> UpdateVariant(
        int id,
        [FromBody] VariantRequest request)
    {
        var variant = await _context.Variants
            .FirstOrDefaultAsync(v => v.VariantId == id);

        if (variant == null)
        {
            return NotFound(new
            {
                message = "Không tìm thấy biến thể."
            });
        }

        var color = request.Color.Trim();
        var size = request.Size.Trim();

        if (string.IsNullOrWhiteSpace(color) ||
            string.IsNullOrWhiteSpace(size))
        {
            return BadRequest(new
            {
                message = "Vui lòng nhập màu sắc và kích thước."
            });
        }

        var existed = await _context.Variants.AnyAsync(v =>
            v.ProductId == variant.ProductId &&
            v.VariantId != id &&
            v.Color == color &&
            v.Size == size);

        if (existed)
        {
            return BadRequest(new
            {
                message = "Biến thể màu và size này đã tồn tại."
            });
        }

        variant.Color = color;
        variant.Size = size;
        variant.StockQuantity = request.StockQuantity;
        variant.SKU = GenerateVariantSku(variant.ProductId, color, size);
        await _context.SaveChangesAsync();

       return Ok(new
{
    message = "Cập nhật biến thể thành công.",
    variant = new
    {
        variantId = variant.VariantId,
        productId = variant.ProductId,
        size = variant.Size,
        color = variant.Color,
        stockQuantity = variant.StockQuantity,
        sku = variant.SKU,
        imageUrl = variant.ImageUrl,
        isActive = variant.IsActive
    }
});
    }

    // DELETE: api/variants/1
    // Ẩn biến thể
    [Authorize(Roles = "Admin")]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeleteVariant(int id)
    {
        var variant = await _context.Variants
            .FirstOrDefaultAsync(v => v.VariantId == id);

        if (variant == null)
        {
            return NotFound(new
            {
                message = "Không tìm thấy biến thể."
            });
        }

        variant.IsActive = false;

        await _context.SaveChangesAsync();

        return Ok(new
        {
            message = "Đã ẩn biến thể thành công."
        });
    }

    // PUT: api/variants/1/restore
    // Khôi phục biến thể
    [Authorize(Roles = "Admin")]
    [HttpPut("{id:int}/restore")]
    public async Task<IActionResult> RestoreVariant(int id)
    {
        var variant = await _context.Variants
            .FirstOrDefaultAsync(v => v.VariantId == id);

        if (variant == null)
        {
            return NotFound(new
            {
                message = "Không tìm thấy biến thể."
            });
        }

        if (variant.IsActive)
        {
            return BadRequest(new
            {
                message = "Biến thể đang hoạt động."
            });
        }

        var productIsActive = await _context.Products
            .AnyAsync(p =>
                p.ProductId == variant.ProductId &&
                p.IsActive == true);

        if (!productIsActive)
        {
            return BadRequest(new
            {
                message = "Không thể khôi phục vì sản phẩm đang bị ẩn."
            });
        }

        variant.IsActive = true;

        await _context.SaveChangesAsync();

       return Ok(new
{
    message = "Khôi phục biến thể thành công.",
    variant = new
    {
        variantId = variant.VariantId,
        productId = variant.ProductId,
        size = variant.Size,
        color = variant.Color,
        stockQuantity = variant.StockQuantity,
        sku = variant.SKU,
        imageUrl = variant.ImageUrl,
        isActive = variant.IsActive
    }
});
    }
}


using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Hosting;

using SoCool.Api.Data;
using SoCool.Api.DatabaseModels;
using SoCool.Api.DTOs.Product;
using SoCool.Api.DTOs.Variant;

using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace SoCool.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ProductsController : ControllerBase
{
    private readonly SoCoolDbContext _context;
    private readonly IWebHostEnvironment _environment;

    public ProductsController(
        SoCoolDbContext context,
        IWebHostEnvironment environment)
    {
        _context = context;
        _environment = environment;
    }

    // =========================================================
    // HÀM TẠO SKU CHO BIẾN THỂ
    // =========================================================

    private static string GenerateVariantSku(
        int productId,
        string color,
        string size)
    {
        static string NormalizeText(string value)
        {
            value = value.Trim()
                .ToLowerInvariant()
                .Replace("đ", "d");

            string normalized = value.Normalize(
                NormalizationForm.FormD
            );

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

    // =========================================================
    // HÀM CHUẨN HÓA VÀ SO SÁNH CHUỖI
    // =========================================================

    private static string Normalize(string? value)
    {
        string result = System.Net.WebUtility.HtmlDecode(value ?? "");

        result = result
            .Replace('\u00A0', ' ')
            .Replace('\u200B', ' ')
            .Trim();

        if (result == "&#x20;" ||
            result.Equals("&nbsp;", StringComparison.OrdinalIgnoreCase))
        {
            return "";
        }

        return result;
    }

    private static bool SameText(string? a, string? b)
    {
        return string.Equals(
            Normalize(a),
            Normalize(b),
            StringComparison.OrdinalIgnoreCase
        );
    }

    // =========================================================
    // XỬ LÝ ĐƯỜNG DẪN ẢNH
    // =========================================================

    private string? ProcessImagePath(
        string? imagePath,
        string folder)
    {
        if (string.IsNullOrWhiteSpace(imagePath))
            return null;

        imagePath = imagePath.Trim();

        // URL HTTP/HTTPS
        if (Uri.TryCreate(
                imagePath,
                UriKind.Absolute,
                out var uri)
            &&
            (uri.Scheme == Uri.UriSchemeHttp ||
             uri.Scheme == Uri.UriSchemeHttps))
        {
            return imagePath;
        }

        // Đường dẫn tương đối
        if (imagePath.StartsWith("/")
            && !imagePath.StartsWith("//")
            && !imagePath.Contains(".."))
        {
            return imagePath.Replace("\\", "/");
        }

        // Đường dẫn Windows tuyệt đối
        if (Path.IsPathRooted(imagePath))
        {
            if (!System.IO.File.Exists(imagePath))
            {
                throw new FileNotFoundException(
                    $"Không tìm thấy file ảnh: {imagePath}"
                );
            }

            string extension = Path.GetExtension(imagePath);

            string[] allowedExtensions =
            {
                ".jpg",
                ".jpeg",
                ".png",
                ".webp",
                ".gif"
            };

            if (!allowedExtensions.Contains(
                    extension,
                    StringComparer.OrdinalIgnoreCase))
            {
                throw new InvalidOperationException(
                    $"Định dạng ảnh không được hỗ trợ: {extension}"
                );
            }

            string webRoot = _environment.WebRootPath
                ?? Path.Combine(
                    _environment.ContentRootPath,
                    "wwwroot"
                );

            string uploadFolder = Path.Combine(
                webRoot,
                "uploads",
                folder
            );

            Directory.CreateDirectory(uploadFolder);

            string fileName =
                $"{Guid.NewGuid():N}{extension.ToLowerInvariant()}";

            string destinationPath = Path.Combine(
                uploadFolder,
                fileName
            );

            System.IO.File.Copy(
                imagePath,
                destinationPath,
                false
            );

            return $"/uploads/{folder}/{fileName}";
        }

        throw new InvalidOperationException(
            $"Đường dẫn ảnh không hợp lệ: {imagePath}"
        );
    }

    // =========================================================
    // GET: api/products
    // LẤY DANH SÁCH SẢN PHẨM ĐANG HOẠT ĐỘNG
    // =========================================================

    [HttpGet]
    public async Task<ActionResult<IEnumerable<Product>>> GetProducts()
    {
        var soldQuantities = await _context.Order_details
            .AsNoTracking()
            .Where(od => od.Order.Status == "Completed")
            .GroupBy(od => od.ProductId)
            .Select(group => new
            {
                ProductId = group.Key,
                SoldQuantity = group.Sum(od => od.Quantity)
            })
            .ToDictionaryAsync(
                x => x.ProductId,
                x => x.SoldQuantity
            );

        var stockByProduct = await _context.Variants
            .AsNoTracking()
            .Where(v => v.IsActive)
            .GroupBy(v => v.ProductId)
            .Select(group => new
            {
                ProductId = group.Key,
                TotalStock = group.Sum(v => (long)v.StockQuantity)
            })
            .ToDictionaryAsync(
                x => x.ProductId,
                x => x.TotalStock
            );

        var products = await _context.Products
            .AsNoTracking()
            .Where(p => p.IsActive)
            .ToListAsync();

        foreach (var product in products)
        {
            product.SoldQuantity =
                soldQuantities.TryGetValue(
                    product.ProductId,
                    out var quantity)
                    ? quantity
                    : 0;

            long totalStock = stockByProduct.TryGetValue(
                product.ProductId,
                out var stock)
                ? stock
                : 0;

            product.StockQuantity = totalStock > int.MaxValue
                ? int.MaxValue
                : (int)totalStock;
        }

        var result = products
            .OrderByDescending(p => p.SoldQuantity)
            .ThenBy(p => p.ProductId)
            .ToList();

        return Ok(result);
    }

    // =========================================================
    // GET: api/products/1
    // CHI TIẾT SẢN PHẨM
    // =========================================================

    [HttpGet("{id:int}")]
    public async Task<ActionResult<Product>> GetProduct(int id)
    {
        var product = await _context.Products
            .AsNoTracking()
            .FirstOrDefaultAsync(
                p => p.ProductId == id && p.IsActive
            );

        if (product == null)
        {
            return NotFound(new
            {
                message = "Không tìm thấy sản phẩm."
            });
        }

        product.SoldQuantity = await _context.Order_details
            .AsNoTracking()
            .Where(od =>
                od.ProductId == id &&
                od.Order.Status == "Completed"
            )
            .SumAsync(od => (int?)od.Quantity) ?? 0;

        return Ok(product);
    }

    // =========================================================
    // GET: api/products/1/variants
    // LẤY DANH SÁCH BIẾN THỂ
    // =========================================================

    [HttpGet("{id:int}/variants")]
    public async Task<IActionResult> GetProductVariants(int id)
    {
        var productExists = await _context.Products
            .AnyAsync(p =>
                p.ProductId == id &&
                p.IsActive
            );

        if (!productExists)
        {
            return NotFound(new
            {
                message = "Không tìm thấy sản phẩm."
            });
        }

        var variants = await _context.Variants
            .AsNoTracking()
            .Where(v =>
                v.ProductId == id &&
                v.IsActive
            )
            .OrderBy(v => v.Size)
            .ThenBy(v => v.Color)
            .Select(v => new
            {
                variantId = v.VariantId,
                size = v.Size,
                color = v.Color,
                stockQuantity = v.StockQuantity,
                sku = v.SKU,
                imageUrl = v.ImageUrl
            })
            .ToListAsync();

        return Ok(variants);
    }

    // =========================================================
    // POST: api/products/1/variants
    // THÊM BIẾN THỂ
    // =========================================================

    [Authorize(Roles = "Admin")]
    [HttpPost("{id:int}/variants")]
    public async Task<IActionResult> CreateProductVariant(
        int id,
        [FromBody] VariantRequest request)
    {
        if (request == null)
        {
            return BadRequest(new
            {
                message = "Dữ liệu biến thể không hợp lệ."
            });
        }

        var product = await _context.Products
            .FirstOrDefaultAsync(p =>
                p.ProductId == id &&
                p.IsActive
            );

        if (product == null)
        {
            return NotFound(new
            {
                message = "Không tìm thấy sản phẩm hoặc sản phẩm đã bị ẩn."
            });
        }

        // Màu sắc bắt buộc
        string color = Normalize(request.Color);
        string size = Normalize(request.Size);

        if (string.IsNullOrWhiteSpace(color))
        {
            return BadRequest(new
            {
                message = "Vui lòng nhập màu sắc."
            });
        }

        if (string.IsNullOrWhiteSpace(size))
        {
            return BadRequest(new
            {
                message = "Vui lòng nhập kích thước."
            });
        }

        if (color.Length > 50 || size.Length > 20)
        {
            return BadRequest(new
            {
                message = "Tên màu không được vượt quá 50 ký tự và size không được vượt quá 20 ký tự."
            });
        }

        if (request.StockQuantity < 0)
        {
            return BadRequest(new
            {
                message = "Số lượng tồn kho không được âm."
            });
        }

        var existingVariants = await _context.Variants
            .Where(v =>
                v.ProductId == id &&
                v.IsActive
            )
            .ToListAsync();

        bool existed = existingVariants.Any(v =>
            SameText(v.Size, size) &&
            SameText(v.Color, color)
        );

        if (existed)
        {
            return Conflict(new
            {
                message = "Biến thể màu và size này đã tồn tại."
            });
        }

        // Tìm ảnh của biến thể cùng màu
        var sameColorVariants = existingVariants
            .Where(v =>
                SameText(v.Color, color) &&
                !string.IsNullOrWhiteSpace(v.ImageUrl)
            )
            .ToList();

        string? variantImage = sameColorVariants
            .OrderByDescending(v =>
                v.ImageUrl!.StartsWith(
                    "/uploads/variants/",
                    StringComparison.OrdinalIgnoreCase
                )
            )
            .Select(v => v.ImageUrl)
            .FirstOrDefault();

        if (string.IsNullOrWhiteSpace(variantImage))
        {
            variantImage = product.ImageUrl;
        }

        var variant = new Variant
        {
            ProductId = id,
            Color = color,
            Size = size,
            StockQuantity = request.StockQuantity,
            SKU = GenerateVariantSku(id, color, size),
            ImageUrl = variantImage,
            IsActive = true
        };

        _context.Variants.Add(variant);

        await _context.SaveChangesAsync();

        long totalStock = await _context.Variants
            .Where(v =>
                v.ProductId == id &&
                v.IsActive
            )
            .Select(v => (long)v.StockQuantity)
            .SumAsync();

        if (totalStock > int.MaxValue)
        {
            _context.Variants.Remove(variant);
            await _context.SaveChangesAsync();

            return BadRequest(new
            {
                message = "Tổng tồn kho sản phẩm vượt giới hạn cho phép."
            });
        }

        product.StockQuantity = (int)totalStock;

        await _context.SaveChangesAsync();

        return Ok(new
        {
            message = "Thêm biến thể thành công.",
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

    // =========================================================
    // POST: api/products
    // THÊM SẢN PHẨM
    // =========================================================

    [Authorize(Roles = "Admin")]
    [HttpPost]
    public async Task<IActionResult> CreateProduct(
        [FromBody] ProductRequest request)
    {
        if (request == null || !ModelState.IsValid)
            return BadRequest(ModelState);

        if (request.CategoryId.HasValue)
        {
            var categoryExists = await _context.Categories
                .AnyAsync(c =>
                    c.CategoryId == request.CategoryId.Value &&
                    c.IsActive
                );

            if (!categoryExists)
            {
                return BadRequest(new
                {
                    message = "Danh mục không tồn tại hoặc đã bị ẩn."
                });
            }
        }

        var product = new Product
        {
            ProductName = request.ProductName.Trim(),
            Description = request.Description,
            Price = request.Price,
            StockQuantity = request.StockQuantity,
            ImageUrl = request.ImageUrl,
            CategoryId = request.CategoryId,
            IsActive = true
        };

        _context.Products.Add(product);

        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetProduct),
            new { id = product.ProductId },
            product
        );
    }

    // =========================================================
    // PUT: api/products/1
    // CẬP NHẬT SẢN PHẨM
    // =========================================================

    [Authorize(Roles = "Admin")]
    [HttpPut("{id:int}")]
    public async Task<IActionResult> UpdateProduct(
        int id,
        [FromBody] ProductRequest request)
    {
        if (request == null || !ModelState.IsValid)
            return BadRequest(ModelState);

        var product = await _context.Products
            .FirstOrDefaultAsync(p => p.ProductId == id);

        if (product == null)
        {
            return NotFound(new
            {
                message = "Không tìm thấy sản phẩm."
            });
        }

        if (request.CategoryId.HasValue)
        {
            var categoryExists = await _context.Categories
                .AnyAsync(c =>
                    c.CategoryId == request.CategoryId.Value &&
                    c.IsActive
                );

            if (!categoryExists)
            {
                return BadRequest(new
                {
                    message = "Danh mục không tồn tại hoặc đã bị ẩn."
                });
            }
        }

        product.ProductName = request.ProductName.Trim();
        product.Description = request.Description;
        product.Price = request.Price;
        product.StockQuantity = request.StockQuantity;
        product.ImageUrl = request.ImageUrl;
        product.CategoryId = request.CategoryId;

        await _context.SaveChangesAsync();

        return Ok(new
        {
            message = "Cập nhật sản phẩm thành công.",
            product
        });
    }

    // =========================================================
    // DELETE: api/products/1
    // ẨN SẢN PHẨM
    // =========================================================

    [Authorize(Roles = "Admin")]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeleteProduct(int id)
    {
        var product = await _context.Products
            .FirstOrDefaultAsync(p => p.ProductId == id);

        if (product == null)
        {
            return NotFound(new
            {
                message = "Không tìm thấy sản phẩm."
            });
        }

        product.IsActive = false;

        await _context.SaveChangesAsync();

        return Ok(new
        {
            message = "Đã ẩn sản phẩm thành công."
        });
    }

    // =========================================================
    // GET: api/products/admin/all
    // LẤY TOÀN BỘ SẢN PHẨM CHO ADMIN
    // =========================================================

    [HttpGet("admin/all")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetAllProductsForAdmin()
    {
        var products = await _context.Products
            .OrderBy(p => p.ProductId)
            .ToListAsync();

        var stockByProduct = await _context.Variants
            .AsNoTracking()
            .Where(v => v.IsActive)
            .GroupBy(v => v.ProductId)
            .Select(g => new
            {
                ProductId = g.Key,
                TotalStock = g.Sum(v => (long)v.StockQuantity)
            })
            .ToDictionaryAsync(
                x => x.ProductId,
                x => x.TotalStock
            );

        foreach (var product in products)
        {
            long totalStock = stockByProduct.TryGetValue(
                product.ProductId,
                out var stock)
                ? stock
                : 0;

            if (totalStock > int.MaxValue)
            {
                return BadRequest(new
                {
                    message = $"Tổng tồn kho của sản phẩm '{product.ProductName}' vượt giới hạn."
                });
            }

            product.StockQuantity = (int)totalStock;
        }

        return Ok(products);
    }

    // =========================================================
    // PUT: api/products/1/restore
    // KHÔI PHỤC SẢN PHẨM
    // =========================================================

    [HttpPut("{id:int}/restore")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> RestoreProduct(int id)
    {
        var product = await _context.Products
            .FirstOrDefaultAsync(p => p.ProductId == id);

        if (product == null)
        {
            return NotFound(new
            {
                message = "Không tìm thấy sản phẩm."
            });
        }

        if (product.IsActive)
        {
            return BadRequest(new
            {
                message = "Sản phẩm này đang được hiển thị."
            });
        }

        product.IsActive = true;

        await _context.SaveChangesAsync();

        return Ok(new
        {
            message = "Đã hiện lại sản phẩm thành công."
        });
    }

    // =========================================================
    // POST: api/products/import-excel
    // IMPORT SẢN PHẨM VÀ BIẾN THỂ TỪ EXCEL
    // =========================================================

    [Authorize(Roles = "Admin")]
    [HttpPost("import-excel")]
    public async Task<IActionResult> ImportExcelProducts(
        [FromBody] ProductExcelImportRequest request)
    {
        if (request?.Rows == null || request.Rows.Count == 0)
        {
            return BadRequest(new
            {
                message = "File Excel không có dữ liệu để import."
            });
        }

        var errors = new List<string>();

        int importedProducts = 0;
        int updatedProducts = 0;
        int importedVariants = 0;
        int updatedVariants = 0;
        int deactivatedVariants = 0;

        var productGroups = new List<(
            string ProductName,
            List<(
                int ExcelRow,
                string Color,
                List<(int ExcelRow, string Size, int StockQuantity)> Items,
                string? VariantImageUrl
            )> Variants,
            string? Description,
            decimal Price,
            int? CategoryId,
            string? ProductImageUrl
        )>();

        string? currentProductName = null;
        string? currentDescription = null;
        decimal? currentPrice = null;
        int? currentCategoryId = null;
        string? currentProductImage = null;

        List<string>? defaultSizes = null;
        int? defaultStock = null;

        bool currentGroupHasError = false;

        List<(
            int ExcelRow,
            string Color,
            List<(int ExcelRow, string Size, int StockQuantity)> Items,
            string? VariantImageUrl
        )>? currentVariants = null;

        void FinishCurrentProduct()
        {
            if (string.IsNullOrWhiteSpace(currentProductName) ||
                currentPrice == null ||
                currentVariants == null)
            {
                return;
            }

            if (currentGroupHasError)
                return;

            if (currentVariants.Count == 0)
            {
                errors.Add(
                    $"Sản phẩm '{currentProductName}' không có biến thể hợp lệ."
                );

                return;
            }

            productGroups.Add((
                currentProductName,
                currentVariants,
                currentDescription,
                currentPrice.Value,
                currentCategoryId,
                currentProductImage
            ));
        }

        // =====================================================
        // BƯỚC 1: ĐỌC VÀ KIỂM TRA EXCEL
        // =====================================================

        for (int i = 0; i < request.Rows.Count; i++)
        {
            var row = request.Rows[i];
            int excelRow = i + 2;

            if (row == null)
            {
                errors.Add($"Dòng {excelRow}: Dữ liệu trống.");

                if (currentProductName != null)
                    currentGroupHasError = true;

                continue;
            }

            string inputProductName = Normalize(row.ProductName);

            if (!string.IsNullOrWhiteSpace(inputProductName) &&
                (
                    currentProductName == null ||
                    !SameText(inputProductName, currentProductName)
                ))
            {
                FinishCurrentProduct();

                currentProductName = inputProductName;
                currentDescription = row.Description;
                currentPrice = row.Price;
                currentCategoryId = row.CategoryId;
                currentProductImage = row.ProductImageUrl;

                currentVariants = new();

                defaultSizes = null;
                defaultStock = null;
                currentGroupHasError = false;

                if (currentProductName.Length > 200)
                {
                    errors.Add(
                        $"Dòng {excelRow}: Tên sản phẩm không được vượt quá 200 ký tự."
                    );

                    currentGroupHasError = true;
                    continue;
                }

                if (!currentPrice.HasValue || currentPrice.Value < 0)
                {
                    errors.Add(
                        $"Dòng {excelRow}: Giá sản phẩm chưa nhập hoặc không hợp lệ."
                    );

                    currentGroupHasError = true;
                    continue;
                }

                if (Normalize(currentDescription).Length > 1000 ||
                    Normalize(currentProductImage).Length > 500)
                {
                    errors.Add(
                        $"Dòng {excelRow}: Mô tả hoặc đường dẫn ảnh sản phẩm quá dài."
                    );

                    currentGroupHasError = true;
                    continue;
                }

                if (currentCategoryId.HasValue &&
                    currentCategoryId.Value <= 0)
                {
                    errors.Add(
                        $"Dòng {excelRow}: CategoryId không hợp lệ."
                    );

                    currentGroupHasError = true;
                    continue;
                }
            }
            else if (currentProductName == null || currentVariants == null)
            {
                errors.Add(
                    $"Dòng {excelRow}: Chưa có sản phẩm ở phía trên để kế thừa thông tin."
                );

                continue;
            }

            if (currentGroupHasError)
                continue;

            // ---------------------------------------------
            // KIỂM TRA MÀU SẮC: BẮT BUỘC
            // ---------------------------------------------

            string color = Normalize(row.Color);

            if (string.IsNullOrWhiteSpace(color))
            {
                errors.Add(
                    $"Dòng {excelRow}: Vui lòng nhập màu sắc."
                );

                currentGroupHasError = true;
                continue;
            }

            if (color.Length > 50)
            {
                errors.Add(
                    $"Dòng {excelRow}: Tên màu không được vượt quá 50 ký tự."
                );

                currentGroupHasError = true;
                continue;
            }

            // ---------------------------------------------
            // XỬ LÝ SIZE
            // ---------------------------------------------

            List<string> sizes;

            string inputSize = Normalize(row.Size);

            if (string.IsNullOrWhiteSpace(inputSize))
            {
                if (defaultSizes == null)
                {
                    errors.Add(
                        $"Dòng {excelRow}: Dòng đầu tiên của sản phẩm phải nhập Size."
                    );

                    currentGroupHasError = true;
                    continue;
                }

                sizes = defaultSizes.ToList();
            }
            else
            {
                sizes = inputSize
                    .Split(',', StringSplitOptions.RemoveEmptyEntries)
                    .Select(x => Normalize(x))
                    .Where(x => !string.IsNullOrWhiteSpace(x))
                    .Distinct(StringComparer.OrdinalIgnoreCase)
                    .ToList();

                if (sizes.Count == 0 || sizes.Any(x => x.Length > 20))
                {
                    errors.Add(
                        $"Dòng {excelRow}: Danh sách Size không hợp lệ."
                    );

                    currentGroupHasError = true;
                    continue;
                }

                if (defaultSizes == null)
                    defaultSizes = sizes.ToList();
            }

            // ---------------------------------------------
            // XỬ LÝ TỒN KHO
            // ---------------------------------------------

            int stockQuantity;

            if (row.StockQuantity.HasValue)
            {
                stockQuantity = row.StockQuantity.Value;
            }
            else if (defaultStock.HasValue)
            {
                stockQuantity = defaultStock.Value;
            }
            else
            {
                errors.Add(
                    $"Dòng {excelRow}: Dòng đầu tiên của sản phẩm phải nhập StockQuantity."
                );

                currentGroupHasError = true;
                continue;
            }

            if (stockQuantity < 0)
            {
                errors.Add(
                    $"Dòng {excelRow}: Số lượng tồn kho không được âm."
                );

                currentGroupHasError = true;
                continue;
            }

            if (defaultStock == null)
                defaultStock = stockQuantity;

            // ---------------------------------------------
            // XỬ LÝ ẢNH BIẾN THỂ
            // ---------------------------------------------

            string? inputVariantImage =
                string.IsNullOrWhiteSpace(row.VariantImageUrl)
                    ? null
                    : Normalize(row.VariantImageUrl);

            if (inputVariantImage != null &&
                SameText(inputVariantImage, currentProductImage))
            {
                inputVariantImage = null;
            }

            if (inputVariantImage != null &&
                inputVariantImage.Length > 500)
            {
                errors.Add(
                    $"Dòng {excelRow}: Đường dẫn ảnh biến thể quá dài."
                );

                currentGroupHasError = true;
                continue;
            }

            // ---------------------------------------------
            // GOM CÁC DÒNG CÙNG MÀU
            // ---------------------------------------------

            var lastColorGroup = currentVariants.LastOrDefault();

            bool sameAsLastColor =
                currentVariants.Count > 0 &&
                SameText(lastColorGroup.Color, color);

            if (!sameAsLastColor &&
                currentVariants.Any(v => SameText(v.Color, color)))
            {
                errors.Add(
                    $"Dòng {excelRow}: Màu '{color}' bị trùng trong cùng sản phẩm."
                );

                currentGroupHasError = true;
                continue;
            }

            if (sameAsLastColor)
            {
                if (!string.IsNullOrWhiteSpace(inputVariantImage) &&
                    !string.IsNullOrWhiteSpace(lastColorGroup.VariantImageUrl) &&
                    !SameText(
                        inputVariantImage,
                        lastColorGroup.VariantImageUrl
                    ))
                {
                    errors.Add(
                        $"Dòng {excelRow}: Màu '{color}' đang có nhiều đường dẫn ảnh khác nhau."
                    );

                    currentGroupHasError = true;
                    continue;
                }

                string? finalImage =
                    lastColorGroup.VariantImageUrl ?? inputVariantImage;

                foreach (var size in sizes)
                {
                    if (lastColorGroup.Items.Any(
                        x => SameText(x.Size, size)))
                    {
                        errors.Add(
                            $"Dòng {excelRow}: Size '{size}' của màu '{color}' bị trùng."
                        );

                        currentGroupHasError = true;
                        break;
                    }

                    lastColorGroup.Items.Add((
                        excelRow,
                        size,
                        stockQuantity
                    ));
                }

                if (currentGroupHasError)
                    continue;

                currentVariants[^1] = (
                    lastColorGroup.ExcelRow,
                    lastColorGroup.Color,
                    lastColorGroup.Items,
                    finalImage
                );
            }
            else
            {
                var items = new List<(
                    int ExcelRow,
                    string Size,
                    int StockQuantity
                )>();

                foreach (var size in sizes)
                {
                    items.Add((
                        excelRow,
                        size,
                        stockQuantity
                    ));
                }

                currentVariants.Add((
                    excelRow,
                    color,
                    items,
                    inputVariantImage
                ));
            }
        }

        FinishCurrentProduct();

        // =====================================================
        // BƯỚC 2: KIỂM TRA SẢN PHẨM HỢP LỆ
        // =====================================================

        if (productGroups.Count == 0)
        {
            return BadRequest(new
            {
                message = "Không có sản phẩm hợp lệ để import.",
                totalErrors = errors.Count,
                errors
            });
        }

        // =====================================================
        // BƯỚC 3: IMPORT VÀ ĐỒNG BỘ SẢN PHẨM
        // =====================================================

        foreach (var group in productGroups)
        {
            int localImportedProducts = 0;
            int localUpdatedProducts = 0;
            int localImportedVariants = 0;
            int localUpdatedVariants = 0;
            int localDeactivatedVariants = 0;

            await using var transaction =
                await _context.Database.BeginTransactionAsync();

            try
            {
                if (group.CategoryId.HasValue)
                {
                    bool categoryExists = await _context.Categories
                        .AnyAsync(c =>
                            c.CategoryId == group.CategoryId.Value &&
                            c.IsActive
                        );

                    if (!categoryExists)
                    {
                        throw new InvalidOperationException(
                            "Danh mục không tồn tại hoặc đã bị ẩn."
                        );
                    }
                }

                // Tìm sản phẩm theo tên
                string normalizedName =
                    group.ProductName.ToLowerInvariant();

                var existingProducts = await _context.Products
                    .Where(p =>
                        p.ProductName.Trim().ToLower() == normalizedName
                    )
                    .ToListAsync();

                if (existingProducts.Count > 1)
                {
                    throw new InvalidOperationException(
                        "Có nhiều sản phẩm trùng tên trong database."
                    );
                }

                // Xử lý ảnh sản phẩm
                string? savedProductImage = null;

                if (!string.IsNullOrWhiteSpace(group.ProductImageUrl))
                {
                    savedProductImage = ProcessImagePath(
                        group.ProductImageUrl,
                        "products"
                    );
                }

                Product product;

                if (existingProducts.Count == 1)
                {
                    product = existingProducts[0];

                    product.ProductName = group.ProductName;

                    product.Description =
                        string.IsNullOrWhiteSpace(group.Description)
                            ? null
                            : Normalize(group.Description);

                    product.Price = group.Price;
                    product.CategoryId = group.CategoryId;
                    product.IsActive = true;

                    if (savedProductImage != null)
                        product.ImageUrl = savedProductImage;

                    localUpdatedProducts++;
                }
                else
                {
                    product = new Product
                    {
                        ProductName = group.ProductName,

                        Description =
                            string.IsNullOrWhiteSpace(group.Description)
                                ? null
                                : Normalize(group.Description),

                        Price = group.Price,
                        CategoryId = group.CategoryId,
                        ImageUrl = savedProductImage,
                        StockQuantity = 0,
                        IsActive = true
                    };

                    _context.Products.Add(product);

                    await _context.SaveChangesAsync();

                    localImportedProducts++;
                }

                // Lấy toàn bộ biến thể cũ
                var existingVariants = await _context.Variants
                    .Where(v => v.ProductId == product.ProductId)
                    .ToListAsync();

                var desiredKeys = new HashSet<string>(
                    StringComparer.OrdinalIgnoreCase
                );

                // ---------------------------------------------
                // THÊM HOẶC CẬP NHẬT BIẾN THỂ
                // ---------------------------------------------

                foreach (var colorGroup in group.Variants)
                {
                    string? variantImage = null;

                    if (!string.IsNullOrWhiteSpace(
                        colorGroup.VariantImageUrl))
                    {
                        variantImage = ProcessImagePath(
                            colorGroup.VariantImageUrl,
                            "variants"
                        );
                    }

                    if (string.IsNullOrWhiteSpace(variantImage))
                    {
                        var sameColorVariants = existingVariants
                            .Where(v =>
                                SameText(v.Color, colorGroup.Color) &&
                                !string.IsNullOrWhiteSpace(v.ImageUrl)
                            )
                            .ToList();

                        variantImage = sameColorVariants
                            .OrderByDescending(v =>
                                v.ImageUrl!.StartsWith(
                                    "/uploads/variants/",
                                    StringComparison.OrdinalIgnoreCase
                                )
                            )
                            .Select(v => v.ImageUrl)
                            .FirstOrDefault();
                    }

                    if (string.IsNullOrWhiteSpace(variantImage))
                    {
                        variantImage =
                            savedProductImage ?? product.ImageUrl;
                    }

                    foreach (var item in colorGroup.Items)
                    {
                        string size = item.Size;

                        string key =
                            $"{Normalize(colorGroup.Color)}\u001F{Normalize(size)}";

                        if (!desiredKeys.Add(key))
                        {
                            throw new InvalidOperationException(
                                $"Biến thể '{colorGroup.Color} - {size}' bị trùng."
                            );
                        }

                        var existingVariant = existingVariants
                            .FirstOrDefault(v =>
                                SameText(v.Color, colorGroup.Color) &&
                                SameText(v.Size, size)
                            );

                        if (existingVariant != null)
                        {
                            existingVariant.Color = colorGroup.Color;
                            existingVariant.Size = size;
                            existingVariant.StockQuantity = item.StockQuantity;

                            existingVariant.ImageUrl =
                                variantImage ?? existingVariant.ImageUrl;

                            existingVariant.IsActive = true;

                            existingVariant.SKU = GenerateVariantSku(
                                product.ProductId,
                                colorGroup.Color,
                                size
                            );

                            localUpdatedVariants++;
                        }
                        else
                        {
                            var newVariant = new Variant
                            {
                                ProductId = product.ProductId,
                                Color = colorGroup.Color,
                                Size = size,
                                StockQuantity = item.StockQuantity,
                                ImageUrl = variantImage,

                                SKU = GenerateVariantSku(
                                    product.ProductId,
                                    colorGroup.Color,
                                    size
                                ),

                                IsActive = true
                            };

                            _context.Variants.Add(newVariant);

                            localImportedVariants++;
                        }
                    }
                }

                // ---------------------------------------------
                // ẨN BIẾN THỂ KHÔNG CÒN TRONG EXCEL
                // ---------------------------------------------

                foreach (var oldVariant in existingVariants)
                {
                    string oldKey =
                        $"{Normalize(oldVariant.Color)}\u001F{Normalize(oldVariant.Size)}";

                    if (!desiredKeys.Contains(oldKey) &&
                        oldVariant.IsActive)
                    {
                        oldVariant.IsActive = false;
                        localDeactivatedVariants++;
                    }
                }

                await _context.SaveChangesAsync();

                // ---------------------------------------------
                // TÍNH LẠI TỔNG TỒN KHO
                // ---------------------------------------------

                long totalStock = await _context.Variants
                    .Where(v =>
                        v.ProductId == product.ProductId &&
                        v.IsActive
                    )
                    .Select(v => (long)v.StockQuantity)
                    .SumAsync();

                if (totalStock < 0 || totalStock > int.MaxValue)
                {
                    throw new InvalidOperationException(
                        "Tổng tồn kho sản phẩm vượt giới hạn cho phép."
                    );
                }

                product.StockQuantity = (int)totalStock;

                await _context.SaveChangesAsync();

                await transaction.CommitAsync();

                importedProducts += localImportedProducts;
                updatedProducts += localUpdatedProducts;
                importedVariants += localImportedVariants;
                updatedVariants += localUpdatedVariants;
                deactivatedVariants += localDeactivatedVariants;
            }
            catch (Exception ex)
            {
                await transaction.RollbackAsync();

                _context.ChangeTracker.Clear();

                errors.Add(
                    $"Sản phẩm '{group.ProductName}': {ex.Message}"
                );
            }
        }

        // =====================================================
        // BƯỚC 4: TRẢ KẾT QUẢ
        // =====================================================

        return Ok(new
        {
            message = errors.Count > 0
                ? "Import hoàn tất nhưng có sản phẩm bị bỏ qua do lỗi."
                : "Import và đồng bộ sản phẩm thành công.",

            importedProducts,
            updatedProducts,
            importedVariants,
            updatedVariants,
            deactivatedVariants,

            totalErrors = errors.Count,
            errors
        });
    }
}

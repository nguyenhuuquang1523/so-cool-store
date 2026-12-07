
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SoCool.Api.Data;
using SoCool.Api.DatabaseModels;
using SoCool.Api.DTOs.Order;
using System.Data;

namespace SoCool.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class OrdersController : ControllerBase
{
    private readonly SoCoolDbContext _context;

    public OrdersController(SoCoolDbContext context)
    {
        _context = context;
    }


    // Danh sách lý do khách hàng hủy đơn
    private static readonly string[] CustomerCancellationReasons =
    {
        "Đổi ý, không còn nhu cầu mua",
        "Đặt nhầm sản phẩm hoặc số lượng",
        "Tìm được sản phẩm khác phù hợp hơn",
        "Giá sản phẩm hoặc phí vận chuyển cao",
        "Muốn thay đổi địa chỉ nhận hàng",
        "Thời gian giao hàng quá lâu",
        "Lý do khác"
    };

    // Danh sách lý do Admin hủy đơn
    private static readonly string[] AdminCancellationReasons =
    {
        "Sản phẩm đã hết hàng",
        "Không thể xác nhận thông tin đơn hàng",
        "Địa chỉ giao hàng không hợp lệ",
        "Không liên hệ được với khách hàng",
        "Phát hiện đơn hàng có dấu hiệu bất thường",
        "Khách hàng yêu cầu hủy đơn",
        "Lý do khác"
    };

    // Hàm kiểm tra lý do hủy đơn
    private static bool IsValidCancellationRequest(
        string? reason,
        string? note,
        string[] allowedReasons)
    {
        if (string.IsNullOrWhiteSpace(reason))
            return false;

        string normalizedReason = reason.Trim();

        if (!allowedReasons.Contains(normalizedReason))
            return false;

        if (normalizedReason == "Lý do khác" &&
            string.IsNullOrWhiteSpace(note))
            return false;

        if (normalizedReason.Length > 100 ||
            (note?.Trim().Length ?? 0) > 500)
            return false;

        return true;
    }


// TẠO MÃ ĐƠN HÀNG TỰ ĐỘNG
private async Task<string> GenerateOrderCodeAsync(DateTime orderDate)
{
    string prefix = $"SC-{orderDate:yyyyMMdd}-";

    var lastCode = await _context.Orders
        .Where(o => o.OrderCode != null &&
                    o.OrderCode.StartsWith(prefix))
        .OrderByDescending(o => o.OrderCode)
        .Select(o => o.OrderCode)
        .FirstOrDefaultAsync();

    int nextNumber = 1;

    if (!string.IsNullOrEmpty(lastCode))
    {
        string numberPart = lastCode.Substring(prefix.Length);

        if (int.TryParse(numberPart, out int lastNumber))
        {
            nextNumber = lastNumber + 1;
        }
    }

    return $"{prefix}{nextNumber:D4}";
}

    // ĐẶT HÀNG
[HttpPost]
public async Task<IActionResult> CreateOrder(CreateOrderRequest request)
{
    // 1. Lấy UserId từ JWT
    var userIdClaim = User.FindFirst(
        ClaimTypes.NameIdentifier
    )?.Value;

    if (!int.TryParse(userIdClaim, out int userId))
    {
        return Unauthorized(new
        {
            message = "Không xác định được tài khoản."
        });
    }

    // 2. Kiểm tra thông tin nhận hàng
    if (string.IsNullOrWhiteSpace(request.CustomerName) ||
        string.IsNullOrWhiteSpace(request.Phone) ||
        string.IsNullOrWhiteSpace(request.ShippingAddress))
    {
        return BadRequest(new
        {
            message = "Vui lòng nhập đầy đủ thông tin nhận hàng."
        });
    }

    if (request.CustomerName.Trim().Length > 150 ||
        request.Phone.Trim().Length > 20 ||
        request.ShippingAddress.Trim().Length > 500)
    {
        return BadRequest(new
        {
            message = "Thông tin nhận hàng vượt quá độ dài cho phép."
        });
    }

    // 3. Kiểm tra danh sách sản phẩm được chọn
    if (request.SelectedVariantIds == null ||
        request.SelectedVariantIds.Count == 0)
    {
        return BadRequest(new
        {
            message = "Vui lòng chọn sản phẩm cần đặt hàng."
        });
    }

    var selectedIds = request.SelectedVariantIds.Distinct().ToList();

    if (selectedIds.Count != request.SelectedVariantIds.Count)
    {
        return BadRequest(new
        {
            message = "Danh sách sản phẩm được chọn không hợp lệ."
        });
    }

    // 4. Kiểm tra phương thức thanh toán
    string paymentMethod = request.PaymentMethod?.Trim() ?? "";

    if (paymentMethod != "COD" &&
        paymentMethod != "BankTransfer")
    {
        return BadRequest(new
        {
            message = "Phương thức thanh toán không hợp lệ."
        });
    }

    // 5. Lấy giỏ hàng của người đang đăng nhập
    var cart = await _context.Carts
        .Include(c => c.Cart_items)
            .ThenInclude(ci => ci.Variant)
                .ThenInclude(v => v.Product)
        .FirstOrDefaultAsync(c => c.UserId == userId);

    if (cart == null || !cart.Cart_items.Any())
    {
        return BadRequest(new
        {
            message = "Giỏ hàng đang trống."
        });
    }

    // Chỉ lấy những sản phẩm được khách hàng tích chọn
    var selectedCartItems = cart.Cart_items
        .Where(item => selectedIds.Contains(item.VariantId))
        .ToList();

    // Đảm bảo tất cả VariantId gửi lên đều thuộc giỏ hàng hiện tại
    if (selectedCartItems.Count != selectedIds.Count)
    {
        return BadRequest(new
        {
            message = "Một số sản phẩm được chọn không tồn tại trong giỏ hàng."
        });
    }

    // 6. Bắt đầu transaction
    using var transaction =
    await _context.Database.BeginTransactionAsync(
        IsolationLevel.Serializable
    );

    try
    {
        // 7. Kiểm tra sản phẩm và tồn kho được chọn
        foreach (var item in selectedCartItems)
        {
            var variant = item.Variant;

            if (variant == null ||
                variant.Product == null ||
                !variant.IsActive ||
                !variant.Product.IsActive)
            {
                return BadRequest(new
                {
                    message = "Có sản phẩm không còn kinh doanh."
                });
            }

            if (item.Quantity <= 0)
            {
                return BadRequest(new
                {
                    message = "Số lượng sản phẩm không hợp lệ."
                });
            }

            if (variant.StockQuantity < item.Quantity)
            {
                return BadRequest(new
                {
                    message = $"Sản phẩm {variant.Product.ProductName}, " +
                              $"size {variant.Size}, màu {variant.Color} " +
                              "không đủ số lượng tồn kho."
                });
            }
        }

        // 8. Tính tiền hàng từ những sản phẩm được chọn
decimal subtotal = selectedCartItems.Sum(item =>
    item.Variant.Product.Price * item.Quantity
);

// 9. Tính phí vận chuyển theo chính sách So-Cool
decimal shippingFee = subtotal >= 100000 ? 0 : 30000;

// 10. Tổng thanh toán bao gồm tiền hàng và phí vận chuyển
decimal totalAmount = subtotal + shippingFee;

DateTime orderDate = DateTime.Now;
string orderCode = await GenerateOrderCodeAsync(orderDate);

        // 9. Tạo đơn hàng
        var order = new Order
{
    UserId = userId,
    OrderCode = orderCode,
    CustomerName = request.CustomerName.Trim(),
    Phone = request.Phone.Trim(),
    ShippingAddress = request.ShippingAddress.Trim(),
    OrderDate = orderDate,

    // Thông tin tiền hàng và vận chuyển
    ShippingFee = shippingFee,
    TotalAmount = totalAmount,

    Status = "Pending",

    PaymentMethod = paymentMethod,
    PaymentStatus = paymentMethod == "COD"
        ? "Unpaid"
        : "Pending",

    PaymentDate = null
};

        _context.Orders.Add(order);

        await _context.SaveChangesAsync();

        // 10. Tạo chi tiết đơn hàng và trừ tồn kho
        foreach (var item in selectedCartItems)
        {
            var variant = item.Variant;
            var product = variant.Product;

            var orderDetail = new Order_detail
            {
                OrderId = order.OrderId,
                ProductId = product.ProductId,
                VariantId = variant.VariantId,
                Quantity = item.Quantity,
                UnitPrice = product.Price
            };

            _context.Order_details.Add(orderDetail);

            variant.StockQuantity -= item.Quantity;
        }

        // 11. Chỉ xóa sản phẩm đã đặt khỏi giỏ hàng
        _context.Cart_items.RemoveRange(selectedCartItems);

        cart.UpdatedAt = DateTime.Now;

        // 12. Lưu và hoàn tất transaction
        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return Ok(new
{
    message = "Đặt hàng thành công.",
    orderId = order.OrderId,
    orderCode = order.OrderCode,

    subtotal = subtotal,
    shippingFee = order.ShippingFee,
    totalAmount = order.TotalAmount,

    status = order.Status,
    paymentMethod = order.PaymentMethod,
    paymentStatus = order.PaymentStatus
});
    }
    catch
    {
        await transaction.RollbackAsync();

        return StatusCode(500, new
        {
            message = "Đặt hàng thất bại. Vui lòng thử lại."
        });
    }
}

// ĐẶT HÀNG TỪ CHỨC NĂNG MUA LẠI
[HttpPost("reorder")]
public async Task<IActionResult> Reorder(ReorderRequest request)
{
    // 1. Lấy UserId từ JWT
    var userIdClaim = User.FindFirst(
        ClaimTypes.NameIdentifier
    )?.Value;

    if (!int.TryParse(userIdClaim, out int userId))
    {
        return Unauthorized(new
        {
            message = "Không xác định được tài khoản."
        });
    }

    // 2. Kiểm tra thông tin nhận hàng
    if (string.IsNullOrWhiteSpace(request.CustomerName) ||
        string.IsNullOrWhiteSpace(request.Phone) ||
        string.IsNullOrWhiteSpace(request.ShippingAddress))
    {
        return BadRequest(new
        {
            message = "Vui lòng nhập đầy đủ thông tin nhận hàng."
        });
    }

    if (request.CustomerName.Trim().Length > 150 ||
        request.Phone.Trim().Length > 20 ||
        request.ShippingAddress.Trim().Length > 500)
    {
        return BadRequest(new
        {
            message = "Thông tin nhận hàng vượt quá độ dài cho phép."
        });
    }

    // 3. Kiểm tra danh sách sản phẩm
    if (request.Items == null || request.Items.Count == 0)
    {
        return BadRequest(new
        {
            message = "Không có sản phẩm để mua lại."
        });
    }

    if (request.Items.Any(i => i.VariantId <= 0 || i.Quantity <= 0))
    {
        return BadRequest(new
        {
            message = "Sản phẩm hoặc số lượng không hợp lệ."
        });
    }

    // Không cho phép một VariantId xuất hiện nhiều lần
    if (request.Items
        .GroupBy(i => i.VariantId)
        .Any(g => g.Count() > 1))
    {
        return BadRequest(new
        {
            message = "Danh sách sản phẩm bị trùng."
        });
    }

    // 4. Kiểm tra phương thức thanh toán
    string paymentMethod = request.PaymentMethod?.Trim() ?? "";

    if (paymentMethod != "COD" &&
        paymentMethod != "BankTransfer")
    {
        return BadRequest(new
        {
            message = "Phương thức thanh toán không hợp lệ."
        });
    }

    // 5. Lấy thông tin các biến thể sản phẩm trực tiếp từ database
    var variantIds = request.Items
        .Select(i => i.VariantId)
        .ToList();

    var variants = await _context.Variants
        .Include(v => v.Product)
        .Where(v => variantIds.Contains(v.VariantId))
        .ToListAsync();

    if (variants.Count != variantIds.Count)
    {
        return BadRequest(new
        {
            message = "Một số sản phẩm không còn tồn tại."
        });
    }

    // 6. Kiểm tra trạng thái sản phẩm và tồn kho
    foreach (var item in request.Items)
    {
        var variant = variants.First(
            v => v.VariantId == item.VariantId
        );

        if (variant.Product == null ||
            !variant.IsActive ||
            !variant.Product.IsActive)
        {
            return BadRequest(new
            {
                message = "Có sản phẩm không còn kinh doanh."
            });
        }

        if (variant.StockQuantity < item.Quantity)
        {
            return BadRequest(new
            {
                message = $"Sản phẩm {variant.Product.ProductName}, " +
                          $"size {variant.Size}, màu {variant.Color} " +
                          "không đủ số lượng tồn kho."
            });
        }
    }

    // 7. Bắt đầu transaction
    using var transaction =
    await _context.Database.BeginTransactionAsync(
        IsolationLevel.Serializable
    );

    try
    {
        // 8. Tính tiền hàng
        decimal subtotal = 0;

        foreach (var item in request.Items)
        {
            var variant = variants.First(
                v => v.VariantId == item.VariantId
            );

            subtotal += variant.Product.Price * item.Quantity;
        }

        // 9. Tính phí vận chuyển
        decimal shippingFee = subtotal >= 100000 ? 0 : 30000;

        decimal totalAmount = subtotal + shippingFee;

        DateTime orderDate = DateTime.Now;
        string orderCode = await GenerateOrderCodeAsync(orderDate);

        // 10. Tạo đơn hàng
        var order = new Order
        {
            UserId = userId,
            OrderCode = orderCode,
            CustomerName = request.CustomerName.Trim(),
            Phone = request.Phone.Trim(),
            ShippingAddress = request.ShippingAddress.Trim(),
            OrderDate = orderDate,

            ShippingFee = shippingFee,
            TotalAmount = totalAmount,

            Status = "Pending",

            PaymentMethod = paymentMethod,
            PaymentStatus = paymentMethod == "COD"
                ? "Unpaid"
                : "Pending",

            PaymentDate = null
        };

        _context.Orders.Add(order);

        await _context.SaveChangesAsync();

        // 11. Tạo chi tiết đơn hàng và trừ tồn kho
        foreach (var item in request.Items)
        {
            var variant = variants.First(
                v => v.VariantId == item.VariantId
            );

            var detail = new Order_detail
            {
                OrderId = order.OrderId,
                ProductId = variant.Product.ProductId,
                VariantId = variant.VariantId,
                Quantity = item.Quantity,
                UnitPrice = variant.Product.Price
            };

            _context.Order_details.Add(detail);

            variant.StockQuantity -= item.Quantity;
        }

        // 12. Lưu dữ liệu
        // Không xóa hoặc thay đổi Cart_items
        await _context.SaveChangesAsync();

        await transaction.CommitAsync();

        return Ok(new
        {
            message = "Mua lại thành công.",
            orderId = order.OrderId,
            orderCode = order.OrderCode,
            subtotal = subtotal,
            shippingFee = shippingFee,
            totalAmount = totalAmount,
            status = order.Status,
            paymentMethod = order.PaymentMethod,
            paymentStatus = order.PaymentStatus
        });
    }
    catch
    {
        await transaction.RollbackAsync();

        return StatusCode(500, new
        {
            message = "Mua lại thất bại. Vui lòng thử lại."
        });
    }
}

    // LẤY DANH SÁCH ĐƠN HÀNG CỦA NGƯỜI ĐANG ĐĂNG NHẬP
    [HttpGet]
    public async Task<IActionResult> GetMyOrders()
    {
        var userIdClaim = User.FindFirst(
            ClaimTypes.NameIdentifier
        )?.Value;

        if (!int.TryParse(userIdClaim, out int userId))
        {
            return Unauthorized(new
            {
                message = "Không xác định được tài khoản."
            });
        }

        var orders = await _context.Orders
            .Where(o => o.UserId == userId)
            .OrderByDescending(o => o.OrderDate)
            .Select(o => new
            {
                o.OrderId,
                o.OrderCode,
                o.CustomerName,
                o.Phone,
                o.ShippingAddress,
                o.OrderDate,
                Subtotal = o.TotalAmount - o.ShippingFee,
                o.ShippingFee,
                o.TotalAmount,
                o.Status,
                o.CancellationReason,
                o.CancellationNote,
                o.CancelledAt,
                o.CancelledBy,
                o.PaymentMethod,
                o.PaymentStatus,
                o.PaymentDate,
                ProductCount = o.Order_details.Count()
            })
            .ToListAsync();

        return Ok(orders);
    }

    // XEM CHI TIẾT MỘT ĐƠN HÀNG
    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetOrderDetail(int id)
    {
        var userIdClaim = User.FindFirst(
            ClaimTypes.NameIdentifier
        )?.Value;

        if (!int.TryParse(userIdClaim, out int userId))
        {
            return Unauthorized(new
            {
                message = "Không xác định được tài khoản."
            });
        }

        var order = await _context.Orders
            .Where(o => o.OrderId == id && o.UserId == userId)
            .Select(o => new
            {
                o.OrderId,
                o.OrderCode,
                o.CustomerName,
                o.Phone,
                o.ShippingAddress,
                o.OrderDate,
                Subtotal = o.TotalAmount - o.ShippingFee,
                o.ShippingFee,
                o.TotalAmount,
                o.Status,
                o.CancellationReason,
                o.CancellationNote,
                o.CancelledAt,
                o.CancelledBy,
                o.PaymentMethod,
                o.PaymentStatus,
                o.PaymentDate,

                Details = o.Order_details.Select(d => new
                {
                    d.OrderDetailId,
                    d.ProductId,
                    ProductName = d.Product.ProductName,
                    ImageUrl = d.Product.ImageUrl,
                    d.VariantId,
                    Size = d.Variant != null ? d.Variant.Size : null,
                    Color = d.Variant != null ? d.Variant.Color : null,
                    d.Quantity,
                    d.UnitPrice,
                    Subtotal = d.Quantity * d.UnitPrice
                }).ToList()
            })
            .FirstOrDefaultAsync();

        if (order == null)
        {
            return NotFound(new
            {
                message = "Không tìm thấy đơn hàng."
            });
        }

        return Ok(order);
    }


    // KHÁCH HỦY ĐƠN HÀNG
    [HttpPost("{id:int}/cancel")]
    public async Task<IActionResult> CancelOrder(
        int id,
        [FromBody] CancelOrderRequest request)
        {
        // 1. Lấy UserId từ JWT
        var userIdClaim = User.FindFirst(
            ClaimTypes.NameIdentifier
        )?.Value;

        if (!int.TryParse(userIdClaim, out int userId))
        {
            return Unauthorized(new
            {
                message = "Không xác định được tài khoản."
            });
        }

        // Kiểm tra dữ liệu yêu cầu hủy
        if (request == null ||
            !IsValidCancellationRequest(
                request.CancellationReason,
                request.CancellationNote,
                CustomerCancellationReasons))
        {
            return BadRequest(new
            {
                message = "Vui lòng chọn lý do hủy hợp lệ. " +
                        "Nếu chọn lý do khác, vui lòng nhập ghi chú."
            });
        }

        // Bắt đầu transaction trước khi đọc đơn hàng
        await using var transaction =
            await _context.Database.BeginTransactionAsync(
                IsolationLevel.Serializable
            );

        // Tìm đơn hàng thuộc tài khoản đang đăng nhập
        var order = await _context.Orders
            .Include(o => o.Order_details)
                .ThenInclude(d => d.Variant)
            .FirstOrDefaultAsync(o =>
                o.OrderId == id && o.UserId == userId
            );

        if (order == null)
        {
            return NotFound(new
            {
                message = "Không tìm thấy đơn hàng."
            });
        }

        // Chỉ cho phép hủy khi đơn đang chờ xác nhận
        // hoặc đã được xác nhận
        if (order.Status != "Pending" &&
            order.Status != "Confirmed")
        {
            return BadRequest(new
            {
                message = "Đơn hàng hiện tại không thể hủy."
            });
        }

        try
        {
            // 5. Hoàn lại số lượng sản phẩm vào kho
            foreach (var detail in order.Order_details)
            {
                if (detail.Variant == null)
                {
                    throw new InvalidOperationException(
                        "Không tìm thấy biến thể sản phẩm của đơn hàng."
                    );
                }

                detail.Variant.StockQuantity += detail.Quantity;
            }

            // 6. Cập nhật trạng thái đơn hàng
            // Cập nhật trạng thái và thông tin hủy đơn
            order.Status = "Cancelled";
            order.CancellationReason = request.CancellationReason!.Trim();
            order.CancellationNote = request.CancellationNote?.Trim();
            order.CancelledAt = DateTime.Now;
            order.CancelledBy = "Customer";

            // Không tự ý thay đổi PaymentStatus.
            // Nếu đã thanh toán chuyển khoản, cần xử lý hoàn tiền riêng.

            await _context.SaveChangesAsync();

            // 7. Hoàn tất transaction
            await transaction.CommitAsync();

            return Ok(new
            {
                message = "Hủy đơn hàng thành công.",
                orderId = order.OrderId,
                status = order.Status,
                paymentStatus = order.PaymentStatus
            });
        }
        catch
        {
            await transaction.RollbackAsync();

            return StatusCode(500, new
            {
                message = "Hủy đơn hàng thất bại. Vui lòng thử lại."
            });
        }
    }

// KHÁCH XÁC NHẬN ĐÃ NHẬN HÀNG
[HttpPost("{id:int}/confirm-received")]
public async Task<IActionResult> ConfirmReceived(int id)
{
    var userIdClaim = User.FindFirst(
        ClaimTypes.NameIdentifier
    )?.Value;

    if (!int.TryParse(userIdClaim, out int userId))
    {
        return Unauthorized(new
        {
            message = "Không xác định được tài khoản."
        });
    }

    var order = await _context.Orders
        .FirstOrDefaultAsync(o =>
            o.OrderId == id && o.UserId == userId
        );

    if (order == null)
    {
        return NotFound(new
        {
            message = "Không tìm thấy đơn hàng."
        });
    }

    if (order.Status != "Delivered")
    {
        return BadRequest(new
        {
            message = "Chỉ có thể xác nhận đơn hàng đã giao."
        });
    }

    order.Status = "Completed";

    await _context.SaveChangesAsync();

    return Ok(new
    {
        message = "Xác nhận nhận hàng thành công.",
        orderId = order.OrderId,
        status = order.Status
    });
}


    // ==========================================
    // API QUẢN LÝ ĐƠN HÀNG DÀNH CHO ADMIN
    // ==========================================

    // 1. ADMIN LẤY TẤT CẢ ĐƠN HÀNG
    [Authorize(Roles = "Admin")]
    [HttpGet("admin")]
    public async Task<IActionResult> GetAllOrdersForAdmin()
    {
        var orders = await _context.Orders
            .OrderByDescending(o => o.OrderDate)
            .Select(o => new
            {
                o.OrderId,
                o.OrderCode,
                o.UserId,
                o.CustomerName,
                o.Phone,
                o.ShippingAddress,
                o.OrderDate,

                Subtotal = o.TotalAmount - o.ShippingFee,
                o.ShippingFee,
                o.TotalAmount,

                o.Status,
                o.CancellationReason,
                o.CancellationNote,
                o.CancelledAt,
                o.CancelledBy,
                o.PaymentMethod,
                o.PaymentStatus,
                o.PaymentDate,

                ProductCount = o.Order_details.Count()
            })
            .ToListAsync();

        return Ok(orders);
    }


    // 2. ADMIN XEM CHI TIẾT ĐƠN HÀNG
    [Authorize(Roles = "Admin")]
    [HttpGet("admin/{id:int}")]
    public async Task<IActionResult> GetOrderDetailForAdmin(int id)
    {
        var order = await _context.Orders
            .Where(o => o.OrderId == id)
            .Select(o => new
            {
                o.OrderId,
                o.OrderCode,
                o.UserId,
                o.CustomerName,
                o.Phone,
                o.ShippingAddress,
                o.OrderDate,

                Subtotal = o.TotalAmount - o.ShippingFee,
                o.ShippingFee,
                o.TotalAmount,

                o.Status,
                o.CancellationReason,
                o.CancellationNote,
                o.CancelledAt,
                o.CancelledBy,
                o.PaymentMethod,
                o.PaymentStatus,
                o.PaymentDate,

                Details = o.Order_details.Select(d => new
                {
                    d.OrderDetailId,
                    d.ProductId,
                    ProductName = d.Product.ProductName,
                    ImageUrl = d.Product.ImageUrl,

                    d.VariantId,
                    Size = d.Variant != null
                        ? d.Variant.Size
                        : null,

                    Color = d.Variant != null
                        ? d.Variant.Color
                        : null,

                    d.Quantity,
                    d.UnitPrice,

                    Subtotal = d.Quantity * d.UnitPrice
                }).ToList()
            })
            .FirstOrDefaultAsync();

        if (order == null)
        {
            return NotFound(new
            {
                message = "Không tìm thấy đơn hàng."
            });
        }

        return Ok(order);
    }


    // 3. ADMIN CẬP NHẬT TRẠNG THÁI ĐƠN HÀNG
    [Authorize(Roles = "Admin")]
    [HttpPut("admin/{id:int}/status")]
    public async Task<IActionResult> UpdateOrderStatus(
        int id,
        [FromBody] UpdateOrderStatusRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Status))
        {
            return BadRequest(new
            {
                message = "Vui lòng chọn trạng thái đơn hàng."
            });
        }

        string newStatus = request.Status.Trim();

        // Chỉ chấp nhận các trạng thái đã sử dụng trong hệ thống
        string[] allowedStatuses =
        {
            "Pending",
            "Confirmed",
            "Preparing",
            "Shipping",
            "Completed",
            "Cancelled"
        };

        string? normalizedStatus = allowedStatuses
            .FirstOrDefault(s =>
                s.Equals(newStatus, StringComparison.OrdinalIgnoreCase));

        if (normalizedStatus == null)
        {
            return BadRequest(new
            {
                message = "Trạng thái đơn hàng không hợp lệ."
            });
        }

        newStatus = normalizedStatus;

        // Nếu Admin hủy đơn thì bắt buộc phải có lý do
if (newStatus == "Cancelled" &&
    !IsValidCancellationRequest(
        request.CancellationReason,
        request.CancellationNote,
        AdminCancellationReasons))
{
    return BadRequest(new
    {
        message = "Vui lòng chọn lý do hủy hợp lệ. " +
                  "Nếu chọn lý do khác, vui lòng nhập ghi chú."
    });
}

        // Bắt đầu transaction để đảm bảo cập nhật trạng thái
        // và tồn kho được thực hiện đồng thời
        using var transaction =
            await _context.Database.BeginTransactionAsync();

        try
        {
            var order = await _context.Orders
                .Include(o => o.Order_details)
                    .ThenInclude(d => d.Variant)
                .FirstOrDefaultAsync(o => o.OrderId == id);

            if (order == null)
            {
                return NotFound(new
                {
                    message = "Không tìm thấy đơn hàng."
                });
            }

            string oldStatus = order.Status;

            if (oldStatus == newStatus)
            {
                return BadRequest(new
                {
                    message = "Đơn hàng đang ở trạng thái này."
                });
            }

            // Đơn chuyển khoản chưa thanh toán không được chuyển sang xử lý
if (order.PaymentMethod == "BankTransfer" &&
    order.PaymentStatus != "Paid" &&
    newStatus != "Cancelled")
{
    return BadRequest(new
    {
        message = "Đơn hàng chưa thanh toán. Vui lòng xác nhận thanh toán trước khi xử lý đơn hàng."
    });
}

            // Kiểm tra quy trình chuyển trạng thái
            bool isValidTransition =
                (oldStatus == "Pending" &&
                    (newStatus == "Confirmed" ||
                     newStatus == "Cancelled"))

                || (oldStatus == "Confirmed" &&
                    (newStatus == "Preparing" ||
                     newStatus == "Cancelled"))

                || (oldStatus == "Preparing" &&
                    (newStatus == "Shipping" ||
                     newStatus == "Cancelled"))

                || (oldStatus == "Shipping" &&
                    newStatus == "Completed");

            if (!isValidTransition)
            {
                return BadRequest(new
                {
                    message = $"Không thể chuyển đơn hàng từ " +
                              $"{oldStatus} sang {newStatus}."
                });
            }

            // Nếu Admin hủy đơn, hoàn lại tồn kho
            // Chỉ hoàn kho khi đơn được hủy trước khi chuyển sang Shipping.
            if (newStatus == "Cancelled")
            {
                foreach (var detail in order.Order_details)
                {
                    if (detail.Variant == null)
                    {
                        return BadRequest(new
                        {
                            message = "Không tìm thấy biến thể sản phẩm " +
                                      "để hoàn lại tồn kho."
                        });
                    }

                    detail.Variant.StockQuantity += detail.Quantity;
                }
            }

                // Cập nhật trạng thái
                order.Status = newStatus;

                // Lưu thông tin nếu Admin hủy đơn
                if (newStatus == "Cancelled")
                {
                    order.CancellationReason =
                        request.CancellationReason!.Trim();

                    order.CancellationNote =
                        request.CancellationNote?.Trim();

                    order.CancelledAt = DateTime.Now;
                    order.CancelledBy = "Admin";
                }

            await _context.SaveChangesAsync();

            await transaction.CommitAsync();

            return Ok(new
            {
                message = "Cập nhật trạng thái đơn hàng thành công.",
                orderId = order.OrderId,
                orderCode = order.OrderCode,
                oldStatus = oldStatus,
                newStatus = order.Status,
                paymentStatus = order.PaymentStatus
            });
        }
        catch (Exception ex)
{
    await transaction.RollbackAsync();

    // Hiển thị lỗi chi tiết trong cửa sổ chạy Backend
    Console.WriteLine("========== LỖI CẬP NHẬT ĐƠN HÀNG ==========");
    Console.WriteLine(ex.ToString());
    Console.WriteLine("==========================================");

    return StatusCode(500, new
    {
        message = "Cập nhật đơn hàng thất bại.",
        detail = ex.GetBaseException().Message
    });
}
    }

    [Authorize(Roles = "Admin")]
[HttpPut("admin/{id:int}/confirm-payment")]
public async Task<IActionResult> ConfirmPayment(int id)
{
    await using var transaction =
        await _context.Database.BeginTransactionAsync(
            IsolationLevel.Serializable
        );

    try
    {
        var order = await _context.Orders
            .FirstOrDefaultAsync(o => o.OrderId == id);

        if (order == null)
        {
            return NotFound(new
            {
                message = "Không tìm thấy đơn hàng."
            });
        }

        if (order.PaymentMethod != "BankTransfer")
        {
            return BadRequest(new
            {
                message = "Đơn hàng này không thanh toán chuyển khoản."
            });
        }

        if (order.PaymentStatus == "Paid")
        {
            return BadRequest(new
            {
                message = "Đơn hàng đã được thanh toán."
            });
        }

        if (order.Status != "Pending")
        {
            return BadRequest(new
            {
                message = "Không thể xác nhận thanh toán ở trạng thái đơn hàng hiện tại."
            });
        }

        // Kiểm tra thời hạn thanh toán 24 giờ
        if (DateTime.Now >= order.OrderDate.AddHours(24))
        {
            return BadRequest(new
            {
                message = "Đơn hàng đã quá thời hạn thanh toán 24 tiếng."
            });
        }

        order.PaymentStatus = "Paid";
        order.PaymentDate = DateTime.Now;
        order.Status = "Confirmed";

        await _context.SaveChangesAsync();
        await transaction.CommitAsync();

        return Ok(new
        {
            message = "Đã xác nhận nhận tiền và xác nhận đơn hàng."
        });
    }
    catch (Exception ex)
    {
        await transaction.RollbackAsync();

        Console.WriteLine(
            $"Lỗi xác nhận thanh toán: {ex}"
        );

        return StatusCode(500, new
        {
            message = "Xác nhận thanh toán thất bại."
        });
    }
}
}

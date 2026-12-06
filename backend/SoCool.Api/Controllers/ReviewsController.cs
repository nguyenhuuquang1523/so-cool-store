
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SoCool.Api.Data;
using SoCool.Api.DatabaseModels;
using SoCool.Api.DTOs.Review;

namespace SoCool.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ReviewsController : ControllerBase
{
    private readonly SoCoolDbContext _context;

    public ReviewsController(SoCoolDbContext context)
    {
        _context = context;
    }

    // LẤY DANH SÁCH ĐÁNH GIÁ CỦA SẢN PHẨM
    
[HttpGet("product/{productId:int}")]
[AllowAnonymous]
public async Task<IActionResult> GetProductReviews(int productId)
{
    var productExists = await _context.Products
        .AnyAsync(p => p.ProductId == productId);

    if (!productExists)
        return NotFound(new { message = "Không tìm thấy sản phẩm." });

    var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;

    int? currentUserId = int.TryParse(userIdClaim, out int parsedUserId)
        ? parsedUserId
        : null;

    var reviews = await _context.Reviews
        .Where(r => r.ProductId == productId)
        .OrderByDescending(r => r.CreatedAt)
        .Select(r => new
        {
            r.ReviewId,
            r.ProductId,
            r.OrderId,
            r.Rating,
            r.Comment,
            r.CreatedAt,
            r.VariantId,

            CustomerName = r.User.FullName,
            CustomerAvatar = r.User.Avatar,

            // Lấy màu và size chính xác của biến thể được đánh giá
PurchasedColor = r.Variant != null
    ? r.Variant.Color
    : null,

PurchasedSize = r.Variant != null
    ? r.Variant.Size
    : null,

            IsMine = currentUserId.HasValue &&
                     r.UserId == currentUserId.Value
        })
        .ToListAsync();

    double averageRating = reviews.Count > 0
        ? reviews.Average(r => r.Rating)
        : 0;

    return Ok(new
    {
        productId,
        averageRating = Math.Round(averageRating, 1),
        reviewCount = reviews.Count,
        reviews
    });
}


    // TẠO ĐÁNH GIÁ THEO BIẾN THỂ
[HttpPost]
[Authorize]
public async Task<IActionResult> CreateReview(
    CreateReviewRequest request)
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

    if (request.ProductId <= 0 ||
        request.VariantId <= 0 ||
        request.OrderId <= 0)
    {
        return BadRequest(new
        {
            message = "Thông tin sản phẩm, biến thể hoặc đơn hàng không hợp lệ."
        });
    }

    if (request.Rating < 1 || request.Rating > 5)
    {
        return BadRequest(new
        {
            message = "Số sao đánh giá phải từ 1 đến 5."
        });
    }

    if (request.Comment?.Length > 1000)
    {
        return BadRequest(new
        {
            message = "Nội dung đánh giá không được vượt quá 1000 ký tự."
        });
    }

    // Kiểm tra đơn hàng thuộc về người đang đăng nhập
    var order = await _context.Orders
        .FirstOrDefaultAsync(o =>
            o.OrderId == request.OrderId &&
            o.UserId == userId
        );

    if (order == null)
    {
        return NotFound(new
        {
            message = "Không tìm thấy đơn hàng."
        });
    }

    // Chỉ cho phép đánh giá khi đơn hàng hoàn thành
    if (order.Status != "Completed")
    {
        return BadRequest(new
        {
            message = "Bạn chỉ có thể đánh giá khi đơn hàng đã hoàn thành."
        });
    }

    // Kiểm tra biến thể có thuộc sản phẩm không
    var variantExists = await _context.Variants
        .AnyAsync(v =>
            v.VariantId == request.VariantId &&
            v.ProductId == request.ProductId
        );

    if (!variantExists)
    {
        return BadRequest(new
        {
            message = "Biến thể không thuộc sản phẩm này."
        });
    }

    // Kiểm tra khách hàng đã mua đúng biến thể trong đơn hàng chưa
    var variantPurchased = await _context.Order_details
        .AnyAsync(d =>
            d.OrderId == request.OrderId &&
            d.ProductId == request.ProductId &&
            d.VariantId == request.VariantId
        );

    if (!variantPurchased)
    {
        return BadRequest(new
        {
            message = "Bạn chưa mua biến thể này trong đơn hàng."
        });
    }

    // Mỗi biến thể trong một đơn hàng chỉ được đánh giá một lần
    var alreadyReviewed = await _context.Reviews
        .AnyAsync(r =>
            r.UserId == userId &&
            r.OrderId == request.OrderId &&
            r.VariantId == request.VariantId
        );

    if (alreadyReviewed)
    {
        return Conflict(new
        {
            message = "Bạn đã đánh giá biến thể này trong đơn hàng."
        });
    }

    var review = new Review
    {
        UserId = userId,
        ProductId = request.ProductId,
        VariantId = request.VariantId,
        OrderId = request.OrderId,
        Rating = request.Rating,
        Comment = request.Comment?.Trim(),
        CreatedAt = DateTime.Now
    };

    _context.Reviews.Add(review);

    await _context.SaveChangesAsync();

    return Ok(new
    {
        message = "Đánh giá biến thể sản phẩm thành công.",
        reviewId = review.ReviewId,
        productId = review.ProductId,
        variantId = review.VariantId,
        orderId = review.OrderId,
        rating = review.Rating,
        comment = review.Comment,
        createdAt = review.CreatedAt
    });
}

    // SỬA ĐÁNH GIÁ CỦA CHÍNH MÌNH
    [HttpPut("{id:int}")]
    [Authorize]
    public async Task<IActionResult> UpdateReview(
        int id,
        UpdateReviewRequest request)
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

        if (request.Rating < 1 || request.Rating > 5)
        {
            return BadRequest(new
            {
                message = "Số sao đánh giá phải từ 1 đến 5."
            });
        }

        if (request.Comment?.Length > 1000)
        {
            return BadRequest(new
            {
                message = "Nội dung đánh giá không được vượt quá 1000 ký tự."
            });
        }

        var review = await _context.Reviews
            .FirstOrDefaultAsync(r =>
                r.ReviewId == id &&
                r.UserId == userId
            );

        if (review == null)
        {
            return NotFound(new
            {
                message = "Không tìm thấy đánh giá của bạn."
            });
        }

        review.Rating = request.Rating;
        review.Comment = request.Comment?.Trim();

        await _context.SaveChangesAsync();

        return Ok(new
        {
            message = "Cập nhật đánh giá thành công.",
            reviewId = review.ReviewId,
            rating = review.Rating,
            comment = review.Comment
        });
    }

    // XÓA ĐÁNH GIÁ CỦA CHÍNH MÌNH
    [HttpDelete("{id:int}")]
    [Authorize]
    public async Task<IActionResult> DeleteReview(int id)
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

        var review = await _context.Reviews
            .FirstOrDefaultAsync(r =>
                r.ReviewId == id &&
                r.UserId == userId
            );

        if (review == null)
        {
            return NotFound(new
            {
                message = "Không tìm thấy đánh giá của bạn."
            });
        }

        _context.Reviews.Remove(review);
        await _context.SaveChangesAsync();

        return Ok(new
        {
            message = "Xóa đánh giá thành công."
        });
    }
}

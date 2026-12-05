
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

            CustomerName = r.User.FullName,
            CustomerAvatar = r.User.Avatar,

            // Lấy màu và size từ chi tiết đơn hàng
            PurchasedColor = _context.Order_details
                .Where(od =>
                    od.OrderId == r.OrderId &&
                    od.ProductId == r.ProductId)
                .Select(od => od.Variant != null
                    ? od.Variant.Color
                    : null)
                .FirstOrDefault(),

            PurchasedSize = _context.Order_details
                .Where(od =>
                    od.OrderId == r.OrderId &&
                    od.ProductId == r.ProductId)
                .Select(od => od.Variant != null
                    ? od.Variant.Size
                    : null)
                .FirstOrDefault(),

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


    // TẠO ĐÁNH GIÁ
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

        if (request.ProductId <= 0 || request.OrderId <= 0)
        {
            return BadRequest(new
            {
                message = "Thông tin sản phẩm hoặc đơn hàng không hợp lệ."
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

        // Kiểm tra sản phẩm có nằm trong đơn hàng không
        var productPurchased = await _context.Order_details
            .AnyAsync(d =>
                d.OrderId == request.OrderId &&
                d.ProductId == request.ProductId
            );

        if (!productPurchased)
        {
            return BadRequest(new
            {
                message = "Sản phẩm không thuộc đơn hàng này."
            });
        }

        // Kiểm tra đã đánh giá sản phẩm trong đơn hàng chưa
        var alreadyReviewed = await _context.Reviews
            .AnyAsync(r =>
                r.UserId == userId &&
                r.ProductId == request.ProductId &&
                r.OrderId == request.OrderId
            );

        if (alreadyReviewed)
        {
            return Conflict(new
            {
                message = "Bạn đã đánh giá sản phẩm này trong đơn hàng."
            });
        }

        var review = new Review
        {
            UserId = userId,
            ProductId = request.ProductId,
            OrderId = request.OrderId,
            Rating = request.Rating,
            Comment = request.Comment?.Trim(),
            CreatedAt = DateTime.Now
        };

        _context.Reviews.Add(review);
        await _context.SaveChangesAsync();

        return Ok(new
        {
            message = "Đánh giá sản phẩm thành công.",
            reviewId = review.ReviewId,
            productId = review.ProductId,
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

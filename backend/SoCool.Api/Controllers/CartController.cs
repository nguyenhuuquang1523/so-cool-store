
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SoCool.Api.Data;
using SoCool.Api.DatabaseModels;

namespace SoCool.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class CartController : ControllerBase
{
    private readonly SoCoolDbContext _context;

    public CartController(SoCoolDbContext context)
    {
        _context = context;
    }

    // Lấy UserId từ JWT Token
    private int GetUserId()
    {
        var userId = User.FindFirstValue(
            ClaimTypes.NameIdentifier);

        return int.Parse(userId!);
    }

    // Tìm giỏ hàng của người dùng, nếu chưa có thì tạo mới
    private async Task<Cart> GetOrCreateCart(int userId)
    {
        var cart = await _context.Carts
            .FirstOrDefaultAsync(c => c.UserId == userId);

        if (cart == null)
        {
            cart = new Cart
            {
                UserId = userId,
                CreatedAt = DateTime.Now,
                UpdatedAt = DateTime.Now
            };

            _context.Carts.Add(cart);
            await _context.SaveChangesAsync();
        }

        return cart;
    }

    // 1. XEM GIỎ HÀNG
    [HttpGet]
    public async Task<IActionResult> GetCart()
    {
        int userId = GetUserId();

        var cart = await GetOrCreateCart(userId);

        var items = await _context.Cart_items
            .Where(ci => ci.CartId == cart.CartId)
            .Include(ci => ci.Variant)
                .ThenInclude(v => v.Product)
            .Select(ci => new
            {
                ci.CartItemId,
                ci.VariantId,
                ProductId = ci.Variant.ProductId,
                ProductName = ci.Variant.Product.ProductName,
                ImageUrl = ci.Variant.Product.ImageUrl,
                VariantImageUrl = ci.Variant.ImageUrl,  
                Size = ci.Variant.Size,
                Color = ci.Variant.Color,
                Quantity = ci.Quantity,
                UnitPrice = ci.UnitPrice,
                TotalPrice = ci.Quantity * ci.UnitPrice,
                StockQuantity = ci.Variant.StockQuantity
            })
            .ToListAsync();

        return Ok(new
        {
            CartId = cart.CartId,
            Items = items,
            TotalQuantity = items.Sum(i => i.Quantity),
            TotalAmount = items.Sum(i => i.TotalPrice)
        });
    }

    // 2. THÊM SẢN PHẨM VÀO GIỎ HÀNG
    [HttpPost("add")]
    public async Task<IActionResult> AddToCart(
        [FromBody] AddCartItemRequest request)
    {
        if (request.Quantity <= 0)
        {
            return BadRequest(new
            {
                message = "Số lượng phải lớn hơn 0."
            });
        }

        int userId = GetUserId();

        // Tìm biến thể sản phẩm
        var variant = await _context.Variants
            .Include(v => v.Product)
            .FirstOrDefaultAsync(v =>
                v.VariantId == request.VariantId);

        if (variant == null ||
            !variant.IsActive ||
            !variant.Product.IsActive)
        {
            return NotFound(new
            {
                message = "Sản phẩm hoặc biến thể không tồn tại."
            });
        }

        var cart = await GetOrCreateCart(userId);

        // Kiểm tra sản phẩm đã có trong giỏ chưa
        var cartItem = await _context.Cart_items
            .FirstOrDefaultAsync(ci =>
                ci.CartId == cart.CartId &&
                ci.VariantId == request.VariantId);

        int currentQuantity = cartItem?.Quantity ?? 0;
        int newQuantity = currentQuantity + request.Quantity;

        // Kiểm tra tồn kho
        if (newQuantity > variant.StockQuantity)
        {
            return BadRequest(new
            {
                message = "Số lượng vượt quá số lượng tồn kho.",
                AvailableStock = variant.StockQuantity
            });
        }

        if (cartItem == null)
        {
            cartItem = new Cart_item
            {
                CartId = cart.CartId,
                VariantId = variant.VariantId,
                Quantity = request.Quantity,
                UnitPrice = variant.Product.Price
            };

            _context.Cart_items.Add(cartItem);
        }
        else
        {
            cartItem.Quantity = newQuantity;
        }

        cart.UpdatedAt = DateTime.Now;

        await _context.SaveChangesAsync();

        return Ok(new
        {
            message = "Đã thêm sản phẩm vào giỏ hàng."
        });
    }

    // 3. CẬP NHẬT SỐ LƯỢNG
    [HttpPut("update/{variantId}")]
    public async Task<IActionResult> UpdateCartItem(
        int variantId,
        [FromBody] UpdateCartItemRequest request)
    {
        if (request.Quantity <= 0)
        {
            return BadRequest(new
            {
                message = "Số lượng phải lớn hơn 0."
            });
        }

        int userId = GetUserId();

        var cart = await GetOrCreateCart(userId);

        var cartItem = await _context.Cart_items
            .Include(ci => ci.Variant)
            .FirstOrDefaultAsync(ci =>
                ci.CartId == cart.CartId &&
                ci.VariantId == variantId);

        if (cartItem == null)
        {
            return NotFound(new
            {
                message = "Không tìm thấy sản phẩm trong giỏ hàng."
            });
        }

        if (request.Quantity > cartItem.Variant.StockQuantity)
        {
            return BadRequest(new
            {
                message = "Số lượng vượt quá tồn kho.",
                AvailableStock = cartItem.Variant.StockQuantity
            });
        }

        cartItem.Quantity = request.Quantity;
        cart.UpdatedAt = DateTime.Now;

        await _context.SaveChangesAsync();

        return Ok(new
        {
            message = "Cập nhật số lượng thành công."
        });
    }


    // 4. ĐỔI MÀU / SIZE SẢN PHẨM TRONG GIỎ HÀNG
    [HttpPut("change-variant/{variantId}")]
    public async Task<IActionResult> ChangeCartItemVariant(
        int variantId,
        [FromBody] ChangeCartVariantRequest request)
    {
        int userId = GetUserId();

        if (request.NewVariantId <= 0)
        {
            return BadRequest(new
            {
                message = "Biến thể mới không hợp lệ."
            });
        }

        var cart = await GetOrCreateCart(userId);

        // Tìm dòng sản phẩm hiện tại trong giỏ
        var oldItem = await _context.Cart_items
            .Include(ci => ci.Variant)
            .FirstOrDefaultAsync(ci =>
                ci.CartId == cart.CartId &&
                ci.VariantId == variantId);

        if (oldItem == null)
        {
            return NotFound(new
            {
                message = "Không tìm thấy sản phẩm trong giỏ hàng."
            });
        }

        // Không cần đổi nếu vẫn chọn biến thể cũ
        if (variantId == request.NewVariantId)
        {
            return Ok(new
            {
                message = "Sản phẩm đang sử dụng màu và size này."
            });
        }

        // Tìm biến thể mới
        var newVariant = await _context.Variants
            .Include(v => v.Product)
            .FirstOrDefaultAsync(v =>
                v.VariantId == request.NewVariantId);

        if (newVariant == null ||
            !newVariant.IsActive ||
            !newVariant.Product.IsActive)
        {
            return NotFound(new
            {
                message = "Biến thể mới không tồn tại hoặc đã ngừng kinh doanh."
            });
        }

        // Chỉ cho phép đổi biến thể của cùng một sản phẩm
        if (newVariant.ProductId != oldItem.Variant.ProductId)
        {
            return BadRequest(new
            {
                message = "Không thể đổi sang biến thể của sản phẩm khác."
            });
        }

        // Kiểm tra dòng sản phẩm mới đã tồn tại trong giỏ chưa
        var existingItem = await _context.Cart_items
            .FirstOrDefaultAsync(ci =>
                ci.CartId == cart.CartId &&
                ci.VariantId == request.NewVariantId);

        int finalQuantity = oldItem.Quantity +
            (existingItem?.Quantity ?? 0);

        if (finalQuantity > newVariant.StockQuantity)
        {
            return BadRequest(new
            {
                message = "Số lượng vượt quá tồn kho của màu và size mới.",
                AvailableStock = newVariant.StockQuantity
            });
        }

        if (existingItem != null)
        {
            // Gộp số lượng vào dòng đã tồn tại
            existingItem.Quantity = finalQuantity;

            _context.Cart_items.Remove(oldItem);
        }
        else
        {
            // Chuyển dòng giỏ hàng sang biến thể mới
            oldItem.VariantId = newVariant.VariantId;
        }

        cart.UpdatedAt = DateTime.Now;

        await _context.SaveChangesAsync();

        return Ok(new
        {
            message = "Đổi màu và size thành công."
        });
    }


    // 4. XÓA SẢN PHẨM KHỎI GIỎ HÀNG
    [HttpDelete("remove/{variantId}")]
    public async Task<IActionResult> RemoveCartItem(int variantId)
    {
        int userId = GetUserId();

        var cart = await GetOrCreateCart(userId);

        var cartItem = await _context.Cart_items
            .FirstOrDefaultAsync(ci =>
                ci.CartId == cart.CartId &&
                ci.VariantId == variantId);

        if (cartItem == null)
        {
            return NotFound(new
            {
                message = "Không tìm thấy sản phẩm trong giỏ hàng."
            });
        }

        _context.Cart_items.Remove(cartItem);

        cart.UpdatedAt = DateTime.Now;

        await _context.SaveChangesAsync();

        return Ok(new
        {
            message = "Đã xóa sản phẩm khỏi giỏ hàng."
        });
    }
}

// Dữ liệu nhận khi thêm sản phẩm
public class AddCartItemRequest
{
    public int VariantId { get; set; }

    public int Quantity { get; set; }
}

// Dữ liệu nhận khi cập nhật số lượng
public class UpdateCartItemRequest
{
    public int Quantity { get; set; }
}


public class ChangeCartVariantRequest
{
    public int NewVariantId { get; set; }
}


using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;
using SoCool.Api.Data;
using SoCool.Api.DatabaseModels;
using SoCool.Api.DTOs.Address;

namespace SoCool.Api.Controllers;

[Route("api/[controller]")]
[ApiController]
[Authorize]
public class AddressController : ControllerBase
{
    private readonly SoCoolDbContext _context;

    public AddressController(SoCoolDbContext context)
    {
        _context = context;
    }

    // Lấy UserId từ JWT
    private bool TryGetUserId(out int userId)
    {
        var userIdClaim = User.FindFirst(
            ClaimTypes.NameIdentifier
        )?.Value;

        return int.TryParse(userIdClaim, out userId);
    }

    // 1. LẤY DANH SÁCH ĐỊA CHỈ
    [HttpGet]
    public async Task<IActionResult> GetAddresses()
    {
        if (!TryGetUserId(out int userId))
        {
            return Unauthorized(new
            {
                message = "Không xác định được tài khoản."
            });
        }

        var addresses = await _context.Addresses
            .Where(a => a.UserId == userId)
            .OrderByDescending(a => a.IsDefault)
            .ThenByDescending(a => a.CreatedAt)
            .Select(a => new
            {
                a.AddressId,
                a.RecipientName,
                a.Phone,
                a.AddressLine,
                a.Ward,
                a.District,
                a.City,
                a.IsDefault,
                a.CreatedAt
            })
            .ToListAsync();

        return Ok(addresses);
    }

    // 2. THÊM ĐỊA CHỈ
    [HttpPost]
    public async Task<IActionResult> AddAddress(
        [FromBody] AddressRequest request)
    {
        if (!TryGetUserId(out int userId))
        {
            return Unauthorized(new
            {
                message = "Không xác định được tài khoản."
            });
        }

        // Nếu là địa chỉ đầu tiên thì tự động đặt mặc định
        bool hasAddress = await _context.Addresses
            .AnyAsync(a => a.UserId == userId);

        bool setDefault = request.IsDefault || !hasAddress;

        if (setDefault)
        {
            var oldDefaults = await _context.Addresses
                .Where(a => a.UserId == userId && a.IsDefault)
                .ToListAsync();

            foreach (var address in oldDefaults)
            {
                address.IsDefault = false;
            }
        }

        var newAddress = new Address
        {
            UserId = userId,
            RecipientName = request.RecipientName,
            Phone = request.Phone,
            AddressLine = request.AddressLine,
            Ward = request.Ward,
            District = request.District,
            City = request.City,
            IsDefault = setDefault
        };

        _context.Addresses.Add(newAddress);
        await _context.SaveChangesAsync();

        return Ok(new
        {
            message = "Thêm địa chỉ thành công.",
            addressId = newAddress.AddressId
        });
    }

    // 3. CẬP NHẬT ĐỊA CHỈ
    [HttpPut("{id}")]
    public async Task<IActionResult> UpdateAddress(
        int id,
        [FromBody] AddressRequest request)
    {
        if (!TryGetUserId(out int userId))
        {
            return Unauthorized(new
            {
                message = "Không xác định được tài khoản."
            });
        }

        var address = await _context.Addresses
            .FirstOrDefaultAsync(a =>
                a.AddressId == id && a.UserId == userId);

        if (address == null)
        {
            return NotFound(new
            {
                message = "Không tìm thấy địa chỉ."
            });
        }

        if (request.IsDefault)
        {
            var oldDefaults = await _context.Addresses
                .Where(a => a.UserId == userId
                    && a.AddressId != id
                    && a.IsDefault)
                .ToListAsync();

            foreach (var item in oldDefaults)
            {
                item.IsDefault = false;
            }
        }

        address.RecipientName = request.RecipientName;
        address.Phone = request.Phone;
        address.AddressLine = request.AddressLine;
        address.Ward = request.Ward;
        address.District = request.District;
        address.City = request.City;
        address.IsDefault = request.IsDefault || address.IsDefault;

        await _context.SaveChangesAsync();

        return Ok(new
        {
            message = "Cập nhật địa chỉ thành công."
        });
    }

    // 4. XÓA ĐỊA CHỈ
    [HttpDelete("{id}")]
    public async Task<IActionResult> DeleteAddress(int id)
    {
        if (!TryGetUserId(out int userId))
        {
            return Unauthorized(new
            {
                message = "Không xác định được tài khoản."
            });
        }

        var address = await _context.Addresses
            .FirstOrDefaultAsync(a =>
                a.AddressId == id && a.UserId == userId);

        if (address == null)
        {
            return NotFound(new
            {
                message = "Không tìm thấy địa chỉ."
            });
        }

        _context.Addresses.Remove(address);
        await _context.SaveChangesAsync();

        return Ok(new
        {
            message = "Xóa địa chỉ thành công."
        });
    }

    // 5. ĐẶT ĐỊA CHỈ MẶC ĐỊNH
    [HttpPut("{id}/default")]
    public async Task<IActionResult> SetDefaultAddress(int id)
    {
        if (!TryGetUserId(out int userId))
        {
            return Unauthorized(new
            {
                message = "Không xác định được tài khoản."
            });
        }

        var address = await _context.Addresses
            .FirstOrDefaultAsync(a =>
                a.AddressId == id && a.UserId == userId);

        if (address == null)
        {
            return NotFound(new
            {
                message = "Không tìm thấy địa chỉ."
            });
        }

        var userAddresses = await _context.Addresses
            .Where(a => a.UserId == userId)
            .ToListAsync();

        foreach (var item in userAddresses)
        {
            item.IsDefault = item.AddressId == id;
        }

        await _context.SaveChangesAsync();

        return Ok(new
        {
            message = "Đã đặt địa chỉ mặc định."
        });
    }
}

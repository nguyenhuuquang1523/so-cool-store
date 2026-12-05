using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SoCool.Api.Data;
using SoCool.Api.DTOs.User;

namespace SoCool.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "Admin")]
public class UsersController : ControllerBase
{
    private readonly SoCoolDbContext _context;

    public UsersController(SoCoolDbContext context)
    {
        _context = context;
    }

    // GET: api/Users
    // Lấy danh sách tài khoản khách hàng
    [HttpGet]
    public async Task<IActionResult> GetUsers(
        [FromQuery] string? search,
        [FromQuery] string? status)
    {
        var query = _context.Users
            .Where(u => u.Role == "Customer");

        // Tìm kiếm theo tên, email hoặc số điện thoại
        if (!string.IsNullOrWhiteSpace(search))
        {
            string keyword = search.Trim();

            query = query.Where(u =>
                u.FullName.Contains(keyword) ||
                u.Email.Contains(keyword) ||
                (u.Phone != null && u.Phone.Contains(keyword)));
        }

        // Lọc trạng thái tài khoản
        if (status == "active")
        {
            query = query.Where(u => u.IsActive);
        }
        else if (status == "locked")
        {
            query = query.Where(u => !u.IsActive);
        }

        var users = await query
            .OrderByDescending(u => u.CreatedAt)
            .Select(u => new
            {
                u.UserId,
                u.FullName,
                u.Email,
                u.Phone,
                u.Address,
                u.Avatar,
                u.Gender,
                u.DateOfBirth,
                u.Role,
                u.CreatedAt,
                u.IsActive
            })
            .ToListAsync();

        return Ok(users);
    }

    // GET: api/Users/5
    // Xem chi tiết tài khoản
    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetUser(int id)
    {
        var user = await _context.Users
            .Where(u => u.UserId == id && u.Role == "Customer")
            .Select(u => new
            {
                u.UserId,
                u.FullName,
                u.Email,
                u.Phone,
                u.Address,
                u.Avatar,
                u.Gender,
                u.DateOfBirth,
                u.Role,
                u.CreatedAt,
                u.IsActive
            })
            .FirstOrDefaultAsync();

        if (user == null)
        {
            return NotFound(new
            {
                message = "Không tìm thấy tài khoản khách hàng."
            });
        }

        return Ok(user);
    }

    // PUT: api/Users/5/status
    // Khóa hoặc mở khóa tài khoản
    [HttpPut("{id:int}/status")]
    public async Task<IActionResult> UpdateUserStatus(
        int id,
        [FromBody] UpdateUserStatusRequest request)
    {
        var user = await _context.Users
            .FirstOrDefaultAsync(u =>
                u.UserId == id && u.Role == "Customer");

        if (user == null)
        {
            return NotFound(new
            {
                message = "Không tìm thấy tài khoản khách hàng."
            });
        }

        user.IsActive = request.IsActive;

        await _context.SaveChangesAsync();

        return Ok(new
        {
            message = request.IsActive
                ? "Đã mở khóa tài khoản thành công."
                : "Đã khóa tài khoản thành công.",
            userId = user.UserId,
            isActive = user.IsActive
        });
    }
// PUT: api/Users/5/reset-password
// Admin đặt lại mật khẩu cho khách hàng
[HttpPut("{id:int}/reset-password")]
public async Task<IActionResult> ResetUserPassword(
    int id,
    [FromBody] ResetUserPasswordRequest request)
{
    // Kiểm tra mật khẩu mới
    if (string.IsNullOrWhiteSpace(request.NewPassword) ||
        request.NewPassword.Length < 6)
    {
        return BadRequest(new
        {
            message = "Mật khẩu mới phải có ít nhất 6 ký tự."
        });
    }

    // Kiểm tra xác nhận mật khẩu
    if (request.NewPassword != request.ConfirmPassword)
    {
        return BadRequest(new
        {
            message = "Mật khẩu xác nhận không khớp."
        });
    }

    // Chỉ cho phép đặt lại mật khẩu tài khoản Customer
    var user = await _context.Users
        .FirstOrDefaultAsync(u =>
            u.UserId == id && u.Role == "Customer");

    if (user == null)
    {
        return NotFound(new
        {
            message = "Không tìm thấy tài khoản khách hàng."
        });
    }

    // Mã hóa mật khẩu mới bằng BCrypt
    user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(
        request.NewPassword
    );

    await _context.SaveChangesAsync();

    return Ok(new
    {
        message = "Đặt lại mật khẩu thành công.",
        userId = user.UserId
    });
}
}

using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using SoCool.Api.Data;
using SoCool.Api.DatabaseModels;
using SoCool.Api.DTOs.Auth;
using Microsoft.AspNetCore.Authorization;
using SoCool.Api.Services;
using System.Security.Cryptography;
using System.Text.RegularExpressions;

namespace SoCool.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    private readonly SoCoolDbContext _context;
    private readonly IConfiguration _configuration;
    private readonly EmailService _emailService;

    public AuthController(
        SoCoolDbContext context,
        IConfiguration configuration,
        EmailService emailService)
    {
        _context = context;
        _configuration = configuration;
        _emailService = emailService;
    }

    
// ĐĂNG KÝ
[HttpPost("register")]
public async Task<IActionResult> Register(
    [FromBody] RegisterRequest request)
{
    // Kiểm tra email đầu vào
    if (string.IsNullOrWhiteSpace(request.Email))
    {
        return BadRequest(new
        {
            message = "Vui lòng nhập email."
        });
    }

    // Chuẩn hóa email: bỏ khoảng trắng và chuyển thành chữ thường
    string email = request.Email.Trim().ToLowerInvariant();

    // Kiểm tra email đã tồn tại
    bool emailExists = await _context.Users
        .AnyAsync(u => u.Email.ToLower() == email);

    if (emailExists)
    {
        return Conflict(new
        {
            message = "Email này đã được sử dụng. Vui lòng sử dụng email khác."
        });
    }

    // Tìm vai trò Customer
    var customerRole = await _context.Roles
        .FirstOrDefaultAsync(r => r.RoleName == "Customer");

    if (customerRole == null)
    {
        return StatusCode(500, new
        {
            message = "Chưa cấu hình vai trò Customer trong cơ sở dữ liệu."
        });
    }

    await using var transaction =
        await _context.Database.BeginTransactionAsync();

    try
    {
        // Tạo tài khoản mới
        var user = new User
        {
            FullName = request.FullName.Trim(),
            Email = email,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(
                request.Password),
            Phone = string.IsNullOrWhiteSpace(request.Phone)
    ? null
    : request.Phone.Trim(),
            Role = "Customer",
            CreatedAt = DateTime.Now
        };

        _context.Users.Add(user);
        await _context.SaveChangesAsync();

        // Gán vai trò Customer
        var userRole = new User_role
        {
            UserId = user.UserId,
            RoleId = customerRole.RoleId,
            AssignedAt = DateTime.Now
        };

        _context.User_roles.Add(userRole);

        // Tạo giỏ hàng cho tài khoản mới
        var cart = new Cart
        {
            UserId = user.UserId,
            CreatedAt = DateTime.Now,
            UpdatedAt = DateTime.Now
        };

        _context.Carts.Add(cart);

        await _context.SaveChangesAsync();
        await transaction.CommitAsync();

        return Ok(new
        {
            message = "Đăng ký tài khoản thành công."
        });
    }
    catch (DbUpdateException)
    {
        await transaction.RollbackAsync();

        // Kiểm tra lại email nếu xảy ra lỗi khi lưu
        bool duplicateEmail = await _context.Users
            .AnyAsync(u => u.Email.ToLower() == email);

        if (duplicateEmail)
        {
            return Conflict(new
            {
                message = "Email này đã được sử dụng. Vui lòng sử dụng email khác."
            });
        }

        return StatusCode(500, new
        {
            message = "Không thể lưu thông tin đăng ký. Vui lòng thử lại."
        });
    }
    catch
    {
        await transaction.RollbackAsync();

        return StatusCode(500, new
        {
            message = "Đã xảy ra lỗi khi đăng ký tài khoản."
        });
    }
}

    // ĐĂNG NHẬP
[HttpPost("login")]
public async Task<IActionResult> Login(LoginRequest request)
{
    string email = request.Email.Trim();

    // Bước 1: Kiểm tra email có tồn tại không
    var user = await _context.Users
        .FirstOrDefaultAsync(u => u.Email == email);

    if (user == null)
    {
        return Unauthorized(new
        {
            message = "Email này chưa được đăng ký. Vui lòng kiểm tra lại."
        });
    }

    // Bước 2: Kiểm tra mật khẩu
    bool isPasswordCorrect = BCrypt.Net.BCrypt.Verify(
        request.Password,
        user.PasswordHash
    );

    if (!isPasswordCorrect)
    {
        return Unauthorized(new
        {
            message = "Mật khẩu không chính xác. Vui lòng thử lại."
        });
    }

    // Bước 3: Kiểm tra trạng thái tài khoản
    if (!user.IsActive)
    {
        return Unauthorized(new
        {
            message = "Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên."
        });
    }

    // Lấy thông tin JWT
    var jwtSettings = _configuration.GetSection("Jwt");

    string key = jwtSettings["Key"]!;
    string issuer = jwtSettings["Issuer"]!;
    string audience = jwtSettings["Audience"]!;

    int expireMinutes = int.Parse(
        jwtSettings["ExpireMinutes"] ?? "120"
    );

    DateTime expiresAt = DateTime.UtcNow.AddMinutes(expireMinutes);

    // Tạo các thông tin lưu trong Token
    var claims = new List<Claim>
    {
        new Claim(
            ClaimTypes.NameIdentifier,
            user.UserId.ToString()
        ),
        new Claim(ClaimTypes.Name, user.FullName),
        new Claim(ClaimTypes.Email, user.Email),
        new Claim(ClaimTypes.Role, user.Role)
    };

    var securityKey = new SymmetricSecurityKey(
        Encoding.UTF8.GetBytes(key)
    );

    var credentials = new SigningCredentials(
        securityKey,
        SecurityAlgorithms.HmacSha256
    );

    // Tạo JWT Token
    var token = new JwtSecurityToken(
        issuer: issuer,
        audience: audience,
        claims: claims,
        expires: expiresAt,
        signingCredentials: credentials
    );

    string tokenString =
        new JwtSecurityTokenHandler().WriteToken(token);

    return Ok(new AuthResponse
    {
        UserId = user.UserId,
        FullName = user.FullName,
        Email = user.Email,
        Role = user.Role,
        Token = tokenString,
        ExpiresAt = expiresAt
    });
}

    
// LẤY THÔNG TIN TÀI KHOẢN ĐANG ĐĂNG NHẬP
[Authorize]
[HttpGet("profile")]
public async Task<IActionResult> GetProfile()
{
    // Lấy UserId từ JWT Token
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

    var user = await _context.Users
        .Where(u => u.UserId == userId)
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
            u.CreatedAt
        })
        .FirstOrDefaultAsync();

    if (user == null)
    {
        return NotFound(new
        {
            message = "Không tìm thấy tài khoản."
        });
    }

    return Ok(user);
}



    
// CẬP NHẬT THÔNG TIN HỒ SƠ
[Authorize]
[HttpPut("profile")]
public async Task<IActionResult> UpdateProfile(
    [FromBody] UpdateProfileRequest request)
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

    var user = await _context.Users
        .FirstOrDefaultAsync(u => u.UserId == userId);

    if (user == null)
    {
        return NotFound(new
        {
            message = "Không tìm thấy tài khoản."
        });
    }

    string email = request.Email.Trim();

    // Kiểm tra email trùng
    bool emailExists = await _context.Users.AnyAsync(
        u => u.Email == email && u.UserId != userId
    );

    if (emailExists)
    {
        return BadRequest(new
        {
            message = "Email này đã được sử dụng bởi tài khoản khác."
        });
    }

    // Cập nhật thông tin
    user.FullName = request.FullName.Trim();
    user.Email = email;
    user.Phone = request.Phone?.Trim();
    user.Address = request.Address?.Trim();

    // Cập nhật thông tin cá nhân bổ sung
    user.Avatar = request.Avatar?.Trim();
    user.Gender = request.Gender?.Trim();
    user.DateOfBirth = request.DateOfBirth;

    await _context.SaveChangesAsync();

    return Ok(new
    {
        message = "Cập nhật hồ sơ thành công.",
        user = new
        {
            user.UserId,
            user.FullName,
            user.Email,
            user.Phone,
            user.Address,
            user.Avatar,
            user.Gender,
            user.DateOfBirth,
            user.Role,
            user.CreatedAt
        }
    });
}


    // ĐỔI MẬT KHẨU
    [Authorize]
    [HttpPut("change-password")]
    public async Task<IActionResult> ChangePassword(
        ChangePasswordRequest request)
    {
        // Lấy UserId từ JWT Token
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

        // Tìm tài khoản đang đăng nhập
        var user = await _context.Users
            .FirstOrDefaultAsync(u => u.UserId == userId);

        if (user == null)
        {
            return NotFound(new
            {
                message = "Không tìm thấy tài khoản."
            });
        }

        // Kiểm tra mật khẩu hiện tại
        bool isCurrentPasswordCorrect =
            BCrypt.Net.BCrypt.Verify(
                request.CurrentPassword,
                user.PasswordHash
            );

        if (!isCurrentPasswordCorrect)
        {
            return BadRequest(new
            {
                message = "Mật khẩu hiện tại không chính xác."
            });
        }

        // Kiểm tra mật khẩu mới
        if (string.IsNullOrWhiteSpace(request.NewPassword) ||
            request.NewPassword.Length < 8)
        {
            return BadRequest(new
            {
                message = "Mật khẩu mới phải có ít nhất 8 ký tự."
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

        // Không cho phép dùng lại mật khẩu cũ
        if (BCrypt.Net.BCrypt.Verify(
            request.NewPassword,
            user.PasswordHash))
        {
            return BadRequest(new
            {
                message = "Mật khẩu mới phải khác mật khẩu hiện tại."
            });
        }

        // Mã hóa và cập nhật mật khẩu mới
        user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(
            request.NewPassword
        );

        await _context.SaveChangesAsync();

        return Ok(new
        {
            message = "Đổi mật khẩu thành công."
        });
    }

// UPLOAD ẢNH ĐẠI DIỆN
[Authorize]
[HttpPost("profile/avatar")]
public async Task<IActionResult> UploadAvatar(IFormFile file)
{
    // Lấy UserId từ JWT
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

    // Kiểm tra file
    if (file == null || file.Length == 0)
    {
        return BadRequest(new
        {
            message = "Vui lòng chọn ảnh."
        });
    }

    // Giới hạn dung lượng 5 MB
    if (file.Length > 5 * 1024 * 1024)
    {
        return BadRequest(new
        {
            message = "Ảnh không được vượt quá 5 MB."
        });
    }

    // Chỉ chấp nhận JPG, JPEG, PNG, WEBP
    var allowedExtensions = new[]
    {
        ".jpg", ".jpeg", ".png", ".webp"
    };

    string extension = Path.GetExtension(file.FileName)
        .ToLowerInvariant();

    if (!allowedExtensions.Contains(extension))
    {
        return BadRequest(new
        {
            message = "Chỉ chấp nhận ảnh JPG, JPEG, PNG hoặc WEBP."
        });
    }

    // Tìm tài khoản
    var user = await _context.Users
        .FirstOrDefaultAsync(u => u.UserId == userId);

    if (user == null)
    {
        return NotFound(new
        {
            message = "Không tìm thấy tài khoản."
        });
    }

    // Tạo tên file ngẫu nhiên
    string fileName = $"{Guid.NewGuid()}{extension}";

    // Tạo thư mục lưu ảnh
    string uploadFolder = Path.Combine(
        Directory.GetCurrentDirectory(),
        "wwwroot",
        "uploads",
        "avatars"
    );

    Directory.CreateDirectory(uploadFolder);

    // Đường dẫn lưu file
    string filePath = Path.Combine(
        uploadFolder,
        fileName
    );

    // Lưu ảnh
    using (var stream = new FileStream(filePath, FileMode.Create))
    {
        await file.CopyToAsync(stream);
    }

    // Xóa ảnh cũ nếu ảnh cũ nằm trong thư mục avatar
    if (!string.IsNullOrWhiteSpace(user.Avatar))
    {
        string oldFileName = Path.GetFileName(user.Avatar);

        string oldFilePath = Path.Combine(
            uploadFolder,
            oldFileName
        );

        if (System.IO.File.Exists(oldFilePath))
        {
            System.IO.File.Delete(oldFilePath);
        }
    }

    // Lưu đường dẫn ảnh vào database
    user.Avatar = $"/uploads/avatars/{fileName}";

    await _context.SaveChangesAsync();

    return Ok(new
    {
        message = "Tải ảnh đại diện thành công.",
        avatar = user.Avatar
    });
}


    
    
[HttpPost("forgot-password")]
public async Task<IActionResult> ForgotPassword(
    [FromBody] ForgotPasswordRequest request)
{
    if (string.IsNullOrWhiteSpace(request.Email))
    {
        return BadRequest(new
        {
            message = "Vui lòng nhập email."
        });
    }

    string email = request.Email.Trim().ToLowerInvariant();

    // Kiểm tra email đã đăng ký chưa
    var user = await _context.Users
        .FirstOrDefaultAsync(u => u.Email.ToLower() == email);

    if (user == null)
    {
        return NotFound(new
        {
            message = "Email này chưa được đăng ký tài khoản So-Cool."
        });
    }

    // Kiểm tra trạng thái tài khoản
    if (!user.IsActive)
    {
        return BadRequest(new
        {
            message = "Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên."
        });
    }

    // Phần xử lý giới hạn gửi OTP, tạo OTP và gửi email
    // Giữ nguyên toàn bộ code hiện tại phía dưới đoạn này.


        var now = DateTime.UtcNow;

        // Giới hạn gửi lại OTP trong 60 giây
        var latestToken = await _context.PasswordResetTokens
            .Where(t => t.UserId == user.UserId)
            .OrderByDescending(t => t.CreatedAt)
            .FirstOrDefaultAsync();

        if (latestToken != null)
{
    var createdAt = DateTime.SpecifyKind(
        latestToken.CreatedAt,
        DateTimeKind.Utc
    );

    var elapsed = now - createdAt;

    if (elapsed < TimeSpan.FromSeconds(60))
    {
        int remainingSeconds = 60 - (int)elapsed.TotalSeconds;

        return BadRequest(new
        {
            message = $"Vui lòng chờ {remainingSeconds} giây trước khi gửi lại mã OTP."
        });
    }
}

        // Vô hiệu hóa các OTP cũ
        var oldTokens = await _context.PasswordResetTokens
            .Where(t => t.UserId == user.UserId && !t.IsUsed)
            .ToListAsync();

        foreach (var token in oldTokens)
        {
            token.IsUsed = true;
        }

        // Tạo OTP gồm 6 chữ số
        string otp = RandomNumberGenerator
            .GetInt32(0, 1_000_000)
            .ToString("D6");

        var resetToken = new PasswordResetToken
        {
            UserId = user.UserId,
            OtpHash = BCrypt.Net.BCrypt.HashPassword(otp),
            ExpiresAt = now.AddMinutes(5),
            IsUsed = false,
            FailedAttempts = 0,
            CreatedAt = now
        };

        _context.PasswordResetTokens.Add(resetToken);
        await _context.SaveChangesAsync();

        try
        {
            await _emailService.SendOtpEmailAsync(user.Email, otp);
        }
        catch (Exception ex)
        {
            Console.WriteLine("========== SMTP ERROR ==========");
            Console.WriteLine(ex.ToString());
            Console.WriteLine("================================");

            resetToken.IsUsed = true;
            await _context.SaveChangesAsync();

            return StatusCode(500, new
            {
                message = "Không thể gửi email lúc này. Vui lòng thử lại sau."
            });
        }

        // Gửi OTP thành công
        return Ok(new
        {
            message = "Mã OTP đã được gửi đến email của bạn. Vui lòng kiểm tra hộp thư."
        });
    }

    // XÁC THỰC OTP TRƯỚC KHI CHO PHÉP TẠO MẬT KHẨU MỚI
[HttpPost("verify-otp")]
public async Task<IActionResult> VerifyOtp(
    [FromBody] VerifyOtpRequest request)
{
    if (string.IsNullOrWhiteSpace(request.Email) ||
        string.IsNullOrWhiteSpace(request.Otp))
    {
        return BadRequest(new
        {
            message = "Vui lòng nhập email và mã OTP."
        });
    }

    if (!Regex.IsMatch(request.Otp.Trim(), @"^\d{6}$"))
    {
        return BadRequest(new
        {
            message = "Mã OTP phải gồm 6 chữ số."
        });
    }

    string email = request.Email.Trim();

    var user = await _context.Users
    .FirstOrDefaultAsync(u => u.Email == email);

if (user == null)
{
    return BadRequest(new
    {
        message = "Email không tồn tại trong hệ thống."
    });
}

if (!user.IsActive)
{
    return BadRequest(new
    {
        message = "Tài khoản đã bị khóa hoặc ngừng hoạt động."
    });
}

    var now = DateTime.UtcNow;

    var resetToken = await _context.PasswordResetTokens
        .Where(t => t.UserId == user.UserId && !t.IsUsed)
        .OrderByDescending(t => t.CreatedAt)
        .FirstOrDefaultAsync();

    if (resetToken == null ||
        DateTime.SpecifyKind(resetToken.ExpiresAt, DateTimeKind.Utc) <= now ||
        resetToken.FailedAttempts >= 5)
    {
        return BadRequest(new
        {
            message = "Mã OTP đã hết hạn hoặc không còn hiệu lực. Vui lòng gửi lại mã OTP mới."
        });
    }

    bool otpCorrect = BCrypt.Net.BCrypt.Verify(
        request.Otp.Trim(),
        resetToken.OtpHash
    );

    if (!otpCorrect)
{
    resetToken.FailedAttempts++;

    if (resetToken.FailedAttempts >= 5)
    {
        resetToken.IsUsed = true;

        await _context.SaveChangesAsync();

        return BadRequest(new
        {
            message = "Bạn đã nhập sai mã OTP quá 5 lần. Mã xác thực đã bị khóa. Vui lòng yêu cầu gửi mã OTP mới."
        });
    }

    await _context.SaveChangesAsync();

    int remainingAttempts = 5 - resetToken.FailedAttempts;

    return BadRequest(new
    {
        message = $"Mã OTP không chính xác. Bạn còn {remainingAttempts} lần thử."
    });
}

    return Ok(new
    {
        message = "Xác thực mã OTP thành công.",
        verified = true
    });
}

    // XÁC THỰC OTP VÀ ĐẶT LẠI MẬT KHẨU
    [HttpPost("reset-password")]
    public async Task<IActionResult> ResetPassword(
        [FromBody] ResetPasswordRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Email) ||
            string.IsNullOrWhiteSpace(request.Otp))
        {
            return BadRequest(new
            {
                message = "Vui lòng nhập email và mã OTP."
            });
        }

        if (string.IsNullOrWhiteSpace(request.NewPassword) ||
            request.NewPassword.Length < 8)
        {
            return BadRequest(new
            {
                message = "Mật khẩu phải có ít nhất 8 ký tự."
            });
        }

        if (request.NewPassword != request.ConfirmPassword)
        {
            return BadRequest(new
            {
                message = "Mật khẩu xác nhận không khớp."
            });
        }

        string email = request.Email.Trim();

        var user = await _context.Users
            .FirstOrDefaultAsync(u => u.Email == email && u.IsActive);

        if (user == null)
        {
            return BadRequest(new
            {
                message = "Email hoặc mã OTP không hợp lệ."
            });
        }

        var now = DateTime.UtcNow;

        var resetToken = await _context.PasswordResetTokens
            .Where(t => t.UserId == user.UserId && !t.IsUsed)
            .OrderByDescending(t => t.CreatedAt)
            .FirstOrDefaultAsync();

        if (resetToken == null ||
            DateTime.SpecifyKind(resetToken.ExpiresAt, DateTimeKind.Utc) <= now ||
            resetToken.FailedAttempts >= 5)
        {
            return BadRequest(new
            {
                message = "Mã OTP đã hết hạn hoặc không còn hiệu lực. Vui lòng gửi lại mã OTP mới."
            });
        }

        // Kiểm tra OTP
        bool otpCorrect = BCrypt.Net.BCrypt.Verify(
            request.Otp.Trim(),
            resetToken.OtpHash
        );

        if (!otpCorrect)
{
    resetToken.FailedAttempts++;

    if (resetToken.FailedAttempts >= 5)
    {
        resetToken.IsUsed = true;

        await _context.SaveChangesAsync();

        return BadRequest(new
        {
            message = "Bạn đã nhập sai mã OTP 5 lần. Mã xác thực đã bị khóa. Vui lòng gửi lại mã OTP mới."
        });
    }

    await _context.SaveChangesAsync();

    int remainingAttempts = 5 - resetToken.FailedAttempts;

    return BadRequest(new
    {
        message = $"Mã OTP không chính xác. Bạn còn {remainingAttempts} lần thử."
    });
}

        // Không cho dùng lại mật khẩu hiện tại
        if (BCrypt.Net.BCrypt.Verify(
            request.NewPassword,
            user.PasswordHash))
        {
            return BadRequest(new
            {
                message = "Mật khẩu mới phải khác mật khẩu hiện tại."
            });
        }

        // Cập nhật mật khẩu và đánh dấu OTP đã sử dụng
        user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(
            request.NewPassword
        );

        resetToken.IsUsed = true;

        // Vô hiệu hóa các OTP cũ khác của tài khoản
        var otherTokens = await _context.PasswordResetTokens
            .Where(t => t.UserId == user.UserId &&
                        t.Id != resetToken.Id &&
                        !t.IsUsed)
            .ToListAsync();

        foreach (var token in otherTokens)
        {
            token.IsUsed = true;
        }

        await _context.SaveChangesAsync();

        return Ok(new
        {
            message = "Đặt lại mật khẩu thành công. Vui lòng đăng nhập lại."
        });
    }

}

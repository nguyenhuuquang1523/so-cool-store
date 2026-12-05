
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SoCool.Api.Data;
using SoCool.Api.DatabaseModels;

namespace SoCool.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class CategoriesController : ControllerBase
{
    private readonly SoCoolDbContext _context;

    public CategoriesController(SoCoolDbContext context)
    {
        _context = context;
    }

    // GET: api/categories
    // Lấy danh sách danh mục đang hoạt động
    [HttpGet]
    public async Task<ActionResult<IEnumerable<Category>>> GetCategories()
    {
        var categories = await _context.Categories
            .AsNoTracking()
            .Where(c => c.IsActive)
            .OrderBy(c => c.CategoryId)
            .ToListAsync();

        return Ok(categories);
    }

    // GET: api/categories/all
    // Lấy tất cả danh mục, bao gồm cả danh mục đã ngừng hoạt động
    [HttpGet("all")]
    public async Task<ActionResult<IEnumerable<Category>>> GetAllCategories()
    {
        var categories = await _context.Categories
            .AsNoTracking()
            .OrderBy(c => c.CategoryId)
            .ToListAsync();

        return Ok(categories);
    }

    // POST: api/categories
    // Thêm danh mục
    [HttpPost]
    public async Task<ActionResult<Category>> CreateCategory(Category category)
    {
        var categoryName = category.CategoryName?.Trim();

        if (string.IsNullOrWhiteSpace(categoryName))
            return BadRequest(new { message = "Tên danh mục không được để trống." });

        var exists = await _context.Categories
            .AnyAsync(c => c.CategoryName.ToLower() == categoryName.ToLower());

        if (exists)
            return BadRequest(new { message = "Tên danh mục đã tồn tại." });

        var newCategory = new Category
        {
            CategoryName = categoryName,
            IsActive = true
        };

        _context.Categories.Add(newCategory);
        await _context.SaveChangesAsync();

        return Ok(new
{
    message = "Thêm danh mục thành công.",
    category = newCategory
});
    }

    // PUT: api/categories/{id}
    // Cập nhật danh mục
    [HttpPut("{id}")]
    public async Task<IActionResult> UpdateCategory(int id, Category category)
    {
        var existingCategory = await _context.Categories
            .FirstOrDefaultAsync(c => c.CategoryId == id);

        if (existingCategory == null)
            return NotFound(new { message = "Không tìm thấy danh mục." });

        var categoryName = category.CategoryName?.Trim();

        if (string.IsNullOrWhiteSpace(categoryName))
            return BadRequest(new { message = "Tên danh mục không được để trống." });

        var duplicate = await _context.Categories
            .AnyAsync(c =>
                c.CategoryId != id &&
                c.CategoryName.ToLower() == categoryName.ToLower());

        if (duplicate)
            return BadRequest(new { message = "Tên danh mục đã tồn tại." });

        existingCategory.CategoryName = categoryName;

        await _context.SaveChangesAsync();

        return Ok(new
        {
            message = "Cập nhật danh mục thành công.",
            category = existingCategory
        });
    }

    // PATCH: api/categories/{id}/status
    // Thay đổi trạng thái hoạt động
    [HttpPatch("{id}/status")]
    public async Task<IActionResult> UpdateCategoryStatus(int id)
    {
        var category = await _context.Categories
            .FirstOrDefaultAsync(c => c.CategoryId == id);

        if (category == null)
            return NotFound(new { message = "Không tìm thấy danh mục." });

        category.IsActive = !category.IsActive;

        await _context.SaveChangesAsync();

        return Ok(new
        {
            message = category.IsActive
                ? "Đã kích hoạt danh mục."
                : "Đã ngừng hoạt động danh mục.",
            isActive = category.IsActive
        });
    }
}

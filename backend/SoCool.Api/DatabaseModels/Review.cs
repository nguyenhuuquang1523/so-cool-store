using System;
using System.Collections.Generic;

namespace SoCool.Api.DatabaseModels;

public partial class Review
{
    public int ReviewId { get; set; }

    public int UserId { get; set; }

    public int ProductId { get; set; }

    // Biến thể được đánh giá
    // Cho phép null để giữ dữ liệu đánh giá cũ
    public int? VariantId { get; set; }

    public int? OrderId { get; set; }

    public int Rating { get; set; }

    public string? Comment { get; set; }

    public DateTime CreatedAt { get; set; }

    public virtual Product Product { get; set; } = null!;

    public virtual Variant? Variant { get; set; }

    public virtual User User { get; set; } = null!;

    public virtual Order? Order { get; set; }
}
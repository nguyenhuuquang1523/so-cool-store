using System;
using System.Collections.Generic;

namespace SoCool.Api.DatabaseModels;

public partial class Variant
{
    public int VariantId { get; set; }

    public int ProductId { get; set; }

    public string Size { get; set; } = null!;

    public string Color { get; set; } = null!;

    public int StockQuantity { get; set; }

    public string? SKU { get; set; }

    public string? ImageUrl { get; set; }

    public bool IsActive { get; set; }

    public virtual ICollection<Cart_item> Cart_items { get; set; } = new List<Cart_item>();

    public virtual ICollection<Order_detail> Order_details { get; set; } = new List<Order_detail>();

    public virtual Product Product { get; set; } = null!;
}

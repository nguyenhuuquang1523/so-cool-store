using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations.Schema;

namespace SoCool.Api.DatabaseModels;

public partial class Product
{
    public int ProductId { get; set; }

    public string ProductName { get; set; } = null!;

    public string? Description { get; set; }

    public decimal Price { get; set; }

    public int StockQuantity { get; set; }

    public string? ImageUrl { get; set; }

    public int? CategoryId { get; set; }

    public bool IsActive { get; set; }

    public DateTime CreatedAt { get; set; }

    public virtual Category? Category { get; set; }

    public virtual ICollection<Order_detail> Order_details { get; set; } = new List<Order_detail>();

    public virtual ICollection<Product_attribute> Product_attributes { get; set; } = new List<Product_attribute>();

    public virtual ICollection<Product_image> Product_images { get; set; } = new List<Product_image>();

    public virtual ICollection<Review> Reviews { get; set; } = new List<Review>();

    public virtual ICollection<Variant> Variants { get; set; } = new List<Variant>();
}

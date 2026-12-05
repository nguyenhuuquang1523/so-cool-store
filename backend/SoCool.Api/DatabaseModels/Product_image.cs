using System;
using System.Collections.Generic;

namespace SoCool.Api.DatabaseModels;

public partial class Product_image
{
    public int ImageId { get; set; }

    public int ProductId { get; set; }

    public string ImageUrl { get; set; } = null!;

    public bool IsPrimary { get; set; }

    public int DisplayOrder { get; set; }

    public virtual Product Product { get; set; } = null!;
}

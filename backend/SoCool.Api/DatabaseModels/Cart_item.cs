using System;
using System.Collections.Generic;

namespace SoCool.Api.DatabaseModels;

public partial class Cart_item
{
    public int CartItemId { get; set; }

    public int CartId { get; set; }

    public int VariantId { get; set; }

    public int Quantity { get; set; }

    public decimal UnitPrice { get; set; }

    public virtual Cart Cart { get; set; } = null!;

    public virtual Variant Variant { get; set; } = null!;
}

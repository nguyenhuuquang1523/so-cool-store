using System;
using System.Collections.Generic;

namespace SoCool.Api.DatabaseModels;

public partial class Order_detail
{
    public int OrderDetailId { get; set; }

    public int OrderId { get; set; }

    public int ProductId { get; set; }

    public int Quantity { get; set; }

    public decimal UnitPrice { get; set; }

    public int? VariantId { get; set; }

    public virtual Order Order { get; set; } = null!;

    public virtual Product Product { get; set; } = null!;

    public virtual Variant? Variant { get; set; }
}

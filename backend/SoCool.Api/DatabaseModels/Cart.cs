using System;
using System.Collections.Generic;

namespace SoCool.Api.DatabaseModels;

public partial class Cart
{
    public int CartId { get; set; }

    public int UserId { get; set; }

    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }

    public virtual ICollection<Cart_item> Cart_items { get; set; } = new List<Cart_item>();

    public virtual User User { get; set; } = null!;
}

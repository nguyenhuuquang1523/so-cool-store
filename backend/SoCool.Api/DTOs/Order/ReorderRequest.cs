namespace SoCool.Api.DTOs.Order;

public class ReorderRequest
{
    public string CustomerName { get; set; } = "";
    public string Phone { get; set; } = "";
    public string ShippingAddress { get; set; } = "";
    public string PaymentMethod { get; set; } = "";

    public List<ReorderItemRequest> Items { get; set; } = new();
}

public class ReorderItemRequest
{
    public int VariantId { get; set; }
    public int Quantity { get; set; }
}
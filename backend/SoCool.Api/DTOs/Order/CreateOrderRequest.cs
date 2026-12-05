namespace SoCool.Api.DTOs.Order
{
    public class CreateOrderRequest
    {
        public string CustomerName { get; set; } = string.Empty;

        public string Phone { get; set; } = string.Empty;

        public string ShippingAddress { get; set; } = string.Empty;

        public string PaymentMethod { get; set; } = "COD";

        public List<int> SelectedVariantIds { get; set; } = new List<int>();
    }
}
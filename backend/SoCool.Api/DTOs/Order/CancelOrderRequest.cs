namespace SoCool.Api.DTOs.Order;

public class CancelOrderRequest
{
    public string? CancellationReason { get; set; }

    public string? CancellationNote { get; set; }
}

namespace SoCool.Api.DTOs.Order;

public class UpdateOrderStatusRequest
{
    public string Status { get; set; } = string.Empty;

    public string? CancellationReason { get; set; }

    public string? CancellationNote { get; set; }
}

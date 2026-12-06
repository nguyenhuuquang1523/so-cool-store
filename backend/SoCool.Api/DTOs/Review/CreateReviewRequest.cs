namespace SoCool.Api.DTOs.Review;

public class CreateReviewRequest
{
    public int ProductId { get; set; }

    public int VariantId { get; set; }

    public int OrderId { get; set; }

    public int Rating { get; set; }

    public string? Comment { get; set; }
}
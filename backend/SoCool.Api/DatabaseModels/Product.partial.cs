using System.ComponentModel.DataAnnotations.Schema;

namespace SoCool.Api.DatabaseModels;

public partial class Product
{
    [NotMapped]
    public int SoldQuantity { get; set; }
}
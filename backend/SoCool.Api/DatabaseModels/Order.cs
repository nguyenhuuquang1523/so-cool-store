
    using System;
    using System.Collections.Generic;

    namespace SoCool.Api.DatabaseModels;

    public partial class Order
    {
        public int OrderId { get; set; }

        public string? OrderCode { get; set; }

        public int? UserId { get; set; }

        public string CustomerName { get; set; } = null!;

        public string Phone { get; set; } = null!;

        public string ShippingAddress { get; set; } = null!;

        public DateTime OrderDate { get; set; }

        public DateTime? DeliveredAt { get; set; }

        public decimal TotalAmount { get; set; }

        public string Status { get; set; } = null!;

        

        // Thông tin thanh toán
        public string PaymentMethod { get; set; } = "COD";

        public string PaymentStatus { get; set; } = "Unpaid";

        public DateTime? PaymentDate { get; set; }

        public virtual ICollection<Order_detail> Order_details { get; set; } = new List<Order_detail>();

        public virtual User? User { get; set; }

        public decimal ShippingFee { get; set; } = 0;
    }

using System.Data;
using Microsoft.EntityFrameworkCore;
using SoCool.Api.Data;

namespace SoCool.Api.Services;

public class OrderCompletionService : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;

    public OrderCompletionService(IServiceScopeFactory scopeFactory)
    {
        _scopeFactory = scopeFactory;
    }

    protected override async Task ExecuteAsync(
        CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var scope = _scopeFactory.CreateScope();

                var context = scope.ServiceProvider
                    .GetRequiredService<SoCoolDbContext>();

                // Dùng transaction để tránh xử lý trùng khi cập nhật đơn
                await using var transaction =
                    await context.Database.BeginTransactionAsync(
                        IsolationLevel.Serializable,
                        stoppingToken
                    );

                // ==========================================
                // 1. TỰ ĐỘNG HỦY ĐƠN CHUYỂN KHOẢN QUÁ 24 GIỜ
                // ==========================================

                var paymentDeadline = DateTime.Now.AddHours(-24);

                var expiredOrders = await context.Orders
                    .Include(o => o.Order_details)
                        .ThenInclude(d => d.Variant)
                    .Where(o =>
                        o.PaymentMethod == "BankTransfer" &&
                        o.PaymentStatus != "Paid" &&
                        o.Status == "Pending" &&
                        o.OrderDate <= paymentDeadline
                    )
                    .ToListAsync(stoppingToken);

                foreach (var order in expiredOrders)
                {
                    // Hoàn lại tồn kho đã trừ khi khách đặt hàng
                    foreach (var detail in order.Order_details)
                    {
                        if (detail.Variant != null)
                        {
                            detail.Variant.StockQuantity += detail.Quantity;
                        }
                    }

                    // Hủy đơn hàng
                    order.Status = "Cancelled";
                }

                if (expiredOrders.Count > 0)
                {
                    await context.SaveChangesAsync(stoppingToken);

                    Console.WriteLine(
                        $"Đã tự động hủy {expiredOrders.Count} đơn chuyển khoản quá hạn 24 giờ."
                    );
                }

                // ==========================================
                // 2. TỰ ĐỘNG HOÀN THÀNH ĐƠN SAU 3 NGÀY
                // ==========================================

                var completionDeadline = DateTime.Now.AddDays(-3);

                var completedCount = await context.Orders
                    .Where(o =>
                        o.Status == "Delivered" &&
                        o.DeliveredAt != null &&
                        o.DeliveredAt <= completionDeadline
                    )
                    .ExecuteUpdateAsync(
                        setters => setters.SetProperty(
                            o => o.Status,
                            "Completed"
                        ),
                        stoppingToken
                    );

                if (completedCount > 0)
                {
                    Console.WriteLine(
                        $"Đã tự động hoàn thành {completedCount} đơn hàng."
                    );
                }

                await transaction.CommitAsync(stoppingToken);
            }
            catch (OperationCanceledException)
                when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                Console.WriteLine(
                    $"Lỗi xử lý tự động đơn hàng: {ex.Message}"
                );
            }

            // Kiểm tra mỗi phút một lần
            try
            {
                await Task.Delay(
                    TimeSpan.FromMinutes(1),
                    stoppingToken
                );
            }
            catch (OperationCanceledException)
                when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
        }
    }
}
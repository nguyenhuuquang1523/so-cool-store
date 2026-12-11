
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using SoCool.Api.Data;

namespace SoCool.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "Admin")]
public class StatisticsController : ControllerBase
{
    private readonly SoCoolDbContext _context;

    public StatisticsController(SoCoolDbContext context)
    {
        _context = context;
    }

    // GET: api/statistics/overview
    // GET: api/statistics/overview?period=week
    // GET: api/statistics/overview?period=month
    // GET: api/statistics/overview?fromDate=2026-11-01&toDate=2026-11-30
    [HttpGet("overview")]
    public async Task<IActionResult> GetOverview(
        [FromQuery] DateTime? fromDate,
        [FromQuery] DateTime? toDate,
        [FromQuery] string? period)
    {
        // 1. Xác định khoảng thời gian thống kê
        DateTime? startDate = null;
        DateTime? endDate = null;

        var today = DateTime.Today;
        var selectedPeriod = period?.Trim().ToLowerInvariant();

        if (fromDate.HasValue || toDate.HasValue)
        {
            startDate = fromDate?.Date ?? toDate!.Value.Date;
            endDate = toDate?.Date ?? fromDate!.Value.Date;
        }
        else if (selectedPeriod == "week")
        {
            // Tuần bắt đầu từ thứ Hai
            int daysFromMonday =
                ((int)today.DayOfWeek + 6) % 7;

            startDate = today.AddDays(-daysFromMonday);
            endDate = startDate.Value.AddDays(6);
        }
        else if (selectedPeriod == "month")
        {
            startDate = new DateTime(today.Year, today.Month, 1);
            endDate = startDate.Value.AddMonths(1).AddDays(-1);
        }
        else if (!string.IsNullOrEmpty(selectedPeriod))
        {
            return BadRequest(new
            {
                message = "Loại thống kê chỉ chấp nhận week hoặc month."
            });
        }

        if (startDate.HasValue && endDate.HasValue &&
            startDate.Value > endDate.Value)
        {
            return BadRequest(new
            {
                message = "Ngày bắt đầu không được lớn hơn ngày kết thúc."
            });
        }

        // Ngày kết thúc không bao gồm trong truy vấn
        DateTime? endExclusive =
            endDate?.AddDays(1);

        // 2. Lọc đơn hàng theo khoảng thời gian
        var ordersQuery = _context.Orders
            .AsNoTracking()
            .AsQueryable();

        if (startDate.HasValue)
        {
            ordersQuery = ordersQuery.Where(o =>
                o.OrderDate >= startDate.Value);
        }

        if (endExclusive.HasValue)
        {
            ordersQuery = ordersQuery.Where(o =>
                o.OrderDate < endExclusive.Value);
        }

        // 3. Thống kê tình trạng đơn hàng
        var totalOrders = await ordersQuery.CountAsync();

        var completedOrders = await ordersQuery.CountAsync(o =>
            o.Status == "Completed");

        var cancelledOrders = await ordersQuery.CountAsync(o =>
            o.Status == "Cancelled");

        var pendingOrders = await ordersQuery.CountAsync(o =>
            o.Status == "Pending");

        // 4. Xác định các đơn được tính doanh thu
        var revenueQuery = ordersQuery.Where(o =>
            o.Status != "Cancelled" &&
            (
                (o.PaymentMethod == "BankTransfer" &&
                 o.PaymentStatus == "Paid")
                ||
                (o.PaymentMethod == "COD" &&
                 o.Status == "Completed")
            )
        );

        var totalRevenue = await revenueQuery
            .SumAsync(o => (decimal?)o.TotalAmount) ?? 0;


        // 4.1. Các đơn đã hoàn thành nhưng chưa được ghi nhận doanh thu
        var excludedCompletedOrdersRaw = await ordersQuery
            .Where(o =>
                o.Status == "Completed" &&
                !(
                    (o.PaymentMethod == "BankTransfer" &&
                     o.PaymentStatus == "Paid")
                    ||
                    o.PaymentMethod == "COD"
                )
            )
            .OrderByDescending(o => o.OrderDate)
            .Select(o => new
            {
                orderId = o.OrderId,
                orderCode = o.OrderCode,
                userId = o.UserId,
                customerName = o.User != null
                    ? o.User.FullName
                    : o.CustomerName,
                phone = o.Phone,
                orderDate = o.OrderDate,
                paymentMethod = o.PaymentMethod,
                paymentStatus = o.PaymentStatus,
                totalAmount = o.TotalAmount
            })
            .ToListAsync();

        // Xác định lý do không được ghi nhận doanh thu
        var excludedCompletedOrders = excludedCompletedOrdersRaw
            .Select(o =>
            {
                string reason;

                if (o.paymentMethod == "BankTransfer")
                {
                    if (o.paymentStatus == "Failed")
                    {
                        reason = "Thanh toán chuyển khoản thất bại.";
                    }
                    else if (o.paymentStatus == "Pending")
                    {
                        reason = "Chưa xác nhận thanh toán chuyển khoản.";
                    }
                    else
                    {
                        reason = "Trạng thái thanh toán chuyển khoản chưa hợp lệ.";
                    }
                }
                else
                {
                    reason = "Phương thức thanh toán chưa được hỗ trợ ghi nhận doanh thu.";
                }

                return new
                {
                    o.orderId,
                    o.orderCode,
                    o.userId,
                    o.customerName,
                    o.phone,
                    o.orderDate,
                    o.paymentMethod,
                    o.paymentStatus,
                    o.totalAmount,
                    exclusionReason = reason
                };
            })
            .ToList();

        var excludedCompletedOrderCount =
            excludedCompletedOrders.Count;

        var excludedCompletedOrderAmount =
            excludedCompletedOrders.Sum(o => o.totalAmount);


        var revenueOrderIds = await revenueQuery
            .Select(o => o.OrderId)
            .ToListAsync();

        // 5. Tổng số sản phẩm bán được
        var soldQuantity = await _context.Order_details
            .AsNoTracking()
            .Where(d => revenueOrderIds.Contains(d.OrderId))
            .SumAsync(d => (int?)d.Quantity) ?? 0;

        // 6. Tổng số khách hàng đã đặt hàng
        var totalCustomers = await ordersQuery
            .Where(o => o.UserId != null)
            .Select(o => o.UserId)
            .Distinct()
            .CountAsync();

        var purchasingCustomers = await revenueQuery
            .Where(o => o.UserId != null)
            .Select(o => o.UserId)
            .Distinct()
            .CountAsync();

        // 7. Sản phẩm bán chạy
        var topProducts = await _context.Order_details
            .AsNoTracking()
            .Where(d => revenueOrderIds.Contains(d.OrderId))
            .GroupBy(d => new
            {
                d.ProductId,
                d.Product.ProductName
            })
            .Select(g => new
            {
                productId = g.Key.ProductId,
                productName = g.Key.ProductName,
                quantitySold = g.Sum(d => d.Quantity),
                revenue = g.Sum(d => d.Quantity * d.UnitPrice)
            })
            .OrderByDescending(p => p.quantitySold)
            .ThenByDescending(p => p.revenue)
            .Take(10)
            .ToListAsync();

        // 8. Doanh thu theo tháng
        var revenueByMonth = await revenueQuery
            .GroupBy(o => new
            {
                Year = o.OrderDate.Year,
                Month = o.OrderDate.Month
            })
            .Select(g => new
            {
                year = g.Key.Year,
                month = g.Key.Month,
                revenue = g.Sum(o => o.TotalAmount)
            })
            .OrderBy(x => x.year)
            .ThenBy(x => x.month)
            .ToListAsync();

        // 9. Doanh thu theo từng ngày
        var dailyRevenueRaw = await revenueQuery
            .GroupBy(o => o.OrderDate.Date)
            .Select(g => new
            {
                date = g.Key,
                revenue = g.Sum(o => o.TotalAmount),
                orderCount = g.Count()
            })
            .OrderBy(x => x.date)
            .ToListAsync();

        // Bổ sung ngày không phát sinh doanh thu với giá trị 0
        var dailyRevenueLookup = dailyRevenueRaw
            .ToDictionary(x => x.date.Date);

        var revenueByDay = new List<object>();

        if (startDate.HasValue && endDate.HasValue)
        {
            for (var date = startDate.Value.Date;
                 date <= endDate.Value.Date;
                 date = date.AddDays(1))
            {
                if (dailyRevenueLookup.TryGetValue(date, out var item))
                {
                    revenueByDay.Add(new
                    {
                        date = date.ToString("yyyy-MM-dd"),
                        revenue = item.revenue,
                        orderCount = item.orderCount
                    });
                }
                else
                {
                    revenueByDay.Add(new
                    {
                        date = date.ToString("yyyy-MM-dd"),
                        revenue = 0m,
                        orderCount = 0
                    });
                }
            }
        }

        // 10. Thống kê khách hàng mua nhiều
        var purchaseGroups = await revenueQuery
            .Where(o => o.UserId.HasValue)
            .GroupBy(o => o.UserId!.Value)
            .Select(g => new
            {
                userId = g.Key,
                orderCount = g.Count(),
                totalSpent = g.Sum(o => o.TotalAmount),
                lastOrderDate = g.Max(o => o.OrderDate)
            })
            .OrderByDescending(g => g.totalSpent)
            .ThenByDescending(g => g.orderCount)
            .Take(10)
            .ToListAsync();

        var purchaseUserIds = purchaseGroups
            .Select(x => x.userId)
            .ToList();

        var purchaseUsers = await _context.Users
            .AsNoTracking()
            .Where(u => purchaseUserIds.Contains(u.UserId))
            .Select(u => new
            {
                u.UserId,
                u.FullName,
                u.Email,
                u.Phone
            })
            .ToListAsync();

        var purchaseUserLookup = purchaseUsers
            .ToDictionary(u => u.UserId);

        var topCustomers = purchaseGroups
            .Where(g => purchaseUserLookup.ContainsKey(g.userId))
            .Select(g =>
            {
                var user = purchaseUserLookup[g.userId];

                return new
                {
                    userId = g.userId,
                    fullName = user.FullName,
                    email = user.Email,
                    phone = user.Phone,
                    orderCount = g.orderCount,
                    totalSpent = g.totalSpent,
                    lastOrderDate = g.lastOrderDate
                };
            })
            .ToList();


        // 11. Thống kê khách hàng có nhiều đơn hủy
        // Lọc theo thời điểm hủy đơn trong khoảng thời gian đang chọn
        // Lấy tất cả đơn đã hủy, kể cả đơn cũ chưa có thời điểm hủy.
        // Nếu CancelledAt không có dữ liệu thì sử dụng OrderDate thay thế.
        var cancellationQuery = _context.Orders
            .AsNoTracking()
            .Where(o => o.Status == "Cancelled");

        if (startDate.HasValue)
        {
            cancellationQuery = cancellationQuery.Where(o =>
                (o.CancelledAt ?? o.OrderDate) >= startDate.Value);
        }

        if (endExclusive.HasValue)
        {
            cancellationQuery = cancellationQuery.Where(o =>
                (o.CancelledAt ?? o.OrderDate) < endExclusive.Value);
        }

        // Lấy chi tiết từng đơn hủy của khách hàng đã đăng nhập
        var cancelledOrderDetailsRaw = await cancellationQuery
            .Where(o => o.UserId.HasValue)
            .OrderByDescending(o => o.CancelledAt)
            .Select(o => new
            {
                userId = o.UserId!.Value,
                customerName = o.User != null
                    ? o.User.FullName
                    : o.CustomerName,
                email = o.User != null
                    ? o.User.Email
                    : null,
                orderId = o.OrderId,
                orderCode = o.OrderCode,
                cancelledAt = o.CancelledAt ?? o.OrderDate,
                cancelledBy = o.CancelledBy,
                cancellationReason =
                    string.IsNullOrWhiteSpace(o.CancellationReason)
                        ? "Không xác định"
                        : o.CancellationReason,
                totalAmount = o.TotalAmount
            })
            .ToListAsync();

        // Tổng số đơn hàng của từng khách hàng trong kỳ
        // Dựa trên ngày đặt hàng (OrderDate)
        var customerOrderCounts = await ordersQuery
            .Where(o => o.UserId.HasValue)
            .GroupBy(o => o.UserId!.Value)
            .Select(g => new
            {
                userId = g.Key,
                totalOrders = g.Count()
            })
            .ToListAsync();

        var customerOrderLookup = customerOrderCounts
            .ToDictionary(x => x.userId, x => x.totalOrders);

        // Nhóm các đơn hủy theo khách hàng
        var topCancelledCustomers = cancelledOrderDetailsRaw
            .GroupBy(o => o.userId)
            .Select(g =>
            {
                var firstOrder = g.First();

                int cancelledCount = g.Count();

                decimal cancelledAmount =
                    g.Sum(o => o.totalAmount);

                int customerTotalOrders =
                    customerOrderLookup.TryGetValue(
                        g.Key, out var count)
                        ? count
                        : 0;

                decimal cancellationRate =
                    customerTotalOrders > 0
                        ? Math.Round(
                            (decimal)cancelledCount /
                            customerTotalOrders * 100, 2)
                        : 0;

                return new
                {
                    userId = g.Key,
                    fullName = firstOrder.customerName,
                    email = firstOrder.email,

                    totalOrders = customerTotalOrders,
                    cancelledOrders = cancelledCount,
                    cancellationRate,
                    cancelledAmount,

                    // Chi tiết từng đơn hủy
                    cancelledOrderDetails = g
                        .OrderByDescending(o => o.cancelledAt)
                        .Select(o => new
                        {
                            orderId = o.orderId,
                            orderCode = o.orderCode,
                            cancelledAt = o.cancelledAt,
                            cancelledBy = o.cancelledBy == "Admin"
                                ? "Admin"
                                : "Khách hàng",
                            cancellationReason = o.cancellationReason,
                            totalAmount = o.totalAmount
                        })
                        .ToList()
                };
            })
            .OrderByDescending(g => g.cancelledOrders)
            .ThenByDescending(g => g.cancelledAmount)
            .Take(10)
            .ToList();

        // 12. Chi tiết đơn hàng trong kỳ
        var orderDetails = await ordersQuery
            .OrderByDescending(o => o.OrderDate)
            .Select(o => new
            {
                orderId = o.OrderId,
                orderCode = o.OrderCode,
                userId = o.UserId,
                customerName = o.User != null
                    ? o.User.FullName
                    : o.CustomerName,
                phone = o.Phone,
                orderDate = o.OrderDate,
                status = o.Status,
                paymentMethod = o.PaymentMethod,
                paymentStatus = o.PaymentStatus,
                totalAmount = o.TotalAmount
            })
            .Take(200)
            .ToListAsync();

        // 13. So sánh với kỳ trước
        decimal previousRevenue = 0;
int previousTotalOrders = 0;
int previousCompletedOrders = 0;
int previousCancelledOrders = 0;

decimal revenueDifference = 0;
decimal? revenueGrowthRate = null;

int orderDifference = 0;
decimal? orderGrowthRate = null;

int completedOrderDifference = 0;
decimal? completedOrderGrowthRate = null;

int cancelledOrderDifference = 0;
decimal? cancelledOrderGrowthRate = null;

        if (startDate.HasValue && endDate.HasValue)
        {
            int numberOfDays =
                (endDate.Value.Date - startDate.Value.Date).Days + 1;

            var previousStartDate =
                startDate.Value.Date.AddDays(-numberOfDays);

            var previousEndExclusive =
                startDate.Value.Date;

            var previousOrdersQuery = _context.Orders
                .AsNoTracking()
                .Where(o =>
                    o.OrderDate >= previousStartDate &&
                    o.OrderDate < previousEndExclusive);

            var previousRevenueQuery = previousOrdersQuery.Where(o =>
                o.Status != "Cancelled" &&
                (
                    (o.PaymentMethod == "BankTransfer" &&
                     o.PaymentStatus == "Paid")
                    ||
                    (o.PaymentMethod == "COD" &&
                     o.Status == "Completed")
                )
            );

            previousRevenue = await previousRevenueQuery
                .SumAsync(o => (decimal?)o.TotalAmount) ?? 0;

            previousTotalOrders =
                await previousOrdersQuery.CountAsync();

            previousCompletedOrders =
                await previousOrdersQuery.CountAsync(o =>
                    o.Status == "Completed");

            previousCancelledOrders =
                await previousOrdersQuery.CountAsync(o =>
                    o.Status == "Cancelled");

            // Chênh lệch và tỷ lệ tăng trưởng doanh thu
revenueDifference = totalRevenue - previousRevenue;

revenueGrowthRate = previousRevenue > 0
    ? Math.Round(
        revenueDifference / previousRevenue * 100, 2)
    : null;

// Chênh lệch và tỷ lệ tăng trưởng đơn hàng
orderDifference = totalOrders - previousTotalOrders;

orderGrowthRate = previousTotalOrders > 0
    ? Math.Round(
        (decimal)orderDifference /
        previousTotalOrders * 100, 2)
    : null;

    // Chênh lệch và tỷ lệ tăng trưởng đơn hoàn thành
completedOrderDifference =
    completedOrders - previousCompletedOrders;

completedOrderGrowthRate = previousCompletedOrders > 0
    ? Math.Round(
        (decimal)completedOrderDifference /
        previousCompletedOrders * 100, 2)
    : null;

// Chênh lệch và tỷ lệ thay đổi đơn đã hủy
cancelledOrderDifference =
    cancelledOrders - previousCancelledOrders;

cancelledOrderGrowthRate = previousCancelledOrders > 0
    ? Math.Round(
        (decimal)cancelledOrderDifference /
        previousCancelledOrders * 100, 2)
    : null;
        }

        // 14. Trả kết quả
        return Ok(new
        {
            period = selectedPeriod ?? "all",
            fromDate = startDate,
            toDate = endDate,

            // Tổng quan
            totalOrders,
            completedOrders,
            cancelledOrders,
            pendingOrders,
            totalRevenue,
            soldQuantity,
            totalCustomers,
            purchasingCustomers,

            // Doanh thu
            revenueByDay,
            revenueByMonth,

            // Sản phẩm
            topProducts,

            // Khách hàng
            topCustomers,
            topCancelledCustomers,

            // Chi tiết đơn hàng
            orderDetails,

            // Đơn hoàn thành nhưng chưa được tính doanh thu
            excludedCompletedOrders,
            excludedCompletedOrderCount,
            excludedCompletedOrderAmount,

            // So sánh kỳ trước
            comparison = new
            {
                previousRevenue,
                revenueDifference,
                revenueGrowthRate,

                previousTotalOrders,
                orderDifference,
                orderGrowthRate,

                previousCompletedOrders,
completedOrderDifference,
completedOrderGrowthRate,

previousCancelledOrders,
cancelledOrderDifference,
cancelledOrderGrowthRate
            }
        });
    }
}

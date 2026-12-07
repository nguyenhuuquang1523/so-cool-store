import React, { useState } from "react";
import "./AdminStatistics.css";

function InfoNote({ children }) {
    return (
        <div className="stats-info-note">
            <span className="stats-info-note-icon">ⓘ</span>
            <span>{children}</span>
        </div>
    );
}

// =====================================
// CÁC HÀM HỖ TRỢ
// =====================================

function formatCurrency(value) {
    return new Intl.NumberFormat("vi-VN", {
        style: "currency",
        currency: "VND",
        maximumFractionDigits: 0
    }).format(Number(value) || 0);
}

function formatNumber(value) {
    return new Intl.NumberFormat("vi-VN").format(Number(value) || 0);
}

function formatDate(value) {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleDateString("vi-VN");
}

function formatDateTime(value) {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleString("vi-VN");
}

function getStatusLabel(status) {
    const labels = {
        Pending: "Chờ xử lý",
        Confirmed: "Đã xác nhận",
        Processing: "Đang xử lý",
        Preparing: "Đang chuẩn bị hàng",
        Shipping: "Đang giao",
        Shipped: "Đang giao",
        Completed: "Hoàn thành",
        Cancelled: "Đã hủy",
        Paid: "Đã thanh toán",
        Unpaid: "Chưa thanh toán",
        Failed: "Thất bại",
        Refunded: "Đã hoàn tiền"
    };

    return labels[status] || status || "—";
}

function getPeriodLabel(mode) {
    if (mode === "week") return "tuần được chọn";
    if (mode === "month") return "tháng được chọn";

    return "khoảng thời gian tùy chọn";
}

function toDateInputValue(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function getWeekRange(dateValue) {
    const date = new Date(`${dateValue}T00:00:00`);
    const day = date.getDay();

    const monday = new Date(date);
    monday.setDate(date.getDate() - (day === 0 ? 6 : day - 1));

    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);

    return {
        fromDate: toDateInputValue(monday),
        toDate: toDateInputValue(sunday)
    };
}

function getMonthRange(monthValue) {
    const [year, month] = monthValue.split("-").map(Number);

    const firstDay = new Date(year, month - 1, 1);
    const lastDay = new Date(year, month, 0);

    return {
        fromDate: toDateInputValue(firstDay),
        toDate: toDateInputValue(lastDay)
    };
}

function getGrowthClass(value) {
    const number = Number(value) || 0;

    if (number > 0) return "positive";
    if (number < 0) return "negative";

    return "neutral";
}

function getCancellationGrowthClass(value) {
    const number = Number(value) || 0;

    // Đơn hủy tăng là xấu, giảm là tốt
    if (number > 0) return "negative";
    if (number < 0) return "positive";

    return "neutral";
}

// =====================================
// COMPONENT THỐNG KÊ
// =====================================

function AdminStatistics({
    statistics,
    loading,
    error,
    onFilterChange
}) {
    const today = new Date();

    const [activeModal, setActiveModal] = useState(null);
    // Admin đang được xem chi tiết đơn hủy
    const [selectedCancelledCustomer, setSelectedCancelledCustomer] = useState(null);

    const [filterMode, setFilterMode] = useState("week");

    const [selectedWeekDate, setSelectedWeekDate] = useState(
        toDateInputValue(today)
    );

    const [selectedMonth, setSelectedMonth] = useState(
        `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`
    );

    const [customFromDate, setCustomFromDate] = useState(
        toDateInputValue(today)
    );

    const [customToDate, setCustomToDate] = useState(
        toDateInputValue(today)
    );

    // =====================================
    // XỬ LÝ BỘ LỌC
    // =====================================

    const applyDateFilter = (
        mode = filterMode,
        weekDate = selectedWeekDate,
        monthValue = selectedMonth,
        fromDateValue = customFromDate,
        toDateValue = customToDate
    ) => {
        let range;

        if (mode === "week") {
            if (!weekDate) return;
            range = getWeekRange(weekDate);
        } else if (mode === "month") {
            if (!monthValue) return;
            range = getMonthRange(monthValue);
        } else {
            if (!fromDateValue || !toDateValue) return;

            if (fromDateValue > toDateValue) {
                alert("Ngày bắt đầu không được lớn hơn ngày kết thúc.");
                return;
            }

            range = {
                fromDate: fromDateValue,
                toDate: toDateValue
            };
        }

        setActiveModal(null);

        onFilterChange?.(
            range.fromDate,
            range.toDate,
            ""
        );
    };

    // Tải lại đúng khoảng thời gian đang chọn
    const handleRetry = () => {
        applyDateFilter();
    };

    // =====================================
    // LẤY DỮ LIỆU TỪ API
    // =====================================

    const comparison = statistics?.comparison || {};

    const revenueByDay = Array.isArray(statistics?.revenueByDay)
        ? statistics.revenueByDay
        : [];

    const topProducts = Array.isArray(statistics?.topProducts)
        ? statistics.topProducts
        : [];

    const topCustomers = Array.isArray(statistics?.topCustomers)
        ? statistics.topCustomers
        : [];

    const topCancelledCustomers = Array.isArray(
        statistics?.topCancelledCustomers
    )
        ? statistics.topCancelledCustomers
        : [];

    const orderDetails = Array.isArray(statistics?.orderDetails)
        ? statistics.orderDetails
        : [];

    // Đơn hoàn thành nhưng chưa được ghi nhận doanh thu
const excludedCompletedOrders = Array.isArray(
    statistics?.excludedCompletedOrders
)
    ? statistics.excludedCompletedOrders
    : [];

const excludedCompletedOrderCount =
    statistics?.excludedCompletedOrderCount ??
    excludedCompletedOrders.length;

const excludedCompletedOrderAmount =
    statistics?.excludedCompletedOrderAmount ??
    excludedCompletedOrders.reduce(
        (total, order) => total + (Number(order.totalAmount) || 0),
        0
    );

    // =====================================
    // LỌC CÁC ĐƠN ĐƯỢC TÍNH DOANH THU
    // =====================================

    const revenueOrders = orderDetails.filter((order) => {
        const status = String(order.status || "")
            .trim()
            .toLowerCase();

        const paymentStatus = String(order.paymentStatus || "")
            .trim()
            .toLowerCase();

        const paymentMethod = String(order.paymentMethod || "")
            .trim()
            .toLowerCase();

        if (status === "cancelled") return false;

        // Chuyển khoản: chỉ tính khi đã thanh toán
        if (paymentMethod === "banktransfer") {
            return paymentStatus === "paid";
        }

        // COD: chỉ tính khi đơn hoàn thành
        if (paymentMethod === "cod") {
            return status === "completed";
        }

        return false;
    });

    const maxRevenue = Math.max(
        ...revenueByDay.map((item) => Number(item.revenue) || 0),
        1
    );

    // =====================================
    // CÁC THẺ THỐNG KÊ
    // =====================================

    const cards = [
        {
            type: "orders",
            label: "Tổng đơn hàng",
            value: formatNumber(statistics?.totalOrders),
            icon: "🛍️"
        },
        {
            type: "revenue",
            label: "Doanh thu",
            value: formatCurrency(statistics?.totalRevenue),
            icon: "💰"
        },
        {
            type: "products",
            label: "Sản phẩm đã bán",
            value: formatNumber(statistics?.soldQuantity),
            icon: "📦"
        },
        {
            type: "customers",
            label: "Khách hàng mua hàng",
            value: formatNumber(
                statistics?.purchasingCustomers ??
                statistics?.totalCustomers
            ),
            icon: "👥"
        }
    ];

    const modalTitles = {
        orders: "Chi tiết đơn hàng",
        revenue: "Chi tiết doanh thu",
        products: "Chi tiết sản phẩm đã bán",
        customers: "Chi tiết khách hàng mua hàng"
    };

    // =====================================
    // GIAO DIỆN
    // =====================================

    return (
        <div className="admin-statistics">

            {/* =====================================
                1. TIÊU ĐỀ VÀ BỘ LỌC THỜI GIAN
            ====================================== */}

            <div className="admin-statistics-header">

                <div className="admin-statistics-period-info">
                    {statistics && (
                        <span className="admin-statistics-date-range">
                            Khoảng thời gian:{" "}
                            {formatDate(statistics.fromDate)}
                            {" — "}
                            {formatDate(statistics.toDate)}
                        </span>
                    )}
                </div>

                <div className="admin-statistics-filter">

                    <div className="admin-statistics-mode-control">
                        <label htmlFor="statistics-filter-mode">
                            Thống kê theo
                        </label>

                        <select
                            id="statistics-filter-mode"
                            value={filterMode}
                            onChange={(e) => {
                                const mode = e.target.value;

                                setFilterMode(mode);

                                if (mode !== "custom") {
                                    applyDateFilter(
                                        mode,
                                        selectedWeekDate,
                                        selectedMonth,
                                        customFromDate,
                                        customToDate
                                    );
                                }
                            }}
                        >
                            <option value="week">Theo tuần</option>
                            <option value="month">Theo tháng</option>
                            <option value="custom">Khoảng ngày tùy chọn</option>
                        </select>
                    </div>

                    {/* Chọn tuần */}

                    {filterMode === "week" && (
                        <div className="admin-statistics-date-control">
                            <label htmlFor="statistics-week-date">
                                Chọn một ngày trong tuần
                            </label>

                            <input
                                id="statistics-week-date"
                                type="date"
                                value={selectedWeekDate}
                                onChange={(e) => {
                                    const value = e.target.value;

                                    setSelectedWeekDate(value);

                                    if (value) {
                                        applyDateFilter("week", value);
                                    }
                                }}
                            />

                            {selectedWeekDate && (
                                <small>
                                    Tuần:{" "}
                                    {formatDate(
                                        getWeekRange(selectedWeekDate).fromDate
                                    )}
                                    {" — "}
                                    {formatDate(
                                        getWeekRange(selectedWeekDate).toDate
                                    )}
                                </small>
                            )}
                        </div>
                    )}

                    {/* Chọn tháng */}

                    {filterMode === "month" && (
                        <div className="admin-statistics-date-control">
                            <label htmlFor="statistics-month">
                                Chọn tháng và năm
                            </label>

                            <input
                                id="statistics-month"
                                type="month"
                                value={selectedMonth}
                                onChange={(e) => {
                                    const value = e.target.value;

                                    setSelectedMonth(value);

                                    if (value) {
                                        applyDateFilter(
                                            "month",
                                            selectedWeekDate,
                                            value
                                        );
                                    }
                                }}
                            />
                        </div>
                    )}

                    {/* Chọn khoảng ngày tùy chỉnh */}

                    {filterMode === "custom" && (
                        <div className="admin-statistics-custom-range">

                            <div className="admin-statistics-date-control">
                                <label htmlFor="statistics-from-date">
                                    Từ ngày
                                </label>

                                <input
                                    id="statistics-from-date"
                                    type="date"
                                    value={customFromDate}
                                    onChange={(e) => {
                                        setCustomFromDate(e.target.value);
                                    }}
                                />
                            </div>

                            <div className="admin-statistics-date-control">
                                <label htmlFor="statistics-to-date">
                                    Đến ngày
                                </label>

                                <input
                                    id="statistics-to-date"
                                    type="date"
                                    value={customToDate}
                                    min={customFromDate || undefined}
                                    onChange={(e) => {
                                        setCustomToDate(e.target.value);
                                    }}
                                />
                            </div>

                            <button
                                type="button"
                                onClick={() => {
                                    applyDateFilter(
                                        "custom",
                                        selectedWeekDate,
                                        selectedMonth,
                                        customFromDate,
                                        customToDate
                                    );
                                }}
                            >
                                Áp dụng
                            </button>

                        </div>
                    )}

                </div>
            </div>

            {/* =====================================
                2. TRẠNG THÁI TẢI DỮ LIỆU
            ====================================== */}

            {loading ? (
                <div className="admin-statistics-message">
                    Đang tải dữ liệu thống kê...
                </div>
            ) : error ? (
                <div className="admin-statistics-message error">
                    <p>{error}</p>

                    <button type="button" onClick={handleRetry}>
                        Thử tải lại
                    </button>
                </div>
            ) : !statistics ? (
                <div className="admin-statistics-message">
                    Chưa có dữ liệu thống kê.
                </div>
            ) : (
                <>

                    {/* =====================================
                        3. CÁC THẺ THỐNG KÊ TỔNG QUAN
                    ====================================== */}

                    <div className="admin-statistics-grid">
                        {cards.map((card) => (
                            <button
                                type="button"
                                className="admin-stat-card admin-stat-card-clickable"
                                key={card.type}
                                onClick={() => setActiveModal(card.type)}
                            >
                                <div className="admin-stat-card-icon">
                                    {card.icon}
                                </div>

                                <div className="admin-stat-card-info">
                                    <span>{card.label}</span>
                                    <strong>{card.value}</strong>

                                    <small>Nhấn để xem chi tiết</small>
                                </div>
                            </button>
                        ))}
                    </div>

                    {/* =====================================
                        4. SO SÁNH VỚI KỲ TRƯỚC
                    ====================================== */}

                    <section className="admin-statistics-section">

                        <div className="admin-statistics-section-heading">
                            <div>
                                <h3>So sánh với kỳ trước</h3>

                                <p>
                                    So sánh {getPeriodLabel(filterMode)}
                                    {" "}với khoảng thời gian liền trước
                                </p>
                                <InfoNote>
    Kỳ trước là khoảng thời gian liền kề có độ dài tương đương
    với kỳ đang chọn. Tỷ lệ tăng trưởng được tính dựa trên
    số liệu của kỳ trước.
</InfoNote>
                            </div>
                        </div>

                        
<div className="admin-comparison-grid">

    {/* Doanh thu */}
    <div className="admin-comparison-card">
        <span>Doanh thu</span>

        <strong className="admin-comparison-main-value">
            {formatCurrency(statistics.totalRevenue)}
        </strong>

        <div className="admin-comparison-detail">
            <span>Kỳ trước</span>
            <strong>{formatCurrency(comparison.previousRevenue)}</strong>
        </div>

        <div className="admin-comparison-detail">
            <span>Chênh lệch</span>
            <strong className={getGrowthClass(comparison.revenueDifference)}>
                {Number(comparison.revenueDifference) > 0 ? "+" : ""}
                {formatCurrency(comparison.revenueDifference)}
            </strong>
        </div>

        <div className="admin-comparison-detail">
            <span>Tăng trưởng</span>
            <strong className={getGrowthClass(comparison.revenueGrowthRate)}>
                {comparison.revenueGrowthRate == null
                    ? "Chưa có dữ liệu"
                    : `${Number(comparison.revenueGrowthRate).toFixed(2)}%`}
            </strong>
        </div>
    </div>

    {/* Tổng đơn hàng */}
    <div className="admin-comparison-card">
        <span>Tổng đơn hàng</span>

        <strong className="admin-comparison-main-value">
            {formatNumber(statistics.totalOrders)}
        </strong>

        <div className="admin-comparison-detail">
            <span>Kỳ trước</span>
            <strong>{formatNumber(comparison.previousTotalOrders)}</strong>
        </div>

        <div className="admin-comparison-detail">
            <span>Chênh lệch</span>
            <strong className={getGrowthClass(comparison.orderDifference)}>
                {Number(comparison.orderDifference) > 0 ? "+" : ""}
                {formatNumber(comparison.orderDifference)} đơn
            </strong>
        </div>

        <div className="admin-comparison-detail">
            <span>Tăng trưởng</span>
            <strong className={getGrowthClass(comparison.orderGrowthRate)}>
                {comparison.orderGrowthRate == null
                    ? "Chưa có dữ liệu"
                    : `${Number(comparison.orderGrowthRate).toFixed(2)}%`}
            </strong>
        </div>
    </div>

    {/* Đơn hoàn thành */}
    <div className="admin-comparison-card">
        <span>Đơn hoàn thành</span>

        <strong className="admin-comparison-main-value">
            {formatNumber(statistics.completedOrders)}
        </strong>

        <div className="admin-comparison-detail">
            <span>Kỳ trước</span>
            <strong>{formatNumber(comparison.previousCompletedOrders)}</strong>
        </div>

        <div className="admin-comparison-detail">
            <span>Chênh lệch</span>
            <strong className={getGrowthClass(comparison.completedOrderDifference)}>
                {Number(comparison.completedOrderDifference) > 0 ? "+" : ""}
                {formatNumber(comparison.completedOrderDifference)} đơn
            </strong>
        </div>

        <div className="admin-comparison-detail">
            <span>Tăng trưởng</span>
            <strong className={getGrowthClass(comparison.completedOrderGrowthRate)}>
                {comparison.completedOrderGrowthRate == null
                    ? "Chưa có dữ liệu"
                    : `${Number(comparison.completedOrderGrowthRate).toFixed(2)}%`}
            </strong>
        </div>
    </div>

    {/* Đơn đã hủy */}
    <div className="admin-comparison-card">
        <span>Đơn đã hủy</span>

        <strong className="admin-comparison-main-value">
            {formatNumber(statistics.cancelledOrders)}
        </strong>

        <div className="admin-comparison-detail">
            <span>Kỳ trước</span>
            <strong>{formatNumber(comparison.previousCancelledOrders)}</strong>
        </div>

        <div className="admin-comparison-detail">
            <span>Chênh lệch</span>
            <strong className={getCancellationGrowthClass(comparison.cancelledOrderDifference)}>
                {Number(comparison.cancelledOrderDifference) > 0 ? "+" : ""}
                {formatNumber(comparison.cancelledOrderDifference)} đơn
            </strong>
        </div>

        <div className="admin-comparison-detail">
            <span>Tỷ lệ thay đổi</span>
            <strong className={getCancellationGrowthClass(comparison.cancelledOrderGrowthRate)}>
                {comparison.cancelledOrderGrowthRate == null
                    ? "Chưa có dữ liệu"
                    : `${Number(comparison.cancelledOrderGrowthRate).toFixed(2)}%`}
            </strong>
        </div>
    </div>

</div>

                    </section>

                    {/* =====================================
                        5. TÌNH TRẠNG ĐƠN HÀNG
                    ====================================== */}

                    <section className="admin-statistics-section">

                        <div className="admin-statistics-section-heading">
                            <div>
                                <h3>Tình trạng đơn hàng</h3>
                                <p>Tổng hợp trạng thái đơn hàng trong kỳ</p>
                                <InfoNote>
    Số lượng đơn hàng được phân loại theo trạng thái hiện tại:
    hoàn thành, chờ xử lý và đã hủy. Đơn hoàn thành không
    đồng nghĩa với đơn đã được ghi nhận doanh thu.
</InfoNote>
                            </div>
                        </div>

                        <div className="admin-order-summary">

                            <div className="completed">
                                <span>Hoàn thành</span>
                                <strong>
                                    {formatNumber(statistics.completedOrders)}
                                </strong>
                            </div>

                            <div className="pending">
                                <span>Chờ xử lý</span>
                                <strong>
                                    {formatNumber(statistics.pendingOrders)}
                                </strong>
                            </div>

                            <div className="cancelled">
                                <span>Đã hủy</span>
                                <strong>
                                    {formatNumber(statistics.cancelledOrders)}
                                </strong>
                            </div>

                        </div>
                    </section>

                    {/* =====================================
                        6. BIỂU ĐỒ DOANH THU THEO NGÀY
                    ====================================== */}

                    <section className="admin-statistics-section">

                        <div className="admin-statistics-section-heading">
                            <div>
                                <h3>Doanh thu theo ngày</h3>


                                <p>
                                    Biểu đồ doanh thu trong{" "}
                                    {getPeriodLabel(filterMode)}
                                </p>
                                <InfoNote>
    Biểu đồ chỉ tính doanh thu từ các đơn hàng đủ điều kiện
    ghi nhận doanh thu. Đơn COD chỉ được tính khi đã hoàn thành;
    đơn chuyển khoản chỉ được tính khi đã thanh toán.
    Đơn đã hủy không được tính doanh thu.
</InfoNote>
                            </div>
                        </div>

                        {revenueByDay.length === 0 ? (
                            <p className="admin-statistics-empty">
                                Chưa có dữ liệu doanh thu trong khoảng thời gian này.
                            </p>
                        ) : (
                            <div className="admin-daily-chart">
                                {revenueByDay.map((item, index) => {
                                    const revenue = Number(item.revenue) || 0;

                                    const height = (revenue / maxRevenue) * 100;

                                    const date = new Date(`${item.date}T00:00:00`);

                                    const label = Number.isNaN(date.getTime())
                                        ? item.date
                                        : date.toLocaleDateString("vi-VN", {
                                            day: "2-digit",
                                            month: "2-digit"
                                        });

                                    return (
                                        <div
                                            className="admin-daily-chart-column"
                                            key={item.date || index}
                                            title={`${label}: ${formatCurrency(revenue)} - ${formatNumber(item.orderCount)} đơn tính doanh thu`}
                                        >
                                            <span className="admin-daily-chart-value">
                                                {revenue > 0 ? formatCurrency(revenue) : "0"}
                                            </span>

                                            <div className="admin-daily-chart-bar-area">
                                                <div
                                                    className="admin-daily-chart-bar"
                                                    style={{
                                                        height: `${Math.max(
                                                            height,
                                                            revenue > 0 ? 3 : 0
                                                        )}%`
                                                    }}
                                                />
                                            </div>

                                            <span className="admin-daily-chart-label">
                                                {label}
                                            </span>

                                            <span className="admin-daily-chart-orders">
                                                {formatNumber(item.orderCount)} đơn tính doanh thu
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </section>

{/* =====================================
    7. ĐƠN HOÀN THÀNH CHƯA ĐƯỢC TÍNH DOANH THU
====================================== */}

<section className="admin-statistics-section">

    <div className="admin-statistics-section-heading">
        <div>
            <h3>Đơn hoàn thành chưa được ghi nhận doanh thu</h3>

            <p>
                Danh sách các đơn đã hoàn thành nhưng chưa đáp ứng
                điều kiện ghi nhận doanh thu.
            </p>

            <InfoNote>
                Đơn chuyển khoản chỉ được tính doanh thu khi trạng thái
                thanh toán là Đã thanh toán. Đơn COD đã hoàn thành
                vẫn được tính doanh thu. Các đơn trong danh sách dưới
                đây cần được kiểm tra theo lý do cụ thể.
            </InfoNote>
        </div>
    </div>

    {/* Tổng quan đơn chưa được tính doanh thu */}

    <div className="admin-excluded-summary">

        <div className="admin-excluded-summary-card">
            <span>Số đơn chưa được tính doanh thu</span>

            <strong>
                {formatNumber(excludedCompletedOrderCount)}
            </strong>

            <small>Đơn hàng đã hoàn thành</small>
        </div>

        <div className="admin-excluded-summary-card">
            <span>Tổng giá trị đơn chưa được tính</span>

            <strong>
                {formatCurrency(excludedCompletedOrderAmount)}
            </strong>

            <small>Giá trị đơn hàng cần kiểm tra</small>
        </div>

    </div>

            {/* Danh sách chi tiết */}

            {excludedCompletedOrders.length === 0 ? (

                <div className="admin-statistics-empty">
                    Không có đơn hàng hoàn thành nào bị loại khỏi doanh thu
                    trong khoảng thời gian này.
                </div>

            ) : (

                <div className="admin-statistics-table-wrapper">

                    <table className="admin-statistics-table">

                        <thead>
                            <tr>
                                <th>STT</th>
                                <th>Mã đơn hàng</th>
                                <th>Khách hàng</th>
                                <th>Ngày đặt</th>
                                <th>Phương thức thanh toán</th>
                                <th>Trạng thái thanh toán</th>
                                <th>Giá trị đơn</th>
                                <th>Lý do không tính doanh thu</th>
                            </tr>
                        </thead>

                        <tbody>
                            {excludedCompletedOrders.map((order, index) => (

                                <tr key={order.orderId ?? index}>

                                    <td>{index + 1}</td>

                                    <td className="admin-table-primary">
                                        {order.orderCode || `#${order.orderId}`}
                                    </td>

                                    <td>
                                        {order.customerName || "—"}
                                    </td>

                                    <td>
                                        {formatDateTime(order.orderDate)}
                                    </td>

                                    <td>
                                        {order.paymentMethod === "BankTransfer"
                                            ? "Chuyển khoản"
                                            : order.paymentMethod === "COD"
                                                ? "Thanh toán khi nhận hàng"
                                                : order.paymentMethod || "—"}
                                    </td>

                                    <td>
                                        {getStatusLabel(order.paymentStatus)}
                                    </td>

                                    <td>
                                        {formatCurrency(order.totalAmount)}
                                    </td>

                                    <td>
                                        <span className="admin-excluded-reason">
                                            {order.exclusionReason || "Chưa xác định lý do"}
                                        </span>
                                    </td>

                                </tr>

                            ))}
                        </tbody>

                    </table>

                </div>

            )}

        </section>



            {/* =====================================
                8. KHÁCH HÀNG CÓ NHIỀU ĐƠN HỦY
            ====================================== */}

            <section className="admin-statistics-section">

                <div className="admin-statistics-section-heading">
                    <div>
                        <h3>Khách hàng có nhiều đơn hủy</h3>

                        <p>
                            Thống kê số lượng, tỷ lệ và giá trị đơn hàng bị hủy
                            của từng khách hàng trong kỳ.
                        </p>

                        <InfoNote>
                            Tỷ lệ hủy được tính bằng số đơn đã hủy chia cho tổng số
                            đơn hàng của khách hàng trong kỳ, nhân với 100%.
                            Giá trị đơn hủy là tổng giá trị các đơn đã hủy.
                            Nhấn Xem chi tiết để xem người hủy và lý do hủy từng đơn.
                        </InfoNote>
                    </div>
                </div>

                {topCancelledCustomers.length === 0 ? (

                    <p className="admin-statistics-empty">
                        Chưa có dữ liệu đơn hàng bị hủy.
                    </p>

                ) : (

                    <div className="admin-statistics-table-wrapper">

                        <table className="admin-statistics-table">

                            <thead>
                                <tr>
                                    <th>STT</th>
                                    <th>Khách hàng</th>
                                    <th>Email</th>
                                    <th>Tổng đơn</th>
                                    <th>Đơn đã hủy</th>
                                    <th>Tỷ lệ hủy</th>
                                    <th>Giá trị đơn hủy</th>
                                    <th>Chi tiết</th>
                                </tr>
                            </thead>

                            <tbody>
                                {topCancelledCustomers.map((customer, index) => (

                                    <tr key={customer.userId ?? index}>

                                        <td>{index + 1}</td>

                                        <td className="admin-table-primary">
                                            {customer.fullName || "—"}
                                        </td>

                                        <td>{customer.email || "—"}</td>

                                        <td>
                                            {formatNumber(customer.totalOrders)}
                                        </td>

                                        <td>
                                            {formatNumber(customer.cancelledOrders)}
                                        </td>

                                        <td>
                                            <span className="admin-cancellation-rate">
                                                {Number(customer.cancellationRate || 0).toFixed(2)}%
                                            </span>
                                        </td>

                                        <td>
                                            {formatCurrency(customer.cancelledAmount)}
                                        </td>

                                        <td>
                                            <button
                                                type="button"
                                                className="admin-cancelled-detail-button"
                                                onClick={() => setSelectedCancelledCustomer(customer)}
                                            >
                                                Xem chi tiết
                                            </button>
                                        </td>

                                    </tr>

                                ))}
                            </tbody>

                        </table>

                    </div>

                )}

            </section>

                </>
            )}

            {/* =====================================
                9. MODAL CHI TIẾT KHI BẤM THẺ
            ====================================== */}

            {activeModal && statistics && (
                <div
                    className="admin-statistics-modal-overlay"
                    onClick={() => setActiveModal(null)}
                >
                    <div
                        className="admin-statistics-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="admin-statistics-modal-title"
                        onClick={(e) => e.stopPropagation()}
                    >

                        {/* Tiêu đề modal */}

                        <div className="admin-statistics-modal-header">
                            <div>
                                <h3 id="admin-statistics-modal-title">
                                    {modalTitles[activeModal]}
                                </h3>

                                <p>
                                    Dữ liệu trong khoảng thời gian đang chọn
                                </p>
                            </div>

                            <button
                                type="button"
                                className="admin-statistics-modal-close"
                                onClick={() => setActiveModal(null)}
                                aria-label="Đóng"
                            >
                                ×
                            </button>
                        </div>

                        {/* Nội dung modal */}

                        <div className="admin-statistics-modal-body">

                            {/* Chi tiết đơn hàng */}

                            {activeModal === "orders" && (
                                orderDetails.length === 0 ? (
                                    <p className="admin-statistics-empty">
                                        Không có đơn hàng trong kỳ.
                                    </p>
                                ) : (
                                    <div className="admin-statistics-table-wrapper">
                                        <table className="admin-statistics-table">
                                            <thead>
                                                <tr>
                                                    <th>Mã đơn</th>
                                                    <th>Khách hàng</th>
                                                    <th>Ngày đặt</th>
                                                    <th>Trạng thái</th>
                                                    <th>Tổng tiền</th>
                                                </tr>
                                            </thead>

                                            <tbody>
                                                {orderDetails.map((order, index) => (
                                                    <tr key={order.orderId ?? index}>
                                                        <td className="admin-table-primary">
                                                            {order.orderCode || `#${order.orderId}`}
                                                        </td>

                                                        <td>{order.customerName || "—"}</td>

                                                        <td>{formatDateTime(order.orderDate)}</td>

                                                        <td>
                                                            {getStatusLabel(order.status)}
                                                        </td>

                                                        <td>
                                                            {formatCurrency(order.totalAmount)}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )
                            )}

                            {/* Chi tiết doanh thu */}

                            {activeModal === "revenue" && (
                                <>
                                    <div className="admin-statistics-modal-total">
                                        <span>Tổng doanh thu</span>

                                        <strong>
                                            {formatCurrency(statistics.totalRevenue)}
                                        </strong>
                                    </div>

                                    {revenueOrders.length === 0 ? (
                                        <p className="admin-statistics-empty">
                                            Không có đơn hàng được tính doanh thu trong kỳ.
                                        </p>
                                    ) : (
                                        <div className="admin-statistics-table-wrapper">
                                            <table className="admin-statistics-table">
                                                <thead>
                                                    <tr>
                                                        <th>Mã đơn</th>
                                                        <th>Khách hàng</th>
                                                        <th>Thanh toán</th>
                                                        <th>Trạng thái</th>
                                                        <th>Thành tiền</th>
                                                    </tr>
                                                </thead>

                                                <tbody>
                                                    {revenueOrders.map((order, index) => (
                                                        <tr key={order.orderId ?? index}>
                                                            <td className="admin-table-primary">
                                                                {order.orderCode || `#${order.orderId}`}
                                                            </td>

                                                            <td>{order.customerName || "—"}</td>

                                                            <td>
                                                                {getStatusLabel(order.paymentStatus)}
                                                            </td>

                                                            <td>
                                                                {getStatusLabel(order.status)}
                                                            </td>

                                                            <td>
                                                                {formatCurrency(order.totalAmount)}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </>
                            )}

                            {/* Chi tiết sản phẩm đã bán */}

                            {activeModal === "products" && (
                                topProducts.length === 0 ? (
                                    <p className="admin-statistics-empty">
                                        Chưa có dữ liệu sản phẩm đã bán.
                                    </p>
                                ) : (
                                    <div className="admin-statistics-table-wrapper">
                                        <table className="admin-statistics-table">
                                            <thead>
                                                <tr>
                                                    <th>STT</th>
                                                    <th>Tên sản phẩm</th>
                                                    <th>Số lượng bán</th>
                                                    <th>Doanh thu</th>
                                                </tr>
                                            </thead>

                                            <tbody>
                                                {topProducts.map((product, index) => (
                                                    <tr key={product.productId ?? index}>
                                                        <td>{index + 1}</td>

                                                        <td className="admin-table-primary">
                                                            {product.productName || "—"}
                                                        </td>

                                                        <td>
                                                            {formatNumber(product.quantitySold)}
                                                        </td>

                                                        <td>
                                                            {formatCurrency(product.revenue)}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )
                            )}

                            {/* Chi tiết khách hàng mua hàng */}

                            {activeModal === "customers" && (
                                topCustomers.length === 0 ? (
                                    <p className="admin-statistics-empty">
                                        Chưa có dữ liệu khách hàng mua hàng.
                                    </p>
                                ) : (
                                    <div className="admin-statistics-table-wrapper">
                                        <table className="admin-statistics-table">
                                            <thead>
                                                <tr>
                                                    <th>STT</th>
                                                    <th>Khách hàng</th>
                                                    <th>Email</th>
                                                    <th>Số đơn</th>
                                                    <th>Tổng chi tiêu</th>
                                                </tr>
                                            </thead>

                                            <tbody>
                                                {topCustomers.map((customer, index) => (
                                                    <tr key={customer.userId ?? index}>
                                                        <td>{index + 1}</td>

                                                        <td className="admin-table-primary">
                                                            {customer.fullName || "—"}
                                                        </td>

                                                        <td>{customer.email || "—"}</td>

                                                        <td>
                                                            {formatNumber(customer.orderCount)}
                                                        </td>

                                                        <td>
                                                            {formatCurrency(customer.totalSpent)}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )
                            )}

                        </div>

                        {/* Chân modal */}

                        <div className="admin-statistics-modal-footer">
                            <button
                                type="button"
                                onClick={() => setActiveModal(null)}
                            >
                                Đóng
                            </button>
                        </div>

                    </div>
                </div>
            )}

            {/* =====================================
                MODAL CHI TIẾT CÁC ĐƠN ĐÃ HỦY
            ====================================== */}

            {selectedCancelledCustomer && (
                <div
                    className="admin-statistics-modal-overlay"
                    onClick={() => setSelectedCancelledCustomer(null)}
                >
                    <div
                        className="admin-statistics-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="cancelled-customer-modal-title"
                        onClick={(e) => e.stopPropagation()}
                    >

                        <div className="admin-statistics-modal-header">
                            <div>
                                <h3 id="cancelled-customer-modal-title">
                                    Chi tiết đơn hàng đã hủy
                                </h3>

                                <p>
                                    {selectedCancelledCustomer.fullName || "Khách hàng"}
                                    {" — "}
                                    {selectedCancelledCustomer.email || "—"}
                                </p>
                            </div>

                            <button
                                type="button"
                                className="admin-statistics-modal-close"
                                onClick={() => setSelectedCancelledCustomer(null)}
                                aria-label="Đóng"
                            >
                                ×
                            </button>
                        </div>

                        <div className="admin-statistics-modal-body">

                            <div className="admin-statistics-modal-total">
                                <span>
                                    Tổng số đơn đã hủy
                                </span>

                                <strong>
                                    {formatNumber(
                                        selectedCancelledCustomer.cancelledOrders
                                    )}
                                </strong>
                            </div>

                            <div className="admin-statistics-table-wrapper">

                                <table className="admin-statistics-table">

                                    <thead>
                                        <tr>
                                            <th>STT</th>
                                            <th>Mã đơn hàng</th>
                                            <th>Ngày hủy</th>
                                            <th>Người hủy</th>
                                            <th>Lý do hủy</th>
                                            <th>Giá trị đơn</th>
                                        </tr>
                                    </thead>

                                    <tbody>
                                        {Array.isArray(
                                            selectedCancelledCustomer.cancelledOrderDetails
                                        ) &&
                                        selectedCancelledCustomer.cancelledOrderDetails.length > 0 ? (

                                            selectedCancelledCustomer.cancelledOrderDetails.map(
                                                (order, index) => (

                                                    <tr key={order.orderId ?? index}>

                                                        <td>{index + 1}</td>

                                                        <td className="admin-table-primary">
                                                            {order.orderCode || `#${order.orderId}`}
                                                        </td>

                                                        <td>
                                                            {formatDateTime(order.cancelledAt)}
                                                        </td>

                                                        <td>
                                                            {order.cancelledBy || "—"}
                                                        </td>

                                                        <td>
                                                            {order.cancellationReason || "Không xác định"}
                                                        </td>

                                                        <td>
                                                            {formatCurrency(order.totalAmount)}
                                                        </td>

                                                    </tr>

                                                )
                                            )

                                        ) : (

                                            <tr>
                                                <td colSpan="6" className="admin-statistics-empty">
                                                    Khách hàng chưa có dữ liệu chi tiết đơn hủy.
                                                </td>
                                            </tr>

                                        )}
                                    </tbody>

                                </table>

                            </div>

                        </div>

                        <div className="admin-statistics-modal-footer">
                            <button
                                type="button"
                                onClick={() => setSelectedCancelledCustomer(null)}
                            >
                                Đóng
                            </button>
                        </div>

                    </div>
                </div>
            )}

        </div>
    );
}

export default AdminStatistics;
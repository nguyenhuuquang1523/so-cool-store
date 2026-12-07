
import { useEffect, useState, useRef } from "react";
import {
    getMyOrders,
    getOrderDetail,
    cancelOrder,
    createReview,
    getProductReviews
} from "../services/api.js";

function formatPrice(price) {
    return Number(price || 0).toLocaleString("vi-VN") + "₫";
}

function formatDate(date) {
    if (!date) return "Chưa có thông tin";
    return new Date(date).toLocaleString("vi-VN");
}

function getOrderCode(order) {
    return (
        order.orderCode ??
        order.OrderCode ??
        `${order.orderId ?? order.OrderId}`
    );
}

function getStatus(status) {
    const statuses = {
        Pending: "Chờ xác nhận",
        Confirmed: "Đã xác nhận",
        Preparing: "Đang xử lý",
        Shipping: "Đang giao hàng",
        Completed: "Hoàn thành",
        Cancelled: "Đã hủy"
    };

    return statuses[status] || status || "Chưa xác định";
}

function getPaymentStatus(status) {
    const paymentStatuses = {
        Pending: "Chưa thanh toán",
        Unpaid: "Chưa thanh toán",
        Paid: "Đã thanh toán",
        Completed: "Đã thanh toán",
        Failed: "Thanh toán thất bại",
        Refunded: "Đã hoàn tiền"
    };

    return paymentStatuses[status] || status || "Chưa có thông tin";
}

function getPaymentMethod(method) {
    const methods = {
        COD: "Thanh toán khi nhận hàng (COD)",
        BankTransfer: "Chuyển khoản ngân hàng"
    };

    return methods[method] || method || "Chưa có thông tin";
}

const statusTabs = [
    { key: "Pending", label: "Chờ xác nhận" },
    { key: "Confirmed", label: "Đã xác nhận" },
    { key: "Preparing", label: "Đang xử lý" },
    { key: "Shipping", label: "Đang giao hàng" },
    { key: "Completed", label: "Hoàn thành" },
    { key: "Cancelled", label: "Đã hủy" }
];

function getProductImageUrl(imageUrl) {
    if (!imageUrl) {
        return "http://localhost:5173/images/scpic/Banner/1.jpg";
    }

    if (
        imageUrl.startsWith("http://") ||
        imageUrl.startsWith("https://")
    ) {
        return imageUrl;
    }

    if (imageUrl.startsWith("/images/")) {
        return `http://localhost:5173${imageUrl}`;
    }

    return `http://localhost:5259${imageUrl.startsWith("/") ? "" : "/"}${imageUrl}`;
}

function getOrderId(order) {
    return order?.orderId ?? order?.OrderId;
}

// Tạo nội dung chuyển khoản thống nhất theo mã đơn hàng
function getTransferContent(order) {
    return `SOCOOL DH${getOrderId(order)}`;
}

// Tạo đường dẫn mã QR Techcombank
function getBankQrUrl(order) {
    const amount = Number(
        order?.totalAmount ?? order?.TotalAmount ?? 0
    );

    const accountNumber = "11116666664";
    const accountName = "NGUYEN HUU QUANG";
    const transferContent = getTransferContent(order);

    return `https://img.vietqr.io/image/TCB-${accountNumber}-compact2.png?amount=${amount}&addInfo=${encodeURIComponent(
        transferContent
    )}&accountName=${encodeURIComponent(accountName)}`;
}

function getProductId(item) {
    return Number(item?.productId ?? item?.ProductId ?? 0);
}

function getVariantId(item) {
    return Number(item?.variantId ?? item?.VariantId ?? 0);
}

function getOrderDetails(order) {
    return order?.details ?? order?.Details ?? [];
}

function getReviewKey(orderId, variantId) {
    return `${orderId}-${variantId}`;
}

function getReviewRating(review) {
    return Number(review?.rating ?? review?.Rating ?? 5);
}

function getReviewComment(review) {
    return review?.comment ?? review?.Comment ?? "";
}

function OrdersPage({
    onBack,
    onReorder,
    activeTab,
    setActiveTab,
    restoreScrollY
}) {
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [selectedOrder, setSelectedOrder] = useState(null);
    const [detailLoading, setDetailLoading] = useState(false);

    const [cancelLoading, setCancelLoading] = useState(false);
    const [cancelError, setCancelError] = useState("");

    const [showCancelModal, setShowCancelModal] = useState(false);
    const [cancellationReason, setCancellationReason] = useState("");
    const [cancellationNote, setCancellationNote] = useState("");

    const cancellationReasons = [
        "Đổi ý, không còn nhu cầu mua",
        "Đặt nhầm sản phẩm hoặc số lượng",
        "Tìm được sản phẩm khác phù hợp hơn",
        "Giá sản phẩm hoặc phí vận chuyển cao",
        "Muốn thay đổi địa chỉ nhận hàng",
        "Thời gian giao hàng quá lâu",
        "Lý do khác"
    ];

    const [reorderLoading, setReorderLoading] = useState(false);

    // Thanh toán
    const [selectedPaymentOrder, setSelectedPaymentOrder] = useState(null);

    // Đánh giá
    const [reviewOrder, setReviewOrder] = useState(null);
    const [reviewProductId, setReviewProductId] = useState("");
    const [reviewRating, setReviewRating] = useState(5);
    const [reviewComment, setReviewComment] = useState("");
    const [reviewLoading, setReviewLoading] = useState(false);
    const [reviewSubmitting, setReviewSubmitting] = useState(false);
    const [reviewError, setReviewError] = useState("");

    // Lưu đánh giá theo từng đơn hàng và sản phẩm
    const [reviewedProducts, setReviewedProducts] = useState({});

    // Ghi nhận đơn hàng đã có ít nhất một sản phẩm được đánh giá
    const [reviewedOrders, setReviewedOrders] = useState({});
    const checkedReviewOrders = useRef(new Set());

    // Tải danh sách đơn hàng
    useEffect(() => {
        let isMounted = true;
        let isLoadingData = false;

        async function loadOrders(showLoading = false) {
            if (isLoadingData) return;

            isLoadingData = true;

            try {
                if (showLoading && isMounted) {
                    setLoading(true);
                    setError("");
                }

                const data = await getMyOrders();
                const updatedOrders = Array.isArray(data) ? data : [];

                if (isMounted) {
                    setOrders(updatedOrders);

                    setSelectedOrder(current => {
                        if (!current) return current;

                        const currentId = getOrderId(current);

                        const latestOrder = updatedOrders.find(
                            order =>
                                Number(getOrderId(order)) ===
                                Number(currentId)
                        );

                        if (!latestOrder) return current;

                        return {
                            ...current,
                            status:
                                latestOrder.status ??
                                latestOrder.Status,
                            Status:
                                latestOrder.status ??
                                latestOrder.Status
                        };
                    });
                }
            } catch (err) {
                console.error("Lỗi tải đơn hàng:", err);

                if (isMounted && showLoading) {
                    setError(err.message || "Không thể tải đơn hàng.");
                }
            } finally {
                isLoadingData = false;

                if (isMounted && showLoading) {
                    setLoading(false);
                }
            }
        }

        loadOrders(true);

        const intervalId = setInterval(() => {
            loadOrders(false);
        }, 5000);

        return () => {
            isMounted = false;
            clearInterval(intervalId);
        };
    }, []);

    // Tự động kiểm tra trạng thái đánh giá khi tải danh sách đơn hàng
    useEffect(() => {
        let isMounted = true;

        async function loadReviewedOrders() {
            const completedOrders = orders.filter(
                order => getOrderStatus(order) === "Completed"
            );

            for (const order of completedOrders) {
                const orderId = getOrderId(order);

                if (!orderId || checkedReviewOrders.current.has(Number(orderId))) {
                    continue;
                }

                // Đánh dấu đã kiểm tra để tránh gọi API lặp lại
                checkedReviewOrders.current.add(Number(orderId));

                try {
                    const detail = await getOrderDetail(orderId);
                    const details = getOrderDetails(detail);

                    const productIds = [
        ...new Set(
            details
                .map(item => getProductId(item))
                .filter(id => id > 0)
        )
    ];

    if (productIds.length === 0) continue;

    const results = await Promise.all(
        productIds.map(productId =>
            getProductReviews(productId)
        )
    );

    let hasReview = false;
    const reviewsMap = {};

    results.forEach((result, index) => {
        const productId = productIds[index];

        const reviews =
            result?.reviews ?? result?.Reviews ?? [];

        reviews.forEach(review => {
            const isMine =
                (review.isMine ?? review.IsMine) === true;

            const reviewOrderId = Number(
                review.orderId ?? review.OrderId
            );

            const reviewProductId = Number(
                review.productId ?? review.ProductId
            );

            const variantId = Number(
                review.variantId ?? review.VariantId ?? 0
            );

            if (
                isMine &&
                reviewOrderId === Number(orderId) &&
                reviewProductId === productId &&
                variantId > 0
            ) {
                hasReview = true;

                reviewsMap[
                    getReviewKey(orderId, variantId)
                ] = review;
            }
        });
    });

                    if (isMounted) {
                        setReviewedOrders(current => ({
                            ...current,
                            [orderId]: hasReview
                        }));

                        setReviewedProducts(current => ({
                            ...current,
                            ...reviewsMap
                        }));
                    }
                } catch (err) {
                    console.error(
                        `Không thể kiểm tra đánh giá đơn hàng ${orderId}:`,
                        err
                    );

                    // Cho phép kiểm tra lại nếu API gặp lỗi
                    checkedReviewOrders.current.delete(Number(orderId));
                }
            }
        }

        if (orders.length > 0) {
            loadReviewedOrders();
        }

        return () => {
            isMounted = false;
        };
    }, [orders]);

    // Khôi phục vị trí cuộn
    useEffect(() => {
        if (loading) return;

        requestAnimationFrame(() => {
            window.scrollTo({
                top: restoreScrollY || 0,
                behavior: "auto"
            });
        });
    }, [loading, restoreScrollY]);

    function getOrderStatus(order) {
        return order.status ?? order.Status ?? "";
    }

    function isUnpaid(order) {
        const paymentStatus =
            order.paymentStatus ?? order.PaymentStatus ?? "";

        return ["Pending", "Unpaid"].includes(paymentStatus);
    }

    const filteredOrders = orders.filter(
        order => getOrderStatus(order) === activeTab
    );

    function countOrders(status) {
        return orders.filter(
            order => getOrderStatus(order) === status
        ).length;
    }

    // Xem chi tiết đơn hàng
    async function handleViewDetail(orderId) {
        try {
            setDetailLoading(true);
            setError("");

            const data = await getOrderDetail(orderId);
            setSelectedOrder(data);
        } catch (err) {
            console.error("Lỗi lấy chi tiết đơn hàng:", err);
            setError(err.message || "Không thể tải chi tiết đơn hàng.");
        } finally {
            setDetailLoading(false);
        }
    }

    // Mở hộp thoại chọn lý do hủy
    function handleOpenCancelModal() {
        if (!selectedOrder || cancelLoading) return;

        const status = getOrderStatus(selectedOrder);

        if (!["Pending", "Confirmed"].includes(status)) {
            setCancelError("Đơn hàng hiện tại không thể hủy.");
            return;
        }

        setCancellationReason("");
        setCancellationNote("");
        setCancelError("");
        setShowCancelModal(true);
    }

    // Xác nhận hủy đơn hàng
    async function handleCancelOrder() {
        if (!selectedOrder || cancelLoading) return;

        if (!cancellationReason) {
            setCancelError("Vui lòng chọn lý do hủy đơn hàng.");
            return;
        }

        if (
            cancellationReason === "Lý do khác" &&
            !cancellationNote.trim()
        ) {
            setCancelError("Vui lòng nhập lý do cụ thể.");
            return;
        }

        if (cancellationNote.trim().length > 500) {
            setCancelError("Ghi chú không được vượt quá 500 ký tự.");
            return;
        }

        const orderId = getOrderId(selectedOrder);

        try {
            setCancelLoading(true);
            setCancelError("");

            await cancelOrder(orderId, {
                cancellationReason: cancellationReason,
                cancellationNote: cancellationNote.trim()
            });

            const updatedOrders = await getMyOrders();

            setOrders(Array.isArray(updatedOrders) ? updatedOrders : []);

            // Đóng các hộp thoại
            setShowCancelModal(false);
            setSelectedOrder(null);

            setCancellationReason("");
            setCancellationNote("");

            alert("Hủy đơn hàng thành công!");
        } catch (err) {
            setCancelError(
                err.message || "Không thể hủy đơn hàng. Vui lòng thử lại."
            );
        } finally {
            setCancelLoading(false);
        }
    }

    // Mua lại đơn hàng
    async function handleReorder(orderId) {
        if (reorderLoading) return;

        try {
            setReorderLoading(true);
            setError("");

            const data = await getOrderDetail(orderId);
            const details = getOrderDetails(data);

            if (!details || details.length === 0) {
                throw new Error("Đơn hàng không có sản phẩm để mua lại.");
            }

            if (typeof onReorder !== "function") {
                throw new Error("Chức năng mua lại chưa được cấu hình.");
            }

            await onReorder(data);
        } catch (err) {
            setError(err.message || "Không thể mua lại đơn hàng.");
        } finally {
            setReorderLoading(false);
        }
    }

    // Mở modal đánh giá
    async function handleOpenReview(order) {
        if (reviewLoading) return;

        const orderId = getOrderId(order);
        const status = getOrderStatus(order);

        if (status !== "Completed") {
            alert("Chỉ có thể đánh giá đơn hàng đã hoàn thành.");
            return;
        }

        try {
            setReviewLoading(true);
            setReviewError("");

            const data = await getOrderDetail(orderId);
            const details = getOrderDetails(data);

            if (details.length === 0) {
                throw new Error("Đơn hàng không có sản phẩm để đánh giá.");
            }

// Lấy danh sách biến thể trong đơn hàng
const variantItems = [
    ...new Map(
        details
            .filter(item =>
                getProductId(item) > 0 &&
                getVariantId(item) > 0
            )
            .map(item => [
                getVariantId(item),
                item
            ])
    ).values()
];

if (variantItems.length === 0) {
    throw new Error(
        "Không tìm thấy thông tin biến thể trong đơn hàng."
    );
}

// Lấy danh sách sản phẩm cần truy vấn đánh giá
const productIds = [
    ...new Set(
        variantItems.map(item => getProductId(item))
    )
];

const reviewResults = await Promise.all(
    productIds.map(productId =>
        getProductReviews(productId)
    )
);

const reviewsMap = {};

reviewResults.forEach(result => {
    const reviews =
        result?.reviews ?? result?.Reviews ?? [];

    reviews.forEach(review => {
        const isMine =
            (review.isMine ?? review.IsMine) === true;

        const reviewOrderId = Number(
            review.orderId ?? review.OrderId
        );

        const variantId = Number(
            review.variantId ?? review.VariantId ?? 0
        );

        if (
            isMine &&
            reviewOrderId === Number(orderId) &&
            variantId > 0
        ) {
            reviewsMap[
                getReviewKey(orderId, variantId)
            ] = review;
        }
    });
});

setReviewedProducts(current => ({
    ...current,
    ...reviewsMap
}));

setReviewedOrders(current => ({
    ...current,
    [orderId]: Object.keys(reviewsMap).length > 0
}));

// Chọn biến thể chưa đánh giá trước
const firstUnreviewedVariant = variantItems.find(
    item =>
        !reviewsMap[
            getReviewKey(orderId, getVariantId(item))
        ]
);

const selectedItem =
    firstUnreviewedVariant ?? variantItems[0];

const selectedVariantId = getVariantId(selectedItem);

const existingReview =
    reviewsMap[
        getReviewKey(orderId, selectedVariantId)
    ];

setReviewOrder(data);
setReviewProductId(String(selectedVariantId));

setReviewRating(
    existingReview ? getReviewRating(existingReview) : 5
);

setReviewComment(
    existingReview ? getReviewComment(existingReview) : ""
);

setReviewError("");
        } catch (err) {
            console.error("Lỗi mở đánh giá:", err);
            alert(err.message || "Không thể mở form đánh giá.");
        } finally {
            setReviewLoading(false);
        }
    }

    function handleSelectReviewProduct(variantId) {
    setReviewProductId(String(variantId));

    if (!reviewOrder) return;

    const orderId = getOrderId(reviewOrder);

    const review =
        reviewedProducts[
            getReviewKey(orderId, variantId)
        ];

    if (review) {
        setReviewRating(getReviewRating(review));
        setReviewComment(getReviewComment(review));
    } else {
        setReviewRating(5);
        setReviewComment("");
    }

    setReviewError("");
}

    // Đóng modal đánh giá
    function handleCloseReview() {
        if (reviewSubmitting) return;

        setReviewOrder(null);
        setReviewProductId("");
        setReviewRating(5);
        setReviewComment("");
        setReviewError("");
    }

    // Gửi đánh giá
    async function handleSubmitReview(event) {
        event.preventDefault();

        if (!reviewOrder || reviewSubmitting) return;

        if (!reviewProductId) {
            setReviewError("Vui lòng chọn sản phẩm cần đánh giá.");
            return;
        }

        const orderId = getOrderId(reviewOrder);
const variantId = Number(reviewProductId);

const selectedItem = getOrderDetails(reviewOrder).find(
    item => getVariantId(item) === variantId
);

if (!selectedItem) {
    setReviewError("Không tìm thấy biến thể cần đánh giá.");
    return;
}

const productId = getProductId(selectedItem);

const reviewKey = getReviewKey(orderId, variantId);

        if (reviewedProducts[reviewKey]) {
    setReviewError("Bạn đã đánh giá biến thể này rồi.");
    return;
}

        try {
            setReviewSubmitting(true);
            setReviewError("");

            const response = await createReview({
    productId,
    variantId,
    orderId: Number(orderId),
    rating: Number(reviewRating),
    comment: reviewComment.trim()
});

            // Ưu tiên dùng dữ liệu trả về từ API tạo đánh giá
            let newReview =
                response?.review ??
                response?.Review ??
                response;

            if (
                !newReview ||
                typeof newReview !== "object" ||
                !(newReview.reviewId ?? newReview.ReviewId)
            ) {
                newReview = {
                    productId,
                    variantId,
                    orderId: Number(orderId),
                    rating: Number(reviewRating),
                    comment: reviewComment.trim(),
                    isMine: true
                };
            } else {
                newReview = {
                    ...newReview,
                    productId,
                    variantId,
                    orderId: Number(orderId),
                    rating: Number(newReview.rating ?? newReview.Rating ?? reviewRating),
                    comment: newReview.comment ?? newReview.Comment ?? reviewComment.trim(),
                    isMine: true
                };
            }

            setReviewedProducts(current => ({
                ...current,
                [reviewKey]: newReview
            }));

            setReviewedOrders(current => ({
                ...current,
                [orderId]: true
            }));

            alert("Gửi đánh giá thành công!");

            // Chuyển sang sản phẩm chưa đánh giá tiếp theo
            const details = getOrderDetails(reviewOrder);

const uniqueVariants = [
    ...new Map(
        details
            .filter(item =>
                getVariantId(item) > 0 &&
                getProductId(item) > 0
            )
            .map(item => [
                getVariantId(item),
                item
            ])
    ).values()
];

const updatedReviews = {
    ...reviewedProducts,
    [reviewKey]: newReview
};

const nextVariant = uniqueVariants.find(item => {
    const id = getVariantId(item);

    return (
        id !== variantId &&
        !updatedReviews[getReviewKey(orderId, id)]
    );
});

if (nextVariant) {
    handleSelectReviewProduct(
        String(getVariantId(nextVariant))
    );
} else {
    setReviewProductId(String(variantId));
    setReviewRating(Number(reviewRating));
    setReviewComment(reviewComment.trim());
}
        } catch (err) {
            setReviewError(
                err.message || "Không thể gửi đánh giá. Vui lòng thử lại."
            );
        } finally {
            setReviewSubmitting(false);
        }
    }

    const currentReviewKey = reviewOrder
    ? getReviewKey(
        getOrderId(reviewOrder),
        Number(reviewProductId)
    )
    : "";

    const currentReview = currentReviewKey
        ? reviewedProducts[currentReviewKey]
        : null;

    const currentProductReviewed = !!currentReview;

    return (
        <main className="page-container orders-page">
            <button className="back-button" onClick={onBack}>
                ← Quay lại
            </button>

            <div className="page-heading">
                <h1>Đơn hàng của tôi</h1>
                <p>Theo dõi và quản lý các đơn hàng bạn đã đặt.</p>
            </div>

            {error && <div className="profile-error">{error}</div>}

            {loading ? (
                <div className="message">Đang tải đơn hàng...</div>
            ) : (
                <>
                    {/* THANH LỌC TRẠNG THÁI */}
                    <div className="orders-tabs">
                        {statusTabs.map(tab => (
                            <button
                                key={tab.key}
                                className={`orders-tab ${
                                    activeTab === tab.key ? "active" : ""
                                }`}
                                onClick={() => setActiveTab(tab.key)}
                            >
                                {tab.label}
                                <span className="orders-tab-count">
                                    {countOrders(tab.key)}
                                </span>
                            </button>
                        ))}
                    </div>

                    {/* DANH SÁCH ĐƠN HÀNG */}
                    {orders.length === 0 ? (
                        <div className="orders-empty">
                            <div className="orders-empty-icon">📦</div>
                            <h2>Bạn chưa có đơn hàng nào</h2>
                            <p>
                                Những đơn hàng bạn đặt sẽ được hiển thị tại đây.
                            </p>
                        </div>
                    ) : filteredOrders.length === 0 ? (
                        <div className="orders-empty">
                            <div className="orders-empty-icon">📦</div>
                            <h2>Không có đơn hàng nào</h2>
                            <p>
                                Bạn chưa có đơn hàng ở trạng thái "
                                {statusTabs.find(tab => tab.key === activeTab)?.label}
                                ".
                            </p>
                        </div>
                    ) : (
                        <div className="orders-list">
                            {filteredOrders.map(order => {
                                const orderId = getOrderId(order);
                                const orderDate =
                                    order.orderDate ?? order.OrderDate;
                                const totalAmount =
                                    order.totalAmount ?? order.TotalAmount;
                                const status = getOrderStatus(order);
                                const productCount =
                                    order.productCount ?? order.ProductCount;
                                const paymentStatus =
                                    order.paymentStatus ?? order.PaymentStatus;
                                const paymentMethod =
                                    order.paymentMethod ?? order.PaymentMethod;

                                return (
                                    <article
                                        className="order-card"
                                        key={orderId}
                                    >
                                        <div className="order-card-header">
                                            <div>
                                                <span className="order-label">
                                                    Mã đơn hàng
                                                </span>
                                                <h3>{getOrderCode(order)}</h3>
                                            </div>

                                            <span
                                                className={`order-status status-${status.toLowerCase()}`}
                                            >
                                                {getStatus(status)}
                                            </span>
                                        </div>

                                        <div className="order-card-info">
                                            <p>
                                                <strong>Ngày đặt:</strong>{" "}
                                                {formatDate(orderDate)}
                                            </p>

                                            <p>
                                                <strong>Số mặt hàng:</strong>{" "}
                                                {productCount ?? 0}
                                            </p>

                                            <p>
                                                <strong>Tổng tiền:</strong>{" "}
                                                <span className="order-total">
                                                    {formatPrice(totalAmount)}
                                                </span>
                                            </p>

                                            <p>
                                                <strong>Phương thức thanh toán:</strong>{" "}
                                                {getPaymentMethod(paymentMethod)}
                                            </p>

                                            {paymentMethod === "BankTransfer" && (
                                                <p>
                                                    <strong>Trạng thái thanh toán:</strong>{" "}
                                                    <span className="payment-status-text">
                                                        {getPaymentStatus(paymentStatus)}
                                                    </span>
                                                </p>
                                            )}
                                        </div>

                                        <div className="order-card-actions">
                                            <button
                                                className="order-detail-button"
                                                onClick={() => handleViewDetail(orderId)}
                                                disabled={detailLoading}
                                            >
                                                {detailLoading
                                                    ? "Đang tải..."
                                                    : status === "Cancelled"
                                                        ? "Xem chi tiết đơn hủy"
                                                        : "Xem chi tiết"}
                                            </button>

                                            {status === "Completed" && (
                                                <button
                                                    type="button"
                                                    className="order-review-button"
                                                    onClick={() => handleOpenReview(order)}
                                                    disabled={reviewLoading}
                                                >
                                                    {reviewLoading
                                                        ? "Đang tải..."
                                                        : reviewedOrders[orderId]
                                                            ? "Xem đánh giá"
                                                            : "Đánh giá"}
                                                </button>
                                            )}

                                            {status === "Cancelled" && (
                                                <button
                                                    className="order-pay-button"
                                                    onClick={() => handleReorder(orderId)}
                                                    disabled={reorderLoading}
                                                >
                                                    {reorderLoading
                                                        ? "Đang thêm..."
                                                        : "Mua lại"}
                                                </button>
                                            )}

                                            {status !== "Cancelled" &&
                                                paymentMethod === "BankTransfer" &&
                                                isUnpaid(order) && (
                                                    <button
                                                        className="order-pay-button"
                                                        onClick={() =>
                                                            setSelectedPaymentOrder(order)
                                                        }
                                                    >
                                                        Thanh toán
                                                    </button>
                                                )}
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    )}
                </>
            )}

            {/* MODAL CHI TIẾT ĐƠN HÀNG */}
            {selectedOrder && (
                <div className="order-detail-overlay">
                    <div className="order-detail-modal">
                        <button
                            className="order-detail-close"
                            onClick={() => setSelectedOrder(null)}
                        >
                            ×
                        </button>

                        <h2>
                            Chi tiết đơn hàng {getOrderCode(selectedOrder)}
                        </h2>

                        <p>
                            <strong>Mã đơn hàng:</strong>{" "}
                            {getOrderCode(selectedOrder)}
                        </p>

                        <div className="order-customer-info">
                            <p>
                                <strong>Người nhận:</strong>{" "}
                                {selectedOrder.customerName ??
                                    selectedOrder.CustomerName}
                            </p>

                            <p>
                                <strong>Số điện thoại:</strong>{" "}
                                {selectedOrder.phone ?? selectedOrder.Phone}
                            </p>

                            <p>
                                <strong>Địa chỉ:</strong>{" "}
                                {selectedOrder.shippingAddress ??
                                    selectedOrder.ShippingAddress}
                            </p>

                            <p>
                                <strong>Ngày đặt:</strong>{" "}
                                {formatDate(
                                    selectedOrder.orderDate ??
                                    selectedOrder.OrderDate
                                )}
                            </p>

                            <p>
                                <strong>Trạng thái đơn hàng:</strong>{" "}
                                {getStatus(getOrderStatus(selectedOrder))}
                            </p>

                            {getOrderStatus(selectedOrder) === "Cancelled" && (
                                <div className="order-cancellation-info">
                                    <h3>Thông tin hủy đơn hàng</h3>

                                    <p>
                                        <strong>Lý do hủy:</strong>{" "}
                                        {selectedOrder.cancellationReason ??
                                            selectedOrder.CancellationReason ??
                                            "Chưa có thông tin"}
                                    </p>

                                    {(selectedOrder.cancellationNote ??
                                        selectedOrder.CancellationNote) && (
                                        <p>
                                            <strong>Ghi chú:</strong>{" "}
                                            {selectedOrder.cancellationNote ??
                                                selectedOrder.CancellationNote}
                                        </p>
                                    )}

                                    <p>
                                        <strong>Thời gian hủy:</strong>{" "}
                                        {formatDate(
                                            selectedOrder.cancelledAt ??
                                            selectedOrder.CancelledAt
                                        )}
                                    </p>
                                </div>
                            )}

                            <p>
                                <strong>Phương thức thanh toán:</strong>{" "}
                                {getPaymentMethod(
                                    selectedOrder.paymentMethod ??
                                    selectedOrder.PaymentMethod
                                )}
                            </p>

                            {(selectedOrder.paymentMethod ??
                                selectedOrder.PaymentMethod) === "BankTransfer" && (
                                <p>
                                    <strong>Trạng thái thanh toán:</strong>{" "}
                                    <span className="payment-status-text">
                                        {getPaymentStatus(
                                            selectedOrder.paymentStatus ??
                                            selectedOrder.PaymentStatus
                                        )}
                                    </span>
                                </p>
                            )}
                        </div>

                        <h3>Sản phẩm đã đặt</h3>

                        <div className="order-detail-products">
                            {getOrderDetails(selectedOrder).map((item, index) => (
                                <div
                                    className="order-detail-product"
                                    key={
                                        item.orderDetailId ??
                                        item.OrderDetailId ??
                                        index
                                    }
                                >
                                    <img
                                        src={getProductImageUrl(
                                            item.imageUrl ?? item.ImageUrl
                                        )}
                                        alt={
                                            item.productName ??
                                            item.ProductName ??
                                            "Sản phẩm"
                                        }
                                        onError={event => {
                                            event.currentTarget.onerror = null;
                                            event.currentTarget.src =
                                                "http://localhost:5173/images/scpic/Banner/1.jpg";
                                        }}
                                    />

                                    <div>
                                        <h4>
                                            {item.productName ??
                                                item.ProductName}
                                        </h4>
                                        <p>
                                            Màu: {item.color ?? item.Color ?? "—"}
                                        </p>
                                        <p>
                                            Size: {item.size ?? item.Size ?? "—"}
                                        </p>
                                        <p>
                                            Số lượng: {item.quantity ?? item.Quantity}
                                        </p>
                                        <p>
                                            Đơn giá:{" "}
                                            {formatPrice(
                                                item.unitPrice ?? item.UnitPrice
                                            )}
                                        </p>
                                    </div>

                                    <strong>
                                        {formatPrice(
                                            item.subtotal ?? item.Subtotal
                                        )}
                                    </strong>
                                </div>
                            ))}
                        </div>

                        <div className="order-detail-total">
                            Tổng tiền:{" "}
                            {formatPrice(
                                selectedOrder.totalAmount ??
                                selectedOrder.TotalAmount
                            )}
                        </div>

                        {cancelError && (
                            <div className="profile-error">
                                {cancelError}
                            </div>
                        )}

                        {["Pending", "Confirmed"].includes(
                            getOrderStatus(selectedOrder)
                        ) && (
                            <div className="order-cancel-actions">
                                <button
                                    type="button"
                                    className="order-cancel-button"
                                    onClick={handleOpenCancelModal}
                                    disabled={cancelLoading}
                                >
                                    {cancelLoading
                                        ? "Đang hủy..."
                                        : "Hủy đơn hàng"}
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* MODAL CHỌN LÝ DO HỦY ĐƠN */}
            {showCancelModal && (
                <div
                    className="order-detail-overlay order-cancel-overlay"
                    onClick={() => {
                        if (!cancelLoading) {
                            setShowCancelModal(false);
                            setCancelError("");
                        }
                    }}
                >
                    <div
                        className="order-review-modal"
                        onClick={event => event.stopPropagation()}
                    >
                        <button
                            type="button"
                            className="order-detail-close"
                            onClick={() => {
                                setShowCancelModal(false);
                                setCancelError("");
                            }}
                            disabled={cancelLoading}
                        >
                            ×
                        </button>

                        <h2>Hủy đơn hàng</h2>

                        <p>
                            Đơn hàng: <strong>{getOrderCode(selectedOrder)}</strong>
                        </p>

                        <div className="order-review-field">
                            <label htmlFor="cancellation-reason">
                                Vì sao bạn muốn hủy đơn hàng?
                            </label>

                            <select
                                id="cancellation-reason"
                                value={cancellationReason}
                                onChange={event => {
                                    setCancellationReason(event.target.value);
                                    setCancelError("");
                                }}
                                disabled={cancelLoading}
                                required
                            >
                                <option value="">-- Chọn lý do hủy --</option>

                                {cancellationReasons.map(reason => (
                                    <option key={reason} value={reason}>
                                        {reason}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {cancellationReason === "Lý do khác" && (
                            <div className="order-review-field">
                                <label htmlFor="cancellation-note">
                                    Nội dung lý do hủy
                                </label>

                                <textarea
                                    id="cancellation-note"
                                    value={cancellationNote}
                                    onChange={event => {
                                        setCancellationNote(event.target.value);
                                        setCancelError("");
                                    }}
                                    placeholder="Vui lòng cho biết lý do cụ thể..."
                                    rows={4}
                                    maxLength={500}
                                    disabled={cancelLoading}
                                    required
                                />

                                <small>
                                    {cancellationNote.length}/500 ký tự
                                </small>
                            </div>
                        )}

                        {cancelError && (
                            <div className="profile-error">
                                {cancelError}
                            </div>
                        )}

                        <div className="order-review-actions">
                            <button
                                type="button"
                                className="order-review-cancel"
                                onClick={() => {
                                    setShowCancelModal(false);
                                    setCancelError("");
                                }}
                                disabled={cancelLoading}
                            >
                                Quay lại
                            </button>

                            <button
                                type="button"
                                className="order-cancel-button"
                                onClick={handleCancelOrder}
                                disabled={cancelLoading}
                            >
                                {cancelLoading
                                    ? "Đang hủy..."
                                    : "Xác nhận hủy đơn"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL ĐÁNH GIÁ SẢN PHẨM */}
            {reviewOrder && (
                <div
                    className="order-detail-overlay order-review-overlay"
                    onClick={handleCloseReview}
                >
                    <div
                        className="order-review-modal"
                        onClick={event => event.stopPropagation()}
                    >
                        <button
                            type="button"
                            className="order-detail-close"
                            onClick={handleCloseReview}
                            disabled={reviewSubmitting}
                        >
                            ×
                        </button>

                        <h2>Đánh giá sản phẩm</h2>

                        <p className="order-review-code">
                            Mã đơn hàng:{" "}
                            <strong>{getOrderCode(reviewOrder)}</strong>
                        </p>

<div className="order-review-field">
    <label htmlFor="review-product">
        Biến thể cần đánh giá
    </label>

    <select
        id="review-product"
        value={reviewProductId}
        onChange={event =>
            handleSelectReviewProduct(event.target.value)
        }
        required
    >
        {[
            ...new Map(
                getOrderDetails(reviewOrder)
                    .filter(item =>
                        getProductId(item) > 0 &&
                        getVariantId(item) > 0
                    )
                    .map(item => [
                        getVariantId(item),
                        item
                    ])
            ).values()
        ].map(item => {
            const variantId = getVariantId(item);
            const orderId = getOrderId(reviewOrder);

            const isReviewed = !!reviewedProducts[
                getReviewKey(orderId, variantId)
            ];

            const productName =
                item.productName ??
                item.ProductName ??
                "Sản phẩm";

            const color =
                item.color ?? item.Color ?? "Chưa rõ màu";

            const size =
                item.size ?? item.Size ?? "Chưa rõ size";

            return (
                <option
                    key={variantId}
                    value={variantId}
                >
                    {productName} - {color} - Size {size}
                    {isReviewed
                        ? " — Đã đánh giá"
                        : " — Chưa đánh giá"}
                </option>
            );
        })}
    </select>
</div>

                        {currentProductReviewed && (
                            <div className="order-review-existing">
                                <p>
                                    <strong>
                                        ✓ Bạn đã đánh giá biến thể này
                                    </strong>
                                </p>
                                <p>
                                    Đây là nội dung đánh giá bạn đã gửi.
                                </p>
                            </div>
                        )}

                        <form onSubmit={handleSubmitReview}>
                            <div className="order-review-field">
                                <label>Đánh giá của bạn</label>

                                <div className="order-review-stars">
                                    {[1, 2, 3, 4, 5].map(star => (
                                        <button
                                            key={star}
                                            type="button"
                                            className={
                                                star <= reviewRating
                                                    ? "active"
                                                    : ""
                                            }
                                            onClick={() =>
                                                setReviewRating(star)
                                            }
                                            disabled={
                                                reviewSubmitting ||
                                                currentProductReviewed
                                            }
                                            aria-label={`${star} sao`}
                                        >
                                            ★
                                        </button>
                                    ))}
                                </div>

                                <p className="order-review-rating-text">
                                    {reviewRating}/5 sao
                                </p>
                            </div>

                            <div className="order-review-field">
                                <label htmlFor="review-comment">
                                    Nội dung đánh giá
                                </label>

                                <textarea
                                    id="review-comment"
                                    value={reviewComment}
                                    onChange={event =>
                                        setReviewComment(event.target.value)
                                    }
                                    placeholder="Chia sẻ cảm nhận của bạn về sản phẩm (Không bắt buộc)..."
                                    rows={5}
                                    maxLength={1000}
                                    disabled={
                                        reviewSubmitting ||
                                        currentProductReviewed
                                    }
                                />
                            </div>

                            {reviewError && (
                                <div className="profile-error">
                                    {reviewError}
                                </div>
                            )}

                            <div className="order-review-actions">
                                <button
                                    type="button"
                                    className="order-review-cancel"
                                    onClick={handleCloseReview}
                                    disabled={reviewSubmitting}
                                >
                                    Đóng
                                </button>

                                <button
                                    type="submit"
                                    className="order-review-submit"
                                    disabled={
                                        reviewSubmitting ||
                                        currentProductReviewed
                                    }
                                >
                                    {reviewSubmitting
                                        ? "Đang gửi..."
                                        : currentProductReviewed
                                            ? "Đã đánh giá"
                                            : "Gửi đánh giá"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            
{/* MODAL THANH TOÁN CHUYỂN KHOẢN */}
{selectedPaymentOrder && (
    <div className="order-detail-overlay">
        <div className="order-payment-modal">
            <div className="order-payment-heading">
                <h2>Thông tin thanh toán</h2>
                <p>
                    Mã đơn hàng: {getOrderCode(selectedPaymentOrder)}
                </p>
            </div>

            {/* MÃ QR THANH TOÁN */}
            <div className="order-payment-qr">
                <h3>Quét mã QR để thanh toán</h3>

                <img
                    src={getBankQrUrl(selectedPaymentOrder)}
                    alt="Mã QR thanh toán So-Cool qua Techcombank"
                />

                <p>
                    Mở ứng dụng ngân hàng, quét mã QR và kiểm tra
                    thông tin trước khi chuyển tiền.
                </p>
            </div>

            {/* THÔNG TIN NGÂN HÀNG */}
            <div className="order-payment-bank">
                <h3>Thông tin tài khoản nhận tiền</h3>

                <p>
                    Ngân hàng:
                    <strong>Techcombank</strong>
                </p>

                <p>
                    Số tài khoản:
                    <strong>1111 6666 664</strong>
                </p>

                <p>
                    Chủ tài khoản:
                    <strong>NGUYEN HUU QUANG</strong>
                </p>
            </div>

            {/* SỐ TIỀN */}
            <div className="order-payment-amount">
                <span>Số tiền cần thanh toán</span>
                <strong>
                    {formatPrice(
                        selectedPaymentOrder.totalAmount ??
                        selectedPaymentOrder.TotalAmount
                    )}
                </strong>
            </div>

            {/* NỘI DUNG CHUYỂN KHOẢN */}
            <h3>Nội dung chuyển khoản</h3>

            <div className="order-payment-content">
                <strong>
                    {getTransferContent(selectedPaymentOrder)}
                </strong>

                <button
                    type="button"
                    onClick={async () => {
                        const content =
                            getTransferContent(selectedPaymentOrder);

                        try {
                            await navigator.clipboard.writeText(content);
                            alert("Đã sao chép nội dung chuyển khoản!");
                        } catch {
                            alert(
                                "Không thể sao chép tự động. Nội dung: " +
                                content
                            );
                        }
                    }}
                >
                    Sao chép
                </button>
            </div>

            <p className="order-payment-note">
                Vui lòng chuyển đúng số tiền và ghi chính xác nội dung
                chuyển khoản. Sau khi nhận được tiền, cửa hàng sẽ kiểm
                tra và xác nhận thanh toán.
            </p>

            <button
                className="order-pay-close-button"
                onClick={() => setSelectedPaymentOrder(null)}
            >
                Đóng
            </button>
        </div>
    </div>
)}

        </main>
    );
}

export default OrdersPage;

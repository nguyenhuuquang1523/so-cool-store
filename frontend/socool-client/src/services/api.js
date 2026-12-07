
const API_BASE_URL = "http://localhost:5259/api";

// =====================================================
// 1. HÀM TIỆN ÍCH DÙNG CHUNG
// =====================================================

// Lấy token đăng nhập
export function getToken() {
    return sessionStorage.getItem("socool_token");
}

// Lấy thông tin người dùng hiện tại
export function getCurrentUser() {
    const user = sessionStorage.getItem("socool_user");

    if (!user) return null;

    try {
        return JSON.parse(user);
    } catch {
        return null;
    }
}

// Kiểm tra tài khoản Admin
export function isAdmin() {
    const user = getCurrentUser();
    return user?.role?.toLowerCase() === "admin";
}

// Đăng xuất phía Frontend
export function logout() {
    sessionStorage.removeItem("socool_token");
    sessionStorage.removeItem("socool_user");
}

// Đọc dữ liệu phản hồi từ Backend
async function readResponse(response) {
    const responseText = await response.text();

    if (!responseText.trim()) {
        return null;
    }

    try {
        return JSON.parse(responseText);
    } catch {
        return responseText;
    }
}


function getErrorMessage(data, fallback) {
    if (typeof data === "string" && data.trim()) {
        return data;
    }

    // Ưu tiên thông báo do Backend chủ động trả về
    if (data?.message) {
        return data.message;
    }

    // Đọc lỗi validation trong ModelState của ASP.NET Core
    if (data?.errors) {
        const validationErrors = Object.values(data.errors)
            .flat()
            .filter(Boolean);

        if (validationErrors.length > 0) {
            return validationErrors.join("\n");
        }
    }

    return (
        data?.detail ||
        data?.title ||
        fallback
    );
}


// =====================================================
// 2. HÀM GỌI API DÙNG CHUNG
// =====================================================

async function apiRequest(method, url, body = null, options = {}) {
    const token = getToken();

    const headers = {
        ...(options.headers || {}),
    };

    if (token && options.auth !== false) {
        headers.Authorization = `Bearer ${token}`;
    }

    const requestOptions = {
        method,
        headers,
    };

    if (body !== null) {
        headers["Content-Type"] = "application/json";
        requestOptions.body = JSON.stringify(body);
    }

    const response = await fetch(
        `${API_BASE_URL}${url}`,
        requestOptions
    );

    const data = await readResponse(response);

    if (!response.ok) {
        throw new Error(
            getErrorMessage(
                data,
                `Lỗi máy chủ (HTTP ${response.status}).`
            )
        );
    }

    return data;
}

// =====================================================
// 3. API ĐĂNG NHẬP VÀ ĐĂNG KÝ
// =====================================================

// Đăng nhập
export async function login(email, password) {
    const data = await apiRequest(
        "POST",
        "/auth/login",
        { email, password },
        { auth: false }
    );

    // Lưu phiên đăng nhập riêng cho tab hiện tại
    sessionStorage.setItem("socool_token", data.token);

    sessionStorage.setItem(
        "socool_user",
        JSON.stringify({
            userId: data.userId,
            fullName: data.fullName,
            email: data.email,
            role: data.role,
        })
    );

    return data;
}

// Đăng ký
export async function register(userData) {
    return apiRequest(
        "POST",
        "/auth/register",
        userData,
        { auth: false }
    );
}

// =====================================================
// 4. API QUÊN MẬT KHẨU VÀ XÁC THỰC OTP
// =====================================================

// Gửi OTP quên mật khẩu
export function forgotPassword(email) {
    return apiRequest(
        "POST",
        "/auth/forgot-password",
        { email },
        { auth: false }
    );
}

// Xác thực OTP
export function verifyOtp(data) {
    return apiRequest(
        "POST",
        "/auth/verify-otp",
        data,
        { auth: false }
    );
}

// Đặt lại mật khẩu
export function resetPassword(data) {
    return apiRequest(
        "POST",
        "/auth/reset-password",
        data,
        { auth: false }
    );
}

// =====================================================
// 5. API GIỎ HÀNG
// =====================================================

async function cartRequest(url, options = {}) {
    const token = getToken();

    if (!token) {
        throw new Error(
            "Bạn cần đăng nhập để sử dụng giỏ hàng."
        );
    }

    const headers = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        ...(options.headers || {}),
    };

    const response = await fetch(
        `${API_BASE_URL}${url}`,
        {
            ...options,
            headers,
        }
    );

    const data = await readResponse(response);

    if (!response.ok) {
        console.error("Lỗi API giỏ hàng:", {
            status: response.status,
            response: data,
        });

        throw new Error(
            getErrorMessage(
                data,
                `Lỗi máy chủ (HTTP ${response.status}).`
            )
        );
    }

    return data;
}

// Lấy giỏ hàng
export function getCart() {
    return cartRequest("/cart");
}

// Thêm sản phẩm vào giỏ hàng
export function addToCart(variantId, quantity = 1) {
    return cartRequest("/cart/add", {
        method: "POST",
        body: JSON.stringify({
            variantId,
            quantity,
        }),
    });
}

// Cập nhật số lượng sản phẩm
export function updateCartItem(variantId, quantity) {
    return cartRequest(`/cart/update/${variantId}`, {
        method: "PUT",
        body: JSON.stringify({
            quantity,
        }),
    });
}

// Đổi màu hoặc size trong giỏ hàng
export function changeCartItemVariant(
    variantId,
    newVariantId
) {
    return cartRequest(
        `/cart/change-variant/${variantId}`,
        {
            method: "PUT",
            body: JSON.stringify({
                newVariantId,
            }),
        }
    );
}

// Xóa sản phẩm khỏi giỏ hàng
export function removeCartItem(variantId) {
    return cartRequest(`/cart/remove/${variantId}`, {
        method: "DELETE",
    });
}

// =====================================================
// 6. API BIẾN THỂ SẢN PHẨM DÀNH CHO KHÁCH HÀNG
// =====================================================

export async function getProductVariants(productId) {
    const response = await fetch(
        `${API_BASE_URL}/products/${productId}/variants`
    );

    const data = await readResponse(response);

    if (!response.ok) {
        throw new Error(
            getErrorMessage(
                data,
                "Không thể tải biến thể sản phẩm."
            )
        );
    }

    return data;
}

// =====================================================
// 7. API HỒ SƠ CÁ NHÂN
// =====================================================

async function profileRequest(method, body = null) {
    const token = getToken();

    if (!token) {
        throw new Error(
            "Bạn cần đăng nhập để sử dụng chức năng này."
        );
    }

    const headers = {
        Authorization: `Bearer ${token}`,
    };

    const options = {
        method,
        headers,
    };

    if (body !== null) {
        headers["Content-Type"] = "application/json";
        options.body = JSON.stringify(body);
    }

    const response = await fetch(
        `${API_BASE_URL}/Auth/profile`,
        options
    );

    const data = await readResponse(response);

    if (!response.ok) {
        throw new Error(
            data?.errors
                ? JSON.stringify(data.errors)
                : getErrorMessage(
                    data,
                    `Không thể xử lý hồ sơ (HTTP ${response.status}).`
                )
        );
    }

    if (data === null) {
        throw new Error(
            "API không trả về dữ liệu hồ sơ."
        );
    }

    return data;
}

// Lấy thông tin hồ sơ
export function getProfile() {
    return profileRequest("GET");
}

// Cập nhật thông tin hồ sơ
export function updateProfile(profileData) {
    return profileRequest("PUT", profileData);
}

// Upload ảnh đại diện
export async function uploadAvatar(file) {
    const token = getToken();

    if (!token) {
        throw new Error(
            "Bạn cần đăng nhập để tải ảnh lên."
        );
    }

    if (!file) {
        throw new Error("Vui lòng chọn ảnh đại diện.");
    }

    const formData = new FormData();
    formData.append("file", file);

    const response = await fetch(
        `${API_BASE_URL}/Auth/profile/avatar`,
        {
            method: "POST",
            headers: {
                Authorization: `Bearer ${token}`,
            },
            body: formData,
        }
    );

    const data = await readResponse(response);

    if (!response.ok) {
        throw new Error(
            getErrorMessage(
                data,
                "Tải ảnh đại diện thất bại."
            )
        );
    }

    return data;
}

// =====================================================
// 8. API QUẢN LÝ ĐỊA CHỈ NHẬN HÀNG
// =====================================================

async function addressRequest(
    method,
    url,
    body = null
) {
    const token = getToken();

    if (!token) {
        throw new Error(
            "Bạn cần đăng nhập để quản lý địa chỉ."
        );
    }

    const headers = {
        Authorization: `Bearer ${token}`,
    };

    const options = {
        method,
        headers,
    };

    if (body !== null) {
        headers["Content-Type"] = "application/json";
        options.body = JSON.stringify(body);
    }

    const response = await fetch(
        `${API_BASE_URL}${url}`,
        options
    );

    const data = await readResponse(response);

    if (!response.ok) {
        throw new Error(
            getErrorMessage(
                data,
                `Không thể xử lý địa chỉ (HTTP ${response.status}).`
            )
        );
    }

    return data;
}

// Lấy danh sách địa chỉ
export function getAddresses() {
    return addressRequest("GET", "/Address");
}

// Thêm địa chỉ mới
export function addAddress(addressData) {
    return addressRequest(
        "POST",
        "/Address",
        addressData
    );
}

// Cập nhật địa chỉ
export function updateAddress(
    addressId,
    addressData
) {
    return addressRequest(
        "PUT",
        `/Address/${addressId}`,
        addressData
    );
}

// Xóa địa chỉ
export function deleteAddress(addressId) {
    return addressRequest(
        "DELETE",
        `/Address/${addressId}`
    );
}

// Đặt địa chỉ mặc định
export function setDefaultAddress(addressId) {
    return addressRequest(
        "PUT",
        `/Address/${addressId}/default`
    );
}

// =====================================================
// 9. API ĐỔI MẬT KHẨU
// =====================================================

export async function changePassword(passwordData) {
    const token = getToken();

    if (!token) {
        throw new Error(
            "Bạn cần đăng nhập để đổi mật khẩu."
        );
    }

    const response = await fetch(
        `${API_BASE_URL}/Auth/change-password`,
        {
            method: "PUT",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(passwordData),
        }
    );

    const data = await readResponse(response);

    if (!response.ok) {
        throw new Error(
            getErrorMessage(
                data,
                `Đổi mật khẩu thất bại (HTTP ${response.status}).`
            )
        );
    }

    return data;
}

// =====================================================
// 10. API ĐẶT HÀNG VÀ QUẢN LÝ ĐƠN HÀNG KHÁCH HÀNG
// =====================================================

// Đặt hàng COD
export async function createOrder(orderData) {
    const token = getToken();

    if (!token) {
        throw new Error(
            "Bạn cần đăng nhập để đặt hàng."
        );
    }

    return apiRequest(
        "POST",
        "/orders",
        orderData
    );
}

// Đặt lại đơn hàng trực tiếp
export async function reorderOrder(orderData) {
    const token = getToken();

    if (!token) {
        throw new Error(
            "Bạn cần đăng nhập để mua lại đơn hàng."
        );
    }

    return apiRequest(
        "POST",
        "/orders/reorder",
        orderData
    );
}

// Lấy danh sách đơn hàng của người dùng
export async function getMyOrders() {
    const token = getToken();

    if (!token) {
        throw new Error(
            "Bạn cần đăng nhập để xem đơn hàng."
        );
    }

    const data = await apiRequest(
        "GET",
        "/orders"
    );

    return data ?? [];
}

// Lấy chi tiết đơn hàng
export async function getOrderDetail(orderId) {
    const token = getToken();

    if (!token) {
        throw new Error(
            "Bạn cần đăng nhập để xem chi tiết đơn hàng."
        );
    }

    return apiRequest(
        "GET",
        `/orders/${orderId}`
    );
}

// Hủy đơn hàng kèm lý do
export async function cancelOrder(orderId, cancellationData) {
    const token = getToken();

    if (!token) {
        throw new Error(
            "Bạn cần đăng nhập để hủy đơn hàng."
        );
    }

    return apiRequest(
        "POST",
        `/orders/${orderId}/cancel`,
        {
            cancellationReason: cancellationData.cancellationReason,
            cancellationNote: cancellationData.cancellationNote || ""
        }
    );
}

// =====================================================
// 11. API QUẢN LÝ ĐƠN HÀNG DÀNH CHO ADMIN
// =====================================================

// Lấy tất cả đơn hàng
export async function getAllOrdersAdmin() {
    const token = getToken();

    if (!token) {
        throw new Error("Bạn cần đăng nhập.");
    }

    return apiRequest(
        "GET",
        "/orders/admin"
    );
}

// Admin xem chi tiết đơn hàng
export async function getOrderDetailAdmin(orderId) {
    const token = getToken();

    if (!token) {
        throw new Error("Bạn cần đăng nhập.");
    }

    return apiRequest(
        "GET",
        `/orders/admin/${orderId}`
    );
}

// Admin cập nhật trạng thái đơn hàng
export async function updateOrderStatusAdmin(
    orderId,
    status,
    cancellationData = null
) {
    const token = getToken();

    if (!token) {
        throw new Error("Bạn cần đăng nhập.");
    }

    const requestData = {
        status,
        ...(status === "Cancelled" && cancellationData
            ? {
                cancellationReason: cancellationData.cancellationReason,
                cancellationNote: cancellationData.cancellationNote || ""
            }
            : {})
    };

    return apiRequest(
        "PUT",
        `/orders/admin/${orderId}/status`,
        requestData
    );
}

// Admin xác nhận thanh toán
export async function confirmPaymentAdmin(orderId) {
    const token = getToken();

    if (!token) {
        throw new Error("Bạn cần đăng nhập.");
    }

    return apiRequest(
        "PUT",
        `/orders/admin/${orderId}/confirm-payment`
    );
}

// =====================================================
// 12. API ĐÁNH GIÁ SẢN PHẨM
// =====================================================

async function reviewRequest(url, options = {}) {
    const token = getToken();

    const headers = {
        "Content-Type": "application/json",
        ...(token
            ? { Authorization: `Bearer ${token}` }
            : {}),
        ...(options.headers || {}),
    };

    const response = await fetch(
        `${API_BASE_URL}${url}`,
        {
            ...options,
            headers,
        }
    );

    const data = await readResponse(response);

    if (!response.ok) {
        throw new Error(
            getErrorMessage(
                data,
                `Không thể xử lý đánh giá (HTTP ${response.status}).`
            )
        );
    }

    return data;
}

// Lấy danh sách đánh giá của sản phẩm
export function getProductReviews(productId) {
    return reviewRequest(
        `/Reviews/product/${productId}`
    );
}

// Thêm đánh giá
export function createReview(reviewData) {
    return reviewRequest("/Reviews", {
        method: "POST",
        body: JSON.stringify(reviewData),
    });
}

// Sửa đánh giá
export function updateReview(reviewId, reviewData) {
    return reviewRequest(
        `/Reviews/${reviewId}`,
        {
            method: "PUT",
            body: JSON.stringify(reviewData),
        }
    );
}

// Xóa đánh giá
export function deleteReview(reviewId) {
    return reviewRequest(
        `/Reviews/${reviewId}`,
        {
            method: "DELETE",
        }
    );
}

// =====================================================
// 13. HÀM GỌI API QUẢN LÝ SẢN PHẨM
// =====================================================

async function productRequest(
    method,
    url,
    body = null
) {
    return apiRequest(
        method,
        url,
        body
    );
}

// =====================================================
// 14. API QUẢN LÝ SẢN PHẨM ADMIN
// =====================================================

// Lấy danh sách sản phẩm
export function getProducts() {
    return productRequest(
        "GET",
        "/products"
    );
}

// Thêm sản phẩm
export function createProduct(productData) {
    return productRequest(
        "POST",
        "/products",
        productData
    );
}

// Cập nhật sản phẩm
export function updateProduct(
    productId,
    productData
) {
    return productRequest(
        "PUT",
        `/products/${productId}`,
        productData
    );
}

// Ẩn sản phẩm
export function deleteProduct(productId) {
    return productRequest(
        "DELETE",
        `/products/${productId}`
    );
}

// Lấy toàn bộ sản phẩm cho trang quản trị
export function getAllProducts() {
    return productRequest(
        "GET",
        "/products/admin/all"
    );
}

// Hiện lại sản phẩm đã ẩn
export function restoreProduct(productId) {
    return productRequest(
        "PUT",
        `/products/${productId}/restore`
    );
}

// =====================================================
// 15. API IMPORT SẢN PHẨM TỪ EXCEL
// =====================================================

export function importExcelProducts(rows) {
    if (!Array.isArray(rows) || rows.length === 0) {
        throw new Error(
            "Không có dữ liệu sản phẩm để import."
        );
    }

    return productRequest(
        "POST",
        "/products/import-excel",
        { rows }
    );
}

// =====================================================
// 16. API QUẢN LÝ BIẾN THỂ SẢN PHẨM ADMIN
// =====================================================

// Thêm biến thể
export function createProductVariant(
    productId,
    variantData
) {
    return productRequest(
        "POST",
        `/products/${productId}/variants`,
        variantData
    );
}

// Cập nhật biến thể
export function updateProductVariant(
    variantId,
    variantData
) {
    return productRequest(
        "PUT",
        `/variants/${variantId}`,
        variantData
    );
}

// Ẩn biến thể
export function deleteProductVariant(variantId) {
    return productRequest(
        "DELETE",
        `/variants/${variantId}`
    );
}

// Khôi phục biến thể
export function restoreProductVariant(variantId) {
    return productRequest(
        "PUT",
        `/variants/${variantId}/restore`
    );
}

// Lấy toàn bộ biến thể của sản phẩm dành cho Admin
export function getAllProductVariants(productId) {
    return productRequest(
        "GET",
        `/variants/product/${productId}/admin`
    );
}

// =====================================================
// 17. API UPLOAD ẢNH BIẾN THỂ
// =====================================================

export async function uploadVariantImage(
    variantId,
    file
) {
    const token = getToken();

    if (!token) {
        throw new Error(
            "Bạn cần đăng nhập với tài khoản Admin."
        );
    }

    if (!file) {
        throw new Error("Vui lòng chọn ảnh.");
    }

    const formData = new FormData();
    formData.append("image", file);

    const response = await fetch(
        `${API_BASE_URL}/variants/${variantId}/image`,
        {
            method: "POST",
            headers: {
                Authorization: `Bearer ${token}`,
            },
            body: formData,
        }
    );

    const data = await readResponse(response);

    if (!response.ok) {
        throw new Error(
            getErrorMessage(
                data,
                `Tải ảnh thất bại (HTTP ${response.status}).`
            )
        );
    }

    return data;
}

// =====================================================
// 18. API QUẢN LÝ DANH MỤC ADMIN
// =====================================================

// Lấy toàn bộ danh mục, bao gồm cả danh mục đã ẩn
export function getAllCategories() {
    return apiRequest(
        "GET",
        "/categories/all"
    );
}

// Thêm danh mục
export function createCategory(categoryData) {
    return apiRequest(
        "POST",
        "/categories",
        categoryData
    );
}

// Cập nhật danh mục
export function updateCategory(
    categoryId,
    categoryData
) {
    return apiRequest(
        "PUT",
        `/categories/${categoryId}`,
        categoryData
    );
}

// Ẩn hoặc hiện danh mục
export function updateCategoryStatus(categoryId) {
    return apiRequest(
        "PATCH",
        `/categories/${categoryId}/status`
    );
}

// Lấy danh mục đang hoạt động
export function getCategories() {
    return apiRequest(
        "GET",
        "/categories"
    );
}

// =====================================================
// 19. API QUẢN LÝ TÀI KHOẢN ADMIN
// =====================================================

// Lấy danh sách tài khoản
export function getAllUsersAdmin(
    search = "",
    status = ""
) {
    const params = new URLSearchParams();

    if (search.trim()) {
        params.append("search", search.trim());
    }

    if (status) {
        params.append("status", status);
    }

    const query = params.toString();

    return apiRequest(
        "GET",
        `/users${query ? `?${query}` : ""}`
    );
}

// Xem chi tiết tài khoản
export function getUserDetailAdmin(userId) {
    return apiRequest(
        "GET",
        `/users/${userId}`
    );
}

// Khóa hoặc mở khóa tài khoản
export function updateUserStatusAdmin(
    userId,
    isActive
) {
    return apiRequest(
        "PUT",
        `/users/${userId}/status`,
        { isActive }
    );
}

// Admin đặt lại mật khẩu khách hàng
export function resetUserPasswordAdmin(
    userId,
    passwordData
) {
    return apiRequest(
        "PUT",
        `/users/${userId}/reset-password`,
        passwordData
    );
}

// =====================================================
// 20. API THỐNG KÊ TỔNG QUAN ADMIN
// =====================================================

export function getAdminStatistics(
    fromDate = "",
    toDate = "",
    period = ""
) {
    const params = new URLSearchParams();

    if (fromDate) {
        params.append("fromDate", fromDate);
    }

    if (toDate) {
        params.append("toDate", toDate);
    }

    if (period) {
        params.append("period", period);
    }

    const query = params.toString();

    return apiRequest(
        "GET",
        `/statistics/overview${query ? `?${query}` : ""}`
    );
}

import React, { useEffect, useState } from "react";
import ExcelJS from "exceljs";
import "./AdminPage.css";
import ProfilePage from "../components/ProfilePage";
import AdminStatistics from "./admin/AdminStatistics";

import {
    getAllProducts,
    createProduct,
    updateProduct,
    deleteProduct,
    restoreProduct, 
    importExcelProducts,
    getAllProductVariants,
    createProductVariant,
    updateProductVariant,
    deleteProductVariant,
    restoreProductVariant,
    uploadVariantImage,
    // API danh mục
    getAllCategories,
    getCategories,
    createCategory,
    updateCategory,
    updateCategoryStatus,
    //API đơn hàng
    getAllOrdersAdmin,
    getOrderDetailAdmin,
    updateOrderStatusAdmin,
    confirmPaymentAdmin,
    //API tài khoản
    getAllUsersAdmin,
    getUserDetailAdmin,
    updateUserStatusAdmin,
    resetUserPasswordAdmin,
    getAdminStatistics
} from "../services/api";



function getProductImageUrl(imageUrl) {
    if (!imageUrl) return "";

    // Đường dẫn đã đầy đủ
    if (
        imageUrl.startsWith("http://") ||
        imageUrl.startsWith("https://")
    ) {
        return imageUrl;
    }

    // Ảnh upload biến thể: lưu trong wwwroot của Backend
    if (imageUrl.startsWith("/uploads/")) {
        return `http://localhost:5259${imageUrl}`;
    }

    // Ảnh cũ trong thư mục public của React
    return imageUrl.startsWith("/")
        ? imageUrl
        : `/${imageUrl}`;
}

function getVariantImageUrl(product, variant) {
    // 1. Ưu tiên ảnh riêng đã upload cho biến thể
    if (variant?.imageUrl) {
        return getProductImageUrl(variant.imageUrl);
    }

    // 2. Nếu sản phẩm không có ảnh đại diện
    if (!product?.imageUrl) return "";

    const colorMap = {
        "đen": "den",
        "den": "den",
        "navy": "navy",
        "trắng": "trang",
        "trang": "trang",
        "xám": "xam",
        "xam": "xam",
        "be": "be",
        "nâu": "nau",
        "nau": "nau",
        "đỏ": "do",
        "do": "do",
        "xanh": "xanh",
        "xanh lá": "luc",
        "lục": "luc",
        "moca": "moca",
        "rêu": "reu",
        "xanh blue": "blue"
    };

    const colorKey = variant?.color?.trim().toLowerCase();
    const colorSlug = colorMap[colorKey];

    // 3. Không nhận diện được màu thì dùng ảnh sản phẩm
    if (!colorSlug) {
        return getProductImageUrl(product.imageUrl);
    }

    // 4. Tạo đường dẫn ảnh theo màu
    const imagePath = product.imageUrl.split("?")[0];

    const directory = imagePath.substring(
        0,
        imagePath.lastIndexOf("/") + 1
    );

    const fileName = imagePath.substring(
        imagePath.lastIndexOf("/") + 1
    );

    const imagePrefix = fileName.split(".")[0];

    return getProductImageUrl(
        `${directory}${imagePrefix}.${colorSlug}.jpg`
    );
}


function AdminPage({ currentUser, onLogout, onGoStore, onProfileUpdated }) {
    const [activeMenu, setActiveMenu] = useState("overview");
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [showAdminProfile, setShowAdminProfile] = useState(false);

    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    const [showForm, setShowForm] = useState(false);
    const [editingProduct, setEditingProduct] = useState(null);
    const [productFilter, setProductFilter] = useState("active");
    // Lọc theo danh mục
const [productCategoryFilter, setProductCategoryFilter] = useState("all");

// Sắp xếp sản phẩm
const [productSort, setProductSort] = useState("newest");

    const emptyForm = {
        productName: "",
        price: "",
        stockQuantity: "",
        imageUrl: "",
        categoryId: ""
    };

    const [formData, setFormData] = useState(emptyForm);
    // ===============================
// THÊM NHIỀU SẢN PHẨM
// ===============================

const [showBulkProductForm, setShowBulkProductForm] = useState(false);
const [bulkProductRows, setBulkProductRows] = useState([]);
const [bulkProductSaving, setBulkProductSaving] = useState(false);
const [bulkProductError, setBulkProductError] = useState("");
const [expandedProductId, setExpandedProductId] = useState(null);
// ===============================
// NHẬP SẢN PHẨM TỪ EXCEL
// ===============================
const [excelFile, setExcelFile] = useState(null);
const [excelRows, setExcelRows] = useState([]);
const [excelErrors, setExcelErrors] = useState([]);
const [excelLoading, setExcelLoading] = useState(false);
const [excelImporting, setExcelImporting] = useState(false);
const [showExcelImport, setShowExcelImport] = useState(false);

function createEmptyBulkProductRow() {
    return {
        rowId: `${Date.now()}-${Math.random()}`,
        productName: "",
        price: "",
        stockQuantity: "",
        imageUrl: "",
        categoryId: ""
    };
}
    // ===============================
// QUẢN LÝ DANH MỤC
// ===============================

const [categories, setCategories] = useState([]);
const [activeCategories, setActiveCategories] = useState([]);
const [activeCategoryLoading, setActiveCategoryLoading] = useState(false);
const [categoryLoading, setCategoryLoading] = useState(false);
const [categorySaving, setCategorySaving] = useState(false);
const [categoryError, setCategoryError] = useState("");

const [categoryFilter, setCategoryFilter] = useState("active");
const [showCategoryForm, setShowCategoryForm] = useState(false);
const [editingCategory, setEditingCategory] = useState(null);

const emptyCategoryForm = {
    categoryName: "",
};

const [categoryForm, setCategoryForm] = useState(emptyCategoryForm);

const filteredCategories = categories.filter((category) =>
    categoryFilter === "active"
        ? category.isActive
        : !category.isActive
);

    // ===============================
// QUẢN LÝ BIẾN THỂ SẢN PHẨM
// ===============================

const [selectedProduct, setSelectedProduct] = useState(null);
const [variants, setVariants] = useState([]);
const [variantLoading, setVariantLoading] = useState(false);
const [variantSaving, setVariantSaving] = useState(false);
const [variantError, setVariantError] = useState("");
const [uploadingVariantId, setUploadingVariantId] = useState(null);

const [showVariantForm, setShowVariantForm] = useState(false);
const [variantImageFile, setVariantImageFile] = useState(null);
const [editingVariant, setEditingVariant] = useState(null);
const [variantFilter, setVariantFilter] = useState("active");

// Dữ liệu form thêm nhiều biến thể
const [variantColors, setVariantColors] = useState("");
const [selectedVariantSizes, setSelectedVariantSizes] = useState([]);
// Số lượng tồn kho mặc định cho các biến thể mới
const [defaultStockQuantity, setDefaultStockQuantity] = useState("");

const availableVariantSizes = ["S", "M", "L", "XL", "XXL"];
const [variantCombinations, setVariantCombinations] = useState([]);

// Danh sách ảnh được chọn từ máy tính
const [bulkVariantImageFiles, setBulkVariantImageFiles] = useState([]);

// Thông báo kết quả ghép ảnh
const [variantImageMessage, setVariantImageMessage] = useState("");

// Dữ liệu form sửa một biến thể
const emptyVariantForm = {
    color: "",
    size: "",
    stockQuantity: 0,
};

const [variantForm, setVariantForm] = useState(emptyVariantForm);
// ===============================
// QUẢN LÝ ĐƠN HÀNG
// ===============================

const [orders, setOrders] = useState([]);
const [orderLoading, setOrderLoading] = useState(false);
const [orderError, setOrderError] = useState("");

const [orderSearch, setOrderSearch] = useState("");
const [orderStatusFilter, setOrderStatusFilter] = useState("all");

const [selectedOrder, setSelectedOrder] = useState(null);
const [orderDetailLoading, setOrderDetailLoading] = useState(false);

const [updatingOrderId, setUpdatingOrderId] = useState(null);
// ===============================
// QUẢN LÝ TÀI KHOẢN
// ===============================

const [users, setUsers] = useState([]);
const [userLoading, setUserLoading] = useState(false);
const [userError, setUserError] = useState("");
const [userSearch, setUserSearch] = useState("");
const [userStatusFilter, setUserStatusFilter] = useState("all");
const [updatingUserId, setUpdatingUserId] = useState(null);
const [showResetPasswordModal, setShowResetPasswordModal] = useState(false);
const [selectedResetUser, setSelectedResetUser] = useState(null);
const [newPassword, setNewPassword] = useState("");
const [confirmPassword, setConfirmPassword] = useState("");
const [resetPasswordError, setResetPasswordError] = useState("");

// ===============================
// THỐNG KÊ TỔNG QUAN ADMIN
// ===============================

const [statistics, setStatistics] = useState(null);
const [statisticsLoading, setStatisticsLoading] = useState(false);
const [statisticsError, setStatisticsError] = useState("");

// ===============================
// TẢI DỮ LIỆU THỐNG KÊ TỔNG QUAN
// ===============================


async function loadAdminStatistics(
    fromDate = "",
    toDate = "",
    period = "week"
) {
    try {
        setStatisticsLoading(true);
        setStatisticsError("");

        const data = await getAdminStatistics(
            fromDate,
            toDate,
            period
        );

        setStatistics(data);
    } catch (err) {
        setStatisticsError(
            err.message || "Không thể tải dữ liệu thống kê."
        );
    } finally {
        setStatisticsLoading(false);
    }
}


// Tự động tải thống kê khi mở trang Tổng quan
useEffect(() => {
    if (activeMenu === "overview") {
        loadAdminStatistics("", "", "week");
    }
}, [activeMenu]);

    const menuItems = [
        { id: "overview", label: "Tổng quan" },
        { id: "categories", label: "Quản lý danh mục" },
        { id: "products", label: "Quản lý sản phẩm" },
        { id: "orders", label: "Quản lý đơn hàng" },
        { id: "accounts", label: "Quản lý tài khoản" }
    ];

    const currentMenu = menuItems.find(
        (item) => item.id === activeMenu
    );

    // Lọc và sắp xếp sản phẩm
const filteredProducts = products
    .filter((product) => {
        // Lọc theo trạng thái
        const matchStatus =
            productFilter === "active"
                ? product.isActive
                : !product.isActive;

        // Lọc theo danh mục
        const matchCategory =
            productCategoryFilter === "all" ||
            String(product.categoryId) === productCategoryFilter;

        return matchStatus && matchCategory;
    })
    .sort((a, b) => {
        switch (productSort) {
            case "name-asc":
                return (a.productName || "").localeCompare(
                    b.productName || "",
                    "vi"
                );

            case "name-desc":
                return (b.productName || "").localeCompare(
                    a.productName || "",
                    "vi"
                );

            case "price-asc":
                return Number(a.price) - Number(b.price);

            case "price-desc":
                return Number(b.price) - Number(a.price);

            case "stock-asc":
                return Number(a.stockQuantity) - Number(b.stockQuantity);

            case "stock-desc":
                return Number(b.stockQuantity) - Number(a.stockQuantity);

            case "newest":
            default:
                return new Date(b.createdAt || 0) -
                    new Date(a.createdAt || 0);
            case "id-asc":
    return Number(a.productId) - Number(b.productId);

case "id-desc":
    return Number(b.productId) - Number(a.productId);
        }
    });
    // Tải danh sách sản phẩm
    async function loadProducts() {
        try {
            setLoading(true);
            setError("");

            const data = await getAllProducts();

            setProducts(Array.isArray(data) ? data : []);
        } catch (err) {
            setError(
                err.message || "Không thể tải danh sách sản phẩm."
            );
        } finally {
            setLoading(false);
        }
    }

    // Tự động tải sản phẩm khi mở mục quản lý sản phẩm
    useEffect(() => {
        if (activeMenu === "products") {
            loadProducts();
            loadActiveCategories();
        }
    }, [activeMenu]);

    // Mở form thêm sản phẩm
    function openAddForm() {
        const firstRow = createEmptyBulkProductRow();

    setBulkProductRows([firstRow]);
    setExpandedProductId(firstRow.rowId);
    setBulkProductError("");
    setShowBulkProductForm(true);
    }

    // Mở form sửa sản phẩm
    function openEditForm(product) {
        setEditingProduct(product);

        setFormData({
            productName: product.productName || "",
            price: product.price ?? "",
            stockQuantity: product.stockQuantity ?? "",
            imageUrl: product.imageUrl || "",
            categoryId: product.categoryId ?? ""
        });

        setError("");
        setShowForm(true);
    }

    // Đóng form
    function closeForm() {
        if (saving) return;

        setShowForm(false);
        setEditingProduct(null);
        setFormData({ ...emptyForm });
    }

    // Thay đổi dữ liệu form
    function handleInputChange(event) {
        const { name, value } = event.target;

        setFormData((previous) => ({
            ...previous,
            [name]: value
        }));
    }

    // ===============================
// TẢI DANH SÁCH DANH MỤC
// ===============================

async function loadCategories() {
    try {
        setCategoryLoading(true);
        setCategoryError("");

        const data = await getAllCategories();

        setCategories(Array.isArray(data) ? data : []);
    } catch (err) {
        setCategoryError(
            err.message || "Không thể tải danh sách danh mục."
        );
    } finally {
        setCategoryLoading(false);
    }
}

// Tự động tải danh mục khi mở mục quản lý danh mục
useEffect(() => {
    if (activeMenu === "categories") {
        loadCategories();
    }
}, [activeMenu]);

// Mở form thêm danh mục
function openAddCategoryForm() {
    setEditingCategory(null);
    setCategoryForm({ ...emptyCategoryForm });
    setCategoryError("");
    setShowCategoryForm(true);
}

// Mở form sửa danh mục
function openEditCategoryForm(category) {
    setEditingCategory(category);

    setCategoryForm({
        categoryName: category.categoryName || "",
    });

    setCategoryError("");
    setShowCategoryForm(true);
}

// Đóng form danh mục
function closeCategoryForm() {
    if (categorySaving) return;

    setShowCategoryForm(false);
    setEditingCategory(null);
    setCategoryForm({ ...emptyCategoryForm });
}

// Thay đổi dữ liệu form
function handleCategoryInputChange(event) {
    const { name, value } = event.target;

    setCategoryForm((previous) => ({
        ...previous,
        [name]: value
    }));
}

// Thêm hoặc cập nhật danh mục
async function handleCategorySubmit(event) {
    event.preventDefault();

    if (categorySaving) return;

    const categoryData = {
        categoryName: categoryForm.categoryName.trim(),
    };

    if (!categoryData.categoryName) {
        alert("Vui lòng nhập tên danh mục.");
        return;
    }

    try {
        setCategorySaving(true);
        setCategoryError("");

        if (editingCategory) {
            await updateCategory(
                editingCategory.categoryId,
                categoryData
            );

            alert("Cập nhật danh mục thành công.");
        } else {
            await createCategory(categoryData);

            alert("Thêm danh mục thành công.");
        }

        setShowCategoryForm(false);
        setEditingCategory(null);
        setCategoryForm({ ...emptyCategoryForm });

        await loadCategories();
    } catch (err) {
        alert(err.message || "Không thể lưu danh mục.");
    } finally {
        setCategorySaving(false);
    }
}

// Ẩn hoặc khôi phục danh mục
async function handleToggleCategoryStatus(category) {
    const action = category.isActive ? "ẩn" : "khôi phục";

    const confirmed = window.confirm(
        `Bạn có chắc chắn muốn ${action} danh mục "${category.categoryName}" không?`
    );

    if (!confirmed) return;

    try {
        await updateCategoryStatus(category.categoryId);

        alert(
            category.isActive
                ? "Đã ẩn danh mục thành công."
                : "Đã khôi phục danh mục thành công."
        );

        await loadCategories();
    } catch (err) {
        alert(err.message || "Không thể thay đổi trạng thái danh mục.");
    }
}

// Tải danh sách danh mục đang hoạt động cho form sản phẩm
async function loadActiveCategories() {
    try {
        setActiveCategoryLoading(true);

        const data = await getCategories();

        setActiveCategories(Array.isArray(data) ? data : []);
    } catch (err) {
        setError(
            err.message || "Không thể tải danh sách danh mục."
        );
    } finally {
        setActiveCategoryLoading(false);
    }
}

    // Thêm hoặc cập nhật sản phẩm
    async function handleSubmit(event) {
        event.preventDefault();

        if (saving) return;

        const productData = {
            productName: formData.productName.trim(),
            price: Number(formData.price),
            stockQuantity: Number(formData.stockQuantity),
            imageUrl: formData.imageUrl.trim() || null,
            categoryId: formData.categoryId
                ? Number(formData.categoryId)
                : null
        };

        // Kiểm tra tên sản phẩm
        if (!productData.productName) {
            alert("Vui lòng nhập tên sản phẩm.");
            return;
        }

        // Kiểm tra giá
        if (
            !Number.isFinite(productData.price) ||
            productData.price < 0
        ) {
            alert("Giá sản phẩm không hợp lệ.");
            return;
        }

        // Kiểm tra tồn kho
        if (
            !Number.isInteger(productData.stockQuantity) ||
            productData.stockQuantity < 0
        ) {
            alert("Số lượng tồn kho phải là số nguyên không âm.");
            return;
        }

        // Kiểm tra mã danh mục
        if (
            productData.categoryId !== null &&
            (!Number.isInteger(productData.categoryId) ||
                productData.categoryId < 1)
        ) {
            alert("Mã danh mục không hợp lệ.");
            return;
        }

        try {
            setSaving(true);
            setError("");

            if (editingProduct) {
                await updateProduct(
                    editingProduct.productId,
                    productData
                );

                alert("Cập nhật sản phẩm thành công.");
            } else {
                await createProduct(productData);

                alert("Thêm sản phẩm thành công.");
            }

            setShowForm(false);
            setEditingProduct(null);
            setFormData({ ...emptyForm });

            await loadProducts();
        } catch (err) {
            alert(err.message || "Không thể lưu sản phẩm.");
        } finally {
            setSaving(false);
        }
    }


// Đóng form
function closeBulkProductForm() {
    if (bulkProductSaving) return;

    setShowBulkProductForm(false);
    setBulkProductRows([]);
    setBulkProductError("");
}

// Thêm một dòng sản phẩm
function addBulkProductRow() {
    const newRow = createEmptyBulkProductRow();

    // Tự động thu gọn dòng cũ và mở dòng mới
    setBulkProductRows((previous) => [
        ...previous,
        newRow
    ]);

    setExpandedProductId(newRow.rowId);
}

// Xóa một dòng sản phẩm
function removeBulkProductRow(rowId) {
    setBulkProductRows((previous) => {
        const remainingRows = previous.filter(
            (row) => row.rowId !== rowId
        );

        if (expandedProductId === rowId) {
            setExpandedProductId(
                remainingRows.length > 0
                    ? remainingRows[remainingRows.length - 1].rowId
                    : null
            );
        }

        return remainingRows;
    });
}

// Thay đổi dữ liệu từng dòng
function handleBulkProductChange(rowId, field, value) {
    setBulkProductRows((previous) =>
        previous.map((row) =>
            row.rowId === rowId
                ? { ...row, [field]: value }
                : row
        )
    );
}

// Lưu tất cả sản phẩm
async function handleBulkProductSubmit(event) {
    event.preventDefault();

    if (bulkProductSaving) return;

    if (bulkProductRows.length === 0) {
        setBulkProductError("Vui lòng thêm ít nhất một sản phẩm.");
        return;
    }

    const validRows = [];
    const errors = [];

    bulkProductRows.forEach((row, index) => {
        const rowNumber = index + 1;
        const productName = row.productName.trim();
        const price = Number(row.price);
        const stockQuantity = Number(row.stockQuantity);
        const categoryId = row.categoryId
            ? Number(row.categoryId)
            : null;

        if (!productName) {
            errors.push(`Dòng ${rowNumber}: Chưa nhập tên sản phẩm.`);
            return;
        }

        if (
            row.price === "" ||
            !Number.isFinite(price) ||
            price < 0
        ) {
            errors.push(`Dòng ${rowNumber}: Giá bán không hợp lệ.`);
            return;
        }

        if (
            row.stockQuantity === "" ||
            !Number.isInteger(stockQuantity) ||
            stockQuantity < 0
        ) {
            errors.push(`Dòng ${rowNumber}: Số lượng tồn kho không hợp lệ.`);
            return;
        }

        if (
            categoryId !== null &&
            (!Number.isInteger(categoryId) || categoryId < 1)
        ) {
            errors.push(`Dòng ${rowNumber}: Danh mục không hợp lệ.`);
            return;
        }

        validRows.push({
            rowId: row.rowId,
            productData: {
                productName,
                price,
                stockQuantity,
                imageUrl: row.imageUrl.trim() || null,
                categoryId
            }
        });
    });

    if (errors.length > 0) {
        setBulkProductError(errors.join("\n"));
        return;
    }

    const confirmed = window.confirm(
        `Bạn có chắc chắn muốn thêm ${validRows.length} sản phẩm vào hệ thống không?`
    );

    if (!confirmed) return;

    try {
        setBulkProductSaving(true);
        setBulkProductError("");

        let successCount = 0;
        const failedRows = [];

        // Gửi lần lượt từng sản phẩm lên API
        for (const item of validRows) {
            try {
                await createProduct(item.productData);
                successCount++;
            } catch (err) {
                failedRows.push({
                    ...bulkProductRows.find(
                        (row) => row.rowId === item.rowId
                    ),
                    error: err.message || "Không thể thêm sản phẩm."
                });
            }
        }

        await loadProducts();

        if (failedRows.length === 0) {
            alert(`Đã thêm thành công ${successCount} sản phẩm.`);

            setShowBulkProductForm(false);
            setBulkProductRows([]);
            setBulkProductError("");
        } else {
            setBulkProductRows(failedRows);
            setBulkProductError(
                `Đã thêm thành công ${successCount} sản phẩm. Có ${failedRows.length} sản phẩm chưa thêm được. Các dòng lỗi đã được giữ lại để bạn kiểm tra.`
            );
        }
    } catch (err) {
        setBulkProductError(
            err.message || "Có lỗi xảy ra khi thêm sản phẩm."
        );
    } finally {
        setBulkProductSaving(false);
    }
}

// Đọc giá trị trong ô Excel
function getExcelCellValue(cell) {
    let value = cell?.value;

    // Ô công thức: lấy kết quả tính toán
    if (
        value &&
        typeof value === "object" &&
        "result" in value
    ) {
        value = value.result;
    }

    // Ô dạng rich text
    if (
        value &&
        typeof value === "object" &&
        Array.isArray(value.richText)
    ) {
        value = value.richText
            .map((item) => item.text || "")
            .join("");
    }

    if (value === null || value === undefined) {
        return "";
    }

    return typeof value === "string" ? value.trim() : value;
}

// Tải file Excel mẫu
async function downloadExcelTemplate() {
    if (!activeCategories || activeCategories.length === 0) {
        alert("Chưa có danh mục đang hoạt động. Vui lòng tạo danh mục trước khi tải file mẫu.");
        return;
    }

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Products");

    worksheet.columns = [
        { header: "ProductName", key: "productName", width: 25 },
        { header: "Description", key: "description", width: 35 },
        { header: "Price", key: "price", width: 15 },
        { header: "CategoryName", key: "categoryName", width: 25 },
        { header: "ProductImageUrl", key: "productImageUrl", width: 30 },
        { header: "Color", key: "color", width: 15 },
        { header: "Size", key: "size", width: 20 },
        { header: "StockQuantity", key: "stockQuantity", width: 18 },
        { header: "VariantImageUrl", key: "variantImageUrl", width: 30 }
    ];

   worksheet.addRow({
    productName: "Ao thun So-Cool",
    description: "Ao thun cotton",
    price: 250000,
    categoryId: 1,
    productImageUrl: "",
    color: "Den",
    size: "S, M, L, XL",
    stockQuantity: "10",
    variantImageUrl: ""
});

    worksheet.getRow(1).font = { bold: true };
    worksheet.views = [{ state: "frozen", ySplit: 1 }];

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob(
        [buffer],
        {
            type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "SoCool_Import_Template.xlsx";
    link.click();

    URL.revokeObjectURL(url);
}

// Chọn và đọc file Excel

const handleExcelFileChange = async (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    setExcelLoading(true);
    setExcelRows([]);
    setExcelErrors([]);

    try {
        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.load(await file.arrayBuffer());

        const worksheet = workbook.worksheets[0];

        if (!worksheet) {
            throw new Error("File Excel không có trang tính nào.");
        }

        const expectedHeaders = [
            "ProductName",
            "Description",
            "Price",
            "CategoryName",
            "ProductImageUrl",
            "Color",
            "Size",
            "StockQuantity",
            "VariantImageUrl"
        ];

        // Kiểm tra tiêu đề cột
        const headers = expectedHeaders.map((_, index) =>
            String(
                getExcelCellValue(
                    worksheet.getRow(1).getCell(index + 1)
                )
            ).trim()
        );

        const headerErrors = expectedHeaders.filter(
            (header, index) =>
                headers[index]?.toLowerCase() !== header.toLowerCase()
        );

        if (headerErrors.length > 0) {
            throw new Error(
                "Cấu trúc file Excel không đúng. Vui lòng sử dụng file mẫu."
            );
        }

        const parsedRows = [];
        const errors = [];

        let currentProduct = null;

        // Lưu danh sách màu đã sử dụng trong sản phẩm hiện tại.
        let currentProductColors = new Set();

        const normalizeCategoryName = (name) =>
            String(name || "")
                .trim()
                .toLocaleLowerCase("vi");

        const normalizeText = (value) =>
            String(value || "")
                .trim()
                .toLocaleLowerCase("vi");

        // Tách danh sách Size
        const parseSizes = (value) =>
            String(value || "")
                .split(",")
                .map((item) => item.trim())
                .filter((item) => item !== "");

        // Tách danh sách tồn kho
        const parseStocks = (value) =>
            String(value || "")
                .split(",")
                .map((item) => item.trim());

        for (
            let rowNumber = 2;
            rowNumber <= worksheet.rowCount;
            rowNumber++
        ) {
            const row = worksheet.getRow(rowNumber);

            const values = expectedHeaders.map((_, index) =>
                getExcelCellValue(row.getCell(index + 1))
            );

            // Bỏ qua dòng hoàn toàn trống
            if (values.every((value) => value === "")) {
                continue;
            }

            const [
                productNameValue,
                descriptionValue,
                priceValue,
                categoryNameValue,
                productImageUrlValue,
                colorValue,
                sizeValue,
                stockValue,
                variantImageUrlValue
            ] = values;

            const productName = String(productNameValue || "").trim();
            const categoryName = String(categoryNameValue || "").trim();
            const color = String(colorValue || "").trim();
            const sizeText = String(sizeValue || "").trim();
            const stockText = String(stockValue || "").trim();

            const variantImageUrl = String(
                variantImageUrlValue || ""
            ).trim();

            const rowErrors = [];

            // =========================================
            // 1. XỬ LÝ SẢN PHẨM MỚI
            // =========================================

            if (productName) {
                const price = Number(priceValue);

                const matchedCategory = activeCategories.find(
                    (category) =>
                        normalizeCategoryName(category.categoryName) ===
                        normalizeCategoryName(categoryName)
                );

                if (
                    priceValue === "" ||
                    !Number.isFinite(price) ||
                    price < 0
                ) {
                    rowErrors.push("Giá bán không hợp lệ");
                }

                if (!categoryName) {
                    rowErrors.push("Thiếu tên danh mục");
                } else if (!matchedCategory) {
                    rowErrors.push(
                        `Không tìm thấy danh mục "${categoryName}" hoặc danh mục đang bị ẩn`
                    );
                }

                if (rowErrors.length > 0) {
                    errors.push(
                        `Dòng ${rowNumber}: ${rowErrors.join(", ")}.`
                    );

                    currentProduct = null;
                    currentProductColors = new Set();

                    continue;
                }

                // Bắt đầu sản phẩm mới
                currentProduct = {
                    productName,
                    description: String(descriptionValue || ""),
                    price,
                    categoryId: Number(matchedCategory.categoryId),

                    productImageUrl: productImageUrlValue
                        ? String(productImageUrlValue).trim()
                        : null,

                    defaultSizes: parseSizes(sizeText),
                    defaultStockValues: parseStocks(stockText)
                };

                // Reset danh sách màu cho sản phẩm mới
                currentProductColors = new Set();

                if (
                    currentProduct.defaultSizes.length === 0 ||
                    currentProduct.defaultSizes.some(
                        (size) => size.length > 20
                    )
                ) {
                    rowErrors.push("Danh sách Size không hợp lệ");
                }

                const defaultStockNumbers =
                    currentProduct.defaultStockValues.map(Number);

                if (
                    currentProduct.defaultStockValues.length === 0 ||
                    currentProduct.defaultStockValues.some(
                        (item, index) =>
                            item === "" ||
                            !Number.isInteger(defaultStockNumbers[index]) ||
                            defaultStockNumbers[index] < 0
                    )
                ) {
                    rowErrors.push(
                        "Danh sách StockQuantity không hợp lệ"
                    );
                }

                // Kiểm tra Size mặc định bị trùng
                const defaultSizeSet = new Set(
                    currentProduct.defaultSizes.map(normalizeText)
                );

                if (
                    defaultSizeSet.size !==
                    currentProduct.defaultSizes.length
                ) {
                    rowErrors.push("Danh sách Size mặc định bị trùng");
                }

                // Kiểm tra số lượng tồn kho mặc định
                if (
                    currentProduct.defaultStockValues.length !== 1 &&
                    currentProduct.defaultStockValues.length !==
                        currentProduct.defaultSizes.length
                ) {
                    rowErrors.push(
                        "Số lượng StockQuantity mặc định phải bằng số Size hoặc chỉ nhập một số"
                    );
                }

                if (rowErrors.length > 0) {
                    errors.push(
                        `Dòng ${rowNumber}: ${rowErrors.join(", ")}.`
                    );

                    currentProduct = null;
                    currentProductColors = new Set();

                    continue;
                }
            } else if (!currentProduct) {
                errors.push(
                    `Dòng ${rowNumber}: Không tìm thấy thông tin sản phẩm ở dòng phía trên.`
                );

                continue;
            }

            // =========================================
            // 2. KIỂM TRA MÀU SẮC
            // Mỗi màu chỉ được xuất hiện một lần
            // trong một sản phẩm ở Excel gốc.
            // =========================================

            if (!color) {
                rowErrors.push("Bắt buộc phải nhập màu sắc");
            } else if (color.length > 50) {
                rowErrors.push(
                    "Tên màu không được vượt quá 50 ký tự"
                );
            } else if (currentProductColors.has(normalizeText(color))) {
                rowErrors.push(
                    `Màu "${color}" bị trùng trong cùng sản phẩm`
                );
            }

            // =========================================
            // 3. XỬ LÝ SIZE
            // Để trống sẽ kế thừa Size mặc định.
            // =========================================

            const sizes = sizeText
                ? parseSizes(sizeText)
                : [...currentProduct.defaultSizes];

            if (
                sizes.length === 0 ||
                sizes.some((size) => size.length > 20)
            ) {
                rowErrors.push("Danh sách Size không hợp lệ");
            }

            const uniqueSizes = new Set(
                sizes.map(normalizeText)
            );

            if (uniqueSizes.size !== sizes.length) {
                rowErrors.push(
                    "Danh sách Size có kích thước bị trùng"
                );
            }

            // =========================================
            // 4. XỬ LÝ STOCK QUANTITY
            // Để trống sẽ kế thừa độc lập.
            // =========================================

            const stockValues = stockText
                ? parseStocks(stockText)
                : [...currentProduct.defaultStockValues];

            const stockQuantities = stockValues.map(Number);

            if (
                stockValues.length === 0 ||
                stockValues.some(
                    (item, index) =>
                        item === "" ||
                        !Number.isInteger(stockQuantities[index]) ||
                        stockQuantities[index] < 0
                )
            ) {
                rowErrors.push(
                    "Danh sách StockQuantity không hợp lệ"
                );
            }

            // =========================================
            // 5. GHÉP SIZE VỚI TỒN KHO
            // =========================================

            let finalStockQuantities = [];

            if (stockQuantities.length === 1) {
                // Một số tồn kho áp dụng cho tất cả Size
                finalStockQuantities = sizes.map(
                    () => stockQuantities[0]
                );
            } else if (stockQuantities.length === sizes.length) {
                // Mỗi Size có tồn kho riêng
                finalStockQuantities = stockQuantities;
            } else {
                rowErrors.push(
                    "Số lượng StockQuantity phải bằng số Size hoặc chỉ nhập một số để áp dụng cho tất cả Size"
                );
            }

            // =========================================
            // 6. KIỂM TRA ẢNH BIẾN THỂ
            // =========================================

            if (variantImageUrl.length > 500) {
                rowErrors.push(
                    "Đường dẫn ảnh biến thể không được vượt quá 500 ký tự"
                );
            }

            // =========================================
            // 7. GHI NHẬN LỖI
            // =========================================

            if (rowErrors.length > 0) {
                errors.push(
                    `Dòng ${rowNumber}: ${rowErrors.join(", ")}.`
                );

                continue;
            }

            // Chỉ ghi nhận màu sau khi dòng đã hợp lệ
            currentProductColors.add(normalizeText(color));

            // =========================================
            // 8. TẠO CÁC BIẾN THỂ
            // Mỗi Size được gửi thành một dòng API.
            // =========================================

            sizes.forEach((singleSize, index) => {
                parsedRows.push({
                    productName: currentProduct.productName,
                    description: currentProduct.description,
                    price: currentProduct.price,
                    categoryId: currentProduct.categoryId,
                    productImageUrl: currentProduct.productImageUrl,

                    color,
                    size: singleSize,

                    stockQuantity: finalStockQuantities[index],

                    // Không kế thừa ảnh từ màu khác.
                    // Nếu để trống, backend sẽ giữ ảnh cũ
                    // của đúng màu này nếu đã tồn tại.
                    variantImageUrl: variantImageUrl || null
                });
            });
        }

        setExcelRows(parsedRows);
        setExcelErrors(errors);

        if (parsedRows.length === 0 && errors.length === 0) {
            setExcelErrors([
                "File Excel không có dòng dữ liệu nào."
            ]);
        }

    } catch (err) {
        setExcelErrors([
            err.message || "Không thể đọc file Excel."
        ]);
    } finally {
        setExcelLoading(false);
    }
};

// Mở giao diện nhập Excel
function openExcelImport() {
    setExcelFile(null);
    setExcelRows([]);
    setExcelErrors([]);
    setShowExcelImport(true);
}

// Đóng giao diện nhập Excel
function closeExcelImport() {
    if (excelImporting) return;

    setShowExcelImport(false);
    setExcelFile(null);
    setExcelRows([]);
    setExcelErrors([]);
}

// Gửi các dòng hợp lệ từ Excel lên API
async function handleExcelImport() {
    if (excelImporting || excelRows.length === 0) return;

    const confirmed = window.confirm(
        `Bạn có chắc chắn muốn nhập ${excelRows.length} biến thể hợp lệ từ file Excel không?\n\n` +
        `Số dòng lỗi bị bỏ qua: ${excelErrors.length}.\n\n` +
        `Các dòng lỗi sẽ không được gửi lên hệ thống.`
    );

    if (!confirmed) return;

    try {
        setExcelImporting(true);

        // Chỉ gửi các dòng hợp lệ trong excelRows
        const result = await importExcelProducts(excelRows);

        const message =
            result?.message ||
            "Nhập dữ liệu từ Excel thành công.";

        alert(message);

        setShowExcelImport(false);
        setExcelFile(null);
        setExcelRows([]);
        setExcelErrors([]);

        await loadProducts();
    } catch (err) {
        alert(err.message || "Không thể nhập dữ liệu từ Excel.");
    } finally {
        setExcelImporting(false);
    }
}

    // Ẩn sản phẩm
    async function handleDelete(productId) {
        const confirmed = window.confirm(
            "Bạn có chắc chắn muốn ẩn sản phẩm này không?"
        );

        if (!confirmed) return;

        try {
            await deleteProduct(productId);

            alert("Đã ẩn sản phẩm thành công.");

            await loadProducts();
        } catch (err) {
            alert(err.message || "Không thể ẩn sản phẩm.");
        }
    }

    // Hiện lại sản phẩm
    async function handleRestoreProduct(productId) {
        const confirmed = window.confirm(
            "Bạn có chắc chắn muốn hiện lại sản phẩm này không?"
        );

        if (!confirmed) return;

        try {
            await restoreProduct(productId);

            alert("Đã hiện lại sản phẩm thành công.");

            await loadProducts();
        } catch (err) {
            alert(err.message || "Không thể hiện lại sản phẩm.");
        }
    }
    // ===============================
// TẢI DANH SÁCH BIẾN THỂ
// ===============================

async function loadVariants(productId) {
    try {
        setVariantLoading(true);
        setVariantError("");

        const data = await getAllProductVariants(productId);

        setVariants(Array.isArray(data) ? data : []);
    } catch (err) {
        setVariantError(
            err.message || "Không thể tải danh sách biến thể."
        );
    } finally {
        setVariantLoading(false);
    }
}

// Tải ảnh cho biến thể
async function handleUploadVariantImage(variant, file) {
    if (!file || !selectedProduct) return;

    // Kiểm tra định dạng ảnh
    const allowedTypes = [
        "image/jpeg",
        "image/png",
        "image/webp"
    ];

    if (!allowedTypes.includes(file.type)) {
        alert("Chỉ chấp nhận ảnh JPG, PNG hoặc WEBP.");
        return;
    }

    // Kiểm tra dung lượng ảnh
    if (file.size > 5 * 1024 * 1024) {
        alert("Ảnh không được vượt quá 5 MB.");
        return;
    }

    try {
        setUploadingVariantId(variant.variantId);
        setVariantError("");

        await uploadVariantImage(variant.variantId, file);

        alert(
            `Đã tải ảnh màu ${variant.color} thành công.`
        );

        // Tải lại danh sách để hiển thị ảnh mới
        await loadVariants(selectedProduct.productId);
        await loadProducts();
    } catch (err) {
        alert(err.message || "Không thể tải ảnh biến thể.");
    } finally {
        setUploadingVariantId(null);
    }
}

// Mở quản lý biến thể của sản phẩm
async function openVariantManagement(product) {
    setSelectedProduct(product);
    setVariants([]);
    setVariantFilter("active");
    setShowVariantForm(false);
    setEditingVariant(null);
    setVariantError("");

    await loadVariants(product.productId);
}

// Đóng quản lý biến thể
function closeVariantManagement() {
    if (variantSaving) return;

    setSelectedProduct(null);
    setVariants([]);
    setShowVariantForm(false);
    setEditingVariant(null);
    setVariantError("");
}


// Tách danh sách màu hoặc size từ dấu phẩy, dấu chấm phẩy hoặc xuống dòng
function parseVariantList(value) {
    return [...new Set(
        String(value || "")
            .split(/[,;\n]+/)
            .map((item) => item.trim())
            .filter(Boolean)
            .map((item) => item)
    )];
}

// Mở form thêm nhiều biến thể
function openAddVariantForm() {
    setEditingVariant(null);
    setVariantColors("");
    setSelectedVariantSizes([]);
    setVariantCombinations([]);
    setVariantImageFile(null);
    setVariantForm({ ...emptyVariantForm });
    setDefaultStockQuantity("");
    setVariantError("");
    setShowVariantForm(true);
}

// Mở form sửa một biến thể
function openEditVariantForm(variant) {
    setEditingVariant(variant);

    setVariantForm({
        color: variant.color || "",
        size: variant.size || "",
        stockQuantity: variant.stockQuantity ?? 0,
    });

    setVariantImageFile(null);
    setVariantError("");
    setShowVariantForm(true);
}

// Thay đổi dữ liệu form sửa
function handleVariantInputChange(event) {
    const { name, value } = event.target;

    setVariantForm((previous) => ({
        ...previous,
        [name]: value,
    }));
}


// Chuẩn hóa để so sánh tên màu và kích thước
function normalizeVariantValue(value) {
    return String(value || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d")
        .replace(/Đ/g, "D")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
}

// Tạo khóa duy nhất cho từng tổ hợp
function getVariantImageKey(color, size) {
    return `${normalizeVariantValue(color)}_${normalizeVariantValue(size)}`;
}

// Tạo danh sách tổ hợp màu × kích thước
function generateVariantCombinations() {
    const colors = parseVariantList(variantColors);
    const sizes = selectedVariantSizes;
    const defaultStock = Number(defaultStockQuantity);


    const errors = [];

    // Kiểm tra màu sắc trước
    if (!colors.length) {
        errors.push("Vui lòng nhập ít nhất một màu sắc.");
    }

    // Kiểm tra kích thước tiếp theo
    if (!sizes.length) {
        errors.push("Vui lòng chọn ít nhất một kích thước.");
    }

    // Cuối cùng kiểm tra số lượng tồn kho
    if (
        defaultStockQuantity.trim() === "" ||
        !Number.isInteger(defaultStock) ||
        defaultStock < 0
    ) {
        errors.push("Vui lòng nhập số lượng tồn kho hợp lệ.");
    }

    // Có lỗi thì hiển thị và dừng tạo tổ hợp
    if (errors.length > 0) {
        setVariantError(errors);
        return;
    }

    const combinations = [];

    colors.forEach((color) => {
        sizes.forEach((size) => {
            const existing = variants.find(
                (variant) =>
                    normalizeVariantValue(variant.color) ===
                        normalizeVariantValue(color) &&
                    normalizeVariantValue(variant.size) ===
                        normalizeVariantValue(size)
            );

            const oldCombination = variantCombinations.find(
                (item) =>
                    getVariantImageKey(item.color, item.size) ===
                    getVariantImageKey(color, size)
            );

            combinations.push({
    color,
    size,

    // Biến thể đã tồn tại: giữ số lượng cũ
    // Biến thể mới: lấy số lượng mặc định
    // Nếu đã chỉnh sửa dòng trước đó: giữ số lượng đã chỉnh sửa
    stockQuantity: existing
        ? Number(existing.stockQuantity ?? 0)
        : oldCombination
            ? Number(oldCombination.stockQuantity ?? defaultStockQuantity)
            : Number(defaultStockQuantity),

    imageFile: oldCombination?.imageFile || null,
    variantId: existing?.variantId || null
});
        });
    });

    setVariantCombinations(combinations);
    setVariantError("");
    setVariantImageMessage("");
}

// Cập nhật tồn kho từng dòng
function handleCombinationStockChange(index, value) {
    setVariantCombinations((previous) =>
        previous.map((item, itemIndex) =>
            itemIndex === index
                ? { ...item, stockQuantity: value }
                : item
        )
    );
}

// Chọn ảnh riêng cho từng dòng
function handleCombinationImageChange(index, file) {
    if (file && !validateVariantImage(file)) return;

    setVariantCombinations((previous) =>
        previous.map((item, itemIndex) =>
            itemIndex === index
                ? { ...item, imageFile: file || null }
                : item
        )
    );
}

// Kiểm tra ảnh
function validateVariantImage(file) {
    if (!file) return true;

    const allowedTypes = [
        "image/jpeg",
        "image/png",
        "image/webp"
    ];

    if (!allowedTypes.includes(file.type)) {
        alert(`File ${file.name}: chỉ chấp nhận JPG, PNG hoặc WEBP.`);
        return false;
    }

    if (file.size > 5 * 1024 * 1024) {
        alert(`File ${file.name}: ảnh không được vượt quá 5 MB.`);
        return false;
    }

    return true;
}

// Chọn nhiều ảnh hoặc cả thư mục
function handleBulkVariantImagesChange(event) {
    const files = Array.from(event.target.files || []);

    setBulkVariantImageFiles(files);
    setVariantImageMessage("");

    if (files.length === 0) return;

    const validFiles = files.filter(validateVariantImage);

    if (validFiles.length !== files.length) {
        setVariantImageMessage(
            "Một số file không hợp lệ. Những file hợp lệ vẫn được giữ lại."
        );
    }

    setBulkVariantImageFiles(validFiles);
}


function matchVariantImagesByFileName() {
    if (variantCombinations.length === 0) {
        alert("Hãy tạo danh sách tổ hợp trước.");
        return;
    }

    if (bulkVariantImageFiles.length === 0) {
        alert("Bạn chưa chọn ảnh.");
        return;
    }

    // Tạo bản đồ ảnh theo tên màu
    const fileMap = new Map();

    bulkVariantImageFiles.forEach((file) => {
        // Bỏ phần đuôi .jpg, .png, .webp
        const colorName = file.name.replace(/\.[^.]+$/, "");

        const colorKey = normalizeVariantValue(colorName);

        if (!colorKey) return;

        // Nếu có nhiều ảnh trùng tên màu thì lấy ảnh đầu tiên
        if (!fileMap.has(colorKey)) {
            fileMap.set(colorKey, file);
        }
    });

    let matchedCount = 0;

    // Áp dụng ảnh cho tất cả size thuộc cùng màu
    const updated = variantCombinations.map((item) => {
        const colorKey = normalizeVariantValue(item.color);
        const matchedFile = fileMap.get(colorKey);

        if (!matchedFile) return item;

        matchedCount++;

        return {
            ...item,
            imageFile: matchedFile
        };
    });

    setVariantCombinations(updated);

    const unmatchedColors = [
        ...new Set(
            variantCombinations
                .filter((item) =>
                    !fileMap.has(normalizeVariantValue(item.color))
                )
                .map((item) => item.color)
        )
    ];

    setVariantImageMessage(
        `Đã ghép ảnh cho ${matchedCount}/${variantCombinations.length} biến thể.` +
        (
            unmatchedColors.length
                ? ` Chưa có ảnh cho màu: ${unmatchedColors.join(", ")}.`
                : " Đã ghép đủ ảnh cho tất cả màu."
        )
    );
}



// Thêm nhiều biến thể hoặc cập nhật một biến thể
async function handleVariantSubmit(event) {
    event.preventDefault();

    if (variantSaving || !selectedProduct) return;

    // ==================================
    // TRƯỜNG HỢP SỬA MỘT BIẾN THỂ
    // ==================================
    if (editingVariant) {
        const variantData = {
            color: variantForm.color.trim(),
            size: variantForm.size.trim(),
            stockQuantity: Number(variantForm.stockQuantity),
        };

        if (!variantData.color || !variantData.size) {
            alert("Vui lòng nhập màu sắc và kích thước.");
            return;
        }

        if (
            !Number.isInteger(variantData.stockQuantity) ||
            variantData.stockQuantity < 0
        ) {
            alert("Số lượng tồn kho phải là số nguyên không âm.");
            return;
        }

        if (!validateVariantImage(variantImageFile)) return;

        try {
            setVariantSaving(true);
            setVariantError("");

            await updateProductVariant(
                editingVariant.variantId,
                variantData
            );

            // Nếu chọn ảnh mới, ảnh sẽ áp dụng cho toàn bộ size cùng màu
            if (variantImageFile) {
                await uploadVariantImage(
                    editingVariant.variantId,
                    variantImageFile
                );
            }

            alert("Cập nhật biến thể thành công.");

            setShowVariantForm(false);
            setEditingVariant(null);
            setVariantForm({ ...emptyVariantForm });
            setVariantImageFile(null);

            await loadVariants(selectedProduct.productId);
            await loadProducts();
        } catch (err) {
            alert(err.message || "Không thể cập nhật biến thể.");
        } finally {
            setVariantSaving(false);
        }

        return;
    }

    function validateAllVariantImages() {
    return variantCombinations.every((item) =>
        validateVariantImage(item.imageFile)
    );
}
    // ==================================
    // TRƯỜNG HỢP THÊM NHIỀU BIẾN THỂ
    // ==================================

    if (variantCombinations.length === 0) {
        alert("Vui lòng tạo danh sách tổ hợp màu và kích thước trước.");
        return;
    }

    // Kiểm tra số lượng tồn kho
    const invalidCombination = variantCombinations.find(
        (item) =>
            !Number.isInteger(Number(item.stockQuantity)) ||
            Number(item.stockQuantity) < 0
    );

    if (invalidCombination) {
        alert(
            `Số lượng tồn kho của ${invalidCombination.color} - ${invalidCombination.size} không hợp lệ.`
        );
        return;
    }

    if (!validateAllVariantImages()) return;

    const confirmed = window.confirm(
        `Bạn chuẩn bị xử lý ${variantCombinations.length} tổ hợp màu và kích thước. Tiếp tục?`
    );

    if (!confirmed) return;

    try {
        setVariantSaving(true);
        setVariantError("");

        let createdCount = 0;
        let restoredCount = 0;
        let skippedCount = 0;
        const errors = [];

        // Lưu ID biến thể đại diện cho mỗi màu để upload ảnh một lần
        const combinationVariantIds = {};

        for (const combination of variantCombinations) {
            const color = combination.color.trim();
            const size = combination.size.trim();

            const existing = variants.find(
                (variant) =>
                    normalizeVariantValue(variant.color) ===
                        normalizeVariantValue(color) &&
                    normalizeVariantValue(variant.size) ===
                        normalizeVariantValue(size)
            );

            try {
                // Tạo khóa riêng cho từng màu + kích thước
    const combinationKey = getVariantImageKey(color, size);

    if (existing) {
        // Nếu đã tồn tại và đang hoạt động: không tạo trùng
        if (existing.isActive) {
            skippedCount++;

            // Ghi nhận ID chính xác của tổ hợp này
            combinationVariantIds[combinationKey] =
                existing.variantId;

            // Cho phép cập nhật tồn kho theo giá trị vừa nhập
            if (
                Number(existing.stockQuantity) !==
                Number(combination.stockQuantity)
            ) {
                await updateProductVariant(
                    existing.variantId,
                    {
                        color,
                        size,
                        stockQuantity: Number(
                            combination.stockQuantity
                        ),
                    }
                );
            }

            continue;
        }

        // Nếu đã tồn tại nhưng bị ẩn: khôi phục
        await restoreProductVariant(existing.variantId);

        // Cập nhật tồn kho theo giá trị vừa nhập
        await updateProductVariant(
            existing.variantId,
            {
                color,
                size,
                stockQuantity: Number(
                    combination.stockQuantity
                ),
            }
        );

        restoredCount++;

        // Ghi nhận ID chính xác của tổ hợp đã khôi phục
        combinationVariantIds[combinationKey] =
            existing.variantId;

        continue;
    }


                // Tạo biến thể mới
                const result = await createProductVariant(
                    selectedProduct.productId,
                    {
                        color,
                        size,
                        stockQuantity: Number(
                            combination.stockQuantity
                        ),
                    }
                );

                const newVariantId = result?.variant?.variantId;

                if (!newVariantId) {
                    throw new Error(
                        `API không trả về mã biến thể cho ${color} - ${size}.`
                    );
                }
                // Ghi nhận ID chính xác của tổ hợp màu + size
combinationVariantIds[combinationKey] = newVariantId;

createdCount++;
                if (!colorVariantIds[color]) {
                    colorVariantIds[color] = newVariantId;
                }
            } catch (err) {
                errors.push(
                    `${color} - ${size}: ${err.message || "Lỗi không xác định"}`
                );
            }
        }

        // ==================================
// TẢI ẢNH CHO TỪNG TỔ HỢP MÀU + SIZE
// ==================================

for (const combination of variantCombinations) {
    // Ảnh được chọn riêng cho dòng này.
    // Nếu chọn ảnh hàng loạt theo tên màu,
    // hàm matchVariantImagesByFileName đã gán cùng ảnh
    // cho tất cả size thuộc màu đó.
    const imageFile = combination.imageFile;

    if (!imageFile) continue;

    const combinationKey = getVariantImageKey(
        combination.color,
        combination.size
    );

    const variantId = combinationVariantIds[combinationKey];

    if (!variantId) {
        errors.push(
            `Không tìm thấy biến thể ${combination.color} - ${combination.size}.`
        );
        continue;
    }

    try {
        await uploadVariantImage(variantId, imageFile);
    } catch (err) {
        errors.push(
            `Ảnh màu ${combination.color}, size ${combination.size}: ${
                err.message || "Tải ảnh thất bại"
            }`
        );
    }
}

        await loadVariants(selectedProduct.productId);
        await loadProducts();

        setShowVariantForm(false);
        setVariantColors("");
        setSelectedVariantSizes([]);
        setVariantCombinations([]);
        setVariantForm({ ...emptyVariantForm });

        const summary =
            `Hoàn tất xử lý biến thể.\n\n` +
            `Đã tạo mới: ${createdCount}\n` +
            `Đã khôi phục: ${restoredCount}\n` +
            `Đã bỏ qua biến thể đang hoạt động: ${skippedCount}`;

        if (errors.length > 0) {
            alert(
                summary +
                `\n\nCó ${errors.length} lỗi:\n- ` +
                errors.join("\n- ")
            );
        } else {
            alert(summary);
        }
    } catch (err) {
        alert(err.message || "Không thể xử lý danh sách biến thể.");
    } finally {
        setVariantSaving(false);
    }
}
// Ẩn biến thể
async function handleDeleteVariant(variantId) {
    const confirmed = window.confirm(
        "Bạn có chắc chắn muốn ẩn biến thể này không?"
    );

    if (!confirmed) return;

    try {
        await deleteProductVariant(variantId);

        alert("Đã ẩn biến thể thành công.");

        await loadVariants(selectedProduct.productId);
        await loadProducts();
    } catch (err) {
        alert(err.message || "Không thể ẩn biến thể.");
    }
}

// Khôi phục biến thể
async function handleRestoreVariant(variantId) {
    const confirmed = window.confirm(
        "Bạn có chắc chắn muốn khôi phục biến thể này không?"
    );

    if (!confirmed) return;

    try {
        await restoreProductVariant(variantId);

        alert("Khôi phục biến thể thành công.");

        await loadVariants(selectedProduct.productId);
        await loadProducts();
    } catch (err) {
        alert(err.message || "Không thể khôi phục biến thể.");
    }
}
// ===============================
// TẢI DANH SÁCH ĐƠN HÀNG
// ===============================

async function loadOrders() {
    try {
        setOrderLoading(true);
        setOrderError("");

        const data = await getAllOrdersAdmin();

        setOrders(Array.isArray(data) ? data : []);
    } catch (err) {
        setOrderError(
            err.message || "Không thể tải danh sách đơn hàng."
        );
    } finally {
        setOrderLoading(false);
    }
}

// Tự động tải đơn hàng khi mở mục quản lý đơn hàng
useEffect(() => {
    if (activeMenu === "orders") {
        loadOrders();
    }
}, [activeMenu]);

// Lọc và tìm kiếm đơn hàng
const filteredOrders = orders.filter((order) => {
    const keyword = orderSearch.trim().toLowerCase();

    const matchesSearch =
        !keyword ||
        String(order.orderCode || "").toLowerCase().includes(keyword) ||
        String(order.customerName || "").toLowerCase().includes(keyword) ||
        String(order.phone || "").toLowerCase().includes(keyword);

    const matchesStatus =
        orderStatusFilter === "all" ||
        order.status === orderStatusFilter;

    return matchesSearch && matchesStatus;
});

// Chuyển mã trạng thái sang tiếng Việt
function getOrderStatusLabel(status) {
    const statusMap = {
        Pending: "Chờ xác nhận",
        Confirmed: "Đã xác nhận",
        Preparing: "Đang chuẩn bị hàng",
        Shipping: "Đang giao",
        Completed: "Hoàn thành",
        Cancelled: "Đã hủy"
    };

    return statusMap[status] || status || "Không xác định";
}

// Định dạng ngày đặt hàng
function formatOrderDate(date) {
    if (!date) return "—";

    return new Date(date).toLocaleString("vi-VN");
}

// Xem chi tiết đơn hàng
async function openOrderDetail(orderId) {
    try {
        setOrderDetailLoading(true);
        setSelectedOrder(null);
        setOrderError("");

        const data = await getOrderDetailAdmin(orderId);

        setSelectedOrder(data);
    } catch (err) {
        alert(err.message || "Không thể tải chi tiết đơn hàng.");
    } finally {
        setOrderDetailLoading(false);
    }
}

// Đóng chi tiết đơn hàng
function closeOrderDetail() {
    if (updatingOrderId !== null) return;

    setSelectedOrder(null);
}

// Cập nhật trạng thái đơn hàng
async function handleUpdateOrderStatus(order, newStatus) {
    if (!newStatus || newStatus === order.status) return;

    const confirmed = window.confirm(
        `Bạn có chắc chắn muốn chuyển đơn hàng ${order.orderCode} sang trạng thái "${getOrderStatusLabel(newStatus)}" không?`
    );

    if (!confirmed) return;

    try {
        setUpdatingOrderId(order.orderId);
        setOrderError("");

        await updateOrderStatusAdmin(
            order.orderId,
            newStatus
        );

        alert("Cập nhật trạng thái đơn hàng thành công.");

        await loadOrders();

        // Nếu đang mở chi tiết đơn hàng thì tải lại chi tiết
        if (selectedOrder?.orderId === order.orderId) {
            const refreshedOrder = await getOrderDetailAdmin(
                order.orderId
            );

            setSelectedOrder(refreshedOrder);
        }
    } catch (err) {
        alert(
            err.message || "Không thể cập nhật trạng thái đơn hàng."
        );
    } finally {
        setUpdatingOrderId(null);
    }
}
const handleConfirmPayment = async (order) => {
    const confirmed = window.confirm(
        `Bạn xác nhận đã nhận được tiền chuyển khoản của đơn hàng ${order.orderCode || order.orderId}?`
    );

    if (!confirmed) return;

    try {
        setUpdatingOrderId(order.orderId);

        await confirmPaymentAdmin(order.orderId);

        alert("Đã xác nhận nhận tiền thành công!");

        await loadOrders();
        await openOrderDetail(order.orderId);
    } catch (error) {
        alert(error.message || "Có lỗi khi xác nhận thanh toán.");
    } finally {
        setUpdatingOrderId(null);
    }
};
// Tải danh sách tài khoản
async function loadUsers() {
    try {
        setUserLoading(true);
        setUserError("");

        const status =
            userStatusFilter === "all" ? "" : userStatusFilter;

        const data = await getAllUsersAdmin(userSearch, status);

        setUsers(Array.isArray(data) ? data : []);
    } catch (err) {
        setUserError(
            err.message || "Không thể tải danh sách tài khoản."
        );
    } finally {
        setUserLoading(false);
    }
}

// Tự động tải lại khi mở mục tài khoản
useEffect(() => {
    if (activeMenu === "accounts") {
        loadUsers();
    }
}, [activeMenu, userStatusFilter]);

// Khóa hoặc mở khóa tài khoản
async function handleToggleUserStatus(user) {
    const action = user.isActive ? "khóa" : "mở khóa";

    const confirmed = window.confirm(
        `Bạn có chắc chắn muốn ${action} tài khoản "${user.fullName}" không?`
    );

    if (!confirmed) return;

    try {
        setUpdatingUserId(user.userId);

        await updateUserStatusAdmin(
            user.userId,
            !user.isActive
        );

        alert(
            user.isActive
                ? "Đã khóa tài khoản thành công."
                : "Đã mở khóa tài khoản thành công."
        );

        await loadUsers();
    } catch (err) {
        alert(err.message || "Không thể cập nhật trạng thái tài khoản.");
    } finally {
        setUpdatingUserId(null);
    }
}

// Mở form đặt lại mật khẩu
function handleResetUserPassword(user) {
    setSelectedResetUser(user);
    setNewPassword("");
    setConfirmPassword("");
    setResetPasswordError("");
    setShowResetPasswordModal(true);
}

// Xác nhận đặt lại mật khẩu
async function submitResetUserPassword() {
    if (!newPassword.trim()) {
        setResetPasswordError("Vui lòng nhập mật khẩu mới.");
        return;
    }

    if (newPassword.length < 6) {
        setResetPasswordError("Mật khẩu phải có ít nhất 6 ký tự.");
        return;
    }

    if (newPassword !== confirmPassword) {
        setResetPasswordError("Mật khẩu xác nhận không khớp.");
        return;
    }

    try {
        setUpdatingUserId(selectedResetUser.userId);
        setResetPasswordError("");

        await resetUserPasswordAdmin(selectedResetUser.userId, {
            newPassword,
            confirmPassword
        });

        alert("Đặt lại mật khẩu thành công!");

        setShowResetPasswordModal(false);
        setSelectedResetUser(null);
        setNewPassword("");
        setConfirmPassword("");
    } catch (err) {
        setResetPasswordError(
            err.message || "Không thể đặt lại mật khẩu."
        );
    } finally {
        setUpdatingUserId(null);
    }
}

    // Nội dung từng mục quản trị
    function renderContent() {
        switch (activeMenu) {
            case "profile":
    return (
        <ProfilePage
            role="admin"
            onBack={() => setActiveMenu("overview")}
            onProfileUpdated={onProfileUpdated}
        />
    );
            case "overview":
                return (
                    <>  
<section className="admin-overview">
    <div className="admin-overview-header">
        <h2>Thống kê hoạt động kinh doanh</h2>
        <p>
            Theo dõi tình hình kinh doanh của cửa hàng So-Cool.
        </p>
    </div>

    <AdminStatistics
        statistics={statistics}
        loading={statisticsLoading}
        error={statisticsError}
        onRetry={() => loadAdminStatistics("", "", "week")}
        onFilterChange={(fromDate, toDate, period) =>
             loadAdminStatistics(fromDate, toDate, period)
        }
    />
</section>

                    </>
                );

            case "products":
                return (
                    <section className="admin-product-section">
                        {/* Thanh tiêu đề và nút chức năng */}
<div className="admin-product-toolbar">
    <h2>Danh sách sản phẩm</h2>

    <div className="admin-product-toolbar-actions">
        <button
            type="button"
            className="admin-btn-excel"
            onClick={openExcelImport}
        >
            <i className="fas fa-file-excel"></i>
            {" "}Nhập từ Excel
        </button>

        <button
            type="button"
            className="admin-btn-add"
            onClick={openAddForm}
        >
            + Thêm sản phẩm
        </button>
    </div>
</div>

{showExcelImport && (
    <div
        className="admin-excel-overlay"
        onClick={closeExcelImport}
    >
        <div
            className="admin-excel-modal"
            onClick={(event) => event.stopPropagation()}
        >
            {/* TIÊU ĐỀ MODAL */}
            <div className="admin-excel-modal-header">
                <div>
                    <h2>Nhập sản phẩm từ Excel</h2>
                    <p>
                        Tải file mẫu, điền thông tin sản phẩm và biến thể,
                        sau đó tải file lên để nhập vào hệ thống.
                    </p>
                </div>

                <button
    type="button"
    className="admin-excel-close"
    onClick={closeExcelImport}
    disabled={excelImporting}
    aria-label="Đóng"
>
    &times;
</button>
            </div>

            {/* NỘI DUNG MODAL */}
            <div className="admin-excel-modal-body">

                <div className="admin-excel-panel">
                    <div className="admin-excel-panel-header">
                        <div>
                            <h3>Nhập sản phẩm từ Excel</h3>
                            <p>
                                Thực hiện lần lượt 4 bước để nhập dữ liệu.
                            </p>
                        </div>

                        <span className="admin-excel-badge">
                            Excel .xlsx
                        </span>
                    </div>

                    {/* BƯỚC 1 */}
                    <div className="admin-excel-step">
                        <div className="admin-excel-step-title">
                            <span className="admin-excel-step-number">1</span>
                            <div>
                                <strong>Tải file Excel mẫu</strong>
                                <p>
                                    Sử dụng file mẫu để đảm bảo đúng cấu trúc dữ liệu.
                                </p>
                            </div>
                        </div>

                        <button
                            type="button"
                            className="admin-btn-excel"
                            onClick={downloadExcelTemplate}
                            disabled={excelImporting}
                        >
                            Tải file Excel mẫu
                        </button>
                    </div>

                    {/* BƯỚC 2 */}
                    <div className="admin-excel-step">
                        <div className="admin-excel-step-title">
                            <span className="admin-excel-step-number">2</span>
                            <div>
                                <strong>Chọn file Excel</strong>
                                <p>
                                    Chọn file .xlsx đã điền dữ liệu từ máy tính.
                                </p>
                            </div>
                        </div>

                        <input
                            id="excelProductFile"
                            type="file"
                            accept=".xlsx"
                            onChange={handleExcelFileChange}
                            disabled={excelLoading || excelImporting}
                        />

                        {excelFile && (
                            <p className="admin-excel-selected-file">
                                File đã chọn: <strong>{excelFile.name}</strong>
                            </p>
                        )}

                        {excelLoading && (
                            <p className="admin-loading">
                                Đang đọc dữ liệu Excel...
                            </p>
                        )}
                    </div>

                    {/* BƯỚC 3 */}
                    <div className="admin-excel-step">
                        <div className="admin-excel-step-title">
                            <span className="admin-excel-step-number">3</span>
                            <div>
                                <strong>Xem trước dữ liệu</strong>
                                <p>
                                    Kiểm tra thông tin sản phẩm và biến thể trước khi nhập.
                                </p>
                            </div>
                        </div>

                        {excelRows.length > 0 ? (
                            <>
                                <div className="admin-excel-summary">
                                    Đọc được <strong>{excelRows.length}</strong> dòng hợp lệ.
                                </div>

                                <div className="admin-table-wrapper admin-excel-preview">
                                    <table className="admin-product-table">
                                        <thead>
                                            <tr>
                                                <th>STT</th>
                                                <th>Tên sản phẩm</th>
                                                <th>Giá</th>
                                                <th>Danh mục</th>
                                                <th>Màu sắc</th>
                                                <th>Kích thước</th>
                                                <th>Tồn kho</th>
                                            </tr>
                                        </thead>

                                        <tbody>
                                            {excelRows.map((row, index) => (
                                                <tr key={index}>
                                                    <td>{index + 1}</td>
                                                    <td>{row.productName}</td>
                                                    <td>
                                                        {row.price.toLocaleString("vi-VN")} ₫
                                                    </td>
                                                    <td>{row.categoryId}</td>
                                                    <td>{row.color}</td>
                                                    <td>{row.size}</td>
                                                    <td>{row.stockQuantity}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </>
                        ) : (
                            <p className="admin-excel-empty">
                                Chưa có dữ liệu. Vui lòng chọn file Excel để xem trước.
                            </p>
                        )}

                        {excelErrors.length > 0 && (
                            <div className="admin-excel-errors">
                                <strong>Các lỗi cần kiểm tra:</strong>

                                <ul>
                                    {excelErrors.map((message, index) => (
                                        <li key={index}>{message}</li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </div>

                    {/* BƯỚC 4 */}
                    <div className="admin-excel-step admin-excel-final-step">
                        <div className="admin-excel-step-title">
                            <span className="admin-excel-step-number">4</span>
                            <div>
                                <strong>Xác nhận nhập dữ liệu</strong>
                                <p>
                                    Dữ liệu sẽ được gửi lên hệ thống So-Cool sau khi xác nhận.
                                </p>
                            </div>
                        </div>
                        {/* Thống kê dữ liệu Excel */}
<div className="excel-import-summary">
    <div className="excel-summary-item success">
        <span>Biến thể hợp lệ</span>
        <strong>{excelRows.length}</strong>
    </div>

    <div className="excel-summary-item error">
        <span>Dòng Excel bị lỗi</span>
        <strong>{excelErrors.length}</strong>
    </div>
</div>

{/* Danh sách lỗi */}
{excelErrors.length > 0 && (
    <div className="excel-error-list">
        <h4>Danh sách dòng bị lỗi</h4>

        {excelErrors.map((error, index) => (
            <div key={index} className="excel-error-item">
                {error}
            </div>
        ))}

        <p>
            Các dòng bị lỗi sẽ được bỏ qua.
            Bạn vẫn có thể nhập những dòng hợp lệ.
        </p>
    </div>
)}

                       <div className="excel-import-actions">
    <button
        type="button"
        className="excel-import-confirm-btn"
        onClick={handleExcelImport}
        disabled={
            excelLoading ||
            excelImporting ||
            excelRows.length === 0
        }
    >
        {excelImporting
            ? "Đang nhập dữ liệu..."
            : `Xác nhận nhập ${excelRows.length} biến thể`}
    </button>
</div>
                    </div>
                </div>
            </div>

            {/* CHÂN MODAL */}
            <div className="admin-excel-modal-footer">
                <button
    type="button"
    className="admin-btn-cancel"
    onClick={closeExcelImport}
    disabled={excelImporting}
>
    Đóng
</button>
            </div>
        </div>
    </div>
)}


                        {/* Bộ lọc sản phẩm */}
                        <div className="admin-product-filters">
                            <button
                                type="button"
                                className={
                                    productFilter === "active"
                                        ? "selected"
                                        : ""
                                }
                                onClick={() => setProductFilter("active")}
                            >
                                Đang hiển thị
                            </button>

                            <button
                                type="button"
                                className={
                                    productFilter === "hidden"
                                        ? "selected"
                                        : ""
                                }
                                onClick={() => setProductFilter("hidden")}
                            >
                                Đã ẩn
                            </button>
                        </div>
                        {/* Lọc theo danh mục và sắp xếp */}
<div className="admin-product-category-filters">
    <div className="admin-filter-group">
        <label htmlFor="productCategoryFilter">
            Lọc theo danh mục
        </label>

        <select
            id="productCategoryFilter"
            value={productCategoryFilter}
            onChange={(e) =>
                setProductCategoryFilter(e.target.value)
            }
        >
            <option value="all">Tất cả danh mục</option>

            {activeCategories.map((category) => (
                <option
                    key={category.categoryId}
                    value={String(category.categoryId)}
                >
                    {category.categoryName}
                </option>
            ))}
        </select>
    </div>

    <div className="admin-filter-group">
        <label htmlFor="productSort">
            Sắp xếp sản phẩm
        </label>

        <select
            id="productSort"
            value={productSort}
            onChange={(e) => setProductSort(e.target.value)}
        >
            <option value="id-asc">Mã sản phẩm tăng dần</option>
            <option value="id-desc">Mã sản phẩm giảm dần</option>
            <option value="name-asc">Tên A - Z</option>
            <option value="name-desc">Tên Z - A</option>
            <option value="price-asc">Giá thấp đến cao</option>
            <option value="price-desc">Giá cao đến thấp</option>
            <option value="stock-asc">Tồn kho thấp đến cao</option>
            <option value="stock-desc">Tồn kho cao đến thấp</option>
            <option value="newest">Mới nhất</option>
        </select>
    </div>
</div>

                        {/* Thông báo lỗi */}
                        {error && (
                            <p className="admin-error">{error}</p>
                        )}

                        {/* Bảng sản phẩm */}
                        {loading ? (
                            <p className="admin-loading">
                                Đang tải danh sách sản phẩm...
                            </p>
                        ) : (
                            <div className="admin-table-wrapper">
                                <table className="admin-product-table">
                                    <thead>
                                        <tr>
                                            <th>Mã</th>
                                            <th>Ảnh</th>
                                            <th>Tên sản phẩm</th>
                                            <th>Giá</th>
                                            <th>Tồn kho</th>
                                            <th>Thao tác</th>
                                        </tr>
                                    </thead>

                                    <tbody>
                                        {filteredProducts.length === 0 ? (
                                            <tr>
                                                <td colSpan="7">
                                                    {productFilter === "active"
                                                        ? "Chưa có sản phẩm đang hiển thị."
                                                        : "Chưa có sản phẩm nào bị ẩn."}
                                                </td>
                                            </tr>
                                        ) : (
                                            filteredProducts.map((product) => (
                                                <tr key={product.productId}>
                                                    <td>
                                                        {product.productId}
                                                    </td>

                                                    <td>
                                                        {product.imageUrl ? (
    <img
        src={getProductImageUrl(product.imageUrl)}
        alt={product.productName}
        className="admin-product-image"
        onError={(event) => {
            event.currentTarget.onerror = null;
            event.currentTarget.style.display = "none";
        }}
    />
) : (
    <span className="admin-no-image">
        Chưa có ảnh
    </span>
)}
                                                    </td>

                                                    <td>
                                                        {product.productName}
                                                    </td>

                                                    <td>
                                                        {Number(
                                                            product.price
                                                        ).toLocaleString("vi-VN")}{" "}
                                                        ₫
                                                    </td>

                                                    <td>
                                                        {product.stockQuantity}
                                                    </td>

                                                    <td>
                                                        <div className="admin-product-actions">
                                                            <button
                                                                type="button"
                                                                className="admin-btn-edit"
                                                                onClick={() =>
                                                                    openEditForm(product)
                                                                }
                                                            >
                                                                Sửa
                                                            </button>
                                                            <button
    type="button"
    className="admin-btn-variant"
    onClick={() => openVariantManagement(product)}
    disabled={!product.isActive}
>
    Biến thể
</button>

                                                            {product.isActive ? (
                                                                <button
                                                                    type="button"
                                                                    className="admin-btn-hide"
                                                                    onClick={() =>
                                                                        handleDelete(
                                                                            product.productId
                                                                        )
                                                                    }
                                                                >
                                                                    Ẩn
                                                                </button>
                                                            ) : (
                                                                <button
                                                                    type="button"
                                                                    className="admin-btn-restore"
                                                                    onClick={() =>
                                                                        handleRestoreProduct(
                                                                            product.productId
                                                                        )
                                                                    }
                                                                >
                                                                    Hiện lại
                                                                </button>
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {/* Form thêm / sửa sản phẩm */}
                        {showForm && (
                            <div className="admin-form-overlay">
                                <form
                                    className="admin-product-form"
                                    onSubmit={handleSubmit}
                                >
                                    <h2>
                                        {editingProduct
                                            ? "Cập nhật sản phẩm"
                                            : "Thêm sản phẩm"}
                                    </h2>

                                    <label htmlFor="productName">
                                        Tên sản phẩm *
                                    </label>
                                    <input
                                        id="productName"
                                        name="productName"
                                        value={formData.productName}
                                        onChange={handleInputChange}
                                        required
                                        maxLength="200"
                                        placeholder="Nhập tên sản phẩm"
                                    />

                                    <label htmlFor="price">
                                        Giá bán *
                                    </label>
                                    <input
                                        id="price"
                                        type="number"
                                        name="price"
                                        value={formData.price}
                                        onChange={handleInputChange}
                                        min="0"
                                        step="1000"
                                        required
                                        placeholder="Nhập giá bán"
                                    />

                                    <label htmlFor="stockQuantity">
                                        Số lượng tồn kho *
                                    </label>
                                    <input
                                        id="stockQuantity"
                                        type="number"
                                        name="stockQuantity"
                                        value={formData.stockQuantity}
                                        onChange={handleInputChange}
                                        min="0"
                                        step="1"
                                        required
                                        placeholder="Nhập số lượng tồn kho"
                                    />

                                    <label htmlFor="imageUrl">
                                        Đường dẫn ảnh
                                    </label>
                                    <input
                                        id="imageUrl"
                                        name="imageUrl"
                                        value={formData.imageUrl}
                                        onChange={handleInputChange}
                                        maxLength="500"
                                        placeholder="/images/ten-anh.jpg"
                                    />

                                    <label htmlFor="categoryId">
    Danh mục
</label>

<select
    id="categoryId"
    name="categoryId"
    value={formData.categoryId}
    onChange={handleInputChange}
    disabled={activeCategoryLoading}
>
    <option value="">
        {activeCategoryLoading
            ? "Đang tải danh mục..."
            : "-- Chọn danh mục --"}
    </option>

    {activeCategories.map((category) => (
        <option
            key={category.categoryId}
            value={category.categoryId}
        >
            {category.categoryName}
        </option>
    ))}
</select>

                                    {/* Hai nút trong form */}
                                    <div className="admin-form-actions">
                                        <button
                                            type="button"
                                            className="admin-btn-cancel"
                                            onClick={closeForm}
                                            disabled={saving}
                                        >
                                            Hủy
                                        </button>

                                        <button
                                            type="submit"
                                            className="admin-btn-save"
                                            disabled={saving}
                                        >
                                            {saving
                                                ? "Đang lưu..."
                                                : editingProduct
                                                    ? "Lưu thay đổi"
                                                    : "Thêm sản phẩm"}
                                        </button>
                                    </div>
                                </form>
                            </div>
                        )}


{/* FORM THÊM NHIỀU SẢN PHẨM */}
{showBulkProductForm && (
    <div className="admin-form-overlay">
        <form
            className="admin-product-form admin-bulk-product-form"
            onSubmit={handleBulkProductSubmit}
        >
            <h2>Thêm nhiều sản phẩm</h2>

            <p className="admin-bulk-description">
                Nhập thông tin sản phẩm theo từng dòng.
                Bạn có thể thêm hoặc xóa dòng tùy ý.
            </p>

            <div className="admin-bulk-toolbar">
                <strong>
                    Danh sách sản phẩm ({bulkProductRows.length})
                </strong>

                <button
                    type="button"
                    className="admin-btn-add"
                    onClick={addBulkProductRow}
                    disabled={bulkProductSaving}
                >
                    + Thêm dòng
                </button>
            </div>

            <div className="admin-bulk-rows">
{bulkProductRows.map((row, index) => {
    const isExpanded = expandedProductId === row.rowId;

    return (
        <div
            className={`admin-bulk-row ${isExpanded ? "expanded" : "collapsed"}`}
            key={row.rowId}
        >
            <div className="admin-bulk-row-header">
                <button
                    type="button"
                    className="admin-bulk-toggle"
                    onClick={() =>
                        setExpandedProductId(
                            isExpanded ? null : row.rowId
                        )
                    }
                >
                    <span>
                        {isExpanded ? "▼" : "▶"} Sản phẩm {index + 1}
                    </span>

                    <span className="admin-bulk-summary">
                        {row.productName.trim() || "Chưa nhập tên sản phẩm"}
                    </span>
                </button>

                <button
                    type="button"
                    className="admin-btn-hide"
                    onClick={() => removeBulkProductRow(row.rowId)}
                    disabled={bulkProductSaving}
                >
                    Xóa
                </button>
            </div>

            {isExpanded && (
                <div className="admin-bulk-row-content">
                    <label>Tên sản phẩm *</label>
                    <input
                        value={row.productName}
                        onChange={(event) =>
                            handleBulkProductChange(
                                row.rowId,
                                "productName",
                                event.target.value
                            )
                        }
                        maxLength="200"
                        placeholder="Ví dụ: Áo thun nam"
                        required
                        disabled={bulkProductSaving}
                    />

                    <div className="admin-bulk-grid">
                        <div>
                            <label>Giá bán *</label>
                            <input
                                type="number"
                                min="0"
                                step="1000"
                                value={row.price}
                                onChange={(event) =>
                                    handleBulkProductChange(
                                        row.rowId,
                                        "price",
                                        event.target.value
                                    )
                                }
                                placeholder="Ví dụ: 250000"
                                required
                                disabled={bulkProductSaving}
                            />
                        </div>

                        <div>
                            <label>Số lượng tồn kho *</label>
                            <input
                                type="number"
                                min="0"
                                step="1"
                                value={row.stockQuantity}
                                onChange={(event) =>
                                    handleBulkProductChange(
                                        row.rowId,
                                        "stockQuantity",
                                        event.target.value
                                    )
                                }
                                placeholder="Ví dụ: 50"
                                required
                                disabled={bulkProductSaving}
                            />
                        </div>
                    </div>

                    <label>Danh mục</label>
                    <select
                        value={row.categoryId}
                        onChange={(event) =>
                            handleBulkProductChange(
                                row.rowId,
                                "categoryId",
                                event.target.value
                            )
                        }
                        disabled={
                            bulkProductSaving ||
                            activeCategoryLoading
                        }
                    >
                        <option value="">-- Chọn danh mục --</option>

                        {activeCategories.map((category) => (
                            <option
                                key={category.categoryId}
                                value={category.categoryId}
                            >
                                {category.categoryName}
                            </option>
                        ))}
                    </select>

                    <label>Đường dẫn ảnh</label>
                    <input
                        value={row.imageUrl}
                        onChange={(event) =>
                            handleBulkProductChange(
                                row.rowId,
                                "imageUrl",
                                event.target.value
                            )
                        }
                        maxLength="500"
                        placeholder="/images/ten-anh.jpg"
                        disabled={bulkProductSaving}
                    />
                </div>
            )}
        </div>
    );
})}
            </div>

            {bulkProductError && (
                <pre className="admin-bulk-error">
                    {bulkProductError}
                </pre>
            )}

            <div className="admin-form-actions">
                <button
                    type="button"
                    className="admin-btn-cancel"
                    onClick={closeBulkProductForm}
                    disabled={bulkProductSaving}
                >
                    Hủy
                </button>

                <button
                    type="submit"
                    className="admin-btn-save"
                    disabled={
                        bulkProductSaving ||
                        bulkProductRows.length === 0
                    }
                >
                    {bulkProductSaving
                        ? "Đang lưu..."
                        : `Lưu ${bulkProductRows.length} sản phẩm`}
                </button>
            </div>
        </form>
    </div>
)}


                        {/* ===============================
    QUẢN LÝ BIẾN THỂ SẢN PHẨM
================================ */}

{selectedProduct && (
    <div className="admin-form-overlay">
        <section className="admin-variant-panel">

            <div className="admin-variant-header">
                <div>
                    <h2>Quản lý biến thể</h2>
                    <p>
                        Sản phẩm: {selectedProduct.productName}
                    </p>
                    <small>
                        Mã sản phẩm: {selectedProduct.productId}
                    </small>
                </div>

                <button
                    type="button"
                    className="admin-variant-close"
                    onClick={closeVariantManagement}
                    disabled={variantSaving}
                >
                    ×
                </button>
            </div>

            <div className="admin-variant-toolbar">
                <div className="admin-product-filters">
                    <button
                        type="button"
                        className={
                            variantFilter === "active" ? "selected" : ""
                        }
                        onClick={() => setVariantFilter("active")}
                    >
                        Đang hoạt động
                    </button>

                    <button
                        type="button"
                        className={
                            variantFilter === "hidden" ? "selected" : ""
                        }
                        onClick={() => setVariantFilter("hidden")}
                    >
                        Đã ẩn
                    </button>
                </div>

                <button
                    type="button"
                    className="admin-btn-add"
                    onClick={openAddVariantForm}
                >
                    + Thêm biến thể
                </button>
            </div>


            {variantLoading ? (
                <p className="admin-loading">
                    Đang tải danh sách biến thể...
                </p>
            ) : (
                <div className="admin-table-wrapper">
                    <table className="admin-product-table">
                        <thead>
                            <tr>
                                <th>Mã biến thể</th>
                                <th>Ảnh</th>
                                <th>Kích thước</th>
                                <th>Màu sắc</th>
                                <th>Tồn kho</th>
                                <th>SKU</th>
                                <th>Thao tác</th>
                            </tr>
                        </thead>

                        <tbody>
                            {variants.filter((variant) =>
                                variantFilter === "active"
                                    ? variant.isActive
                                    : !variant.isActive
                            ).length === 0 ? (
                                <tr>
                                    <td colSpan="7">
                                        Không có biến thể nào.
                                    </td>
                                </tr>
                            ) : (
                                variants
                                    .filter((variant) =>
                                        variantFilter === "active"
                                            ? variant.isActive
                                            : !variant.isActive
                                    )
                                    .map((variant) => (
                                        <tr key={variant.variantId}>
                                            <td>{variant.variantId}</td>
                                            {/* Ảnh biến thể */}
    <td>
    
<img
    src={getVariantImageUrl(selectedProduct, variant)}
    alt={`${selectedProduct.productName} - ${variant.color}`}
    className="admin-variant-image"
    onError={(event) => {
        // Nếu ảnh biến thể hoặc ảnh theo màu bị lỗi
        // thì chuyển sang ảnh đại diện sản phẩm
        event.currentTarget.onerror = null;

        event.currentTarget.src = getProductImageUrl(
            selectedProduct.imageUrl
        );
    }}
/>

</td>
                                            <td>{variant.size}</td>
                                            <td>{variant.color}</td>
                                            <td>{variant.stockQuantity}</td>
                                            <td>{variant.sku || "—"}</td>

                                            <td>
                                                <div className="admin-product-actions">
                                                    {variant.isActive ? (
                                                        <>
                                                            <button
                                                                type="button"
                                                                className="admin-btn-edit"
                                                                onClick={() =>
                                                                    openEditVariantForm(variant)
                                                                }
                                                            >
                                                                Sửa
                                                            </button>

                                                            <button
                                                                type="button"
                                                                className="admin-btn-hide"
                                                                onClick={() =>
                                                                    handleDeleteVariant(
                                                                        variant.variantId
                                                                    )
                                                                }
                                                            >
                                                                Ẩn
                                                            </button>
                                                        </>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            className="admin-btn-restore"
                                                            onClick={() =>
                                                                handleRestoreVariant(
                                                                    variant.variantId
                                                                )
                                                            }
                                                        >
                                                            Khôi phục
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                            )}
                        </tbody>
                    </table>
                </div>
            )}

            {/* FORM THÊM / SỬA BIẾN THỂ */}
{showVariantForm && (
    <div className="admin-variant-form-overlay">
        <form
            className="admin-product-form admin-variant-multi-form"
            onSubmit={handleVariantSubmit}
        >
        
            <h2>
                {editingVariant
                    ? "Cập nhật biến thể"
                    : "Thêm nhiều biến thể"}
            </h2>

            {editingVariant ? (
                <>
                    {/* FORM SỬA MỘT BIẾN THỂ */}
                    <label htmlFor="variantColor">
                        Màu sắc *
                    </label>
                    <input
                        id="variantColor"
                        name="color"
                        value={variantForm.color}
                        onChange={handleVariantInputChange}
                        maxLength="100"
                        placeholder="Ví dụ: Đen"
                        required
                    />

                    <label htmlFor="variantSize">
                        Kích thước *
                    </label>
                    <input
                        id="variantSize"
                        name="size"
                        value={variantForm.size}
                        onChange={handleVariantInputChange}
                        maxLength="40"
                        placeholder="Ví dụ: M, L, XL"
                        required
                    />

                    <label htmlFor="variantStock">
                        Số lượng tồn kho *
                    </label>
                    <input
                        id="variantStock"
                        type="number"
                        name="stockQuantity"
                        value={variantForm.stockQuantity}
                        onChange={handleVariantInputChange}
                        min="0"
                        step="1"
                        required
                    />

                    <label htmlFor="variantImage">
                        Ảnh màu sắc (không bắt buộc)
                    </label>
                    <input
                        id="variantImage"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(event) => {
                            setVariantImageFile(
                                event.target.files?.[0] || null
                            );
                        }}
                    />

                    <small>
                        Nếu chọn ảnh mới, ảnh sẽ được áp dụng cho tất cả
                        kích thước thuộc màu sắc của biến thể sau khi cập nhật.
                        Không chọn ảnh nếu muốn giữ ảnh hiện tại.
                    </small>
                </>
            ) : (
                <>
                    {/* FORM THÊM NHIỀU BIẾN THỂ */}
                    
                    <label htmlFor="variantColors">
                        Danh sách màu sắc *
                    </label>
                    <textarea
                        id="variantColors"
                        rows="3"
                        value={variantColors}
                        onChange={(event) => {
                            setVariantColors(event.target.value);
                        }}
                        placeholder={"Ví dụ:\nĐen\nTrắng\nNâu"}
                        disabled={variantSaving}
                    />

                    <label className="admin-variant-field-label">
    Kích thước
</label>

<div className="admin-size-actions">
    <button
        type="button"
        onClick={() => setSelectedVariantSizes(["S", "M", "L", "XL", "XXL"])}
        disabled={variantSaving}
    >
        Chọn tất cả
    </button>

    <button
        type="button"
        onClick={() => setSelectedVariantSizes([])}
        disabled={variantSaving}
    >
        Bỏ chọn
    </button>
</div>
<small className="admin-variant-hint">
    Có thể chọn nhiều kích thước cùng lúc.
</small>

<div className="admin-size-selector">
    {["S", "M", "L", "XL", "XXL"].map((size) => (
        <button
            key={size}
            type="button"
            className={`admin-size-option ${
                selectedVariantSizes.includes(size) ? "active" : ""
            }`}
            onClick={() => {
                setSelectedVariantSizes((previous) =>
                    previous.includes(size)
                        ? previous.filter((item) => item !== size)
                        : [...previous, size]
                );
            }}
            disabled={variantSaving}
        >
            {size}
        </button>
    ))}
</div>

<label htmlFor="defaultStockQuantity">
    Số lượng tồn kho *
</label>

<input
    id="defaultStockQuantity"
    type="number"
    min="0"
    step="1"
    value={defaultStockQuantity}
    onChange={(event) =>
        setDefaultStockQuantity(event.target.value)
    }
    required
    placeholder="Nhập số lượng cho mỗi biến thể"
/>

                    <button
                        type="button"
                        className="admin-btn-edit"
                        onClick={generateVariantCombinations}
                        disabled={variantSaving}
                    >
                        Tạo danh sách tổ hợp
                    </button>
                    {variantCombinations.length > 0 && (
    <div className="admin-bulk-variant-images">
        <h3>Thêm ảnh hàng loạt</h3>

        <p>
            Chọn nhiều ảnh hoặc chọn cả thư mục.
            Hệ thống sẽ ghép ảnh theo tên màu và kích thước.
        </p>

        <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            disabled={variantSaving}
            onChange={handleBulkVariantImagesChange}
        />

        <div>
            <label>
                Chọn cả thư mục:
                <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    webkitdirectory=""
                    directory=""
                    disabled={variantSaving}
                    onChange={handleBulkVariantImagesChange}
                />
            </label>
        </div>

        <p>Đã chọn: {bulkVariantImageFiles.length} ảnh</p>

        <button
            type="button"
            className="admin-btn-edit"
            onClick={matchVariantImagesByFileName}
            disabled={variantSaving || bulkVariantImageFiles.length === 0}
        >
            Tự động ghép ảnh theo tên file
        </button>

        {variantImageMessage && (
            <p>{variantImageMessage}</p>
        )}
    </div>
)}
                    {variantError && (
    <div className="admin-variant-error">
        {(Array.isArray(variantError) ? variantError : [variantError]).map(
            (error, index) => (
                <div key={index}>{error}</div>
            )
        )}
    </div>
)}

                    {variantCombinations.length > 0 && (
                        <>
                            <h3>
                                Danh sách tổ hợp (
                                {variantCombinations.length})
                            </h3>

                            <p>
                                Nhập số lượng tồn kho riêng cho từng màu
                                và kích thước.
                            </p>

                            <div className="admin-table-wrapper">
                                <table className="admin-product-table">
                                    <thead>
                                        <tr>
                                            <th>Màu sắc</th>
                                            <th>Kích thước</th>
                                            <th>Số lượng tồn kho</th>
                                            <th>Ảnh biến thể</th>
                                        </tr>
                                    </thead>

                                    <tbody>
                                        {variantCombinations.map(
                                            (item, index) => (
                                                <tr
                                                    key={`${item.color}-${item.size}-${index}`}
                                                >
                                                    <td>{item.color}</td>
                                                    <td>{item.size}</td>
                                                    <td>
                                                        <input
                                                            type="number"
                                                            min="0"
                                                            step="1"
                                                            value={item.stockQuantity}
                                                            onChange={(event) =>
                                                                handleCombinationStockChange(
                                                                    index,
                                                                    event.target.value
                                                                )
                                                            }
                                                            required
                                                            disabled={variantSaving}
                                                        />
                                                    </td>
                                                    <td>
    <div className="admin-variant-image-cell">
        {item.imageFile && (
            <img
                src={URL.createObjectURL(item.imageFile)}
                alt={`${item.color} ${item.size}`}
                className="admin-variant-image"
            />
        )}

        <label className="admin-variant-upload">
            {item.imageFile ? "Đổi ảnh" : "Chọn ảnh"}

            <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                hidden
                disabled={variantSaving}
                onChange={(event) => {
                    handleCombinationImageChange(
                        index,
                        event.target.files?.[0] || null
                    );

                    event.target.value = "";
                }}
            />
        </label>

        {item.imageFile && (
            <button
                type="button"
                onClick={() =>
                    handleCombinationImageChange(index, null)
                }
                disabled={variantSaving}
            >
                Bỏ ảnh
            </button>
        )}
    </div>
</td>
                                                </tr>
                                            )
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            <h3>Ảnh theo màu sắc</h3>
                            <p>
                                Mỗi màu chỉ cần tải lên một ảnh. Ảnh sẽ
                                được dùng chung cho tất cả kích thước
                                thuộc màu đó.
                            </p>

                            {[...new Set(
                                variantCombinations.map((item) => item.color)
                            )].map((color, index) => (
                                <div
                                    key={`${color}-${index}`}
                                    className="admin-variant-color-image"
                                >
                                    <label>
                                        Ảnh màu {color}
                                    </label>

                                    <input
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp"
                                        onChange={(event) =>
                                            handleVariantColorImageChange(
                                                color,
                                                event.target.files?.[0] || null
                                            )
                                        }
                                        disabled={variantSaving}
                                    />

                                    <small>
                                        Không chọn ảnh nếu muốn sử dụng ảnh
                                        mặc định của sản phẩm hoặc ảnh đã có.
                                    </small>
                                </div>
                            ))}
                        </>
                    )}
                </>
            )}

            <div className="admin-form-actions">
                <button
                    type="button"
                    className="admin-btn-cancel"
                    onClick={() => {
                        if (variantSaving) return;

                        setShowVariantForm(false);
                        setEditingVariant(null);
                        setVariantForm({ ...emptyVariantForm });
                        setVariantImageFile(null);
                        setVariantColors("");
                        setSelectedVariantSizes([]);
                        setVariantCombinations([]);
                        setVariantColorImages({});
                    }}
                    disabled={variantSaving}
                >
                    Hủy
                </button>

                <button
                    type="submit"
                    className="admin-btn-save"
                    disabled={
                        variantSaving ||
                        (!editingVariant && variantCombinations.length === 0)
                    }
                >
                    {variantSaving
                        ? "Đang lưu..."
                        : editingVariant
                            ? "Lưu thay đổi"
                            : "Lưu tất cả biến thể"}
                </button>
            </div>
        </form>
    </div>
)}
        </section>
    </div>
)}
                    </section>
                );

            case "categories":
    return (
        <section className="admin-product-section">

            {/* Tiêu đề và nút thêm */}
            <div className="admin-product-toolbar">
                <h2>Quản lý danh mục</h2>

                <button
                    type="button"
                    className="admin-btn-add"
                    onClick={openAddCategoryForm}
                >
                    + Thêm danh mục
                </button>
            </div>

            {/* Bộ lọc */}
            <div className="admin-product-filters">
                <button
                    type="button"
                    className={
                        categoryFilter === "active" ? "selected" : ""
                    }
                    onClick={() => setCategoryFilter("active")}
                >
                    Đang hoạt động
                </button>

                <button
                    type="button"
                    className={
                        categoryFilter === "hidden" ? "selected" : ""
                    }
                    onClick={() => setCategoryFilter("hidden")}
                >
                    Đã ẩn
                </button>
            </div>

            {/* Thông báo lỗi */}
            {categoryError && (
                <p className="admin-error">
                    {categoryError}
                </p>
            )}

            {/* Bảng danh mục */}
            {categoryLoading ? (
                <p className="admin-loading">
                    Đang tải danh sách danh mục...
                </p>
            ) : (
                <div className="admin-table-wrapper">
                    <table className="admin-product-table">
                        <thead>
                            <tr>
                                <th>Mã danh mục</th>
                                <th>Tên danh mục</th>
                                <th>Trạng thái</th>
                                <th>Thao tác</th>
                            </tr>
                        </thead>

                        <tbody>
                            {filteredCategories.length === 0 ? (
                                <tr>
                                    <td colSpan="4">
                                        {categoryFilter === "active"
                                            ? "Chưa có danh mục đang hoạt động."
                                            : "Chưa có danh mục nào bị ẩn."}
                                    </td>
                                </tr>
                            ) : (
                                filteredCategories.map((category) => (
                                    <tr key={category.categoryId}>
                                        <td>
                                            {category.categoryId}
                                        </td>

                                        <td>
                                            {category.categoryName}
                                        </td>

                                        <td>
                                            {category.isActive
                                                ? "Đang hoạt động"
                                                : "Đã ẩn"}
                                        </td>

                                        <td>
                                            <div className="admin-product-actions">
                                                <button
                                                    type="button"
                                                    className="admin-btn-edit"
                                                    onClick={() =>
                                                        openEditCategoryForm(category)
                                                    }
                                                >
                                                    Sửa
                                                </button>

                                                {category.isActive ? (
                                                    <button
                                                        type="button"
                                                        className="admin-btn-hide"
                                                        onClick={() =>
                                                            handleToggleCategoryStatus(category)
                                                        }
                                                    >
                                                        Ẩn
                                                    </button>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        className="admin-btn-restore"
                                                        onClick={() =>
                                                            handleToggleCategoryStatus(category)
                                                        }
                                                    >
                                                        Khôi phục
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Form thêm / sửa danh mục */}
            {showCategoryForm && (
                <div className="admin-form-overlay">
                    <form
                        className="admin-product-form"
                        onSubmit={handleCategorySubmit}
                    >
                        <h2>
                            {editingCategory
                                ? "Cập nhật danh mục"
                                : "Thêm danh mục"}
                        </h2>

                        <label htmlFor="categoryName">
                            Tên danh mục *
                        </label>

                        <input
                            id="categoryName"
                            name="categoryName"
                            value={categoryForm.categoryName}
                            onChange={handleCategoryInputChange}
                            maxLength="100"
                            placeholder="Ví dụ: Áo nam"
                            required
                        />

                        <div className="admin-form-actions">
                            <button
                                type="button"
                                className="admin-btn-cancel"
                                onClick={closeCategoryForm}
                                disabled={categorySaving}
                            >
                                Hủy
                            </button>

                            <button
                                type="submit"
                                className="admin-btn-save"
                                disabled={categorySaving}
                            >
                                {categorySaving
                                    ? "Đang lưu..."
                                    : editingCategory
                                        ? "Lưu thay đổi"
                                        : "Thêm danh mục"}
                            </button>
                        </div>
                    </form>
                </div>
            )}

        </section>
    );

            case "orders":
    return (
        <section className="admin-product-section">

            {/* Tiêu đề */}
            <div className="admin-product-toolbar">
                <h2>Quản lý đơn hàng</h2>

                <button
                    type="button"
                    className="admin-btn-add"
                    onClick={loadOrders}
                    disabled={orderLoading}
                >
                    {orderLoading ? "Đang tải..." : "↻ Làm mới"}
                </button>
            </div>

            {/* Tìm kiếm */}
            <div className="admin-order-toolbar">
                <input
                    type="text"
                    placeholder="Tìm theo mã đơn, tên khách hàng hoặc số điện thoại..."
                    value={orderSearch}
                    onChange={(event) =>
                        setOrderSearch(event.target.value)
                    }
                />

                <select
                    value={orderStatusFilter}
                    onChange={(event) =>
                        setOrderStatusFilter(event.target.value)
                    }
                >
                    <option value="all">Tất cả trạng thái</option>
                    <option value="Pending">Chờ xác nhận</option>
                    <option value="Confirmed">Đã xác nhận</option>
                    <option value="Preparing">Đang chuẩn bị hàng</option>
                    <option value="Shipping">Đang giao</option>
                    <option value="Completed">Hoàn thành</option>
                    <option value="Cancelled">Đã hủy</option>
                </select>
            </div>

            {/* Thông báo lỗi */}
            {orderError && (
                <p className="admin-error">{orderError}</p>
            )}

            {/* Bảng đơn hàng */}
            {orderLoading ? (
                <p className="admin-loading">
                    Đang tải danh sách đơn hàng...
                </p>
            ) : (
                <div className="admin-table-wrapper">
                    <table className="admin-product-table">
                        <thead>
                            <tr>
                                <th>Mã đơn</th>
                                <th>Khách hàng</th>
                                <th>Số điện thoại</th>
                                <th>Ngày đặt</th>
                                <th>Tổng tiền</th>
                                <th>Thanh toán</th>
                                <th>Trạng thái</th>
                                <th>Thao tác</th>
                            </tr>
                        </thead>

                        <tbody>
                            {filteredOrders.length === 0 ? (
                                <tr>
                                    <td colSpan="8">
                                        Không tìm thấy đơn hàng nào.
                                    </td>
                                </tr>
                            ) : (
                                filteredOrders.map((order) => (
                                    <tr key={order.orderId}>
                                        <td>
                                            <strong>
                                                {order.orderCode}
                                            </strong>
                                        </td>

                                        <td>
                                            {order.customerName}
                                        </td>

                                        <td>
                                            {order.phone}
                                        </td>

                                        <td>
                                            {formatOrderDate(order.orderDate)}
                                        </td>

                                        <td>
                                            {Number(
                                                order.totalAmount || 0
                                            ).toLocaleString("vi-VN")} ₫
                                        </td>

                                        <td>
                                            {order.paymentMethod || "—"}
                                            <br />
                                            <small>
                                                {order.paymentStatus || "—"}
                                            </small>
                                        </td>

                                        <td>
                                            {getOrderStatusLabel(order.status)}
                                        </td>

                                        <td>
                                            <div className="admin-product-actions">
                                                <button
                                                    type="button"
                                                    className="admin-btn-edit"
                                                    onClick={() =>
                                                        openOrderDetail(
                                                            order.orderId
                                                        )
                                                    }
                                                >
                                                    Chi tiết
                                                </button>

                                                {order.status === "Pending" && (
                                                    <button
                                                        type="button"
                                                        className="admin-btn-restore"
                                                        disabled={
                                                            updatingOrderId === order.orderId
                                                        }
                                                        onClick={() =>
                                                            handleUpdateOrderStatus(
                                                                order,
                                                                "Confirmed"
                                                            )
                                                        }
                                                    >
                                                        Xác nhận
                                                    </button>
                                                )}

                                                {order.status === "Confirmed" && (
                                                    <button
                                                        type="button"
                                                        className="admin-btn-restore"
                                                        disabled={
                                                            updatingOrderId === order.orderId
                                                        }
                                                        onClick={() =>
                                                            handleUpdateOrderStatus(
                                                                order,
                                                                "Preparing"
                                                            )
                                                        }
                                                    >
                                                        Chuẩn bị hàng
                                                    </button>
                                                )}

                                                {order.status === "Preparing" && (
                                                    <button
                                                        type="button"
                                                        className="admin-btn-restore"
                                                        disabled={
                                                            updatingOrderId === order.orderId
                                                        }
                                                        onClick={() =>
                                                            handleUpdateOrderStatus(
                                                                order,
                                                                "Shipping"
                                                            )
                                                        }
                                                    >
                                                        Giao hàng
                                                    </button>
                                                )}

                                                {order.status === "Shipping" && (
                                                    <button
                                                        type="button"
                                                        className="admin-btn-restore"
                                                        disabled={
                                                            updatingOrderId === order.orderId
                                                        }
                                                        onClick={() =>
                                                            handleUpdateOrderStatus(
                                                                order,
                                                                "Completed"
                                                            )
                                                        }
                                                    >
                                                        Hoàn thành
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            )}

            <p className="admin-order-count">
                Đang hiển thị {filteredOrders.length} / {orders.length} đơn hàng
            </p>

            {/* Chi tiết đơn hàng */}
            {(orderDetailLoading || selectedOrder) && (
                <div className="admin-form-overlay">
                    <section className="admin-order-detail">

                        <div className="admin-order-detail-header">
                            <h2>Chi tiết đơn hàng</h2>

                            <button
                                type="button"
                                onClick={closeOrderDetail}
                                disabled={updatingOrderId !== null}
                            >
                                ×
                            </button>
                        </div>

                        {orderDetailLoading ? (
                            <p className="admin-loading">
                                Đang tải chi tiết đơn hàng...
                            </p>
                        ) : selectedOrder && (
                            <>
                                <div className="admin-order-info">
                                    <p>
                                        <strong>Mã đơn hàng:</strong>{" "}
                                        {selectedOrder.orderCode}
                                    </p>

                                    <p>
                                        <strong>Khách hàng:</strong>{" "}
                                        {selectedOrder.customerName}
                                    </p>

                                    <p>
                                        <strong>Số điện thoại:</strong>{" "}
                                        {selectedOrder.phone}
                                    </p>

                                    <p>
                                        <strong>Địa chỉ giao hàng:</strong>{" "}
                                        {selectedOrder.shippingAddress}
                                    </p>

                                    <p>
                                        <strong>Ngày đặt:</strong>{" "}
                                        {formatOrderDate(selectedOrder.orderDate)}
                                    </p>

                                    <p>
                                        <strong>Phương thức thanh toán:</strong>{" "}
                                        {selectedOrder.paymentMethod || "—"}
                                    </p>

                                    <p>
                                        <strong>Trạng thái thanh toán:</strong>{" "}
                                        {selectedOrder.paymentStatus || "—"}
                                    </p>

                                    <p>
                                        <strong>Trạng thái đơn hàng:</strong>{" "}
                                        {getOrderStatusLabel(selectedOrder.status)}
                                    </p>
                                </div>

                                <h3>Sản phẩm trong đơn hàng</h3>

                                <div className="admin-table-wrapper">
                                    <table className="admin-product-table">
                                        <thead>
                                            <tr>
                                                <th>Sản phẩm</th>
                                                <th>Phân loại</th>
                                                <th>Số lượng</th>
                                                <th>Đơn giá</th>
                                                <th>Thành tiền</th>
                                            </tr>
                                        </thead>

                                        <tbody>
                                            {(
                                                selectedOrder.orderDetails ||
                                                selectedOrder.details ||
                                                []
                                            ).map((detail) => (
                                                <tr
                                                    key={detail.orderDetailId}
                                                >
                                                    <td>
                                                        {detail.productName}
                                                    </td>

                                                    <td>
                                                        {detail.color || ""}
                                                        {" / "}
                                                        {detail.size || ""}
                                                    </td>

                                                    <td>
                                                        {detail.quantity}
                                                    </td>

                                                    <td>
                                                        {Number(
                                                            detail.unitPrice || 0
                                                        ).toLocaleString("vi-VN")} ₫
                                                    </td>

                                                    <td>
                                                        {Number(
                                                            detail.subtotal || 0
                                                        ).toLocaleString("vi-VN")} ₫
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>

                                <div className="admin-order-total">
                                    <p>
                                        Phí vận chuyển:{" "}
                                        <strong>
                                            {Number(
                                                selectedOrder.shippingFee || 0
                                            ).toLocaleString("vi-VN")} ₫
                                        </strong>
                                    </p>

                                    <h3>
                                        Tổng thanh toán:{" "}
                                        {Number(
                                            selectedOrder.totalAmount || 0
                                        ).toLocaleString("vi-VN")} ₫
                                    </h3>
                                </div>

                                <div className="admin-order-detail-actions">
                                    {selectedOrder.paymentMethod === "BankTransfer" &&
                                        selectedOrder.paymentStatus !== "Paid" &&
                                        selectedOrder.status === "Pending" && (
                                            <button
                                                type="button"
                                                className="btn-confirm-payment"
                                                onClick={() => handleConfirmPayment(selectedOrder)}
                                                disabled={updatingOrderId === selectedOrder.orderId}
                                            >
                                                {updatingOrderId === selectedOrder.orderId
                                                    ? "Đang xử lý..."
                                                    : "Xác nhận đã nhận tiền"}
                                            </button>
                                    )}

                                    {selectedOrder.status === "Pending" && (
                                        <>
                                            <button
                                                type="button"
                                                className="admin-btn-restore"
                                                disabled={updatingOrderId !== null}
                                                onClick={() =>
                                                    handleUpdateOrderStatus(
                                                        selectedOrder,
                                                        "Confirmed"
                                                    )
                                                }
                                            >
                                                Xác nhận đơn
                                            </button>

                                            <button
                                                type="button"
                                                className="admin-btn-hide"
                                                disabled={updatingOrderId !== null}
                                                onClick={() =>
                                                    handleUpdateOrderStatus(
                                                        selectedOrder,
                                                        "Cancelled"
                                                    )
                                                }
                                            >
                                                Hủy đơn
                                            </button>
                                        </>
                                    )}

                                    {selectedOrder.status === "Confirmed" && (
                                        <>
                                            <button
                                                type="button"
                                                className="admin-btn-restore"
                                                disabled={updatingOrderId !== null}
                                                onClick={() =>
                                                    handleUpdateOrderStatus(
                                                        selectedOrder,
                                                        "Preparing"
                                                    )
                                                }
                                            >
                                                Chuẩn bị hàng
                                            </button>

                                            <button
                                                type="button"
                                                className="admin-btn-hide"
                                                disabled={updatingOrderId !== null}
                                                onClick={() =>
                                                    handleUpdateOrderStatus(
                                                        selectedOrder,
                                                        "Cancelled"
                                                    )
                                                }
                                            >
                                                Hủy đơn
                                            </button>
                                        </>
                                    )}

                                    {selectedOrder.status === "Preparing" && (
                                        <>
                                            <button
                                                type="button"
                                                className="admin-btn-restore"
                                                disabled={updatingOrderId !== null}
                                                onClick={() =>
                                                    handleUpdateOrderStatus(
                                                        selectedOrder,
                                                        "Shipping",
                                                    )
                                                }
                                            >
                                                Chuyển sang đang giao
                                            </button>

                                            <button
                                                type="button"
                                                className="admin-btn-hide"
                                                disabled={updatingOrderId !== null}
                                                onClick={() =>
                                                    handleUpdateOrderStatus(
                                                        selectedOrder,
                                                        "Cancelled"
                                                    )
                                                }
                                            >
                                                Hủy đơn
                                            </button>
                                        </>
                                    )}

                                    {selectedOrder.status === "Shipping" && (
                                        <button
                                            type="button"
                                            className="admin-btn-restore"
                                            disabled={updatingOrderId !== null}
                                            onClick={() =>
                                                handleUpdateOrderStatus(
                                                    selectedOrder,
                                                    "Completed"
                                                )
                                            }
                                        >
                                            Xác nhận hoàn thành
                                        </button>
                                    )}

                                    <button
                                        type="button"
                                        className="admin-btn-cancel"
                                        onClick={closeOrderDetail}
                                        disabled={updatingOrderId !== null}
                                    >
                                        Đóng
                                    </button>
                                </div>
                            </>
                        )}
                    </section>
                </div>
            )}

        </section>
                );

            case "accounts":
    return (
        <section className="admin-product-section">

            <div className="admin-product-toolbar">
                <h2>Quản lý tài khoản khách hàng</h2>

                <button
                    type="button"
                    className="admin-btn-add"
                    onClick={loadUsers}
                    disabled={userLoading}
                >
                    {userLoading ? "Đang tải..." : "↻ Làm mới"}
                </button>
            </div>

            {/* Tìm kiếm và lọc */}
            <div className="admin-order-toolbar">
                <input
                    type="text"
                    placeholder="Tìm theo tên, email hoặc số điện thoại..."
                    value={userSearch}
                    onChange={(event) =>
                        setUserSearch(event.target.value)
                    }
                    onKeyDown={(event) => {
                        if (event.key === "Enter") {
                            loadUsers();
                        }
                    }}
                />

                <button
                    type="button"
                    className="admin-btn-add"
                    onClick={loadUsers}
                    disabled={userLoading}
                >
                    Tìm kiếm
                </button>

                <select
                    value={userStatusFilter}
                    onChange={(event) =>
                        setUserStatusFilter(event.target.value)
                    }
                >
                    <option value="all">Tất cả tài khoản</option>
                    <option value="active">Đang hoạt động</option>
                    <option value="locked">Đã khóa</option>
                </select>
            </div>

            {userError && (
                <p className="admin-error">{userError}</p>
            )}

            {/* Danh sách tài khoản */}
            {userLoading ? (
                <p className="admin-loading">
                    Đang tải danh sách tài khoản...
                </p>
            ) : (
                <div className="admin-table-wrapper">
                    <table className="admin-product-table">
                        <thead>
                            <tr>
                                <th>Mã tài khoản</th>
                                <th>Họ và tên</th>
                                <th>Email</th>
                                <th>Số điện thoại</th>
                                <th>Ngày đăng ký</th>
                                <th>Trạng thái</th>
                                <th>Thao tác</th>
                            </tr>
                        </thead>

                        <tbody>
                            {users.length === 0 ? (
                                <tr>
                                    <td colSpan="7">
                                        Không tìm thấy tài khoản nào.
                                    </td>
                                </tr>
                            ) : (
                                users.map((user) => (
                                    <tr key={user.userId}>
                                        <td>{user.userId}</td>

                                        <td>{user.fullName}</td>

                                        <td>{user.email}</td>

                                        <td>{user.phone || "—"}</td>

                                        <td>
                                            {user.createdAt
                                                ? new Date(
                                                    user.createdAt
                                                ).toLocaleDateString("vi-VN")
                                                : "—"}
                                        </td>

                                        <td>
                                            {user.isActive
                                                ? "Đang hoạt động"
                                                : "Đã khóa"}
                                        </td>

                                        <td>
                                            <div className="admin-product-actions">

                                                <button
                                                    type="button"
                                                    className="admin-btn-edit"
                                                    disabled={
                                                        updatingUserId === user.userId
                                                    }
                                                    onClick={() =>
                                                        handleResetUserPassword(user)
                                                    }
                                                >
                                                    Đặt lại mật khẩu
                                                </button>

                                                {user.isActive ? (
                                                    <button
                                                        type="button"
                                                        className="admin-btn-hide"
                                                        disabled={
                                                            updatingUserId === user.userId
                                                        }
                                                        onClick={() =>
                                                            handleToggleUserStatus(user)
                                                        }
                                                    >
                                                        Khóa
                                                    </button>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        className="admin-btn-restore"
                                                        disabled={
                                                            updatingUserId === user.userId
                                                        }
                                                        onClick={() =>
                                                            handleToggleUserStatus(user)
                                                        }
                                                    >
                                                        Mở khóa
                                                    </button>
                                                )}

                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            )}

            <p className="admin-order-count">
                Tổng số tài khoản: {users.length}
            </p>
            {showResetPasswordModal && selectedResetUser && (
    <div className="reset-password-overlay">
        <div className="reset-password-modal">

            <h2>Đặt lại mật khẩu</h2>

            <p className="reset-password-user">
                Tài khoản: <strong>{selectedResetUser.fullName}</strong>
            </p>

            <p className="reset-password-email">
                Email: {selectedResetUser.email}
            </p>

            <div className="reset-password-field">
                <label>Mật khẩu mới</label>
                <input
                    type="password"
                    placeholder="Nhập mật khẩu mới"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                />
            </div>

            <div className="reset-password-field">
                <label>Xác nhận mật khẩu mới</label>
                <input
                    type="password"
                    placeholder="Nhập lại mật khẩu mới"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                />
            </div>

            {resetPasswordError && (
                <p className="reset-password-error">
                    {resetPasswordError}
                </p>
            )}

            <div className="reset-password-actions">
                <button
                    type="button"
                    className="reset-password-cancel"
                    onClick={() => setShowResetPasswordModal(false)}
                    disabled={updatingUserId !== null}
                >
                    Hủy
                </button>

                <button
                    type="button"
                    className="reset-password-submit"
                    onClick={submitResetUserPassword}
                    disabled={updatingUserId !== null}
                >
                    {updatingUserId === selectedResetUser.userId
                        ? "Đang xử lý..."
                        : "Xác nhận"}
                </button>
            </div>

        </div>
    </div>
)}

        </section>
    );

            default:
                return null;
        }
    }

    return (
        <div className="admin-page">
            {isSidebarOpen && (
                <div
                    className="admin-sidebar-overlay"
                    onClick={() => setIsSidebarOpen(false)}
                />
            )}
            {/* Thanh menu bên trái */}
            <aside 
                className={`admin-sidebar ${ 
                    isSidebarOpen ? "admin-sidebar-open" : ""
                }`}
            >
                <h2>
                    SO-COOL<span>.</span>
                </h2>

                <p className="admin-sidebar-label">
                    QUẢN TRỊ HỆ THỐNG
                </p>

                {menuItems.map((item) => (
                    <button
                        type="button"
                        key={item.id}
                        className={
                            activeMenu === item.id
                                ? "admin-menu-item active"
                                : "admin-menu-item"
                        }
                        onClick={() => {
                            setShowForm(false);
                            setActiveMenu(item.id);
                            setIsSidebarOpen(false);
                        }}
                    >
                        {item.label}
                    </button>
                ))}

                <div className="admin-sidebar-bottom">
                    <button
                        type="button"
                        onClick={onGoStore}
                    >
                        Về cửa hàng
                    </button>

                    <button
                        type="button"
                        onClick={onLogout}
                    >
                        Đăng xuất
                    </button>
                </div>
            </aside>

            {/* Nội dung chính */}
            <main className="admin-content">
                
<header className="admin-header">
    <div className="admin-header-main">
        <button
            type="button"
            className="admin-menu-toggle"
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            aria-label="Mở hoặc đóng menu"
        >
            ☰
        </button>

        <div className="admin-header-title">
            <h1>{currentMenu?.label}</h1>
            <p>
                Chào mừng bạn đến với trang quản trị So-Cool.
            </p>
        </div>
    </div>

    
<div className="admin-header-account">
    <div className="admin-user-info">
        {currentUser?.avatar ? (
            <img
                src={`http://localhost:5259${currentUser.avatar}`}
                alt="Ảnh đại diện Admin"
                className="admin-header-avatar"
            />
        ) : (
            <div className="admin-header-avatar admin-avatar-placeholder">
                {(currentUser?.fullName || "A")
                    .charAt(0)
                    .toUpperCase()}
            </div>
        )}

        <div className="admin-user-details">
            <strong>
                {currentUser?.fullName || "Quản trị viên"}
            </strong>
            <span>Quản trị viên</span>
        </div>
    </div>

    <button
        type="button"
        className="admin-profile-button"
        onClick={() => {
            setActiveMenu("profile");
            setIsSidebarOpen(false);
        }}
    >
        <span>Tài khoản</span>
    </button>
</div>

</header>


                {renderContent()}
            </main>
        </div>
    );
}

export default AdminPage;

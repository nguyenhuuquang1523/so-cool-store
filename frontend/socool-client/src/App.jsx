// ============================================================
// 1. IMPORTS
// ============================================================
import { useEffect, useMemo, useRef, useState, useLayoutEffect } from "react";
import "./App.css";
import AuthModal from "./components/AuthModal.jsx";
import {
  logout,
  getProductVariants,
  addToCart,
  getCart,
  updateCartItem,
  changeCartItemVariant,
  removeCartItem,
  createOrder,
  reorderOrder,
  getAddresses,
  addAddress,
  getToken,
  getProductReviews,
  getMyOrders,
} from "./services/api.js";

import { productImages } from "./data/productImages.generated.js";
import ProfilePage from "./components/ProfilePage.jsx";
import OrdersPage from "./components/OrdersPage.jsx";
import AdminPage from "./pages/AdminPage.jsx";

// ============================================================
// 2. CẤU HÌNH CHUNG VÀ DỮ LIỆU TĨNH
// ============================================================
const API_URL = "http://localhost:5259/api/products";
const CATEGORY_API_URL = "http://localhost:5259/api/categories";

const IMAGE_ROOT = "/images/scpic";


// Bảng kích thước sản phẩm So-Cool
const sizeCharts = {
  shirt: [
    { size: "S", chest: 48, shoulder: 42, length: 66 },
    { size: "M", chest: 50, shoulder: 44, length: 68 },
    { size: "L", chest: 52, shoulder: 46, length: 70 },
    { size: "XL", chest: 54, shoulder: 48, length: 72 },
    { size: "XXL", chest: 56, shoulder: 50, length: 74 },
  ],

  pants: [
    { size: "S", waist: 68, hip: 90, length: 98 },
    { size: "M", waist: 72, hip: 94, length: 100 },
    { size: "L", waist: 76, hip: 98, length: 102 },
    { size: "XL", waist: 80, hip: 102, length: 104 },
    { size: "XXL", waist: 84, hip: 106, length: 106 },
  ],
};

// Danh mục sản phẩm dùng bảng size áo
const shirtCategories = [1, 2, 4, 5, 6, 10];

// Danh mục sản phẩm dùng bảng size quần
const pantsCategories = [3, 7, 8, 9];

// Ảnh đại diện cho từng danh mục

const categoryImages = {
  1: [
    "/images/scpic/AT/1/1.den.jpg",
    "/images/scpic/AT/1/1.navy.jpg",
    "/images/scpic/AT/1/1.trang.jpg",
    "/images/scpic/AT/1/1.xam.jpg",
  ],
  2: [
    "/images/scpic/SM/1/1.den.jpg",
    "/images/scpic/SM/1/1.luc.jpg",
    "/images/scpic/SM/1/1.xanh.jpg",
  ],
  3: [
    "/images/scpic/QJ/1/1.den.jpg",
    "/images/scpic/QJ/1/1.nau.jpg",
    "/images/scpic/QJ/1/1.navy.jpg",
  ],
  4: [
    "/images/scpic/AK/1/1.den.jpg",
    "/images/scpic/AK/1/1.nau.jpg",
  ],
  5: [
    "/images/scpic/AB/1/1.den.jpg",
    "/images/scpic/AB/1/1.be.jpg",
    "/images/scpic/AB/1/1.nau.jpg",
  ],
  6: [
    "/images/scpic/HD/1/1.den.jpg",
    "/images/scpic/HD/1/1.navy.jpg",
    "/images/scpic/HD/1/1.xam.jpg",
  ],
  7: [
    "/images/scpic/QA/1/1.den.jpg",
    "/images/scpic/QA/1/1.be.jpg",
    "/images/scpic/QA/1/1.nau.jpg",
  ],
  8: [
    "/images/scpic/QH/1/1.den.jpg",
    "/images/scpic/QH/1/1.be.jpg",
    "/images/scpic/QH/1/1.xam.jpg",
  ],
  9: [
    "/images/scpic/QS/1/1.den.jpg",
    "/images/scpic/QS/1/1.be.jpg",
    "/images/scpic/QS/1/1.nau.jpg",
  ],
  10: [
    "/images/scpic/SW/1/1.den.jpg",
    "/images/scpic/SW/1/1.nau.jpg",
    "/images/scpic/SW/1/1.xam.jpg",
  ],
};


// ============================================================
// 3. HÀM TIỆN ÍCH: SẢN PHẨM, GIÁ TIỀN VÀ HÌNH ẢNH
// ============================================================
function formatPrice(price) {
  return Number(price || 0).toLocaleString("vi-VN") + "₫";
}

function getProductName(product) {
  return product.productName || product.ProductName || "Sản phẩm So-Cool";
}

function getProductId(product) {
  return product.productId ?? product.ProductId;
}

function getCategoryId(product) {
  return product.categoryId ?? product.CategoryId;
}

function getProductPrice(product) {
  return product.price ?? product.Price ?? 0;
}

function getProductDescription(product) {
  return (
    product.description ||
    product.Description ||
    "Sản phẩm thời trang phong cách, phù hợp với nhiều hoàn cảnh."
  );
}

function getProductStock(product) {
  return product.stockQuantity ?? product.StockQuantity ?? 0;
}

function getSoldQuantity(product) {
  return Number(
    product.soldQuantity ?? product.SoldQuantity ?? 0
  );
}

function getLocalProductImage(product, fileName) {
  const id = getProductId(product);
  const config = productImages[id];

  if (!config) return "";

  return `${IMAGE_ROOT}/${config.folder}/${fileName || config.main}`;
}

function getProductMainImage(product) {
  // Ưu tiên ảnh được lưu trong database
  const image =
    product?.imageUrl ||
    product?.ImageUrl ||
    product?.image ||
    product?.Image;

  if (image) {
    // Ảnh upload nằm trong Backend
    if (image.startsWith("/uploads/")) {
      return `http://localhost:5259${image}`;
    }

    // Ảnh có đường dẫn đầy đủ
    if (
      image.startsWith("http://") ||
      image.startsWith("https://")
    ) {
      return image;
    }

    // Ảnh nằm trong thư mục public của React
    return image.startsWith("/") ? image : `/${image}`;
  }

  // Không có ảnh trong database thì mới dùng cấu hình ảnh local
  const id = getProductId(product);
  const config = productImages[id];

  if (config) {
    return getLocalProductImage(product, config.main);
  }

  return `${IMAGE_ROOT}/Banner/1.jpg`;
}

function getVietnameseError(error, fallback) {
  const message = String(error?.message || "").trim();

  // Giữ nguyên thông báo nếu Backend đã trả về tiếng Việt
  if (/[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(message)) {
    return message;
  }

  // Chuyển một số lỗi thường gặp sang tiếng Việt
  if (/401|unauthorized/i.test(message)) {
    return "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
  }

  if (/403|forbidden/i.test(message)) {
    return "Bạn không có quyền thực hiện thao tác này.";
  }

  if (/404|not found/i.test(message)) {
    return "Không tìm thấy dữ liệu yêu cầu.";
  }

  if (/400|bad request/i.test(message)) {
    return "Thông tin gửi lên không hợp lệ. Vui lòng kiểm tra lại.";
  }

  if (/500|internal server error/i.test(message)) {
    return "Máy chủ đang gặp sự cố. Vui lòng thử lại sau.";
  }

  if (/network|failed to fetch|fetch failed/i.test(message)) {
    return "Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối.";
  }

  return fallback;
}

// ============================================================
// 4. COMPONENT ỨNG DỤNG CHÍNH
// ============================================================
function App() {
   // Luôn đưa trang về đầu khi tải lại trình duyệt
  useLayoutEffect(() => {
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }

    window.scrollTo({
      top: 0,
      left: 0,
      behavior: "instant",
    });
  }, []);
  // ------------------------------------------------------------
  // 4.1. STATE: DỮ LIỆU CHUNG VÀ ĐIỀU HƯỚNG
  // ------------------------------------------------------------
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [page, setPage] = useState("home");
// Lưu vị trí cuộn và tab đang chọn của trang Đơn hàng
  const ordersScrollY = useRef(0);
  const checkoutFormRef = useRef(null);
  const [ordersActiveTab, setOrdersActiveTab] = useState("Pending");
  const [profileReloadKey, setProfileReloadKey] = useState(0);
  const [keyword, setKeyword] = useState("");
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState("default");
  // ------------------------------------------------------------
// 4.2. STATE: CHI TIẾT SẢN PHẨM
  // ------------------------------------------------------------
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedColor, setSelectedColor] = useState("");
  const [selectedSize, setSelectedSize] = useState("");
  const [productVariants, setProductVariants] = useState([]);
  const [productScrollY, setProductScrollY] = useState(0);
  // ------------------------------------------------------------
// 4.3. STATE: GIỎ HÀNG VÀ THANH TOÁN
  // ------------------------------------------------------------
  const [addingToCart, setAddingToCart] = useState(false);
  const [cartItems, setCartItems] = useState([]);
  const [orderCount, setOrderCount] = useState(0);
  const [selectedCartItems, setSelectedCartItems] = useState([]);
  const [showCheckout, setShowCheckout] = useState(false);
  const [reorderCheckoutOnly, setReorderCheckoutOnly] = useState(false);
  const [reorderItems, setReorderItems] = useState([]);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  // Phương thức thanh toán, mặc định là COD
  const [paymentMethod, setPaymentMethod] = useState("COD");

  // Lưu thông tin đơn hàng cần thanh toán chuyển khoản
const [bankTransferOrder, setBankTransferOrder] = useState(null);

const [checkoutAddresses, setCheckoutAddresses] = useState([]);
const [selectedAddressId, setSelectedAddressId] = useState("");
const [showNewCheckoutAddress, setShowNewCheckoutAddress] = useState(false);
const [loadingCheckoutAddresses, setLoadingCheckoutAddresses] = useState(false);

const [showChangeVariant, setShowChangeVariant] = useState(false);
const [changeVariantItem, setChangeVariantItem] = useState(null);

const [changeVariantList, setChangeVariantList] = useState([]);
const [changeSelectedColor, setChangeSelectedColor] = useState("");
const [changeSelectedSize, setChangeSelectedSize] = useState("");

const [loadingChangeVariant, setLoadingChangeVariant] = useState(false);
const [savingChangeVariant, setSavingChangeVariant] = useState(false);

const emptyCheckoutAddress = {
  recipientName: "",
  phone: "",
  addressLine: "",
  ward: "",
  district: "",
  city: "",
  isDefault: false,
};

const [newCheckoutAddress, setNewCheckoutAddress] = useState(
  emptyCheckoutAddress
);

  // ------------------------------------------------------------
  // 4.4. STATE: ĐĂNG NHẬP VÀ NGƯỜI DÙNG
  // ------------------------------------------------------------
  const [showAuth, setShowAuth] = useState(false);
  const [authMode, setAuthMode] = useState("login");

  // Đếm số mặt hàng khác nhau trong giỏ
const cartCount = cartItems.length;
  // Đếm tổng số đơn hàng của khách hàng
const [ordersCount, setOrdersCount] = useState(0);

const [currentUser, setCurrentUser] = useState(() => {
    try {
        return JSON.parse(
            sessionStorage.getItem("socool_user") || "null"
        );
    } catch {
        return null;
    }
});


// Tải và tự động cập nhật số lượng đơn hàng mỗi 5 giây

useEffect(() => {
    let cancelled = false;

    async function loadOrdersCount() {
        console.log("USEEFFECT ĐẾM ĐƠN HÀNG ĐÃ CHẠY");

        if (!currentUser || currentUser.role?.toLowerCase() === "admin") {
            setOrdersCount(0);
            return;
        }

        try {
            console.log("BẮT ĐẦU TẢI ĐƠN HÀNG");

            const orders = await getMyOrders();

            console.log("Dữ liệu đơn hàng:", orders);

            console.table(
                orders?.map(order => ({
                    id: order.orderId ?? order.OrderId,
                    status: order.status ?? order.Status,
                    orderStatus: order.orderStatus ?? order.OrderStatus
                }))
            );

            if (!cancelled) {
                const activeOrders = (Array.isArray(orders) ? orders : [])
                    .filter(order => {
                        const status = String(
                            order.status ??
                            order.Status ??
                            order.orderStatus ??
                            order.OrderStatus ??
                            ""
                        ).toLowerCase().trim();

                        return ![
                            "đã huỷ",
                            "đã hủy",
                            "cancelled",
                            "canceled",
                            "thành công",
                            "success",
                            "completed"
                        ].includes(status);
                    });

                setOrdersCount(activeOrders.length);

                console.log("SỐ ĐƠN HÀNG ĐƯỢC TÍNH:", activeOrders.length);
            }
        } catch (error) {
            console.error("Không thể tải số lượng đơn hàng:", error);

            if (!cancelled) {
                setOrdersCount(0);
            }
        }
    }

    // Tải ngay lần đầu
    loadOrdersCount();

    // Tự động tải lại sau mỗi 5 giây
    const interval = setInterval(() => {
        loadOrdersCount();
    }, 5000);

    // Dọn dẹp khi đăng xuất hoặc currentUser thay đổi
    return () => {
        cancelled = true;
        clearInterval(interval);
    };
}, [currentUser]);


const isAdmin = currentUser?.role?.toLowerCase() === "admin";

  // ------------------------------------------------------------
  // 5. XÁC THỰC, PHÂN QUYỀN VÀ QUẢN LÝ PHIÊN ĐĂNG NHẬP
  // ------------------------------------------------------------
useEffect(() => {
    function checkAdminAccess() {
        const isAdminPath = window.location.pathname === "/admin";

        if (!isAdminPath) return;

        const savedUser = JSON.parse(
            sessionStorage.getItem("socool_user") || "null"
        );

        if (!savedUser) {
            setPage("home");
            setAuthMode("login");
            setShowAuth(true);
            window.history.replaceState({}, "", "/");
            return;
        }

        if (savedUser.role?.toLowerCase() !== "admin") {
            alert("Bạn không có quyền truy cập trang quản trị.");
            window.history.replaceState({}, "", "/");
            setPage("home");
            return;
        }

        setPage("admin");
    }

    checkAdminAccess();

    window.addEventListener("popstate", checkAdminAccess);

    return () => {
        window.removeEventListener("popstate", checkAdminAccess);
    };
}, []);

function handleLogin(user) {
    setCurrentUser(user);
    setShowAuth(false);
    loadCart();

    if (user?.role?.toLowerCase() === "admin") {
        window.history.pushState({}, "", "/admin");
        setPage("admin");
    } else {
        window.history.pushState({}, "", "/");
        setPage("home");
    }
}

function handleLogout() {
    const confirmed = window.confirm(
        "Bạn có chắc chắn muốn đăng xuất không?"
    );

    if (!confirmed) return;

    logout();

    setCurrentUser(null);
    setCartItems([]);
    setSelectedCartItems([]);
    setPage("home");

    window.history.replaceState({}, "", "/");
}
  // ------------------------------------------------------------
  // 6. CHỨC NĂNG GIỎ HÀNG
  // ------------------------------------------------------------
async function loadCart() {
    try {
        const data = await getCart();

        setCartItems(
            Array.isArray(data.items) ? data.items : []
        );
    } catch (error) {
        console.error("Lỗi tải giỏ hàng:", error);
        setCartItems([]);
    }
}

useEffect(() => {
    if (currentUser) {
        loadCart();
    } else {
        setCartItems([]);
        setSelectedCartItems([]);
    }
}, [currentUser]);

function openCart() {
  if (!currentUser) {
    setAuthMode("login");
    setShowAuth(true);
    return;
  }

  setPage("cart");
  loadCart();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openProfile() {
  if (!currentUser) {
    setAuthMode("login");
    setShowAuth(true);
    return;
  }

  setProfileReloadKey((prev) => prev + 1);
  setPage("profile");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openOrders() {
  if (!currentUser) {
    setAuthMode("login");
    setShowAuth(true);
    return;
  }

  setPage("orders");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

// Mua lại đơn hàng mà không thay đổi giỏ hàng hiện tại
async function handleReorder(order) {
  // Lưu vị trí đang đứng ở trang Đơn hàng
  ordersScrollY.current = window.scrollY;

  const details = order.details ?? order.Details ?? [];

  if (!Array.isArray(details) || details.length === 0) {
    throw new Error("Đơn hàng không có sản phẩm để mua lại.");
  }

  const items = details.map((item) => {
    const variantId = item.variantId ?? item.VariantId;
    const quantity = Number(item.quantity ?? item.Quantity ?? 0);

    if (!variantId || quantity <= 0) {
      throw new Error("Thông tin sản phẩm trong đơn hàng không hợp lệ.");
    }

    return {
      variantId,
      quantity,
      productName: item.productName ?? item.ProductName ?? "Sản phẩm So-Cool",
      imageUrl: item.imageUrl ?? item.ImageUrl ?? "",
      size: item.size ?? item.Size ?? "",
      color: item.color ?? item.Color ?? "",
      unitPrice: Number(item.unitPrice ?? item.UnitPrice ?? 0),
      subtotal: Number(item.subtotal ?? item.Subtotal ?? 0),
    };
  });

  setReorderItems(items);
  setSelectedCartItems([]);
  setReorderCheckoutOnly(true);
  setPaymentMethod("COD");
  setPage("cart");

  openCheckout();

  window.scrollTo({ top: 0, behavior: "smooth" });
}


async function handleAddToCart(variant, stock) {
  if (!currentUser) {
    setAuthMode("login");
    setShowAuth(true);
    return;
  }

  if (!selectedColor || !selectedSize) {
    alert("Vui lòng chọn màu sắc và kích thước.");
    return;
  }

  if (!variant) {
    alert("Không tìm thấy biến thể sản phẩm tương ứng.");
    return;
  }

  if (Number(stock) <= 0) {
    alert("Biến thể này hiện đã hết hàng.");
    return;
  }

  try {
    setAddingToCart(true);

    await addToCart(
  variant.variantId ?? variant.VariantId,
  1
);
    await loadCart();

    alert("Đã thêm sản phẩm vào giỏ hàng!");
  } catch (error) {
  alert(
    getVietnameseError(
      error,
      "Không thể thêm sản phẩm vào giỏ hàng. Vui lòng thử lại."
    )
  );
} finally {
    setAddingToCart(false);
  }
}

async function handleUpdateCart(variantId, quantity) {
  const item = cartItems.find(
    (cartItem) =>
      (cartItem.variantId ?? cartItem.VariantId) === variantId
  );

  const stock = Number(
    item?.stockQuantity ?? item?.StockQuantity ?? 0
  );

  if (!Number.isInteger(quantity) || quantity < 1) {
    alert("Số lượng phải là số nguyên lớn hơn 0.");
    return;
  }

  if (quantity > stock) {
    alert(`Số lượng vượt quá tồn kho. Hiện chỉ còn ${stock} sản phẩm.`);
    return;
  }

  try {
    await updateCartItem(variantId, quantity);
    await loadCart();
  } catch (error) {
    alert(
      getVietnameseError(
        error,
        "Không thể cập nhật số lượng sản phẩm. Vui lòng thử lại."
      )
    );
    await loadCart();
  }
}
async function handleRemoveSelectedCart() {
  if (selectedCartItems.length === 0) {
    alert("Bạn chưa chọn sản phẩm nào.");
    return;
  }

  if (!window.confirm(
    `Bạn có chắc muốn xóa ${selectedCartItems.length} sản phẩm đã chọn?`
  )) {
    return;
  }

  try {
    await Promise.all(
      selectedCartItems.map((variantId) => removeCartItem(variantId))
    );

    setSelectedCartItems([]);
    await loadCart();
    alert("Đã xóa các sản phẩm được chọn.");
  } catch (error) {
    console.error("Lỗi xóa sản phẩm:", error);
    alert("Không thể xóa một số sản phẩm. Vui lòng thử lại.");
    await loadCart();
  }
}

async function openChangeVariant(item) {
  try {
    const productId = item.productId ?? item.ProductId;

    if (!productId) {
      throw new Error("Không tìm thấy ProductId.");
    }

    setChangeVariantItem(item);
    setChangeVariantList([]);
    setChangeSelectedColor(item.color ?? item.Color ?? "");
    setChangeSelectedSize(item.size ?? item.Size ?? "");

    setLoadingChangeVariant(true);
    setShowChangeVariant(true);

    const variants = await getProductVariants(productId);

    setChangeVariantList(
      Array.isArray(variants) ? variants : []
    );

  } catch (error) {
    console.error("Lỗi tải biến thể:", error);
    alert(error.message || "Không thể tải danh sách màu sắc và kích thước.");
    setShowChangeVariant(false);
  } finally {
    setLoadingChangeVariant(false);
  }
}

async function handleConfirmChangeVariant() {
  if (!changeVariantItem) return;

  const newVariant = changeVariantList.find(
    (variant) =>
      (variant.color ?? variant.Color) === changeSelectedColor &&
      (variant.size ?? variant.Size) === changeSelectedSize
  );

  if (!newVariant) {
    alert("Không tìm thấy biến thể đã chọn.");
    return;
  }

  const oldVariantId =
    changeVariantItem.variantId ?? changeVariantItem.VariantId;

  const newVariantId =
    newVariant.variantId ?? newVariant.VariantId;

  if (Number(oldVariantId) === Number(newVariantId)) {
    setShowChangeVariant(false);
    return;
  }

  try {
    setSavingChangeVariant(true);

    await changeCartItemVariant(oldVariantId, newVariantId);

    await loadCart();

    setSelectedCartItems([]);
    setShowChangeVariant(false);
    setChangeVariantItem(null);

    alert("Đổi màu và kích thước thành công!");

  } catch (error) {
    console.error("Lỗi đổi biến thể:", error);

    alert(
      getVietnameseError(
        error,
        "Không thể đổi màu và kích thước sản phẩm."
      )
    );
  } finally {
    setSavingChangeVariant(false);
  }
}
function sortSizes(sizes) {
    const sizeOrder = [
        "XS", "S", "M", "L", "XL", "XXL", "XXXL"
    ];

    return [...sizes].sort((a, b) => {
        const indexA = sizeOrder.indexOf(
            String(a).trim().toUpperCase()
        );

        const indexB = sizeOrder.indexOf(
            String(b).trim().toUpperCase()
        );

        // Các size không nằm trong danh sách được xếp phía sau
        if (indexA === -1 && indexB === -1) {
            return String(a).localeCompare(String(b));
        }

        if (indexA === -1) return 1;
        if (indexB === -1) return -1;

        return indexA - indexB;
    });
}

  // ------------------------------------------------------------
  // 7. CHỨC NĂNG ĐỊA CHỈ NHẬN HÀNG VÀ CHECKOUT
  // ------------------------------------------------------------
async function loadCheckoutAddresses() {
  try {
    setLoadingCheckoutAddresses(true);

    const data = await getAddresses();
    const addressList = Array.isArray(data) ? data : [];

    setCheckoutAddresses(addressList);

    const defaultAddress = addressList.find(
      (address) => address.isDefault
    );

    const selectedAddress =
      addressList.find(
        (address) => String(address.addressId) === String(selectedAddressId)
      ) || defaultAddress || addressList[0];

    setSelectedAddressId(
      selectedAddress ? String(selectedAddress.addressId) : ""
    );

  } catch (error) {
  alert(
    getVietnameseError(
      error,
      "Không thể tải Sổ địa chỉ. Vui lòng kiểm tra lại thông tin."
    )
  );
} finally {
    setLoadingCheckoutAddresses(false);
  }
}

function openCheckout() {
  setShowCheckout(true);
  setShowNewCheckoutAddress(false);
  setNewCheckoutAddress(emptyCheckoutAddress);
  loadCheckoutAddresses();
}

// Cập nhật từng trường của địa chỉ mới
function handleNewAddressChange(event) {
  const { name, value, type, checked } = event.target;

  setNewCheckoutAddress((prev) => ({
    ...prev,
    [name]: type === "checkbox" ? checked : value,
  }));
}

// Lưu địa chỉ mới vào sổ địa chỉ
async function handleSaveCheckoutAddress() {
  const addressData = {
    recipientName: newCheckoutAddress.recipientName.trim(),
    phone: newCheckoutAddress.phone.trim(),
    addressLine: newCheckoutAddress.addressLine.trim(),
    ward: newCheckoutAddress.ward.trim(),
    district: newCheckoutAddress.district.trim(),
    city: newCheckoutAddress.city.trim(),
    isDefault: newCheckoutAddress.isDefault,
  };

  if (
    !addressData.recipientName ||
    !addressData.phone ||
    !addressData.addressLine ||
    !addressData.city
  ) {
    alert("Vui lòng nhập đầy đủ tên người nhận, số điện thoại, địa chỉ và tỉnh/thành phố.");
    return;
  }

  try {
    setLoadingCheckoutAddresses(true);

    await addAddress(addressData);

    // Tải lại danh sách địa chỉ sau khi lưu
    const data = await getAddresses();
    const addressList = Array.isArray(data) ? data : [];

    setCheckoutAddresses(addressList);

    // Chọn địa chỉ vừa thêm
    const newAddress = addressList.find(
      (address) =>
        address.recipientName === addressData.recipientName &&
        address.phone === addressData.phone &&
        address.addressLine === addressData.addressLine &&
        address.city === addressData.city
    );

    if (newAddress) {
      setSelectedAddressId(String(newAddress.addressId));
    } else {
      const defaultAddress = addressList.find(
        (address) => address.isDefault
      );

      setSelectedAddressId(
        String(
          defaultAddress?.addressId ??
          addressList[0]?.addressId ??
          ""
        )
      );
    }

    setNewCheckoutAddress(emptyCheckoutAddress);
    setShowNewCheckoutAddress(false);

    alert("Đã lưu địa chỉ nhận hàng thành công.");
  } catch (error) {
  alert(
    getVietnameseError(
      error,
      "Không thể lưu địa chỉ mới. Vui lòng kiểm tra lại thông tin."
    )
  );
} finally {
    setLoadingCheckoutAddresses(false);
  }
}


  // ------------------------------------------------------------
  // 8. XỬ LÝ ĐẶT HÀNG VÀ THANH TOÁN
  // ------------------------------------------------------------
async function handlePlaceOrder() {
  if (!currentUser) {
    setAuthMode("login");
    setShowAuth(true);
    return;
  }

  if (reorderCheckoutOnly) {
  if (reorderItems.length === 0) {
    alert("Không có sản phẩm để mua lại.");
    return;
  }
} else if (cartItems.length === 0) {
  alert("Giỏ hàng đang trống.");
  return;
}

  if (showNewCheckoutAddress) {
    alert("Vui lòng lưu địa chỉ mới trước khi đặt hàng.");
    return;
  }

  const selectedAddress = checkoutAddresses.find(
    (address) =>
      String(address.addressId) === String(selectedAddressId)
  );

  if (!selectedAddress) {
    alert("Vui lòng chọn địa chỉ nhận hàng.");
    return;
  }

  
const orderData = {
  customerName: selectedAddress.recipientName,
  phone: selectedAddress.phone,
  shippingAddress: [
    selectedAddress.addressLine,
    selectedAddress.ward,
    selectedAddress.district,
    selectedAddress.city,
  ].filter(Boolean).join(", "),
  paymentMethod: paymentMethod,
};

try {
  setCheckoutLoading(true);

  let result;

  if (reorderCheckoutOnly) {
    result = await reorderOrder({
      ...orderData,
      items: reorderItems.map((item) => ({
        variantId: item.variantId,
        quantity: item.quantity,
      })),
    });
  } else {
    result = await createOrder({
      ...orderData,
      selectedVariantIds: selectedCartItems,
    });
  }
  setOrdersCount((prev) => prev + 1);


if (paymentMethod === "BankTransfer") {
  // Tạo nội dung chuyển khoản theo mã đơn hàng thực tế
  setBankTransferOrder({
    orderId: result.orderId,
    subtotal: result.subtotal,
    shippingFee: result.shippingFee,
    totalAmount: result.totalAmount,
    transferContent: `SOCOOL DH${result.orderId}`,
  });

  setShowCheckout(false);
  setShowNewCheckoutAddress(false);
  setSelectedAddressId("");
  setNewCheckoutAddress(emptyCheckoutAddress);
  setSelectedCartItems([]);
  setPaymentMethod("COD");
  setReorderCheckoutOnly(false);
  setReorderItems([]);

  await loadCart();

  // Chuyển sang màn hình hướng dẫn chuyển khoản
  setPage("payment");
  window.scrollTo({ top: 0, behavior: "smooth" });

  return;
}

// Giữ nguyên quy trình COD
alert(
  `Đặt hàng thành công!
Mã đơn hàng: ${result.orderId}

Tiền hàng: ${formatPrice(result.subtotal)}
Phí vận chuyển: ${
    Number(result.shippingFee) === 0
      ? "Miễn phí"
      : formatPrice(result.shippingFee)
  }
Tổng thanh toán: ${formatPrice(result.totalAmount)}

Phương thức: Thanh toán khi nhận hàng (COD).`
);

setShowCheckout(false);
setShowNewCheckoutAddress(false);
setSelectedAddressId("");
setNewCheckoutAddress(emptyCheckoutAddress);
setSelectedCartItems([]);
setPaymentMethod("COD");
setReorderCheckoutOnly(false);
setReorderItems([]);

await loadCart();
setPage("home");
window.scrollTo({ top: 0, behavior: "smooth" });
  } catch (error) {
  alert(
    getVietnameseError(
      error,
      "Đặt hàng thất bại. Vui lòng kiểm tra lại thông tin."
    )
  );
} finally {
    setCheckoutLoading(false);
  }
}


async function handleRemoveAllCart() {
  if (cartItems.length === 0) return;

  if (!window.confirm("Bạn có chắc muốn xóa toàn bộ sản phẩm trong giỏ hàng?")) {
    return;
  }

  try {
    const variantIds = cartItems.map(
      (item) => item.variantId ?? item.VariantId
    );

    await Promise.all(
      variantIds.map((variantId) => removeCartItem(variantId))
    );

    setSelectedCartItems([]);
    await loadCart();
    alert("Đã xóa toàn bộ giỏ hàng.");
  } catch (error) {
    console.error("Lỗi xóa giỏ hàng:", error);
    alert("Không thể xóa toàn bộ giỏ hàng. Vui lòng thử lại.");
    await loadCart();
  }
}
async function handleRemoveCart(variantId) {
  if (!window.confirm("Bạn có chắc muốn xóa sản phẩm này khỏi giỏ hàng?")) {
    return;
  }

  try {
    await removeCartItem(variantId);
    await loadCart();
  } catch (error) {
    alert(error.message || "Không thể xóa sản phẩm.");
  }
}

  // ------------------------------------------------------------
  // 9. TẢI, TÌM KIẾM, LỌC VÀ SẮP XẾP DỮ LIỆU SẢN PHẨM
  // ------------------------------------------------------------
async function fetchData() {
  try {
    setLoading(true);
    setError("");

    const [productsResponse, categoriesResponse] = await Promise.all([
      fetch(API_URL),
      fetch(CATEGORY_API_URL),
    ]);

    if (!productsResponse.ok || !categoriesResponse.ok) {
      throw new Error("Không thể tải dữ liệu từ máy chủ.");
    }

    const productsData = await productsResponse.json();
    const categoriesData = await categoriesResponse.json();

    setProducts(Array.isArray(productsData) ? productsData : []);
    setCategories(Array.isArray(categoriesData) ? categoriesData : []);
  } catch (err) {
    console.error(err);
    setError(
      "Không thể kết nối đến máy chủ. Hãy kiểm tra backend và thử tải lại trang."
    );
  } finally {
    setLoading(false);
  }
}

useEffect(() => {
  fetchData();
}, []);

  const filteredProducts = useMemo(() => {
    let result = [...products];
    const searchText = keyword.trim().toLowerCase();

    if (searchText) {
      result = result.filter((product) => {
        const name = getProductName(product).toLowerCase();
        const description = getProductDescription(product).toLowerCase();

        return name.includes(searchText) || description.includes(searchText);
      });
    }

    if (category !== "all") {
      result = result.filter(
        (product) => Number(getCategoryId(product)) === Number(category)
      );
    }

    if (sort === "price-asc") {
      result.sort(
        (a, b) => Number(getProductPrice(a)) - Number(getProductPrice(b))
      );
    }

    if (sort === "price-desc") {
      result.sort(
        (a, b) => Number(getProductPrice(b)) - Number(getProductPrice(a))
      );
    }

    if (sort === "name-asc") {
      result.sort((a, b) =>
        getProductName(a).localeCompare(getProductName(b), "vi")
      );
    }

    return result;
  }, [products, keyword, category, sort]);

  // ------------------------------------------------------------
  // 10. ĐIỀU HƯỚNG VÀ MỞ CÁC TRANG
  // ------------------------------------------------------------
  function goHome() {
    setPage("home");
    setCategory("all");
    setKeyword("");
    setSelectedProduct(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function goToProducts(categoryId = "all", restoreScroll = false) {
  setPage("products");
  setSelectedProduct(null);

  if (!restoreScroll) {
    setCategory(categoryId);
    setKeyword("");
    setSort("default");

    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });

    await fetchData();
  } else {
    requestAnimationFrame(() => {
      window.scrollTo({
        top: productScrollY,
        behavior: "instant"
      });
    });
  }
}

  function searchProducts(value = keyword) {
    const searchText = value.trim();

    // Không tìm kiếm nếu chưa nhập từ khóa
    if (!searchText) {
        alert("Vui lòng nhập tên sản phẩm cần tìm!");
        return;
    }

    setKeyword(searchText);
    setPage("products");
    setCategory("all");
    setSelectedProduct(null);

    window.scrollTo({ top: 0, behavior: "smooth" });
}

  async function openProduct(product) {
  // Lưu vị trí hiện tại trước khi mở chi tiết
  setProductScrollY(window.scrollY);

  setSelectedProduct(product);
  setSelectedColor("");
  setSelectedSize("");
  setProductVariants([]);
  setPage("detail");

  window.scrollTo({ top: 0, behavior: "smooth" });

  try {
    const productId = getProductId(product);
    console.log("SẢN PHẨM ĐƯỢC MỞ:", product);
console.log("PRODUCT ID:", productId);
    const variants = await getProductVariants(productId);
    console.log("BIẾN THỂ SẢN PHẨM:", variants);

    setProductVariants(variants);

    // Chọn màu đầu tiên trong database
    if (variants.length > 0) {
      setSelectedColor(
        variants[0].color ?? variants[0].Color ?? ""
      );
    }
  } catch (error) {
    console.error("Lỗi tải biến thể sản phẩm:", error);
    alert("Không thể tải size và màu sắc của sản phẩm.");
  }
}

  // ------------------------------------------------------------
  // 11. COMPONENT DÙNG CHUNG: THẺ SẢN PHẨM VÀ LƯỚI SẢN PHẨM
  // ------------------------------------------------------------
  function ProductCard({ product }) {
    const image = getProductMainImage(product);
    const categoryName = categories.find(
      (item) =>
        Number(item.categoryId ?? item.CategoryId) ===
        Number(getCategoryId(product))
    );

    return (
      <article className="product-card">
        <button
          className="product-image-button"
          onClick={() => openProduct(product)}
          aria-label={`Xem ${getProductName(product)}`}
        >
          <img
            src={image}
            alt={getProductName(product)}
            className="product-image"
            onError={(event) => {
              event.currentTarget.src = `${IMAGE_ROOT}/Banner/1.jpg`;
            }}
          />
          <span className="product-label">SO-COOL</span>
        </button>

        <div className="product-info">
          <p className="product-category">
            {categoryName?.categoryName ||
              categoryName?.CategoryName ||
              "Thời trang"}
          </p>

          <h3>{getProductName(product)}</h3>

          <p className="product-price">
            {formatPrice(getProductPrice(product))}
          </p>

          <p className="product-sold">
  Đã bán: {getSoldQuantity(product)} sản phẩm
</p>

          <button
            className="product-detail-button"
            onClick={() => openProduct(product)}
          >
            Xem chi tiết
          </button>
        </div>
      </article>
    );
  }

  function ProductGrid({ data }) {
    if (loading) {
      return <div className="message">Đang tải sản phẩm...</div>;
    }

    if (error) {
      return <div className="message error-message">{error}</div>;
    }

    if (data.length === 0) {
      return (
        <div className="message">Không tìm thấy sản phẩm phù hợp.</div>
      );
    }

    return (
      <div className="product-grid">
        {data.map((product) => (
          <ProductCard
            key={getProductId(product)}
            product={product}
          />
        ))}
      </div>
    );
  }

  function CategorySection() {
    return (
      <section className="category-section">
        <div className="section-heading">
          <p className="section-subtitle">KHÁM PHÁ PHONG CÁCH</p>
          <h2>Danh mục sản phẩm</h2>
          <p>Lựa chọn phong cách phù hợp với cá tính của bạn.</p>
        </div>

        <div className="category-grid">
          {categories.map((item) => {
            const id = item.categoryId ?? item.CategoryId;
            const name = item.categoryName ?? item.CategoryName;

            return (
              <button
                className="category-card"
                key={id}
                onClick={() => goToProducts(String(id))}
              >
                <CategoryImage
  key={id}
  images={categoryImages[id] || [`${IMAGE_ROOT}/Banner/1.jpg`]}
  alt={name}
/>
                <span>{name}</span>
              </button>
            );
          })}
        </div>
      </section>
    );
  }

  
  // ------------------------------------------------------------
  // 12. COMPONENT DANH MỤC VÀ TRÌNH CHIẾU BANNER
  // ------------------------------------------------------------
function CategoryImage({ images, alt }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!images || images.length <= 1) return;

    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % images.length);
    }, 5000);

    return () => clearInterval(timer);
  }, [images]);

  return (
    <img
      src={images[index]}
      alt={alt}
      className="category-image"
      onError={(e) => {
        e.currentTarget.src = "/images/scpic/Banner/1.jpg";
      }}
    />
  );
}


  
function BannerSlider() {
  const banners = [
    "/images/scpic/Banner/1.jpg",
    "/images/scpic/Banner/2.jpg",
    "/images/scpic/Banner/3.jpg",
    "/images/scpic/Banner/4.jpg",
  ];

  const [currentIndex, setCurrentIndex] = useState(0);

  // Tự động chuyển ảnh sau mỗi 5 giây
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % banners.length);
    }, 5000);

    return () => clearInterval(timer);
  }, []);

  const prevSlide = () => {
    setCurrentIndex((prev) =>
      prev === 0 ? banners.length - 1 : prev - 1
    );
  };

  const nextSlide = () => {
    setCurrentIndex((prev) => (prev + 1) % banners.length);
  };

  return (
    <section className="hero-slider">
      <img
        src={banners[currentIndex]}
        alt={`Banner So-Cool ${currentIndex + 1}`}
        className="hero-slider-image"
        onClick={nextSlide}
      />

      <button
        className="slider-arrow slider-prev"
        onClick={prevSlide}
        aria-label="Ảnh trước"
      >
        ❮
      </button>

      <button
        className="slider-arrow slider-next"
        onClick={nextSlide}
        aria-label="Ảnh tiếp theo"
      >
        ❯
      </button>

      <div className="slider-dots">
        {banners.map((banner, index) => (
          <button
            key={banner}
            className={`slider-dot ${
              currentIndex === index ? "active" : ""
            }`}
            onClick={() => setCurrentIndex(index)}
            aria-label={`Chuyển đến banner ${index + 1}`}
          />
        ))}
      </div>
    </section>
  );
}

  // ------------------------------------------------------------
  // 13. TRANG CHỦ
  // ------------------------------------------------------------
  function HomePage() {
    const featuredProducts = [...products]
  .sort(
    (a, b) => getSoldQuantity(b) - getSoldQuantity(a)
  )
  .slice(0, 4);

    return (
      <>

       {/* Banner */}
  <BannerSlider />

  {/* Nội dung giới thiệu */}
          <div className="hero-content">
            <p className="hero-subtitle">NEW COLLECTION</p>
            <h1>THỜI TRANG LÀ CÁCH BẠN THỂ HIỆN CHÍNH MÌNH</h1>
            <span className="hero-description">
  Khám phá những thiết kế trẻ trung, hiện đại và mang đậm dấu ấn cá nhân So-Cool.
</span>
          </div>

        <CategorySection />

        <section className="benefits-section">
          <div className="benefit-item">
            <span>✦</span>
            <h3>Phong cách hiện đại</h3>
            <p>Cập nhật xu hướng thời trang mới.</p>
          </div>

          <div className="benefit-item">
            <span>✓</span>
            <h3>Chất lượng đảm bảo</h3>
            <p>Chú trọng chất liệu và trải nghiệm.</p>
          </div>

          <div className="benefit-item">
            <span>♡</span>
            <h3>Phục vụ tận tâm</h3>
            <p>Luôn đặt trải nghiệm khách hàng lên đầu.</p>
          </div>
        </section>

        <section className="featured-section">
          <div className="section-heading">
            <p className="section-subtitle">SO-COOL COLLECTION</p>
            <h2>Sản phẩm nổi bật</h2>
            <p>Những sản phẩm được giới thiệu từ cửa hàng.</p>
          </div>

          <ProductGrid data={featuredProducts} />

          <div className="center-button">
            <button
              className="primary-button"
              onClick={() => goToProducts("all")}
            >
              Xem tất cả sản phẩm
            </button>
          </div>
        </section>

        <section className="promo-section">
  <div className="promo-content">
    <p className="section-subtitle">YOUR STYLE, YOUR STORY</p>

    <h2>Định hình phong cách riêng của bạn</h2>

    <p>
      Tìm kiếm những món đồ phù hợp và tạo nên dấu ấn riêng
      cùng So-Cool.
    </p>

    <button
      className="light-button"
      onClick={() => goToProducts("all")}
    >
      Mua sắm ngay
    </button>
  </div>
</section>
      </>
    );
  }

  // ------------------------------------------------------------
  // 14. TRANG DANH SÁCH SẢN PHẨM
  // ------------------------------------------------------------
  function ProductsPage() {
    return (
      <main className="page-container">
        <div className="page-heading">
          <p className="section-subtitle">SO-COOL STORE</p>
          <h1>Sản phẩm</h1>
          <p>Khám phá các sản phẩm thời trang tại So-Cool.</p>
        </div>

        <div className="sort-container">
    <label htmlFor="sort-products">Sắp xếp:</label>

    <select
        id="sort-products"
        value={sort}
        onChange={(event) => setSort(event.target.value)}
        aria-label="Sắp xếp sản phẩm"
    >
        <option value="default">Mặc định</option>
        <option value="price-desc">Giá từ cao đến thấp</option>
        <option value="price-asc">Giá từ thấp đến cao</option>
        <option value="name-asc">Theo chữ cái (A đến Z)</option>
    </select>
</div>

        <div className="filter-section">
          <h3>Danh mục</h3>

          <div className="filter-list">
            <button
              className={
                category === "all"
                  ? "filter-button active"
                  : "filter-button"
              }
              onClick={() => setCategory("all")}
            >
              Tất cả
            </button>

            {categories.map((item) => {
              const id = item.categoryId ?? item.CategoryId;
              const name = item.categoryName ?? item.CategoryName;

              return (
                <button
                  key={id}
                  className={
                    Number(category) === Number(id)
                      ? "filter-button active"
                      : "filter-button"
                  }
                  onClick={() => setCategory(String(id))}
                >
                  {name}
                </button>
              );
            })}
          </div>
        </div>

        <div className="result-heading">
          <h2>
            {category === "all"
              ? "Tất cả sản phẩm"
              : categories.find(
                  (item) =>
                    Number(item.categoryId ?? item.CategoryId) ===
                    Number(category)
                )?.categoryName ||
                categories.find(
                  (item) =>
                    Number(item.CategoryId) === Number(category)
                )?.CategoryName ||
                "Sản phẩm"}
          </h2>
          <span>{filteredProducts.length} sản phẩm</span>
        </div>

        <ProductGrid data={filteredProducts} />
      </main>
    );
  }

  // ------------------------------------------------------------
  const FRONTEND_URL = "http://localhost:5173";
const BACKEND_URL = "http://localhost:5259";

function getProductImageUrl(imageUrl) {
    if (!imageUrl) {
        return `${FRONTEND_URL}/images/scpic/Banner/1.jpg`;
    }

    if (imageUrl.startsWith("http://") || imageUrl.startsWith("https://")) {
        return imageUrl;
    }

    if (imageUrl.startsWith("/images/")) {
        return `${FRONTEND_URL}${imageUrl}`;
    }

    return `${BACKEND_URL}${imageUrl.startsWith("/") ? "" : "/"}${imageUrl}`;
}
  // ------------------------------------------------------------
  // 15. TRANG GIỎ HÀNG VÀ GIAO DIỆN CHECKOUT
  // ------------------------------------------------------------
  function CartPage() {
    const allSelected =
      cartItems.length > 0 &&
      cartItems.every((item) =>
        selectedCartItems.includes(item.variantId ?? item.VariantId)
      );

    const selectedQuantity = cartItems
      .filter((item) =>
        selectedCartItems.includes(item.variantId ?? item.VariantId)
      )
      .reduce(
        (total, item) =>
          total + Number(item.quantity ?? item.Quantity ?? 0),
        0
      );

    const selectedSubtotal = reorderCheckoutOnly
      ? reorderItems.reduce(
          (total, item) => total + item.unitPrice * item.quantity,
          0
        )
      : cartItems
          .filter((item) =>
            selectedCartItems.includes(item.variantId ?? item.VariantId)
          )
          .reduce(
            (total, item) =>
              total + Number(item.totalPrice ?? item.TotalPrice ?? 0),
            0
          );

    const shippingFee =
      selectedSubtotal >= 100000 ? 0 : selectedSubtotal > 0 ? 30000 : 0;

    const checkoutTotal = selectedSubtotal + shippingFee;

    function handleSelectAll(checked) {
      if (checked) {
        setSelectedCartItems(
          cartItems.map((item) => item.variantId ?? item.VariantId)
        );
      } else {
        setSelectedCartItems([]);
      }
    }

    function handleSelectItem(variantId, checked) {
      if (checked) {
        setSelectedCartItems((prev) =>
          prev.includes(variantId) ? prev : [...prev, variantId]
        );
      } else {
        setSelectedCartItems((prev) =>
          prev.filter((id) => id !== variantId)
        );
      }
    }

    function closeCheckout() {
      setShowCheckout(false);

      if (reorderCheckoutOnly) {
        setReorderCheckoutOnly(false);
        setReorderItems([]);
        setPage("orders");
      }
    }

    return (
      <main
        className={`page-container cart-page ${
          reorderCheckoutOnly ? "reorder-checkout-only" : ""
        }`}
      >
        <div className="page-heading">
          <p className="section-subtitle">SO-COOL STORE</p>
          <h1>Giỏ hàng ({cartItems.length} sản phẩm)</h1>
          <p>Kiểm tra sản phẩm, màu sắc, kích thước và số lượng trước khi đặt hàng.</p>
        </div>

        {cartItems.length === 0 && !reorderCheckoutOnly ? (
          <div className="empty-cart">
            <div className="empty-cart-icon">🛒</div>
            <h2>Giỏ hàng đang trống</h2>
            <p>Hãy khám phá và chọn sản phẩm yêu thích của bạn.</p>

            <button
              className="primary-button"
              onClick={() => goToProducts("all")}
            >
              Tiếp tục mua sắm
            </button>
          </div>
        ) : (
          <>
            <div className="cart-desktop-layout">
              {/* CỘT TRÁI: THANH CHỌN + DANH SÁCH SẢN PHẨM */}
              <div className="cart-left-column">
                <div className="cart-toolbar">
                  <label className="cart-select-all">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={(event) =>
                        handleSelectAll(event.target.checked)
                      }
                    />
                    <span>Chọn tất cả ({cartItems.length} sản phẩm)</span>
                  </label>

                  <div className="cart-bulk-actions">
                    <button
                      type="button"
                      className="cart-delete-selected"
                      onClick={handleRemoveSelectedCart}
                      disabled={selectedCartItems.length === 0}
                    >
                      🗑 Xóa mục đã chọn ({selectedCartItems.length})
                    </button>

                    <button
                      type="button"
                      className="cart-delete-all"
                      onClick={handleRemoveAllCart}
                    >
                      Xóa tất cả
                    </button>
                  </div>
                </div>

                <div className="cart-list">
                  {cartItems.map((item) => {
                    const variantId = item.variantId ?? item.VariantId;
                    const quantity = Number(item.quantity ?? item.Quantity ?? 0);
                    const stock = Number(
                      item.stockQuantity ?? item.StockQuantity ?? 0
                    );
                    const unitPrice = Number(item.unitPrice ?? item.UnitPrice ?? 0);
                    const itemTotal = Number(item.totalPrice ?? item.TotalPrice ?? 0);
                    const color = item.color || item.Color || "—";
                    const size = item.size || item.Size || "—";

                    const imageUrl =
                      item.variantImageUrl ||
                      item.VariantImageUrl ||
                      item.imageUrl ||
                      item.ImageUrl ||
                      "";

                    const fullImageUrl = imageUrl
                      ? getProductImageUrl(imageUrl)
                      : `${IMAGE_ROOT}/Banner/1.jpg`;

                    return (
                      <div className="cart-item" key={variantId}>
                        <input
                          className="cart-item-checkbox"
                          type="checkbox"
                          checked={selectedCartItems.includes(variantId)}
                          onChange={(event) =>
                            handleSelectItem(variantId, event.target.checked)
                          }
                        />

                        <img
                          className="cart-item-image"
                          src={fullImageUrl}
                          alt={item.productName || item.ProductName || "Sản phẩm"}
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src =
                              "http://localhost:5173/images/scpic/Banner/1.jpg";
                          }}
                        />

                        <div className="cart-item-main">
                            {/* BÊN TRÁI: THÔNG TIN SẢN PHẨM */}
                            <div className="cart-item-info">
                                <h3>{item.productName || item.ProductName}</h3>

                                <div className="cart-item-variant-row">
                                    <span className="cart-variant-badge">
                                        Màu: {color} / Size: {size}
                                    </span>

                                    <button
                                        type="button"
                                        className="change-variant-button"
                                        onClick={() => openChangeVariant(item)}
                                    >
                                        Đổi màu / Size
                                    </button>
                                </div>

                                <p className="cart-unit-price">
                                    <strong>{formatPrice(unitPrice)}</strong>
                                </p>
                            </div>

                            {/* BÊN PHẢI: ĐIỀU CHỈNH SỐ LƯỢNG */}
                            <div className="cart-item-right">
                                <div className="cart-quantity">
                                    <button
                                        type="button"
                                        disabled={quantity <= 1}
                                        onClick={() =>
                                            handleUpdateCart(variantId, quantity - 1)
                                        }
                                    >
                                        −
                                    </button>

                                    <input
                                        key={`${variantId}-${quantity}`}
                                        type="number"
                                        min="1"
                                        max={stock}
                                        step="1"
                                        defaultValue={quantity}
                                        aria-label="Số lượng sản phẩm"
                                        onBlur={(event) => {
                                            const value = event.currentTarget.value.trim();
                                            const newQuantity = Number(value);

                                            if (
                                                value === "" ||
                                                !Number.isInteger(newQuantity) ||
                                                newQuantity < 1
                                            ) {
                                                alert("Số lượng phải là số nguyên lớn hơn 0.");
                                                event.currentTarget.value = String(quantity);
                                                return;
                                            }

                                            if (newQuantity > stock) {
                                                alert(
                                                    `Số lượng vượt quá tồn kho. Hiện chỉ còn ${stock} sản phẩm.`
                                                );
                                                event.currentTarget.value = String(quantity);
                                                return;
                                            }

                                            if (newQuantity !== quantity) {
                                                handleUpdateCart(variantId, newQuantity);
                                            }
                                        }}
                                        onKeyDown={(event) => {
                                            if (event.key === "Enter") {
                                                event.currentTarget.blur();
                                            }
                                        }}
                                    />

                                    <button
                                        type="button"
                                        disabled={quantity >= stock}
                                        onClick={() =>
                                            handleUpdateCart(variantId, quantity + 1)
                                        }
                                    >
                                        +
                                    </button>
                                </div>
                            </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* CỘT PHẢI: TÓM TẮT ĐƠN HÀNG & NÚT ĐẶT HÀNG */}
              <aside className="cart-summary">
                <h2>Tổng quan đơn hàng</h2>

                <div className="cart-price-row">
                  <span>Mặt hàng đã chọn:</span>
                  <strong>{selectedCartItems.length} sản phẩm</strong>
                </div>

                <div className="cart-price-row">
                  <span>Tổng số lượng:</span>
                  <strong>{selectedQuantity}</strong>
                </div>

                <div className="cart-price-row">
                  <span>Tiền hàng:</span>
                  <strong>{formatPrice(selectedSubtotal)}</strong>
                </div>

                <div className="cart-price-row">
                  <span>Phí vận chuyển:</span>
                  <strong>
                    {shippingFee === 0 && selectedSubtotal > 0
                      ? "Miễn phí"
                      : formatPrice(shippingFee)}
                  </strong>
                </div>

                {selectedSubtotal > 0 && selectedSubtotal < 100000 && (
                  <p className="shipping-note">
                    Mua từ 100.000₫ để được miễn phí vận chuyển.
                  </p>
                )}

                <div className="cart-summary-total">
                  <span>Tổng thanh toán:</span>
                  <strong>{formatPrice(checkoutTotal)}</strong>
                </div>

                <button
                  type="button"
                  className="primary-button cart-checkout-button"
                  onClick={() => {
                    if (selectedCartItems.length === 0) {
                      alert("Vui lòng chọn ít nhất một sản phẩm để đặt hàng.");
                      return;
                    }

                    openCheckout();
                  }}
                >
                  Tiến hành đặt hàng
                </button>
              </aside>
            </div>

            {showChangeVariant && changeVariantItem && (
              <div className="checkout-modal-overlay">
                <div className="checkout-form checkout-modal">
                  <div className="checkout-modal-header">
                    <h2>Đổi màu sắc / kích thước</h2>

                    <button
                      type="button"
                      className="checkout-modal-close"
                      onClick={() => setShowChangeVariant(false)}
                    >
                      ×
                    </button>
                  </div>

                  {loadingChangeVariant ? (
                    <p>Đang tải biến thể...</p>
                  ) : (
                    <>
                      <div className="change-variant-preview">
                        {(() => {
                          const previewVariant =
                            changeVariantList.find(
                              (v) =>
                                (v.color ?? v.Color) === changeSelectedColor &&
                                (v.size ?? v.Size) === changeSelectedSize
                            ) ||
                            changeVariantList.find(
                              (v) => (v.color ?? v.Color) === changeSelectedColor
                            );

                          const previewImage =
                            previewVariant?.imageUrl ??
                            previewVariant?.ImageUrl ??
                            changeVariantItem?.variantImageUrl ??
                            changeVariantItem?.VariantImageUrl ??
                            changeVariantItem?.imageUrl ??
                            changeVariantItem?.ImageUrl;

                          return (
                            <img
                              src={getProductImageUrl(previewImage)}
                              alt="Ảnh sản phẩm đang chọn"
                              onError={(e) => {
                                e.currentTarget.onerror = null;
                                e.currentTarget.src = `${IMAGE_ROOT}/Banner/1.jpg`;
                              }}
                            />
                          );
                        })()}
                      </div>

                      <h3>Màu sắc</h3>

                      <div className="color-list">
                        {[
                          ...new Set(
                            changeVariantList.map((v) => v.color ?? v.Color)
                          ),
                        ]
                          .filter(Boolean)
                          .map((color) => (
                            <button
                              key={color}
                              type="button"
                              className={
                                changeSelectedColor === color
                                  ? "color-button active"
                                  : "color-button"
                              }
                              onClick={() => {
                                const currentSize = changeSelectedSize;

                                setChangeSelectedColor(color);

                                const sameSizeVariant = changeVariantList.find(
                                  (v) =>
                                    (v.color ?? v.Color) === color &&
                                    (v.size ?? v.Size) === currentSize
                                );

                                const sameSizeStock = Number(
                                  sameSizeVariant?.stockQuantity ??
                                    sameSizeVariant?.StockQuantity ??
                                    0
                                );

                                if (sameSizeVariant && sameSizeStock > 0) {
                                  setChangeSelectedSize(currentSize);
                                } else {
                                  setChangeSelectedSize("");
                                }
                              }}
                            >
                              {color}
                            </button>
                          ))}
                      </div>

                      <h3>Kích thước</h3>

                      <div className="size-list">
                        {sortSizes([
                          ...new Set(
                            changeVariantList
                              .filter(
                                (v) =>
                                  (v.color ?? v.Color) === changeSelectedColor
                              )
                              .map((v) => v.size ?? v.Size)
                              .filter(Boolean)
                          ),
                        ]).map((size) => {
                          const variant = changeVariantList.find(
                            (v) =>
                              (v.color ?? v.Color) === changeSelectedColor &&
                              (v.size ?? v.Size) === size
                          );

                          const stock = Number(
                            variant?.stockQuantity ??
                              variant?.StockQuantity ??
                              0
                          );

                          return (
                            <button
                              key={size}
                              type="button"
                              disabled={stock <= 0}
                              className={
                                changeSelectedSize === size
                                  ? "size-button active"
                                  : "size-button"
                              }
                              onClick={() => setChangeSelectedSize(size)}
                            >
                              {size}
                            </button>
                          );
                        })}
                      </div>

                      <div className="checkout-actions">
                        <button
                          type="button"
                          onClick={() => setShowChangeVariant(false)}
                        >
                          Hủy
                        </button>

                        <button
                          type="button"
                          className="primary-button"
                          onClick={handleConfirmChangeVariant}
                          disabled={savingChangeVariant}
                        >
                          {savingChangeVariant ? "Đang cập nhật..." : "Xác nhận"}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}

            {showCheckout && (
              <div className="checkout-modal-overlay">
                <div
                  className="checkout-form checkout-modal"
                  ref={checkoutFormRef}
                  onClick={(event) => event.stopPropagation()}
                >
                  <div className="checkout-modal-header">
                    <h2>Thông tin nhận hàng</h2>

                    <button
                      type="button"
                      className="checkout-modal-close"
                      onClick={closeCheckout}
                      disabled={checkoutLoading}
                      aria-label="Đóng"
                    >
                      ×
                    </button>
                  </div>

                  {loadingCheckoutAddresses ? (
                    <p>Đang tải sổ địa chỉ...</p>
                  ) : (
                    <>
                      {!showNewCheckoutAddress && (
                        <>
                          <div className="checkout-field">
                            <label>Chọn địa chỉ nhận hàng</label>

                            {checkoutAddresses.length > 0 ? (
                              <select
                                value={selectedAddressId}
                                onChange={(event) =>
                                  setSelectedAddressId(event.target.value)
                                }
                              >
                                {checkoutAddresses.map((address) => (
                                  <option
                                    key={address.addressId}
                                    value={String(address.addressId)}
                                  >
                                    {address.recipientName} - {address.phone}
                                    {address.isDefault ? " (Mặc định)" : ""}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <p>
                                Bạn chưa có địa chỉ nhận hàng. Hãy thêm địa chỉ
                                mới.
                              </p>
                            )}
                          </div>

                          {checkoutAddresses.length > 0 &&
                            (() => {
                              const selectedAddress = checkoutAddresses.find(
                                (address) =>
                                  String(address.addressId) ===
                                  String(selectedAddressId)
                              );

                              return selectedAddress ? (
                                <div className="checkout-address-preview">
                                  <p>
                                    <strong>{selectedAddress.recipientName}</strong>
                                  </p>
                                  <p>{selectedAddress.phone}</p>
                                  <p>
                                    {[
                                      selectedAddress.addressLine,
                                      selectedAddress.ward,
                                      selectedAddress.district,
                                      selectedAddress.city,
                                    ]
                                      .filter(Boolean)
                                      .join(", ")}
                                  </p>
                                </div>
                              ) : null;
                            })()}

                          <button
                            type="button"
                            onClick={() => {
                              setNewCheckoutAddress(emptyCheckoutAddress);
                              setShowNewCheckoutAddress(true);
                            }}
                          >
                            + Thêm địa chỉ mới
                          </button>
                        </>
                      )}

                      {showNewCheckoutAddress && (
                        <div className="checkout-new-address">
                          <h3>Thêm địa chỉ nhận hàng</h3>

                          <div className="checkout-field">
                            <label>Họ và tên người nhận *</label>
                            <input
                              type="text"
                              name="recipientName"
                              value={newCheckoutAddress.recipientName}
                              onChange={handleNewAddressChange}
                              placeholder="Nhập họ và tên"
                            />
                          </div>

                          <div className="checkout-field">
                            <label>Số điện thoại *</label>
                            <input
                              type="tel"
                              name="phone"
                              value={newCheckoutAddress.phone}
                              onChange={handleNewAddressChange}
                              placeholder="Nhập số điện thoại"
                            />
                          </div>

                          <div className="checkout-field">
                            <label>Địa chỉ cụ thể *</label>
                            <input
                              type="text"
                              name="addressLine"
                              value={newCheckoutAddress.addressLine}
                              onChange={handleNewAddressChange}
                              placeholder="Số nhà, tên đường..."
                            />
                          </div>

                          <div className="checkout-field">
                            <label>Phường/Xã</label>
                            <input
                              type="text"
                              name="ward"
                              value={newCheckoutAddress.ward}
                              onChange={handleNewAddressChange}
                              placeholder="Nhập phường/xã"
                            />
                          </div>

                          <div className="checkout-field">
                            <label>Quận/Huyện</label>
                            <input
                              type="text"
                              name="district"
                              value={newCheckoutAddress.district}
                              onChange={handleNewAddressChange}
                              placeholder="Nhập quận/huyện"
                            />
                          </div>

                          <div className="checkout-field">
                            <label>Tỉnh/Thành phố *</label>
                            <input
                              type="text"
                              name="city"
                              value={newCheckoutAddress.city}
                              onChange={handleNewAddressChange}
                              placeholder="Nhập tỉnh/thành phố"
                            />
                          </div>

                          <label className="checkout-default-address">
                            <input
                              type="checkbox"
                              name="isDefault"
                              checked={newCheckoutAddress.isDefault}
                              onChange={handleNewAddressChange}
                            />
                            Đặt làm địa chỉ mặc định
                          </label>

                          <div className="checkout-actions">
                            <button
                              type="button"
                              onClick={() => setShowNewCheckoutAddress(false)}
                              disabled={loadingCheckoutAddresses}
                            >
                              Hủy
                            </button>

                            <button
                              type="button"
                              className="primary-button"
                              onClick={handleSaveCheckoutAddress}
                              disabled={loadingCheckoutAddresses}
                            >
                              Lưu địa chỉ
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  <div className="checkout-order-summary">
                    <h3>Chi tiết thanh toán</h3>
                        {/* Danh sách sản phẩm và thông tin biến thể */}
                        <div className="reorder-product-list">
                            <h4>Sản phẩm trong đơn hàng</h4>

                            {reorderCheckoutOnly ? (
                                // Trường hợp mua lại đơn hàng
                                reorderItems.map((item) => (
                                    <div
                                        className="reorder-product-item"
                                        key={item.variantId}
                                    >
                                        <img
                                            src={
                                                item.imageUrl ||
                                                `${IMAGE_ROOT}/Banner/1.jpg`
                                            }
                                            alt={item.productName}
                                            onError={(event) => {
                                                event.currentTarget.src =
                                                    `${IMAGE_ROOT}/Banner/1.jpg`;
                                            }}
                                        />

                                        <div>
                                            <strong>{item.productName}</strong>
                                            <p>Màu: {item.color || "—"} / Size: {item.size || "—"}</p>
                                            <p>Số lượng: {item.quantity}</p>
                                            <p>
                                              <strong>{formatPrice(item.unitPrice)}</strong>
                                            </p>
                                        </div>
                                    </div>
                                ))
                            ) : (
                                // Trường hợp đặt hàng từ giỏ hàng
                                cartItems
                                    .filter((item) => {
                                        const variantId =
                                            item.variantId ?? item.VariantId;

                                        return selectedCartItems.some(
                                            (id) => String(id) === String(variantId)
                                        );
                                    })
                                    .map((item) => {
                                        const variantId =
                                            item.variantId ?? item.VariantId;

                                        const productName =
                                            item.productName ?? item.ProductName;

                                        const color =
                                            item.color ?? item.Color ?? "—";

                                        const size =
                                            item.size ?? item.Size ?? "—";

                                        const quantity = Number(
                                            item.quantity ?? item.Quantity ?? 0
                                        );

                                        const unitPrice = Number(
                                            item.unitPrice ?? item.UnitPrice ?? 0
                                        );

                                        const image =
                                            item.variantImageUrl ??
                                            item.VariantImageUrl ??
                                            item.imageUrl ??
                                            item.ImageUrl;

                                        const totalPrice = unitPrice * quantity;

                                        return (
                                            <div
                                                className="reorder-product-item"
                                                key={variantId}
                                            >
                                                <img
                                                    src={
                                                        image
                                                            ? getProductImageUrl(image)
                                                            : `${IMAGE_ROOT}/Banner/1.jpg`
                                                    }
                                                    alt={productName}
                                                    onError={(event) => {
                                                        event.currentTarget.src =
                                                            `${IMAGE_ROOT}/Banner/1.jpg`;
                                                    }}
                                                />

                                                <div>
                                                    <strong>{productName}</strong>
                                                    <p>Màu: {color} / Size: {size}</p>
                                                    <p>Số lượng: {quantity}</p>
                                                    <p>
                                                        <strong>{formatPrice(unitPrice)}</strong>
                                                    </p>
                                                </div>
                                            </div>
                                        );
                                    })
                            )}
                        </div>

                    <div className="cart-price-row">
                      <span>Tiền hàng:</span>
                      <strong>{formatPrice(selectedSubtotal)}</strong>
                    </div>

                    <div className="cart-price-row">
                      <span>Phí vận chuyển:</span>
                      <strong>
                        {shippingFee === 0 && selectedSubtotal > 0
                          ? "Miễn phí"
                          : formatPrice(shippingFee)}
                      </strong>
                    </div>

                    <div className="cart-price-total">
                      <span>Tổng thanh toán:</span>
                      <strong>{formatPrice(checkoutTotal)}</strong>
                    </div>
                  </div>

                  <div className="checkout-payment">
                    <h3 className="checkout-payment-title">
                      Phương thức thanh toán
                    </h3>

                    <label
                      className={`checkout-payment-option ${
                        paymentMethod === "COD" ? "active" : ""
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="COD"
                        checked={paymentMethod === "COD"}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                      />

                      <span className="payment-icon">💵</span>

                      <span className="payment-content">
                        <strong>Thanh toán khi nhận hàng (COD)</strong>
                        <small>Thanh toán khi nhận được hàng</small>
                      </span>
                    </label>

                    <label
                      className={`checkout-payment-option ${
                        paymentMethod === "BankTransfer" ? "active" : ""
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="BankTransfer"
                        checked={paymentMethod === "BankTransfer"}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                      />

                      <span className="payment-icon">🏦</span>

                      <span className="payment-content">
                        <strong>Chuyển khoản ngân hàng</strong>
                        <small>Thanh toán bằng hình thức chuyển khoản</small>
                      </span>
                    </label>
                  </div>


                  <div className="checkout-actions">
                    <button
                      type="button"
                      onClick={closeCheckout}
                      disabled={checkoutLoading || loadingCheckoutAddresses}
                    >
                      Quay lại
                    </button>

                    <button
                      type="button"
                      className="primary-button"
                      onClick={handlePlaceOrder}
                      disabled={
                        checkoutLoading ||
                        loadingCheckoutAddresses ||
                        showNewCheckoutAddress ||
                        checkoutAddresses.length === 0 ||
                        !selectedAddressId
                      }
                    >
                      {checkoutLoading
                        ? "Đang đặt hàng..."
                        : "Xác nhận đặt hàng"}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    );
  }


// ------------------------------------------------------------
// 16. TRANG HƯỚNG DẪN THANH TOÁN CHUYỂN KHOẢN
// ------------------------------------------------------------
function PaymentPage() {
  // Không có thông tin đơn hàng thì quay về thông báo
  if (!bankTransferOrder) {
    return (
      <main className="page-container">
        <div className="message">
          Không tìm thấy thông tin đơn hàng cần thanh toán.
          <button className="primary-button" onClick={goHome}>
            Về trang chủ
          </button>
        </div>
      </main>
    );
  }

  // Tạo mã QR sau khi đã kiểm tra có đơn hàng
  const qrUrl = `https://img.vietqr.io/image/TCB-11116666664-compact2.png?amount=${Number(
    bankTransferOrder.totalAmount
  )}&addInfo=${encodeURIComponent(
    bankTransferOrder.transferContent
  )}&accountName=${encodeURIComponent("NGUYEN HUU QUANG")}`;

  return (
    <main className="page-container bank-payment-page">
      <div className="page-heading">
        <p className="section-subtitle">SO-COOL STORE</p>
        <h1>Hướng dẫn thanh toán</h1>
        <p>Đơn hàng của bạn đã được tạo thành công.</p>
      </div>

      <div className="bank-payment-card">
        <div className="bank-payment-status">
          <span>✓</span>
          <div>
            <h2>Đặt hàng thành công</h2>
            <p>Đơn hàng đang chờ xác nhận thanh toán.</p>
          </div>
        </div>

        <div className="bank-payment-order">
          <p>
            Mã đơn hàng:
            <strong>DH{bankTransferOrder.orderId}</strong>
          </p>

          <p>
            Trạng thái thanh toán:
            <strong className="payment-pending">
              Chờ xác nhận
            </strong>
          </p>
        </div>

        <div className="bank-payment-qr">
          <h3>Quét mã QR để thanh toán</h3>

          <img
            src={qrUrl}
            alt="Mã QR thanh toán So-Cool qua Techcombank"
          />

          <p>
            Quét mã bằng ứng dụng ngân hàng và kiểm tra thông tin
            trước khi chuyển.
          </p>
        </div>

        <h3>Thông tin tài khoản nhận tiền</h3>

        <div className="bank-payment-details">
          <p>
            Ngân hàng:
            <strong>Techcombank</strong>
          </p>

          <p>
            Số tài khoản:
            <strong>1111 6666 6664</strong>
          </p>

          <p>
            Chủ tài khoản:
            <strong>NGUYEN HUU QUANG</strong>
          </p>
        </div>

        <h3>Chi tiết thanh toán</h3>

        <div className="bank-payment-details">
          <p>
            Tiền hàng:
            <strong>{formatPrice(bankTransferOrder.subtotal)}</strong>
          </p>

          <p>
            Phí vận chuyển:
            <strong>
              {Number(bankTransferOrder.shippingFee) === 0
                ? "Miễn phí"
                : formatPrice(bankTransferOrder.shippingFee)}
            </strong>
          </p>

          <div className="bank-payment-total">
            <span>Tổng tiền cần chuyển:</span>
            <strong>
              {formatPrice(bankTransferOrder.totalAmount)}
            </strong>
          </div>
        </div>

        <h3>Nội dung chuyển khoản</h3>

        <div className="bank-transfer-content">
          <strong>{bankTransferOrder.transferContent}</strong>

          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(
                bankTransferOrder.transferContent
              );
              alert("Đã sao chép nội dung chuyển khoản.");
            }}
          >
            Sao chép
          </button>
        </div>

        <p className="bank-payment-note">
          Vui lòng chuyển đúng số tiền và ghi chính xác nội dung
          chuyển khoản để cửa hàng đối soát đơn hàng.
        </p>

        <div className="bank-payment-actions">
          <button
            type="button"
            className="primary-button"
            onClick={() => {
              setBankTransferOrder(null);
              goHome();
            }}
          >
            Về trang chủ
          </button>

          <button
            type="button"
            className="primary-button"
            onClick={() => {
              setBankTransferOrder(null);
              openOrders();
            }}
          >
            Xem đơn hàng
          </button>
        </div>
      </div>
    </main>
  );
}


  // ------------------------------------------------------------
  // 17. TRANG CHI TIẾT SẢN PHẨM
  // ------------------------------------------------------------
  function DetailPage() {
    const [reviewData, setReviewData] = useState({
      averageRating: 0,
      reviewCount: 0,
      reviews: [],
    });
    const [reviewLoading, setReviewLoading] = useState(false);
    const [reviewError, setReviewError] = useState("");

    const currentProductId = selectedProduct
      ? getProductId(selectedProduct)
      : null;

    // Tải điểm đánh giá trung bình và danh sách đánh giá của sản phẩm.
    useEffect(() => {
  if (!currentProductId) return;

  let cancelled = false;

  async function loadReviews() {
    try {
      setReviewLoading(true);
      setReviewError("");

      const data = await getProductReviews(currentProductId);

      if (!cancelled) {
        setReviewData({
          averageRating: Number(
            data.averageRating ?? data.AverageRating ?? 0
          ) || 0,

          reviewCount: Number(
            data.reviewCount ?? data.ReviewCount ?? 0
          ) || 0,

          reviews: Array.isArray(data.reviews ?? data.Reviews)
            ? (data.reviews ?? data.Reviews)
            : [],
        });
      }
    } catch (error) {
      if (!cancelled) {
        setReviewError(error.message || "Không thể tải đánh giá.");
      }
    } finally {
      if (!cancelled) {
        setReviewLoading(false);
      }
    }
  }

  loadReviews();

  return () => {
    cancelled = true;
  };
}, [currentProductId]);

    if (!selectedProduct) {
      return (
        <main className="page-container">
          <div className="message">
            Không tìm thấy sản phẩm.
            <button className="text-button" onClick={() => goToProducts("all", true)}>
              Quay lại sản phẩm
            </button>
          </div>
        </main>
      );
    }


const id = getProductId(selectedProduct);
const config = productImages[id];

// ==========================================
// 1. LẤY THÔNG TIN BIẾN THỂ
// ==========================================

const getVariantColor = (variant) =>
  variant.color ?? variant.Color ?? "";

const getVariantSize = (variant) =>
  variant.size ?? variant.Size ?? "";

const getVariantStock = (variant) =>
  Number(variant.stockQuantity ?? variant.StockQuantity ?? 0);

// ==========================================
// 2. LẤY DANH SÁCH MÀU TỪ DATABASE
// ==========================================

const colors = [
  ...new Set(
    productVariants.map(getVariantColor).filter(Boolean)
  ),
].map((name) => ({
  name,
  file: "",
}));

// ==========================================
// 3. LẤY SIZE THEO MÀU ĐANG CHỌN
// ==========================================

const sizes = [
  ...new Set(
    productVariants
      .filter(
        (variant) => getVariantColor(variant) === selectedColor
      )
      .map(getVariantSize)
      .filter(Boolean)
  ),
].sort((a, b) => {
  const order = ["S", "M", "L", "XL", "XXL"];
  return order.indexOf(a) - order.indexOf(b);
});

const currentColor =
  colors.find((color) => color.name === selectedColor) || null;

// ==========================================
// 4. TÌM BIẾN THỂ THEO MÀU VÀ SIZE
// ==========================================

const selectedVariant = productVariants.find(
  (variant) =>
    getVariantColor(variant) === selectedColor &&
    getVariantSize(variant) === selectedSize
);

const variantStock = selectedVariant
  ? getVariantStock(selectedVariant)
  : 0;

// ==========================================
// 5. LẤY ẢNH TỪ BIẾN THỂ
// ==========================================

const getVariantImage = (variant) => {
  const imageUrl = variant?.imageUrl ?? variant?.ImageUrl ?? "";

  if (!imageUrl) return "";

  if (/^https?:\/\//i.test(imageUrl)) {
    return imageUrl;
  }

  // Ảnh cũ nằm trong public của React
  if (imageUrl.startsWith("/images/scpic/")) {
    return imageUrl;
  }

  // Ảnh mới upload từ Admin
  if (imageUrl.startsWith("/uploads/")) {
    return `http://localhost:5259${imageUrl}`;
  }

  return imageUrl;
};

// Tìm ảnh của màu đang chọn
const colorVariant = productVariants.find(
  (variant) => getVariantColor(variant) === selectedColor
);

// Ảnh của biến thể đang chọn
const variantImage = getVariantImage(selectedVariant);

// Ưu tiên ảnh biến thể từ database
const image =
  variantImage ||
  getVariantImage(colorVariant) ||
  (config
    ? getLocalProductImage(
        selectedProduct,
        currentColor?.file || config.main
      )
    : getProductMainImage(selectedProduct));


// ==========================================
// 6. ẢNH CHI TIẾT PHỤ
// ==========================================

const detailImages = (config?.details || []).filter(
  (file) => file !== (currentColor?.file || config?.main)
);

function getVariantImageUrl(imageUrl) {
    if (!imageUrl) return "";

    if (/^https?:\/\//i.test(imageUrl)) {
        return imageUrl;
    }

    if (imageUrl.startsWith("/images/")) {
        return `http://localhost:5173${imageUrl}`;
    }

    return `http://localhost:5259${imageUrl.startsWith("/") ? "" : "/"}${imageUrl}`;
}

    return (
      <main className="page-container">
        <button className="back-button" onClick={() => goToProducts("all", true)}>
          ← Quay lại sản phẩm
        </button>

        <div className="detail-layout">
          <div>
            <div className="detail-image-wrapper">
  <img
    src={image}
    alt={getProductName(selectedProduct)}
    onError={(event) => {
      event.currentTarget.src = `${IMAGE_ROOT}/Banner/1.jpg`;
    }}
  />
</div>

{detailImages.length > 0 && (
  <div className="detail-extra-images">
    {detailImages.map((file) => (
      <img
        key={file}
        src={getLocalProductImage(selectedProduct, file)}
        alt={`Ảnh chi tiết ${getProductName(selectedProduct)}`}
        onError={(event) => {
          event.currentTarget.style.display = "none";
        }}
      />
    ))}
  </div>
)}
            <div className="size-chart">
  <h3>BẢNG KÍCH THƯỚC</h3>

  {shirtCategories.includes(
    Number(selectedProduct.categoryId ?? selectedProduct.CategoryId)
  ) && (
    <>
      <h4>Bảng size áo</h4>

      <div className="size-table-wrapper">
        <table className="size-table">
          <thead>
            <tr>
              <th>Size</th>
              <th>Ngang ngực</th>
              <th>Vai</th>
              <th>Dài áo</th>
            </tr>
          </thead>

          <tbody>
            {sizeCharts.shirt.map((item) => (
              <tr key={item.size}>
                <td>{item.size}</td>
                <td>{item.chest}</td>
                <td>{item.shoulder}</td>
                <td>{item.length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )}

  {pantsCategories.includes(
    Number(selectedProduct.categoryId ?? selectedProduct.CategoryId)
  ) && (
    <>
      <h4>Bảng size quần</h4>

      <div className="size-table-wrapper">
        <table className="size-table">
          <thead>
            <tr>
              <th>Size</th>
              <th>Vòng eo</th>
              <th>Vòng mông</th>
              <th>Dài quần</th>
            </tr>
          </thead>

          <tbody>
            {sizeCharts.pants.map((item) => (
              <tr key={item.size}>
                <td>{item.size}</td>
                <td>{item.waist}</td>
                <td>{item.hip}</td>
                <td>{item.length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )}

  <p className="size-note">
    Đơn vị: cm. Số đo mang tính tham khảo và có thể chênh lệch
    tùy kiểu dáng, chất liệu sản phẩm.
  </p>
</div>
          </div>

          <div className="detail-info">
            <p className="section-subtitle">SO-COOL COLLECTION</p>
            <h1>{getProductName(selectedProduct)}</h1>

            <p className="detail-price">
  {formatPrice(getProductPrice(selectedProduct))}
</p>

<p className="detail-sold">
  Đã bán: {getSoldQuantity(selectedProduct)} sản phẩm
</p>

<div className="detail-divider" />

            <div className="detail-divider" />

           {colors.length > 0 && (
  <div className="color-selection">
    <h3>Màu sắc: {selectedColor || "Chưa chọn"}</h3>

    <div className="color-list">
      {colors.map((color) => {
  const hasVariant = productVariants.some(
    (variant) => getVariantColor(variant) === color.name
  );

  return (
    <button
      key={color.name}
      className={
        selectedColor === color.name
          ? "color-button active"
          : "color-button"
      }
      disabled={!hasVariant}
      onClick={() => {
        setSelectedColor(color.name);
        setSelectedSize("");
      }}
    >
      
<img
  src={
    getVariantImage(
      productVariants.find(
        (variant) => getVariantColor(variant) === color.name
      )
    ) || getLocalProductImage(selectedProduct, color.file)
  }
  alt={color.name}
  onError={(event) => {
    event.currentTarget.src = getLocalProductImage(
      selectedProduct,
      color.file
    );
  }}
/>

      <span>{color.name}</span>
    </button>
  );
})}
    </div>
  </div>
)}
{selectedColor && (
  <div className="size-selection">
    <h3>Kích thước: {selectedSize || "Chưa chọn"}</h3>

    <div className="size-list">
      {sizes.map((size) => {
        const variant = productVariants.find(
          (item) =>
            getVariantColor(item) === selectedColor &&
            getVariantSize(item) === size
        );

        return (
          <button
            key={size}
            className={
              selectedSize === size
                ? "size-button active"
                : "size-button"
            }
            disabled={!variant || getVariantStock(variant) <= 0}
            onClick={() => setSelectedSize(size)}
          >
            {size}
          </button>
        );
      })}
    </div>
  </div>
)}

            <div className="detail-divider" />

            <h3>Mô tả sản phẩm</h3>
            <p className="detail-description">
              {getProductDescription(selectedProduct)}
            </p>

            <p className="stock-status">
  Tình trạng:{" "}
  {!selectedSize
    ? "Vui lòng chọn kích thước"
    : variantStock > 0
      ? `Còn ${variantStock} sản phẩm`
      : "Hết hàng"}
</p>

            {!isAdmin && (
  <button
    className="primary-button detail-buy-button"
    disabled={
      addingToCart ||
      !selectedSize ||
      !selectedVariant ||
      variantStock <= 0
    }
    onClick={() => handleAddToCart(selectedVariant, variantStock)}
  >
    {addingToCart ? "Đang thêm..." : "Thêm vào giỏ hàng"}
  </button>
)}
          </div>
               </div>

        {/* =============================== */}
        {/* KHU VỰC HIỂN THỊ ĐÁNH GIÁ SẢN PHẨM */}
        {/* =============================== */}
        <section className="product-reviews">
          <div className="reviews-heading">
            <h2>Đánh giá sản phẩm</h2>

            <div className="reviews-summary">
              <span className="reviews-average">
                {Number(reviewData.averageRating || 0).toFixed(1)}
              </span>

              <span className="reviews-stars" aria-label={`${Number(reviewData.averageRating || 0).toFixed(1)} trên 5 sao`}>
                {"★".repeat(Math.max(0, Math.min(5, Math.round(Number(reviewData.averageRating) || 0))))}
                {"☆".repeat(5 - Math.max(0, Math.min(5, Math.round(Number(reviewData.averageRating) || 0))))}
              </span>

              <span>({reviewData.reviewCount} đánh giá)</span>
            </div>
          </div>

          {reviewError && (
            <div className="profile-error">{reviewError}</div>
          )}

          <div className="reviews-list">
            <h3>Đánh giá từ khách hàng</h3>

            {reviewLoading ? (
              <p>Đang tải đánh giá...</p>
            ) : reviewData.reviews.length === 0 ? (
              <p className="review-note">Chưa có đánh giá nào.</p>
            ) : (
reviewData.reviews.map((review, index) => {
  const reviewId = review.reviewId ?? review.ReviewId ?? index;

  const customerName = String(
    review.customerName ?? review.CustomerName ?? "Khách hàng"
  );

  const customerAvatar =
    review.customerAvatar ?? review.CustomerAvatar ?? "";

  const rating = Math.max(
    0,
    Math.min(
      5,
      Number(review.rating ?? review.Rating ?? 0) || 0
    )
  );

  const comment = String(
    review.comment ?? review.Comment ?? ""
  );

  const createdAt = review.createdAt ?? review.CreatedAt;

  const purchasedColor =
    review.purchasedColor ?? review.PurchasedColor ?? "";
  const purchasedSize =
    review.purchasedSize ?? review.PurchasedSize ?? "";

  // Kiểm tra ngày trước khi định dạng
  const reviewDate = createdAt
    ? new Date(createdAt)
    : null;

  const displayDate =
    reviewDate && !Number.isNaN(reviewDate.getTime())
      ? reviewDate.toLocaleDateString("vi-VN")
      : "";

  return (
    <article className="review-item" key={reviewId}>
      <div className="review-customer">
        {customerAvatar ? (
          <img
            src={
              String(customerAvatar).startsWith("http")
                ? customerAvatar
                : `http://localhost:5259${customerAvatar}`
            }
            alt={customerName}
            onError={(event) => {
              event.currentTarget.style.display = "none";
            }}
          />
        ) : (
          <div className="review-avatar-placeholder">
            {customerName.charAt(0).toUpperCase()}
          </div>
        )}

        <div>
          <strong>{customerName}</strong>
          <div className="review-date">{displayDate}</div>
        </div>
      </div>

      <div className="review-item-stars">
        {"★".repeat(rating)}
        {"☆".repeat(5 - rating)}
      </div>

      {(purchasedColor || purchasedSize) && (
  <div className="review-purchased-variant">
    <span>Đã mua:</span>

    {purchasedColor && (
      <span className="review-variant-tag">
        Màu: {purchasedColor}
      </span>
    )}

    {purchasedSize && (
      <span className="review-variant-tag">
        Size: {purchasedSize}
      </span>
    )}
  </div>
)}

      <p className="review-comment">
        {comment || "Khách hàng không để lại bình luận."}
      </p>
    </article>
  );
})
            )}
          </div>
        </section>
      </main>
    );
  }

  // ------------------------------------------------------------
  // 18. GIAO DIỆN CHUNG: HEADER, ĐIỀU HƯỚNG VÀ CÁC TRANG
  // ------------------------------------------------------------
  return (
    <div className="app">
  {page !== "admin" && (
    <>
      <div className="shipping-marquee">
  <div className="shipping-marquee-content">
    <span>
      🚚 MIỄN PHÍ VẬN CHUYỂN CHO ĐƠN HÀNG TỪ 100.000Đ
      ✦ SO-COOL — YOUR STYLE, YOUR STORY ✦
      ƯU ĐÃI DÀNH CHO BẠN ✦
    </span>
    <span aria-hidden="true">
      🚚 MIỄN PHÍ VẬN CHUYỂN CHO ĐƠN HÀNG TỪ 100.000Đ
      ✦ SO-COOL — YOUR STYLE, YOUR STORY ✦
      ƯU ĐÃI DÀNH CHO BẠN ✦
    </span>
  </div>
</div>



<header className="header">

  {/* TẦNG TRÊN: LOGO VÀ THÔNG TIN TÀI KHOẢN */}
  <div className="header-top">
    <button className="logo" onClick={goHome}>
      SO-COOL<span>.</span>
    </button>

    <div className="header-actions">
      {currentUser ? (
        <>
          <div className="user-info">
            {currentUser?.avatar && (
              <img
                src={
                  currentUser.avatar.startsWith("http")
                    ? currentUser.avatar
                    : `http://localhost:5259${currentUser.avatar}`
                }
                alt="Ảnh đại diện"
                className="user-avatar"
              />
            )}

            <span>Xin chào, {currentUser?.fullName}</span>
          </div>

          {isAdmin ? (
            <button
              className="auth-nav-button admin-return-button"
              onClick={() => {
                window.history.pushState({}, "", "/admin");
                setPage("admin");
              }}
            >
              Về trang quản trị
            </button>
          ) : (
            <button
              className="auth-nav-button"
              onClick={openProfile}
            >
              Tài khoản
            </button>
          )}

          <button
            className="auth-nav-button"
            onClick={handleLogout}
          >
            Đăng xuất
          </button>
        </>
      ) : (
        <>
          <button
            className="auth-nav-button"
            onClick={() => {
              setAuthMode("login");
              setShowAuth(true);
            }}
          >
            Đăng nhập
          </button>

          <button
            className="auth-nav-button auth-register-button"
            onClick={() => {
              setAuthMode("register");
              setShowAuth(true);
            }}
          >
            Đăng ký
          </button>
        </>
      )}
    </div>
  </div>

  {/* TẦNG DƯỚI: MENU, TÌM KIẾM VÀ GIỎ HÀNG */}
  <div className="header-bottom">

    <nav className="navigation">
      <button
        className={page === "home" ? "nav-link active" : "nav-link"}
        onClick={goHome}
      >
        Trang chủ
      </button>

      <button
        type="button"
        className={page === "products" ? "nav-link active" : "nav-link"}
        onClick={() => goToProducts("all")}
      >
        Sản phẩm
      </button>

      {!isAdmin && (
        <button
          className={page === "orders" ? "nav-link active" : "nav-link"}
          onClick={openOrders}
        >
          Đơn hàng
          {ordersCount > 0 && (
            <span className="orders-nav-count">
              {ordersCount}
            </span>
          )}
        </button>
      )}
    </nav>

    <div className="header-bottom-actions">
      <div className="header-search">
        <input
          type="text"
          id="product-search"
          name="search"
          placeholder="Tìm kiếm sản phẩm..."
          value={keyword}
          onChange={(event) => setKeyword(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") searchProducts();
          }}
        />

        <button
          type="button"
          className="search-button"
          onClick={searchProducts}
          aria-label="Tìm kiếm"
        >
          ⌕
        </button>
      </div>

      {!isAdmin && (
        <button className="cart-nav-button" onClick={openCart}>
          🛒 Giỏ hàng
          <span className="cart-count">{cartCount}</span>
        </button>
      )}
    </div>

  </div>
</header>

            </>
  )}

      {showAuth && (
        <AuthModal
          mode={authMode}
          onClose={() => setShowAuth(false)}
          onModeChange={setAuthMode}
          onLogin={handleLogin}
        />
      )}

{page === "admin" && (
  <AdminPage
    currentUser={currentUser}
    onLogout={handleLogout}
    onGoStore={goHome}
    onProfileUpdated={(updatedUser) => {
    setCurrentUser((prev) => {
        const updated = {
            ...prev,
            ...updatedUser
        };

        sessionStorage.setItem(
            "socool_user",
            JSON.stringify(updated)
        );

        return updated;
    });
}}
  />
)}
      {page === "home" && <HomePage />}
      {page === "products" && <ProductsPage />}
      {page === "detail" && <DetailPage />}
      {page === "cart" && CartPage()}
      {page === "payment" && <PaymentPage />}
      {page === "profile" && (
        <ProfilePage
          key={profileReloadKey}
          role={currentUser?.role?.toLowerCase() === "admin" ? "admin" : "customer"}
          onBack={goHome}
          onProfileUpdated={(updatedUser) => {
            setCurrentUser((prev) => {
              const updated = {
              ...prev,
              ...updatedUser,
            };

            sessionStorage.setItem(
              "socool_user",
              JSON.stringify(updated)
            );

            return updated;
          });
          }}
        />
      )}

      {page === "orders" && (
    <OrdersPage
        onBack={goHome}
        onReorder={handleReorder}
        activeTab={ordersActiveTab}
        setActiveTab={setOrdersActiveTab}
        restoreScrollY={ordersScrollY.current}
    />
)}

{page !== "admin" && (
  <footer className="footer">
        <div className="footer-content">
          <div>
            <button className="footer-logo" onClick={goHome}>
              SO-COOL<span>.</span>
            </button>
            <p>Thời trang dành cho phong cách của bạn.</p>
          </div>

          <div>
            <h3>Liên kết</h3>
            <button onClick={goHome}>Trang chủ</button>
            <button onClick={() => goToProducts("all")}>
              Sản phẩm
            </button>
          </div>

          <div>
            <h3>Thông tin</h3>
            <p>Website kinh doanh thời trang So-Cool.</p>
            <p>Email: support@socool.vn</p>
          </div>
        </div>

        <div className="copyright">
          © 2026 SO-COOL. All rights reserved.
        </div>
      </footer>
)}
    </div>
  );
}

export default App;

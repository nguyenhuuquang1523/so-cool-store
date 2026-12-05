
import { useEffect, useState, useRef } from "react";
import {
    getProfile,
    updateProfile,
    uploadAvatar,
    getAddresses,
    addAddress,
    updateAddress,
    deleteAddress,
    setDefaultAddress,
    changePassword,
} from "../services/api.js";

const emptyAddress = {
    recipientName: "",
    phone: "",
    addressLine: "",
    ward: "",
    district: "",
    city: "",
    isDefault: false,
};

function ProfilePage({ onBack, onProfileUpdated, role = "customer" }) {
    const [activeTab, setActiveTab] = useState("profile");
    const [profile, setProfile] = useState({
        fullName: "",
        email: "",
        phone: "",
        address: "",
        avatar: "",
        gender: "",
        dateOfBirth: "",
    });

    const [addresses, setAddresses] = useState([]);
    const [addressForm, setAddressForm] = useState(emptyAddress);
    const [editingAddressId, setEditingAddressId] = useState(null);

    const [showAddressForm, setShowAddressForm] = useState(false);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    // XỬ LÝ ẢNH ĐẠI DIỆN
const avatarInputRef = useRef(null);
const [uploadingAvatar, setUploadingAvatar] = useState(false);


async function handleAvatarChange(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    // Kiểm tra định dạng ảnh
    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
        setError("Chỉ chấp nhận ảnh JPG, PNG hoặc WEBP.");
        event.target.value = "";
        return;
    }

    // Kiểm tra dung lượng
    if (file.size > 5 * 1024 * 1024) {
        setError("Ảnh không được vượt quá 5 MB.");
        event.target.value = "";
        return;
    }

    setError("");
    setMessage("");
    setUploadingAvatar(true);

    try {
        const result = await uploadAvatar(file);

        setProfile((prev) => ({
            ...prev,
            avatar: result.avatar,
        }));

        onProfileUpdated?.({
            ...profile,
            avatar: result.avatar,
        });

        setMessage("Cập nhật ảnh đại diện thành công!");
    } catch (err) {
        setError(err.message);
    } finally {
        setUploadingAvatar(false);
        event.target.value = "";
    }
}

    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const [passwordMessage, setPasswordMessage] = useState("");
const [passwordError, setPasswordError] = useState("");

// TỰ ĐỘNG ẨN THÔNG BÁO SAU 5 GIÂY
useEffect(() => {
    if (!message && !error && !passwordMessage && !passwordError) {
        return;
    }

    const timer = setTimeout(() => {
        setMessage("");
        setError("");
        setPasswordMessage("");
        setPasswordError("");
    }, 5000);

    return () => clearTimeout(timer);
}, [message, error, passwordMessage, passwordError]);


    // DỮ LIỆU ĐỔI MẬT KHẨU
const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
});

const [changingPassword, setChangingPassword] = useState(false);

// Trạng thái hiện/ẩn mật khẩu
const [showPasswords, setShowPasswords] = useState({
    currentPassword: false,
    newPassword: false,
    confirmPassword: false,
});

    async function loadAddresses() {
        const data = await getAddresses();
        setAddresses(Array.isArray(data) ? data : []);
    }

    useEffect(() => {
    async function loadData() {
        try {
            const profileData = await getProfile();

            const loadedProfile = {
                fullName: profileData.fullName || "",
                email: profileData.email || "",
                phone: profileData.phone || "",
                address: profileData.address || "",
                avatar: profileData.avatar || "",
                gender: profileData.gender || "",
                dateOfBirth: profileData.dateOfBirth
                    ? profileData.dateOfBirth.substring(0, 10)
                    : "",
            };
            
            setProfile(loadedProfile);
            // Đồng bộ ảnh và thông tin mới nhất lên header
            onProfileUpdated?.(loadedProfile);


            // Chỉ khách hàng mới cần tải sổ địa chỉ
            if (role === "customer") {
                await loadAddresses();
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    loadData();
}, [role]);
    function handleProfileChange(event) {
        const { name, value } = event.target;

        setProfile((prev) => ({
            ...prev,
            [name]: value,
        }));
    }

    async function handleProfileSubmit(event) {
    event.preventDefault();

    setSaving(true);
    setMessage("");
    setError("");

    try {
        const profileToUpdate = {
    ...profile,
    dateOfBirth: profile.dateOfBirth?.trim()
        ? profile.dateOfBirth.trim()
        : null,
};
        const result = await updateProfile(profileToUpdate);

        setProfile({
            fullName: result.user.fullName || "",
    email: result.user.email || "",
    phone: result.user.phone || "",
    address: result.user.address || "",
    avatar: result.user.avatar || "",
    gender: result.user.gender || "",
    dateOfBirth: result.user.dateOfBirth
        ? result.user.dateOfBirth.substring(0, 10)
        : "",
        });

        onProfileUpdated?.(result.user);

        setMessage("Lưu thông tin tài khoản thành công!");
    } catch (err) {
        setError(`Lưu thông tin tài khoản thất bại: ${err.message}`);
    } finally {
        setSaving(false);
    }
}


    // XỬ LÝ ĐỔI MẬT KHẨU
    function handlePasswordChange(event) {
        const { name, value } = event.target;

        setPasswordForm((prev) => ({
            ...prev,
            [name]: value,
        }));
    }

    async function handlePasswordSubmit(event) {
    event.preventDefault();

    setPasswordMessage("");
    setPasswordError("");

    if (passwordForm.newPassword.length < 8) {
        setPasswordError("Mật khẩu mới phải có ít nhất 8 ký tự.");
        return;
    }

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
        setPasswordError("Mật khẩu xác nhận không khớp.");
        return;
    }

    setChangingPassword(true);

    try {
        const result = await changePassword(passwordForm);

        setPasswordMessage(
            result?.message || "Đổi mật khẩu thành công!"
        );

        setPasswordForm({
            currentPassword: "",
            newPassword: "",
            confirmPassword: "",
        });
    } catch (err) {
        setPasswordError(err.message);
    } finally {
        setChangingPassword(false);
    }
}

    function togglePasswordVisibility(field) {
    setShowPasswords((prev) => ({
        ...prev,
        [field]: !prev[field],
    }));
}


    function handleAddressChange(event) {
        const { name, value, checked, type } = event.target;

        setAddressForm((prev) => ({
            ...prev,
            [name]: type === "checkbox" ? checked : value,
        }));
    }

    function openAddAddress() {
        setEditingAddressId(null);
        setAddressForm(emptyAddress);
        setShowAddressForm(true);
        setMessage("");
        setError("");
    }

    function openEditAddress(address) {
        setEditingAddressId(address.addressId);

        setAddressForm({
            recipientName: address.recipientName || "",
            phone: address.phone || "",
            addressLine: address.addressLine || "",
            ward: address.ward || "",
            district: address.district || "",
            city: address.city || "",
            isDefault: address.isDefault || false,
        });

        setShowAddressForm(true);
        setMessage("");
        setError("");
    }

    async function handleAddressSubmit(event) {
        event.preventDefault();

        setSaving(true);
        setMessage("");
        setError("");

        try {
            if (editingAddressId !== null) {
                await updateAddress(editingAddressId, addressForm);
                setMessage("Cập nhật địa chỉ thành công.");
            } else {
                await addAddress(addressForm);
                setMessage("Thêm địa chỉ thành công.");
            }

            await loadAddresses();

            setShowAddressForm(false);
            setEditingAddressId(null);
            setAddressForm(emptyAddress);
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    }

    async function handleDeleteAddress(addressId) {
        if (!window.confirm("Bạn có chắc chắn muốn xóa địa chỉ này?")) {
            return;
        }

        setError("");
        setMessage("");

        try {
            await deleteAddress(addressId);
            await loadAddresses();
            setMessage("Xóa địa chỉ thành công.");
        } catch (err) {
            setError(err.message);
        }
    }

    async function handleSetDefault(addressId) {
        setError("");
        setMessage("");

        try {
            await setDefaultAddress(addressId);
            await loadAddresses();
            setMessage("Đã đặt địa chỉ mặc định.");
        } catch (err) {
            setError(err.message);
        }
    }

    
if (loading) {
    return (
        <main className={`page-container ${role === "admin" ? "admin-profile-page" : "customer-profile-page"}`}>
            <div className="message">Đang tải thông tin tài khoản...</div>
        </main>
    );
}

return (
    <main className={`page-container ${role === "admin" ? "admin-profile-page" : "customer-profile-page"}`}>

        {/* =================================
            PHẦN ĐẦU TÀI KHOẢN - ĐỨNG YÊN
        ================================= */}

        <div className="profile-sticky-header">

            {/* NÚT QUAY LẠI */}
            {role === "admin" ? (
                <span className="back-link" onClick={onBack}>
                    ← Quay lại
                </span>
            ) : (
                <button
                    type="button"
                    className="back-button"
                    onClick={onBack}
                >
                    ← Quay lại
                </button>
            )}

            {/* TIÊU ĐỀ */}
            <div className="page-heading">
                <p className="section-subtitle">SO-COOL ACCOUNT</p>

                <h1 className="profile-page-title">
                    Tài khoản
                </h1>

                <p>
                    {role === "admin"
                        ? "Quản lý thông tin cá nhân và bảo mật tài khoản quản trị."
                        : "Quản lý thông tin tài khoản và địa chỉ nhận hàng."}
                </p>
            </div>

            {/* THANH TAB */}
            <div className={`account-tabs ${role === "admin" ? "admin-account-tabs" : ""}`}>

                <button
                    type="button"
                    className={activeTab === "profile" ? "account-tab active" : "account-tab"}
                    onClick={() => setActiveTab("profile")}
                >
                    <span>♙</span> Thông tin cá nhân
                </button>

                {role === "customer" && (
                    <button
                        type="button"
                        className={activeTab === "address" ? "account-tab active" : "account-tab"}
                        onClick={() => setActiveTab("address")}
                    >
                        <span>⌖</span> Sổ địa chỉ
                    </button>
                )}

                <button
                    type="button"
                    className={activeTab === "password" ? "account-tab active" : "account-tab"}
                    onClick={() => setActiveTab("password")}
                >
                    <span>♙</span> Đổi mật khẩu
                </button>

            </div>

            {/* THÔNG BÁO LUÔN HIỂN THỊ Ở ĐẦU */}

        </div>


        {/* =================================
            PHẦN NỘI DUNG - CHỈ VÙNG NÀY CUỘN
        ================================= */}

        <div className="profile-content-scroll">

            {/* =================================
                THÔNG TIN CÁ NHÂN
            ================================= */}

            {activeTab === "profile" && (
                <section className="account-section">

                    <div className="account-section-heading">
                        <div>
                            <h2>Thông tin cá nhân</h2>
                            <p>Cập nhật thông tin tài khoản của bạn.</p>
                        </div>
                    </div>

                    {/* ẢNH ĐẠI DIỆN */}
                    <div className="profile-avatar-section">

                        <div className="profile-avatar">
                            {profile.avatar ? (
                                <img
                                    src={`http://localhost:5259${profile.avatar}`}
                                    alt="Ảnh đại diện"
                                />
                            ) : (
                                <span>
                                    {profile.fullName
                                        ? profile.fullName.charAt(0).toUpperCase()
                                        : "U"}
                                </span>
                            )}
                        </div>

                        <input
                            ref={avatarInputRef}
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={handleAvatarChange}
                            hidden
                        />

                        <button
                            type="button"
                            className="change-avatar-button"
                            onClick={() => avatarInputRef.current?.click()}
                            disabled={uploadingAvatar}
                        >
                            {uploadingAvatar
                                ? "Đang tải ảnh..."
                                : "📷 Đổi ảnh đại diện"}
                        </button>

                        <p className="avatar-note">
                            JPG, PNG hoặc WEBP. Dung lượng tối đa 5 MB.
                        </p>

                    </div>

                    {/* FORM THÔNG TIN */}
                    <form
                        className="profile-form"
                        onSubmit={handleProfileSubmit}
                    >

                        <div className="profile-field">
                            <label htmlFor="fullName">Họ và tên</label>
                            <input
                                id="fullName"
                                name="fullName"
                                value={profile.fullName}
                                onChange={handleProfileChange}
                                required
                                maxLength={100}
                            />
                        </div>

                        <div className="profile-field">
                            <label htmlFor="email">Email</label>
                            <input
                                id="email"
                                name="email"
                                type="email"
                                value={profile.email}
                                onChange={handleProfileChange}
                                required
                                maxLength={150}
                            />
                        </div>

                        <div className="profile-field">
                            <label htmlFor="phone">Số điện thoại</label>
                            <input
                                id="phone"
                                name="phone"
                                value={profile.phone}
                                onChange={handleProfileChange}
                                maxLength={20}
                            />
                        </div>

                        <div className="profile-field">
                            <label htmlFor="gender">Giới tính</label>
                            <select
                                id="gender"
                                name="gender"
                                value={profile.gender}
                                onChange={handleProfileChange}
                            >
                                <option value="">Chọn giới tính</option>
                                <option value="Nam">Nam</option>
                                <option value="Nữ">Nữ</option>
                                <option value="Khác">Khác</option>
                            </select>
                        </div>

                        <div className="profile-field">
                            <label htmlFor="dateOfBirth">Ngày sinh</label>
                            <input
                                id="dateOfBirth"
                                name="dateOfBirth"
                                type="date"
                                value={profile.dateOfBirth}
                                onChange={handleProfileChange}
                            />
                        </div>
                        <div className="profile-global-notifications">

    {message && (
        <div className="profile-success">
            ✓ {message}
        </div>
    )}

    {error && (
        <div className="profile-error">
            ✕ {error}
        </div>
    )}

    {passwordMessage && (
        <div className="profile-success">
            ✓ {passwordMessage}
        </div>
    )}

    {passwordError && (
        <div className="profile-error">
            ✕ {passwordError}
        </div>
    )}

</div>


                        <div className="profile-actions">
                            <button
                                type="submit"
                                className="primary-button"
                                disabled={saving}
                            >
                                {saving ? "Đang lưu..." : "Lưu thông tin"}
                            </button>
                        </div>

                    </form>

                </section>
            )}


            {/* =================================
                ĐỔI MẬT KHẨU
            ================================= */}

            {activeTab === "password" && (
                <section className="account-section password-section">

                    <div className="account-section-heading">
                        <div>
                            <h2>Đổi mật khẩu</h2>
                            <p>
                                Thay đổi mật khẩu để bảo vệ tài khoản của bạn.
                            </p>
                        </div>
                    </div>

                    <form
                        className="profile-form"
                        onSubmit={handlePasswordSubmit}
                    >

                        {/* MẬT KHẨU HIỆN TẠI */}
                        <div className="profile-field">
                            <label htmlFor="currentPassword">
                                Mật khẩu hiện tại
                            </label>

                            <div className="password-input-wrapper">
                                <input
                                    id="currentPassword"
                                    name="currentPassword"
                                    type={showPasswords.currentPassword ? "text" : "password"}
                                    value={passwordForm.currentPassword}
                                    onChange={handlePasswordChange}
                                    placeholder="Nhập mật khẩu hiện tại"
                                    required
                                />

                                <button
    type="button"
    className="toggle-password"
    onClick={() => togglePasswordVisibility("currentPassword")}
    aria-label={showPasswords.currentPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
    title={showPasswords.currentPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
>
    {showPasswords.currentPassword ? (
        <svg viewBox="0 0 24 24">
            <path d="M3 3l18 18" />
            <path d="M10.6 10.6a2 2 0 002.8 2.8" />
            <path d="M9.9 5.2A11 11 0 0121 12a11 11 0 01-2.1 3.1M6.2 6.2A11 11 0 003 12a11 11 0 0018 0" />
        </svg>
    ) : (
        <svg viewBox="0 0 24 24">
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z" />
            <circle cx="12" cy="12" r="3" />
        </svg>
    )}
</button>
                            </div>
                        </div>

                        {/* MẬT KHẨU MỚI */}
                        <div className="profile-field">
                            <label htmlFor="newPassword">
                                Mật khẩu mới
                            </label>

                            <div className="password-input-wrapper">
                                <input
                                    id="newPassword"
                                    name="newPassword"
                                    type={showPasswords.newPassword ? "text" : "password"}
                                    value={passwordForm.newPassword}
                                    onChange={handlePasswordChange}
                                    placeholder="Nhập mật khẩu mới"
                                    minLength={8}
                                    required
                                />

                                <button
    type="button"
    className="toggle-password"
    onClick={() => togglePasswordVisibility("newPassword")}
    aria-label={showPasswords.newPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
    title={showPasswords.newPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
>
    {showPasswords.newPassword ? (
        <svg viewBox="0 0 24 24">
            <path d="M3 3l18 18" />
            <path d="M10.6 10.6a2 2 0 002.8 2.8" />
            <path d="M9.9 5.2A11 11 0 0121 12a11 11 0 01-2.1 3.1M6.2 6.2A11 11 0 003 12a11 11 0 0018 0" />
        </svg>
    ) : (
        <svg viewBox="0 0 24 24">
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z" />
            <circle cx="12" cy="12" r="3" />
        </svg>
    )}
</button>
                            </div>
                        </div>

                        {/* XÁC NHẬN MẬT KHẨU */}
                        <div className="profile-field">
                            <label htmlFor="confirmPassword">
                                Xác nhận mật khẩu mới
                            </label>

                            <div className="password-input-wrapper">
                                <input
                                    id="confirmPassword"
                                    name="confirmPassword"
                                    type={showPasswords.confirmPassword ? "text" : "password"}
                                    value={passwordForm.confirmPassword}
                                    onChange={handlePasswordChange}
                                    placeholder="Nhập lại mật khẩu mới"
                                    minLength={8}
                                    required
                                />

                                <button
    type="button"
    className="toggle-password"
    onClick={() => togglePasswordVisibility("confirmPassword")}
    aria-label={showPasswords.confirmPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
    title={showPasswords.confirmPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
>
    {showPasswords.confirmPassword ? (
        <svg viewBox="0 0 24 24">
            <path d="M3 3l18 18" />
            <path d="M10.6 10.6a2 2 0 002.8 2.8" />
            <path d="M9.9 5.2A11 11 0 0121 12a11 11 0 01-2.1 3.1M6.2 6.2A11 11 0 003 12a11 11 0 0018 0" />
        </svg>
    ) : (
        <svg viewBox="0 0 24 24">
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z" />
            <circle cx="12" cy="12" r="3" />
        </svg>
    )}
</button>
                            </div>
                        </div>
                         <div className="profile-global-notifications">

    {message && (
        <div className="profile-success">
            ✓ {message}
        </div>
    )}

    {error && (
        <div className="profile-error">
            ✕ {error}
        </div>
    )}

    {passwordMessage && (
        <div className="profile-success">
            ✓ {passwordMessage}
        </div>
    )}

    {passwordError && (
        <div className="profile-error">
            ✕ {passwordError}
        </div>
    )}

</div>

                        <div className="profile-actions">
                            <button
                                type="submit"
                                className="primary-button"
                                disabled={changingPassword}
                            >
                                {changingPassword
                                    ? "Đang xử lý..."
                                    : "Đổi mật khẩu"}
                            </button>
                        </div>

                    </form>

                </section>
            )}


            {/* =================================
                SỔ ĐỊA CHỈ - CHỈ KHÁCH HÀNG
            ================================= */}

            {role === "customer" && activeTab === "address" && (
                <section className="account-section address-section">

                    <div className="account-section-heading">

                        <div>
                            <h2>Địa chỉ nhận hàng</h2>
                            <p>
                                Quản lý các địa chỉ giao hàng của bạn.
                            </p>
                        </div>

                        <button
                            type="button"
                            className="primary-button"
                            onClick={openAddAddress}
                        >
                            + Thêm địa chỉ
                        </button>

                    </div>

                    {addresses.length === 0 ? (

                        <div className="address-empty">
                            <p>Bạn chưa có địa chỉ nhận hàng nào.</p>

                            <button
                                type="button"
                                className="primary-button"
                                onClick={openAddAddress}
                            >
                                Thêm địa chỉ đầu tiên
                            </button>
                        </div>

                    ) : (

                        <div className="address-list">

                            {addresses.map((address) => (
                                <article
                                    className="address-card"
                                    key={address.addressId}
                                >

                                    <div className="address-card-top">

                                        <div>
                                            <h3>{address.recipientName}</h3>
                                            <p>{address.phone}</p>
                                        </div>

                                        {address.isDefault && (
                                            <span className="default-address-label">
                                                Mặc định
                                            </span>
                                        )}

                                    </div>

                                    <p>
                                        {address.addressLine}
                                        {address.ward && `, ${address.ward}`}
                                        {address.district && `, ${address.district}`}
                                        {address.city && `, ${address.city}`}
                                    </p>

                                    <div className="address-actions">

    {!address.isDefault && (
        <button
            type="button"
            className="address-set-default"
            onClick={() => handleSetDefault(address.addressId)}
        >
            Đặt làm mặc định
        </button>
    )}

    <button
        type="button"
        className="address-edit"
        onClick={() => openEditAddress(address)}
    >
        Chỉnh sửa
    </button>

    <button
        type="button"
        className="address-delete"
        onClick={() => handleDeleteAddress(address.addressId)}
    >
        Xóa
    </button>

                                    </div>

                                </article>
                            ))}

                        </div>

                    )}



{/* MODAL THÊM / SỬA ĐỊA CHỈ */}
{showAddressForm && (
    <div
        className="address-modal-overlay"
        onClick={() => {
            if (!saving) {
                setShowAddressForm(false);
                setEditingAddressId(null);
                setAddressForm(emptyAddress);
            }
        }}
    >
        <form
            className="profile-form address-form address-modal"
            onSubmit={handleAddressSubmit}
            onClick={(event) => event.stopPropagation()}
        >
            <div className="address-modal-header">
                <h3>
                    {editingAddressId !== null
                        ? "Chỉnh sửa địa chỉ"
                        : "Thêm địa chỉ mới"}
                </h3>

                <button
                    type="button"
                    className="address-modal-close"
                    onClick={() => {
                        setShowAddressForm(false);
                        setEditingAddressId(null);
                        setAddressForm(emptyAddress);
                    }}
                    disabled={saving}
                    aria-label="Đóng"
                >
                    ×
                </button>
            </div>

            <div className="profile-field">
                <label htmlFor="recipientName">Người nhận</label>
                <input
                    id="recipientName"
                    name="recipientName"
                    value={addressForm.recipientName}
                    onChange={handleAddressChange}
                    required
                    maxLength={100}
                />
            </div>

            <div className="profile-field">
                <label htmlFor="addressPhone">
                    Số điện thoại nhận hàng
                </label>
                <input
                    id="addressPhone"
                    name="phone"
                    value={addressForm.phone}
                    onChange={handleAddressChange}
                    required
                    maxLength={20}
                />
            </div>

            <div className="profile-field">
                <label htmlFor="addressLine">Số nhà, tên đường</label>
                <input
                    id="addressLine"
                    name="addressLine"
                    value={addressForm.addressLine}
                    onChange={handleAddressChange}
                    required
                    maxLength={255}
                />
            </div>

            <div className="profile-field">
                <label htmlFor="ward">Phường / Xã</label>
                <input
                    id="ward"
                    name="ward"
                    value={addressForm.ward}
                    onChange={handleAddressChange}
                    maxLength={100}
                />
            </div>

            <div className="profile-field">
                <label htmlFor="district">Quận / Huyện</label>
                <input
                    id="district"
                    name="district"
                    value={addressForm.district}
                    onChange={handleAddressChange}
                    maxLength={100}
                />
            </div>

            <div className="profile-field">
                <label htmlFor="city">Tỉnh / Thành phố</label>
                <input
                    id="city"
                    name="city"
                    value={addressForm.city}
                    onChange={handleAddressChange}
                    required
                    maxLength={100}
                />
            </div>

            <label className="address-default-checkbox">
                <input
                    type="checkbox"
                    name="isDefault"
                    checked={addressForm.isDefault}
                    onChange={handleAddressChange}
                />
                Đặt làm địa chỉ mặc định
            </label>

            {error && (
                <div className="profile-error address-modal-error">
                    ✕ {error}
                </div>
            )}

            <div className="profile-actions">
                <button
                    type="button"
                    className="address-cancel-button"
                    onClick={() => {
                        setShowAddressForm(false);
                        setEditingAddressId(null);
                        setAddressForm(emptyAddress);
                        setError("");
                    }}
                    disabled={saving}
                >
                    Hủy
                </button>

                <button
                    type="submit"
                    className="primary-button"
                    disabled={saving}
                >
                    {saving ? "Đang lưu..." : "Lưu địa chỉ"}
                </button>
            </div>
        </form>
    </div>
)}


                </section>
            )}

        </div>

    </main>
);
}
export default ProfilePage;

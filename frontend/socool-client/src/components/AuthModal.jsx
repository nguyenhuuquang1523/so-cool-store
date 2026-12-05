import { useState, useEffect, useRef  } from "react";
import { createPortal } from "react-dom";
import {
    login,
    register,
    forgotPassword,
    verifyOtp,
    resetPassword
} from "../services/api";
import "./AuthModal.css";

function ZaloSupport() {
    const [showZalo, setShowZalo] = useState(false);

    return (
        <div className="auth-zalo-wrapper">
            <button
                type="button"
                className="auth-zalo-trigger"
                onClick={() => setShowZalo(true)}
            >
                <span>?</span> Hỗ trợ Zalo
            </button>

            {showZalo && (
                <div
                    className="auth-zalo-overlay"
                    onClick={() => setShowZalo(false)}
                >
                    <div
                        className="auth-zalo-popup"
                        onClick={event => event.stopPropagation()}
                    >
                        <button
                            type="button"
                            className="auth-zalo-close"
                            onClick={() => setShowZalo(false)}
                        >
                            ×
                        </button>

                        <h3>Hỗ trợ khách hàng</h3>
                        <p>
                            Quét mã QR hoặc nhấn vào liên kết bên dưới
                            để liên hệ So-Cool qua Zalo.
                        </p>

                        <img
                            src="/images/zalo-support-qr.png"
                            alt="QR Zalo So-Cool"
                        />

                        <a
                            href="https://zalo.me/0969708861"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="auth-zalo-link"
                        >
                            Liên hệ Zalo: 0969708861
                        </a>
                    </div>
                </div>
            )}
        </div>
    );
}

function AuthModal({ mode, onClose, onModeChange, onLogin }) {
    const [form, setForm] = useState({
        fullName: "",
        email: "",
        password: "",
        phone: "",
    });

    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [fieldErrors, setFieldErrors] = useState({});

    const [authStep, setAuthStep] = useState("login");
    const [resetForm, setResetForm] = useState({
        otp: "",
        newPassword: "",
        confirmPassword: "",
    });
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const isRegister = mode === "register";
    useEffect(() => {
    if (!success && !error) return;

    const timer = setTimeout(() => {
        setSuccess("");
        setError("");
    }, 5000);

    return () => clearTimeout(timer);
}, [success, error]);

    function handleChange(event) {
        const { name, value } = event.target;

        setForm(previous => ({
            ...previous,
            [name]: value,
        }));

        setFieldErrors(previous => ({
            ...previous,
            [name]: "",
        }));

        setError("");
    }

    function validateForm() {
        const errors = {};

        if (isRegister && !form.fullName.trim()) {
            errors.fullName = "Vui lòng nhập họ và tên.";
        }

        if (!form.email.trim()) {
            errors.email = "Vui lòng nhập email.";
        } else if (
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())
        ) {
            errors.email = "Email không đúng định dạng.";
        }

        if (!form.password) {
            errors.password = "Vui lòng nhập mật khẩu.";
        } else if (isRegister && form.password.length < 8) {
            errors.password = "Mật khẩu phải có ít nhất 8 ký tự.";
        }

        setFieldErrors(errors);
        return Object.keys(errors).length === 0;
    }

    async function handleSubmit(event) {
        event.preventDefault();

        setError("");
        setSuccess("");

        if (!validateForm()) return;

        setLoading(true);

        try {
            if (isRegister) {
                const result = await register({
                    fullName: form.fullName.trim(),
                    email: form.email.trim(),
                    password: form.password,
                    phone: form.phone.trim(),
                });

                setSuccess(
                    result.message ||
                    "Đăng ký thành công. Hãy đăng nhập tài khoản của bạn."
                );

                setForm(previous => ({
                    ...previous,
                    password: "",
                }));

                onModeChange("login");
            } else {
                const result = await login(
                    form.email.trim(),
                    form.password
                );

                onLogin(result);
            }
        } catch (err) {
            setError(err.message || "Có lỗi xảy ra. Vui lòng thử lại.");
        } finally {
            setLoading(false);
        }
    }

    function renderFieldError(name) {
        return fieldErrors[name] ? (
            <small className="auth-field-error">
                {fieldErrors[name]}
            </small>
        ) : null;
    }

    async function handleForgotPassword(event) {
        event.preventDefault();
        setError("");
        setSuccess("");

        if (!form.email.trim()) {
            setError("Vui lòng nhập email của bạn.");
            return;
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
            setError("Email không đúng định dạng.");
            return;
        }

        setLoading(true);

        try {
            const result = await forgotPassword(form.email.trim());

            setSuccess(
                result.message ||
                "Nếu email tồn tại và tài khoản hợp lệ, mã xác thực sẽ được gửi đến hộp thư của bạn."
            );

            setResetForm({
    otp: "",
    newPassword: "",
    confirmPassword: "",
});

setAuthStep("verifyOtp");
        } catch (err) {
            setError(err.message || "Không thể gửi mã OTP. Vui lòng thử lại.");
        } finally {
            setLoading(false);
        }
    }

    async function handleResendOtp() {
    setError("");
    setSuccess("");

    setLoading(true);

    try {
        const result = await forgotPassword(form.email.trim());

        setSuccess(
            result.message ||
            "Nếu email tồn tại và tài khoản hợp lệ, mã OTP sẽ được gửi đến hộp thư của bạn."
        );

        // Xóa OTP cũ để người dùng nhập mã mới
        setResetForm({
            otp: "",
            newPassword: "",
            confirmPassword: "",
        });

        // Giữ nguyên màn hình nhập OTP
        setAuthStep("verifyOtp");
    } catch (err) {
        setError(
            err.message || "Không thể gửi lại mã OTP. Vui lòng thử lại."
        );
    } finally {
        setLoading(false);
    }
}

    async function handleVerifyOtp(event) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!/^\d{6}$/.test(resetForm.otp.trim())) {
        setError("Mã OTP phải gồm 6 chữ số.");
        return;
    }

    setLoading(true);

    try {
        const result = await verifyOtp({
            email: form.email.trim(),
            otp: resetForm.otp.trim(),
        });

        setSuccess(
            result.message || "Xác thực mã OTP thành công."
        );

        setAuthStep("newPassword");
    } catch (err) {
        setError(err.message || "Mã OTP không hợp lệ.");
    } finally {
        setLoading(false);
    }
}

    async function handleResetPassword(event) {
        event.preventDefault();
        setError("");
        setSuccess("");

        if (!resetForm.otp.trim()) {
            setError("Vui lòng nhập mã OTP.");
            return;
        }

        if (resetForm.otp.trim().length !== 6 ||
            !/^\d{6}$/.test(resetForm.otp.trim())) {
            setError("Mã OTP phải gồm 6 chữ số.");
            return;
        }

        if (resetForm.newPassword.length < 8) {
            setError("Mật khẩu mới phải có ít nhất 8 ký tự.");
            return;
        }

        if (resetForm.newPassword !== resetForm.confirmPassword) {
            setError("Mật khẩu xác nhận không khớp.");
            return;
        }

        setLoading(true);

        try {
            const result = await resetPassword({
                email: form.email.trim(),
                otp: resetForm.otp.trim(),
                newPassword: resetForm.newPassword,
                confirmPassword: resetForm.confirmPassword,
            });

            setSuccess(
                result.message ||
                "Đặt lại mật khẩu thành công. Vui lòng đăng nhập."
            );

            setResetForm({
                otp: "",
                newPassword: "",
                confirmPassword: "",
            });

            setAuthStep("login");
            onModeChange("login");
        } catch (err) {
            setError(err.message || "Không thể đặt lại mật khẩu.");
        } finally {
            setLoading(false);
        }
    }

    function goBackToLogin() {
        setAuthStep("login");
        setError("");
        setSuccess("");
        setResetForm({
            otp: "",
            newPassword: "",
            confirmPassword: "",
        });
        onModeChange("login");
    }

    function renderPasswordInput(name, value, show, setShow, placeholder) {
        return (
            <div className="auth-password-wrapper">
                <input
                    type={show ? "text" : "password"}
                    value={value}
                    onChange={event => {
                        setResetForm(previous => ({
                            ...previous,
                            [name]: event.target.value,
                        }));
                        setError("");
                    }}
                    placeholder={placeholder}
                />

                <button
                    type="button"
                    className="auth-password-toggle"
                    onClick={() => setShow(previous => !previous)}
                    aria-label={show ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                >
                    {show ? (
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
        );
    }

    const otpRefs = useRef([]);

function handleOtpChange(index, value) {
    const digit = value.replace(/\D/g, "").slice(-1);

    const otpArray = resetForm.otp.padEnd(6, " ").split("");
    otpArray[index] = digit || " ";

    const newOtp = otpArray.join("").replace(/ /g, "");

    setResetForm(previous => ({
        ...previous,
        otp: newOtp,
    }));

    setError("");

    if (digit && index < 5) {
        otpRefs.current[index + 1]?.focus();
    }
}

function handleOtpKeyDown(index, event) {
    if (
        event.key === "Backspace" &&
        !resetForm.otp[index] &&
        index > 0
    ) {
        otpRefs.current[index - 1]?.focus();
    }

    if (event.key === "ArrowLeft" && index > 0) {
        otpRefs.current[index - 1]?.focus();
    }

    if (event.key === "ArrowRight" && index < 5) {
        otpRefs.current[index + 1]?.focus();
    }
}

function handleOtpPaste(event) {
    event.preventDefault();

    const pastedOtp = event.clipboardData
        .getData("text")
        .replace(/\D/g, "")
        .slice(0, 6);

    setResetForm(previous => ({
        ...previous,
        otp: pastedOtp,
    }));

    setError("");

    const focusIndex = Math.min(pastedOtp.length, 5);
    otpRefs.current[focusIndex]?.focus();
}

    return createPortal(
        <div className="auth-overlay" onClick={onClose}>
            <div
                className="auth-modal"
                onClick={event => event.stopPropagation()}
            >
                <button
                    className="auth-close"
                    type="button"
                    onClick={onClose}
                >
                    ×
                </button>

                <div className="auth-heading">
                    <h2>SO-COOL<span>.</span></h2>

                    <p>
    {authStep === "forgot"
        ? "Khôi phục mật khẩu tài khoản"
        : authStep === "verifyOtp"
            ? "Xác thực mã OTP"
            : authStep === "newPassword"
                ? "Tạo mật khẩu mới"
                : isRegister
                    ? "Tạo tài khoản để bắt đầu mua sắm"
                    : "Chào mừng bạn quay trở lại"}
</p>
                </div>

                {authStep === "forgot" && (
                    <form onSubmit={handleForgotPassword} noValidate>
                        <div className="auth-field">
                            <label>Email đăng ký</label>
                            <input
                                type="email"
                                value={form.email}
                                onChange={event => {
                                    setForm(previous => ({
                                        ...previous,
                                        email: event.target.value,
                                    }));
                                    setError("");
                                }}
                                placeholder="Nhập email của bạn"
                                maxLength={256}
                            />
                        </div>

                        {error && <p className="auth-error">{error}</p>}
                        {success && <p className="auth-success">{success}</p>}

                        <button
                            className="auth-submit"
                            type="submit"
                            disabled={loading}
                        >
                            {loading ? "ĐANG GỬI..." : "GỬI MÃ OTP"}
                        </button>

                        <button
                            type="button"
                            className="auth-back"
                            onClick={goBackToLogin}
                        >
                            ← Quay lại đăng nhập
                        </button>

                        <ZaloSupport />
                    </form>
                )}

                {authStep === "verifyOtp" && (
    <form onSubmit={handleVerifyOtp} noValidate>
        <div className="auth-field">
            <label>Email</label>
            <input
                type="email"
                value={form.email}
                readOnly
            />
        </div>

        <div className="auth-field">
    <label>Mã xác thực OTP</label>

    <div className="otp-input-group">
        {Array.from({ length: 6 }).map((_, index) => (
            <input
                key={index}
                ref={element => {
                    otpRefs.current[index] = element;
                }}
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={1}
                value={resetForm.otp[index] || ""}
                onChange={event =>
                    handleOtpChange(index, event.target.value)
                }
                onKeyDown={event =>
                    handleOtpKeyDown(index, event)
                }
                onPaste={handleOtpPaste}
                aria-label={`Chữ số OTP thứ ${index + 1}`}
            />
        ))}
    </div>

    <small className="otp-description">
        Vui lòng nhập mã OTP gồm 6 chữ số được gửi đến email của bạn.
    </small>
</div>

        {error && <p className="auth-error">{error}</p>}
        {success && <p className="auth-success">{success}</p>}

        <button
            className="auth-submit"
            type="submit"
            disabled={loading}
        >
            {loading ? "ĐANG XÁC THỰC..." : "XÁC NHẬN MÃ OTP"}
        </button>

        <button
    type="button"
    className="auth-back"
    onClick={handleResendOtp}
    disabled={loading}
>
    {loading ? "ĐANG GỬI..." : "↻ Gửi lại mã OTP"}
</button>

        <button
            type="button"
            className="auth-back"
            onClick={goBackToLogin}
        >
            Quay lại đăng nhập
        </button>

        <ZaloSupport />
    </form>
)}

{authStep === "newPassword" && (
    <form onSubmit={handleResetPassword} noValidate>
        <div className="auth-field">
            <label>Mật khẩu mới</label>
            {renderPasswordInput(
                "newPassword",
                resetForm.newPassword,
                showNewPassword,
                setShowNewPassword,
                "Nhập mật khẩu mới (ít nhất 8 ký tự)"
            )}
        </div>

        <div className="auth-field">
            <label>Xác nhận mật khẩu mới</label>
            {renderPasswordInput(
                "confirmPassword",
                resetForm.confirmPassword,
                showConfirmPassword,
                setShowConfirmPassword,
                "Nhập lại mật khẩu mới"
            )}
        </div>

        {error && <p className="auth-error">{error}</p>}
        {success && <p className="auth-success">{success}</p>}

        <button
            className="auth-submit"
            type="submit"
            disabled={loading}
        >
            {loading ? "ĐANG XỬ LÝ..." : "ĐẶT LẠI MẬT KHẨU"}
        </button>

        <button
            type="button"
            className="auth-back"
            onClick={() => {
                setAuthStep("verifyOtp");
                setError("");
                setSuccess("");
            }}
        >
            ← Quay lại xác thực OTP
        </button>

        <button
            type="button"
            className="auth-back"
            onClick={goBackToLogin}
        >
            Quay lại đăng nhập
        </button>
    </form>
)}

                {authStep === "login" && (
                    <>
                        <form onSubmit={handleSubmit} noValidate>
                            {isRegister && (
                                <div className="auth-field">
                                    <label>
                                        Họ và tên <span className="required-star">*</span>
                                    </label>
                                    <input
                                        className={fieldErrors.fullName ? "input-error" : ""}
                                        name="fullName"
                                        value={form.fullName}
                                        onChange={handleChange}
                                        placeholder="Nhập họ và tên"
                                        maxLength={150}
                                    />
                                    {renderFieldError("fullName")}
                                </div>
                            )}

                            <div className="auth-field">
                                <label>
                                    Email <span className="required-star">*</span>
                                </label>
                                <input
                                    className={fieldErrors.email ? "input-error" : ""}
                                    type="email"
                                    name="email"
                                    value={form.email}
                                    onChange={handleChange}
                                    placeholder="Nhập địa chỉ email"
                                    maxLength={256}
                                />
                                {renderFieldError("email")}
                            </div>

                            <div className="auth-field">
                                <label>
                                    Mật khẩu <span className="required-star">*</span>
                                </label>

                                <div className="auth-password-wrapper">
                                    <input
                                        className={fieldErrors.password ? "input-error" : ""}
                                        type={showPassword ? "text" : "password"}
                                        name="password"
                                        value={form.password}
                                        onChange={handleChange}
                                        placeholder="Nhập mật khẩu"
                                    />

                                    <button
                                        type="button"
                                        className="auth-password-toggle"
                                        onClick={() => setShowPassword(previous => !previous)}
                                        aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                                    >
                                        {showPassword ? (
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

                                {renderFieldError("password")}
                            </div>

                            {!isRegister && (
                                <div className="auth-forgot">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setAuthStep("forgot");
                                            setError("");
                                            setSuccess("");
                                        }}
                                    >
                                        Quên mật khẩu?
                                    </button>
                                </div>
                            )}

                            {isRegister && (
                                <div className="auth-field">
                                    <label>Số điện thoại</label>
                                    <input
                                        type="tel"
                                        name="phone"
                                        value={form.phone}
                                        onChange={handleChange}
                                        placeholder="Nhập số điện thoại"
                                    />
                                </div>
                            )}

                            {error && <p className="auth-error">{error}</p>}
                            {success && <p className="auth-success">{success}</p>}

                            <button
                                className="auth-submit"
                                type="submit"
                                disabled={loading}
                            >
                                {loading
                                    ? "Đang xử lý..."
                                    : isRegister
                                        ? "ĐĂNG KÝ"
                                        : "ĐĂNG NHẬP"}
                            </button>
                        </form>

                        <div className="auth-switch">
                            {isRegister
                                ? "Bạn đã có tài khoản?"
                                : "Bạn chưa có tài khoản?"}

                            <button
                                type="button"
                                onClick={() => {
                                    setError("");
                                    setSuccess("");
                                    setFieldErrors({});
                                    onModeChange(isRegister ? "login" : "register");
                                }}
                            >
                                {isRegister ? "Đăng nhập" : "Đăng ký"}
                            </button>
                        </div>
                        {!isRegister && <ZaloSupport />}
                    </>
                )}
            </div>
        </div>,
        document.body
    );
}

export default AuthModal;

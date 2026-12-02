import { useEffect, useState } from "react";
import { authApi } from "../api";

const inputClass = "mt-2 h-12 w-full rounded-[9px] border border-[#d8d2ca] bg-white px-4 text-[14px] text-[#201e1b] outline-none placeholder:text-[#8b837b] transition focus:border-[#c7470a] focus:ring-2 focus:ring-[#f3d0bb]";
const submitClass = "h-12 w-full rounded-[9px] bg-[#c7470a] text-[14px] font-semibold text-white transition hover:bg-[#b33f09] disabled:cursor-wait disabled:opacity-60";

const getResetTokenFromLocation = () => {
  const hashQuery = window.location.hash.split("?")[1] || "";
  const hashToken = new URLSearchParams(hashQuery).get("token");
  return hashToken || new URLSearchParams(window.location.search).get("token") || "";
};

const getRouteFromLocation = () => window.location.hash.slice(2).split("?")[0] || "login";
function DestinationPage({ screen, goTo, onLogin, initialEmail = "" }) {
  const [name, setName] = useState("");
  const [business, setBusiness] = useState("");
  const [identifier, setIdentifier] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [code, setCode] = useState("");
  const [resetToken] = useState(getResetTokenFromLocation);
  const resetAccount = initialEmail
    || new URLSearchParams(window.location.hash.split("?")[1] || "").get("email")
    || new URLSearchParams(window.location.search).get("email")
    || "your account";
  const [message, setMessage] = useState("");
  const [resetRequestFailed, setResetRequestFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const passwordsMismatch = Boolean(confirmPassword) && password !== confirmPassword;

  const titles = {
    create: "Create your account",
    staff: "Staff sign-in",
    "otp-request": "Sign in with OTP",
    "otp-verify": "Verify your code",
    reset: "Reset your password",
    google: "Continue with Google",
    privacy: "Privacy",
    terms: "Terms",
    help: "Help",
  };
  const handleSubmit = async (event) => {
    event.preventDefault();
    setMessage("");
    setResetRequestFailed(false);
    if (screen === "reset" && passwordsMismatch) return;
    setLoading(true);
    try {
      if (screen === "create") {
        const payload = await authApi.register({
          name: name.trim(),
          businessName: business.trim(),
          email: identifier.trim(),
          password,
        });
        onLogin(payload, { isNewAccount: true, email: identifier.trim() });
      } else if (screen === "staff") {
        const payload = await authApi.login({ identifier: identifier.trim(), password });
        onLogin(payload, { isStaff: true });
      } else if (screen === "otp-request") {
        await authApi.requestOtp({ emailOrMobile: identifier.trim() });
        goTo("otp-verify", { email: identifier.trim() });
      } else if (screen === "otp-verify") {
        const payload = await authApi.verifyOtp({ emailOrMobile: identifier.trim(), otp: code.trim() });
        onLogin(payload);
      } else if (screen === "reset") {
        if (!resetToken) throw new Error("This reset link is missing its token. Request a new password reset link.");
        await authApi.resetPassword({ token: resetToken.trim(), newPassword: password });
        setMessage("Your password was reset. You can now sign in.");
      }
    } catch (error) {
      if (screen === "reset" && resetToken) {
        setResetRequestFailed(true);
      } else {
        setMessage(error.message || "The request could not be completed.");
      }
    } finally {
      setLoading(false);
    }
  };

  const descriptions = {
    create: "Set up your business owner account.",
    staff: "Sign in with your work email and password.",
    "otp-request": "Enter your email or mobile number to request a one-time code.",
    "otp-verify": `Enter the verification code sent to ${identifier}.`,
    reset: "Enter the reset token from your email and choose a new password.",
    google: "Google sign-in is not configured in the supplied backend API. Use email sign-in or contact the administrator.",
    privacy: "Privacy information for your account and business will be provided here.",
    terms: "Terms for using the service will be provided here.",
    help: "For account access, contact your business administrator.",
  };

  if (screen === "reset") {
    const passwordField = (label, value, setValue, visible, setVisible, autoComplete, placeholder, invalid = false) => (
      <label className="block text-[12px] font-semibold" htmlFor={label === "New password" ? "new-password" : "confirm-password"}>
        {label}
        <span className="relative mt-1.5 block">
          <input
            required
            minLength={8}
            id={label === "New password" ? "new-password" : "confirm-password"}
            type={visible ? "text" : "password"}
            autoComplete={autoComplete}
            value={value}
            onChange={(event) => {
              setValue(event.target.value);
              setMessage("");
            }}
            placeholder={placeholder}
            aria-invalid={invalid}
            aria-describedby={invalid ? "password-mismatch" : undefined}
            className={`h-[46px] w-full rounded-[10px] border bg-white px-3 pr-11 text-[14px] font-normal outline-none placeholder:text-[#827b74] focus:ring-2 focus:ring-[#f2d5c5] ${invalid ? "border-[#df867f] bg-[#fffafa] focus:border-[#df867f]" : "border-[#e1d9d0] focus:border-[#c7470a]"}`}
          />
          <button
            type="button"
            aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
            onClick={() => setVisible((shown) => !shown)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6a625b] hover:text-[#201e1b]"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z" />
              <circle cx="12" cy="12" r="2.5" />
            </svg>
          </button>
        </span>
        {invalid && (
          <span id="password-mismatch" role="alert" className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium text-[#a33a32]">
            <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5 shrink-0" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="8" cy="8" r="6.25" />
              <path d="M8 4.8v3.5M8 10.8h.01" />
            </svg>
            Passwords don&apos;t match
          </span>
        )}
      </label>
    );

    return (
      <main className="grid min-h-dvh w-full min-w-0 overflow-x-clip bg-[#f4f0e9] text-[#201e1b] antialiased lg:grid-cols-[minmax(0,34fr)_minmax(0,66fr)]">
        <aside className="relative flex min-h-[300px] min-w-0 flex-col bg-[#211f1d] px-8 py-8 text-white sm:px-12 lg:min-h-dvh lg:px-[18%]">
          <div className="flex items-center gap-3">
            <img src="/paydiya-mark.svg" alt="" className="h-9 w-9 rounded-[10px]" />
            <span className="text-[18px] font-bold">Kollector</span>
          </div>
          <div className="my-10 max-w-[340px] lg:my-auto">
            <h1 className="text-[34px] font-extrabold leading-[1.12]">Run your whole business in one place.</h1>
            <p className="mt-4 text-[14px] leading-[21px] text-[#e0d9d0]">Sales, stock, staff and branches, with tools matched to the kind of business you run.</p>
            <div className="mt-6 grid max-w-[286px] grid-cols-6 gap-2" aria-hidden="true">
              {Array.from({ length: 18 }, (_, index) => (
                <span key={index} className={`aspect-square rounded-[10px] border ${index === 2 ? "border-[#9c3c12] bg-[#71300f]" : index === 7 ? "border-[#2c754c] bg-[#214b35]" : index === 9 ? "border-[#315a80] bg-[#203d59]" : index === 12 ? "border-[#8a6912] bg-[#514213]" : index === 16 ? "border-[#604082] bg-[#3f2c54]" : "border-[#37332f]"}`} />
              ))}
            </div>
          </div>
          <p className="mt-auto max-w-[330px] text-[12px] leading-5 text-[#c8c0b7]">Restaurants · Retail · Supermarkets · Hotels · Pharmacies · Wholesale</p>
        </aside>

        <section className="flex min-h-[calc(100vh-300px)] min-w-0 flex-col px-6 py-10 sm:px-12 lg:min-h-dvh lg:px-10">
          <div className="mx-auto flex w-full min-w-0 max-w-[366px] flex-1 flex-col justify-center">
            <h2 className="text-[31px] font-extrabold leading-tight">Reset password</h2>
            <p className="mt-2 text-[14px] leading-[21px] text-[#6a625b]">Choose a new password for <span className="font-semibold text-[#201e1b]">{resetAccount}</span>.</p>

            {message.startsWith("Your password was reset") ? (
              <div role="status" className="mt-1">
                <div className="mb-4 grid h-[56px] w-[56px] place-items-center rounded-[16px] bg-[#def2e5] text-[#286947]">
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-7 w-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m5 12.5 4.5 4.5L19 7.5" />
                  </svg>
                </div>
                <h2 className="text-[30px] font-extrabold leading-[1.15]">Password updated successfully</h2>
                <p className="mt-2 text-[14px] leading-[21px] text-[#6a625b]">Use your new password the next time you sign in on any device.</p>
                <button type="button" onClick={() => goTo("login")} className="mt-4 h-[48px] w-full rounded-[10px] bg-[#c7470a] text-[14px] font-semibold text-white hover:bg-[#b94309]">Back to sign in</button>
              </div>
            ) : (
              <>
              {resetRequestFailed && (
                <div className="mt-4 rounded-[10px] border border-[#f2c5c1] bg-[#fce5e3] px-3.5 py-3 text-[#912c25]" role="alert">
                  <div className="flex items-start gap-3">
                    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="mt-0.5 h-4 w-4 shrink-0" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="10" cy="10" r="7.5" />
                      <path d="M10 6v4M10 13.5h.01" />
                    </svg>
                    <div className="text-[12px] leading-[18px]">
                      <p className="font-semibold">Couldn&apos;t reset your password. Please try again.</p>
                      <p>Your old password still works until the reset is saved.</p>
                      <button type="submit" form="reset-password-form" className="mt-2 font-semibold underline underline-offset-2 hover:text-[#70221d]">Retry</button>
                    </div>
                  </div>
                </div>
              )}
              <form id="reset-password-form" onSubmit={handleSubmit} className="mt-5 space-y-3">
                {passwordField("New password", password, setPassword, showPassword, setShowPassword, "new-password", "Enter new password")}
                {passwordField("Confirm password", confirmPassword, setConfirmPassword, showConfirmPassword, setShowConfirmPassword, "new-password", "Enter new password again", passwordsMismatch)}
                <button type="submit" disabled={loading} className="mt-1 h-[48px] w-full rounded-[10px] bg-[#c7470a] text-[14px] font-semibold text-white hover:bg-[#b94309] disabled:cursor-wait disabled:opacity-70">
                  {loading ? (
                    <span className="inline-flex items-center justify-center gap-2">
                      <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                      <span role="status">Saving...</span>
                    </span>
                  ) : "Reset password"}
                </button>
              </form>
              </>
            )}
          </div>

          <footer className="mx-auto mt-8 flex items-center justify-center gap-5 text-[11px] text-[#827b74]">
            <span>© Kollector</span>
            <button type="button" onClick={() => goTo("privacy")} className="underline hover:text-[#39332e]">Privacy</button>
            <button type="button" onClick={() => goTo("terms")} className="underline hover:text-[#39332e]">Terms</button>
            <button type="button" onClick={() => goTo("help")} className="underline hover:text-[#39332e]">Help</button>
          </footer>
        </section>
      </main>
    );
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#f3efe9] px-4 py-8 text-[#201e1b]">
      <div className="w-full max-w-[480px]">
        <section className="w-full rounded-[14px] border border-[#e4ddd5] bg-white px-8 py-8 shadow-[0_12px_36px_rgba(38,31,24,0.07)] max-[480px]:px-5 max-[480px]:py-6">
          <div className="mb-7 flex items-center gap-3">
            <img src="/paydiya-mark.svg" alt="" className="h-9 w-9 rounded-[9px]" />
            <span className="text-[17px] font-bold text-[#201e1b]">Kollector</span>
          </div>
          <h1 className="text-[28px] font-bold leading-tight text-[#201e1b]">{titles[screen]}</h1>
          <p className="mt-2 mb-7 text-[14px] leading-5 text-[#6a625b]">{descriptions[screen]}</p>

          {["create", "staff", "otp-request", "otp-verify", "reset"].includes(screen) ? (
            <form onSubmit={handleSubmit} className="space-y-5">
              {screen === "create" && <>
                <label className="block text-[13px] font-semibold text-[#39332e]">Your name<input required autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Enter your name" className={inputClass} /></label>
                <label className="block text-[13px] font-semibold text-[#39332e]">Business name<input required value={business} onChange={(event) => setBusiness(event.target.value)} placeholder="Enter your business name" className={inputClass} /></label>
              </>}
              {["create", "staff", "otp-request"].includes(screen) && (
                <label className="block text-[13px] font-semibold text-[#39332e]">{screen === "staff" ? "Work email" : screen === "otp-request" ? "Email or mobile" : "Email"}<input required type={screen === "otp-request" ? "text" : "email"} autoComplete="email" value={identifier} onChange={(event) => setIdentifier(event.target.value)} placeholder={screen === "otp-request" ? "Enter email or mobile number" : "you@example.com"} className={inputClass} /></label>
              )}
              {screen === "otp-verify" && <>
                <label className="block text-[13px] font-semibold text-[#39332e]">Verification code<input required inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(event) => setCode(event.target.value)} placeholder="Enter verification code" className={inputClass} /></label>
              </>}
              {screen === "staff" && <label className="block text-[13px] font-semibold text-[#39332e]">Password<input required type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter password" className={inputClass} /></label>}
              {screen === "create" && <label className="block text-[13px] font-semibold text-[#39332e]">Password<input required minLength={8} type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" className={inputClass} /></label>}
              {screen === "reset" && <>
                <label className="block text-[13px] font-semibold text-[#39332e]">Reset token<input required value={resetToken} onChange={(event) => setResetToken(event.target.value)} placeholder="Paste reset token" className={inputClass} /></label>
                <label className="block text-[13px] font-semibold text-[#39332e]">New password<input required minLength={8} type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" className={inputClass} /></label>
              </>}
              {message && <p role="alert" className="text-sm text-red-600">{message}</p>}
              <button type="submit" disabled={loading} className={submitClass}>
                {loading ? "Please wait..." : screen === "create" ? "Create account" : screen === "staff" ? "Sign in" : screen === "otp-request" ? "Send code" : screen === "otp-verify" ? "Verify code" : "Reset password"}
              </button>
              {screen === "reset" && <button type="button" onClick={() => goTo("login")} className="w-full text-sm font-medium text-[#c7470a]">Back to sign in</button>}
            </form>
          ) : null}

          {screen !== "reset" && <button type="button" onClick={() => goTo("login")} className="mt-5 w-full text-sm font-medium text-[#c7470a] hover:text-[#9d3909]">Back to sign in</button>}
        </section>
        <footer className="mt-5 flex justify-center gap-5 text-[11px] text-[#827b74]">
          <span>© Kollector</span>
          <button type="button" onClick={() => goTo("privacy")} className="underline underline-offset-2 hover:text-[#39332e]">Privacy</button>
          <button type="button" onClick={() => goTo("terms")} className="underline underline-offset-2 hover:text-[#39332e]">Terms</button>
          <button type="button" onClick={() => goTo("help")} className="underline underline-offset-2 hover:text-[#39332e]">Help</button>
        </footer>
      </div>
    </main>
  );
}
function Login({ onLogin }) {
  const [screen, setScreen] = useState(getRouteFromLocation);
  const [routeData, setRouteData] = useState({});
  // Email / mobile
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState("");

  // Password
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Login
  const [loginError, setLoginError] = useState("");
  const [loading, setLoading] = useState(false);

  // Forgot password
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetMessage, setResetMessage] = useState("");
  const [resetRequestFailed, setResetRequestFailed] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [resendCountdown, setResendCountdown] = useState(0);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendMessage, setResendMessage] = useState("");

  useEffect(() => {
    const syncRoute = () => {
      const route = getRouteFromLocation();
      setScreen(route);
      setShowForgotPassword(route === "forgot");
    };
    window.addEventListener("hashchange", syncRoute);
    return () => window.removeEventListener("hashchange", syncRoute);
  }, []);

  useEffect(() => {
    if (screen !== "reset-sent" || resendCountdown <= 0) return undefined;
    const timer = window.setInterval(() => {
      setResendCountdown((seconds) => Math.max(0, seconds - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [screen, resendCountdown]);

  useEffect(() => {
    const clientId = String(import.meta.env.VITE_GOOGLE_CLIENT_ID || "").trim();
    if (!clientId || clientId === "your_google_client_id_here") return;

    const initializeGoogle = () => {
      if (!window.google?.accounts?.id) return;

      try {
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: async (response) => {
            try {
              const idToken = response?.credential;
              if (!idToken || typeof idToken !== "string" || !idToken.trim()) {
                throw new Error("Google did not return an ID token. Please try again.");
              }

              const payload = await authApi.google({ idToken });
              onLogin(payload);
            } catch (error) {
              setLoginError(error?.message || "Google sign-in failed. Please try again.");
            }
          },
        });
      } catch {
        setLoginError("Google sign-in could not initialize. Check the configured Google Web Client ID.");
      }
    };

    const existingScript = document.getElementById("google-gsi-script");
    if (existingScript) {
      initializeGoogle();
      return;
    }

    const script = document.createElement("script");
    script.id = "google-gsi-script";
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = initializeGoogle;
    document.body.appendChild(script);
  }, [onLogin]);

  const goTo = (route, data = {}) => {
    setRouteData(data);
    setScreen(route);
    setShowForgotPassword(route === "forgot");
    window.location.hash = `/${route}`;
  };

  // -----------------------------
  // LOGIN
  // -----------------------------
  const handleLogin = async (event) => {
    event.preventDefault();

    setEmailError("");
    setLoginError("");

    // Always convert values to strings
    const identifier = String(email ?? "").trim();
    const loginPassword = String(password ?? "");

    // Check identifier
    if (!identifier) {
      setLoginError("Enter your email or mobile number.");
      return;
    }

    // Check password
    if (!loginPassword) {
      setLoginError("Enter your password.");
      return;
    }

    // Validate email or mobile
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const mobilePattern = /^[0-9]{10}$/;

    if (
      screen !== "staff" &&
      !emailPattern.test(identifier) &&
      !mobilePattern.test(identifier)
    ) {
      setEmailError("Enter a valid email or mobile number");
      return;
    }

    setLoading(true);

    try {
      // Send EXACTLY these two fields — the updated handoff's login DTO is
      // { username, password }; the backend accepts email or mobile in `username`.
      const payload = await authApi.login({
        identifier: identifier,
        password: loginPassword,
      });

      // Successful login
      onLogin(payload);
    } catch (error) {
      console.error("LOGIN ERROR:", error);

      if (screen === "staff") setPassword("");

      setLoginError(
        error?.message ||
          "Email/mobile or password is incorrect."
      );
    } finally {
      setLoading(false);
    }
  };

  // -----------------------------
  // FORGOT PASSWORD
  // -----------------------------
  const handleForgotPassword = () => {
    setResetEmail(email);
    setResetMessage("");
    goTo("forgot", { from: screen });
  };

  const handleResetPassword = async (event) => {
    event.preventDefault();

    setResetMessage("");
    setResetRequestFailed(false);

    const identifier = String(resetEmail ?? "").trim();

    if (!identifier) {
      setResetMessage("Please enter your email address.");
      return;
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const mobilePattern = /^[0-9]{10}$/;
    if (routeData.from !== "staff" && !emailPattern.test(identifier) && !mobilePattern.test(identifier)) {
      setResetMessage("Enter a valid email or mobile number");
      return;
    }

    setResetLoading(true);

    try {
      await authApi.forgotPassword({
        identifier: identifier,
      });

      setResendCountdown(45);
      setResendMessage("");
      goTo("reset-sent", { email: identifier, from: routeData.from }); 
    } catch (error) {
      console.error("FORGOT PASSWORD ERROR:", error);
      setResetRequestFailed(true);
    } finally {
      setResetLoading(false);
    }
  };

  const handleResendReset = async () => {
    if (resendCountdown > 0 || resendLoading) return;
    setResendLoading(true);
    setResendMessage("");
    try {
      await authApi.forgotPassword({ identifier: routeData.email });
      setResendCountdown(45);
    } catch (error) {
      setResendMessage(error?.message || "Could not send a new reset instruction.");
    } finally {
      setResendLoading(false);
    }
  };

  // -----------------------------
  // OTP
  // -----------------------------
  const handleOTP = () => {
    goTo("otp-request", { email });
  };

  // -----------------------------
  // GOOGLE
  // -----------------------------
  const handleGoogleLogin = async () => {
    setLoginError("");

    const clientId = String(import.meta.env.VITE_GOOGLE_CLIENT_ID || "").trim();
    if (!clientId || clientId === "your_google_client_id_here") {
      setLoginError("Google sign-in is not configured. Set VITE_GOOGLE_CLIENT_ID to a valid Google OAuth Web Client ID and restart the app.");
      return;
    }

    if (!window.google?.accounts?.id) {
      setLoginError("Google sign-in script is still loading. Please try again in a moment.");
      return;
    }

    window.google.accounts.id.prompt();
  };

  // -----------------------------
  // CREATE ACCOUNT
  // -----------------------------
  const handleCreateAccount = () => {
    goTo("create");
  };

  // -----------------------------
  // STAFF LOGIN
  // -----------------------------
  const handleStaffLogin = () => {
    goTo("staff");
  };

  if (screen === "staff") {
    const staffLoginFailed = Boolean(loginError);

    return (
      <main className="grid min-h-dvh w-full min-w-0 overflow-x-clip bg-[#f4f0e9] text-[#201e1b] antialiased lg:grid-cols-[minmax(0,34fr)_minmax(0,66fr)]">
        <aside className="relative flex min-h-[300px] min-w-0 flex-col bg-[#211f1d] px-8 py-8 text-white sm:px-12 lg:min-h-dvh lg:px-[18%]">
          <div className="flex items-center gap-3">
            <img src="/paydiya-mark.svg" alt="" className="h-9 w-9 rounded-[10px]" />
            <span className="text-[18px] font-bold">Kollector</span>
          </div>
          <div className="my-10 max-w-[340px] lg:my-auto">
            <h1 className="text-[34px] font-extrabold leading-[1.12]">Run your whole business in one place.</h1>
            <p className="mt-4 text-[14px] leading-[21px] text-[#e0d9d0]">Sales, stock, staff and branches, with tools matched to the kind of business you run.</p>
            <div className="mt-6 grid max-w-[286px] grid-cols-6 gap-2" aria-hidden="true">
              {Array.from({ length: 18 }, (_, index) => (
                <span key={index} className={`aspect-square rounded-[10px] border ${index === 2 ? "border-[#9c3c12] bg-[#71300f]" : index === 7 ? "border-[#2c754c] bg-[#214b35]" : index === 9 ? "border-[#315a80] bg-[#203d59]" : index === 12 ? "border-[#8a6912] bg-[#514213]" : index === 16 ? "border-[#604082] bg-[#3f2c54]" : "border-[#37332f]"}`} />
              ))}
            </div>
          </div>
          <p className="mt-auto max-w-[330px] text-[12px] leading-5 text-[#c8c0b7]">Restaurants · Retail · Supermarkets · Hotels · Pharmacies · Wholesale</p>
        </aside>

        <section className="flex min-h-[calc(100vh-300px)] min-w-0 flex-col px-6 py-10 sm:px-12 lg:min-h-dvh lg:px-10">
          <div className="mx-auto flex w-full min-w-0 max-w-[362px] flex-1 flex-col justify-center">
            <h2 className="text-[31px] font-extrabold leading-tight">Staff sign-in</h2>
            <p className="mt-2 text-[14px] leading-[21px] text-[#6a625b]">Use the username, email or mobile number your business gave you.</p>

            {staffLoginFailed && (
              <div className="mt-4 rounded-[10px] border border-[#f4c9c5] bg-[#fce5e3] px-3.5 py-3 text-[#912c25]" role="alert">
                <div className="flex items-start gap-3">
                  <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="mt-0.5 h-4 w-4 shrink-0" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="10" cy="10" r="7.5" />
                    <path d="M10 6v4M10 13.5h.01" />
                  </svg>
                  <div>
                    <p className="text-[13px] font-semibold">Username or password is incorrect</p>
                    <p className="mt-0.5 text-[12px]">Check both and try again.</p>
                    <div className="mt-1.5 flex gap-4 text-[12px] font-semibold underline underline-offset-2">
                      <button type="button" onClick={() => {
                        setLoginError("");
                        document.getElementById("staff-identifier")?.focus();
                      }}>Try again</button>
                      <button type="button" onClick={handleForgotPassword}>Forgot password?</button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <form onSubmit={handleLogin} className="mt-4">
              <label className="block text-[12px] font-semibold">
                Username, email or mobile
                <input
                  required
                  id="staff-identifier"
                  type="text"
                  autoComplete="username"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setLoginError("");
                  }}
                  placeholder="Enter username, email or mobile number"
                  className="mt-1.5 h-[44px] w-full rounded-[10px] border border-[#e1d9d0] bg-white px-3 text-[14px] font-normal outline-none placeholder:text-[#827b74] focus:border-[#c7470a] focus:ring-2 focus:ring-[#f2d5c5]"
                />
              </label>

              <div className="mt-3 flex items-center justify-between">
                <label htmlFor="staff-password" className="text-[12px] font-semibold">Password</label>
                <button type="button" onClick={handleForgotPassword} className="text-[12px] font-semibold text-[#b54412] hover:text-[#8e350d]">Forgot password?</button>
              </div>
              <div className="relative mt-1.5">
                <input
                  id="staff-password"
                  required
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    setLoginError("");
                  }}
                  placeholder="Enter password"
                  className={`h-[44px] w-full rounded-[10px] border bg-white px-3 pr-11 text-[14px] outline-none placeholder:text-[#827b74] focus:border-[#c7470a] focus:ring-2 focus:ring-[#f2d5c5] ${staffLoginFailed ? "border-[#df867f] bg-[#fffafa]" : "border-[#e1d9d0]"}`}
                />
                <button type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword((shown) => !shown)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6a625b] hover:text-[#201e1b]">
                  {showPassword ? "◉" : "◎"}
                </button>
              </div>

              {staffLoginFailed && (
                <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium text-[#a33a32]">
                  <span aria-hidden="true">ⓘ</span> Enter your password again
                </p>
              )}
              <button type="submit" disabled={loading} aria-busy={loading} className="mt-4 inline-flex h-[47px] w-full items-center justify-center gap-2 rounded-[10px] bg-[#c7470a] text-[14px] font-semibold text-white transition hover:bg-[#b94309] disabled:cursor-wait disabled:opacity-100">
                {loading && <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
                <span role={loading ? "status" : undefined}>{loading ? "Signing in..." : "Sign in"}</span>
              </button>
            </form>

            <div className="mt-4 flex gap-3 rounded-[10px] border border-[#e7dfd6] px-3 py-2.5 text-[12px] leading-[18px] text-[#625b54]">
              <span aria-hidden="true" className="mt-0.5 shrink-0">▣</span>
              <p>No account yet? Your owner or manager creates it and gives you your username. Staff don&apos;t sign up.</p>
            </div>
            <button type="button" onClick={() => goTo("login")} className="mt-6 self-center text-[12px] font-medium text-[#39332e] hover:text-[#b54412]">
              Own a business? Owner sign-in <span aria-hidden="true">→</span>
            </button>
          </div>

          <footer className="mx-auto mt-8 flex items-center justify-center gap-5 text-[11px] text-[#827b74]">
            <span>© Kollector</span>
            <button type="button" onClick={() => goTo("privacy")} className="underline hover:text-[#39332e]">Privacy</button>
            <button type="button" onClick={() => goTo("terms")} className="underline hover:text-[#39332e]">Terms</button>
            <button type="button" onClick={() => goTo("help")} className="underline hover:text-[#39332e]">Help</button>
          </footer>
        </section>
      </main>
    );
  }

  if (!showForgotPassword && screen !== "login") {
    return (
      <DestinationPage
        screen={screen}
        goTo={goTo}
        onLogin={onLogin}
        initialEmail={routeData.email || email}
      />
    );
  }

  // =====================================================
  // FORGOT PASSWORD SCREEN
  // =====================================================
  if (showForgotPassword) {
    if (routeData.from === "staff") {
      return (
        <main className="grid min-h-dvh w-full min-w-0 overflow-x-clip bg-[#f4f0e9] text-[#201e1b] antialiased lg:grid-cols-[minmax(0,34fr)_minmax(0,66fr)]">
          <aside className="relative flex min-h-[300px] min-w-0 flex-col bg-[#211f1d] px-8 py-8 text-white sm:px-12 lg:min-h-dvh lg:px-[18%]">
            <div className="flex items-center gap-3">
              <img src="/paydiya-mark.svg" alt="" className="h-9 w-9 rounded-[10px]" />
              <span className="text-[18px] font-bold">Kollector</span>
            </div>
            <div className="my-10 max-w-[340px] lg:my-auto">
              <h1 className="text-[34px] font-extrabold leading-[1.12]">Run your whole business in one place.</h1>
              <p className="mt-4 text-[14px] leading-[21px] text-[#e0d9d0]">Sales, stock, staff and branches, with tools matched to the kind of business you run.</p>
              <div className="mt-6 grid max-w-[286px] grid-cols-6 gap-2" aria-hidden="true">
                {Array.from({ length: 18 }, (_, index) => (
                  <span key={index} className={`aspect-square rounded-[10px] border ${index === 2 ? "border-[#9c3c12] bg-[#71300f]" : index === 7 ? "border-[#2c754c] bg-[#214b35]" : index === 9 ? "border-[#315a80] bg-[#203d59]" : index === 12 ? "border-[#8a6912] bg-[#514213]" : index === 16 ? "border-[#604082] bg-[#3f2c54]" : "border-[#37332f]"}`} />
                ))}
              </div>
            </div>
            <p className="mt-auto max-w-[330px] text-[12px] leading-5 text-[#c8c0b7]">Restaurants · Retail · Supermarkets · Hotels · Pharmacies · Wholesale</p>
          </aside>

          <section className="flex min-h-[calc(100vh-300px)] min-w-0 flex-col px-6 py-10 sm:px-12 lg:min-h-dvh lg:px-10">
            <div className="mx-auto flex w-full min-w-0 max-w-[370px] flex-1 flex-col justify-center">
              <button type="button" onClick={() => goTo("staff")} className="mb-5 self-start text-[12px] font-medium text-[#39332e] hover:text-[#b54412]">←&nbsp; Back to staff sign-in</button>
              <h2 className="text-[31px] font-extrabold leading-tight">Forgot your password?</h2>
              <p className="mt-2 text-[14px] leading-[21px] text-[#6a625b]">Enter your username, email or mobile number.</p>

              <form onSubmit={handleResetPassword} className="mt-5">
                <label className="block text-[12px] font-semibold">
                  Username, email or mobile
                  <input
                    required
                    autoFocus
                    type="text"
                    autoComplete="username"
                    value={resetEmail}
                    onChange={(event) => {
                      setResetEmail(event.target.value);
                      setResetMessage("");
                    }}
                    placeholder="Enter username, email or mobile number"
                    className="mt-1.5 h-[46px] w-full rounded-[10px] border border-[#c7470a] bg-white px-3 text-[14px] font-normal outline-none focus:ring-2 focus:ring-[#f2d5c5]"
                  />
                </label>
                {resetMessage && <p role="alert" className="mt-2 text-[12px] text-[#a33a32]">{resetMessage}</p>}
                <button type="submit" disabled={resetLoading} className="mt-4 h-[48px] w-full rounded-[10px] bg-[#c7470a] text-[14px] font-semibold text-white hover:bg-[#b94309] disabled:cursor-wait disabled:opacity-70">
                  {resetLoading ? "Sending..." : "Send reset code"}
                </button>
              </form>

              <div className="mt-4 flex gap-3 rounded-[10px] border border-[#c6d8ef] bg-[#e4efff] px-3.5 py-3 text-[#285483]">
                <span aria-hidden="true" className="mt-0.5 shrink-0">▣</span>
                <div className="text-[12px] leading-[18px]">
                  <p className="font-semibold">No email or mobile on your account?</p>
                  <p>Ask your manager or owner to reset your password from Staff.</p>
                </div>
              </div>
            </div>

            <footer className="mx-auto mt-8 flex items-center justify-center gap-5 text-[11px] text-[#827b74]">
              <span>© Kollector</span>
              <button type="button" onClick={() => goTo("privacy")} className="underline hover:text-[#39332e]">Privacy</button>
              <button type="button" onClick={() => goTo("terms")} className="underline hover:text-[#39332e]">Terms</button>
              <button type="button" onClick={() => goTo("help")} className="underline hover:text-[#39332e]">Help</button>
            </footer>
          </section>
        </main>
      );
    }

    return (
      <main className="grid min-h-dvh w-full min-w-0 overflow-x-clip bg-[#f4f0e9] text-[#201e1b] antialiased lg:grid-cols-[minmax(0,34fr)_minmax(0,66fr)]">
        <aside className="relative flex min-h-[300px] min-w-0 flex-col bg-[#211f1d] px-8 py-8 text-white sm:px-12 lg:min-h-dvh lg:px-[18%]">
          <div className="flex items-center gap-3">
            <img src="/paydiya-mark.svg" alt="" className="h-9 w-9 rounded-[10px]" />
            <span className="text-[18px] font-bold">Kollector</span>
          </div>
          <div className="my-10 max-w-[340px] lg:my-auto">
            <h1 className="text-[34px] font-extrabold leading-[1.12]">Run your whole business in one place.</h1>
            <p className="mt-4 text-[14px] leading-[21px] text-[#e0d9d0]">Sales, stock, staff and branches, with tools matched to the kind of business you run.</p>
            <div className="mt-6 grid max-w-[286px] grid-cols-6 gap-2" aria-hidden="true">
              {Array.from({ length: 18 }, (_, index) => (
                <span key={index} className={`aspect-square rounded-[10px] border ${index === 2 ? "border-[#9c3c12] bg-[#71300f]" : index === 7 ? "border-[#2c754c] bg-[#214b35]" : index === 9 ? "border-[#315a80] bg-[#203d59]" : index === 12 ? "border-[#8a6912] bg-[#514213]" : index === 16 ? "border-[#604082] bg-[#3f2c54]" : "border-[#37332f]"}`} />
              ))}
            </div>
          </div>
          <p className="mt-auto max-w-[330px] text-[12px] leading-5 text-[#c8c0b7]">Restaurants · Retail · Supermarkets · Hotels · Pharmacies · Wholesale</p>
        </aside>

        <section className="flex min-h-[calc(100vh-300px)] min-w-0 flex-col px-6 py-10 sm:px-12 lg:min-h-dvh lg:px-10">
          <div className="mx-auto flex w-full min-w-0 max-w-[362px] flex-1 flex-col justify-center">
            <button type="button" onClick={() => goTo(routeData.from === "staff" ? "staff" : "login")} className="mb-5 self-start text-[12px] font-medium text-[#39332e] hover:text-[#b54412]">
              <span aria-hidden="true">←</span>&nbsp; Back to sign in
            </button>
            <h2 className="text-[31px] font-extrabold leading-tight">Forgot your password?</h2>
            <p className="mt-2 text-[14px] leading-[21px] text-[#6a625b]">Enter your email or mobile number and we&apos;ll help you reset your password.</p>

            {resetRequestFailed && (
              <div className="mt-4 rounded-[10px] border border-[#f2c5c1] bg-[#fce5e3] px-3.5 py-3 text-[#912c25]" role="alert">
                <div className="flex items-start gap-3">
                  <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="mt-0.5 h-4 w-4 shrink-0" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="10" cy="10" r="7.5" />
                    <path d="M10 6v4M10 13.5h.01" />
                  </svg>
                  <div className="text-[12px] leading-[18px]">
                    <p className="font-semibold">We couldn&apos;t send the reset instructions.</p>
                    <p>Please check your connection and try again.</p>
                    <button type="submit" form="recovery-form" className="mt-2 font-semibold underline underline-offset-2 hover:text-[#70221d]">Try again</button>
                  </div>
                </div>
              </div>
            )}

            <form id="recovery-form" onSubmit={handleResetPassword} className="mt-4">
              <label className="block text-[12px] font-semibold" htmlFor="recovery-identifier">Email or mobile</label>
              <input
                required
                autoFocus
                id="recovery-identifier"
                type="text"
                autoComplete="email"
                value={resetEmail}
                onChange={(event) => {
                  setResetEmail(event.target.value);
                  setResetMessage("");
                  setResetRequestFailed(false);
                }}
                placeholder="Enter email or mobile number"
                aria-invalid={Boolean(resetMessage)}
                aria-describedby={resetMessage ? "recovery-error recovery-hint" : "recovery-hint"}
                className={`mt-1.5 h-[46px] w-full rounded-[10px] border bg-white px-3 text-[14px] font-normal outline-none focus:ring-2 focus:ring-[#f2d5c5] ${resetMessage ? "border-[#df867f] bg-[#fffafa]" : "border-[#c7470a]"}`}
              />
              {resetMessage && (
                <p id="recovery-error" role="alert" className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium text-[#a33a32]">
                  <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className="h-3.5 w-3.5 shrink-0" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="8" cy="8" r="6.25" />
                    <path d="M8 4.8v3.5M8 10.8h.01" />
                  </svg>
                  {resetMessage}
                </p>
              )}
              <p id="recovery-hint" className="mt-1.5 text-[11px] leading-[17px] text-[#827b74]">An email gets a reset link. A mobile number gets a reset code by SMS.</p>
              <button type="submit" disabled={resetLoading} className="mt-4 h-[48px] w-full rounded-[10px] bg-[#c7470a] text-[14px] font-semibold text-white hover:bg-[#b94309] disabled:cursor-wait disabled:opacity-70">
                {resetLoading ? (
                  <span className="inline-flex items-center justify-center gap-2">
                    <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    <span role="status">Sending...</span>
                  </span>
                ) : "Send reset link"}
              </button>
            </form>
          </div>

          <footer className="mx-auto mt-8 flex items-center justify-center gap-5 text-[11px] text-[#827b74]">
            <span>© Kollector</span>
            <button type="button" onClick={() => goTo("privacy")} className="underline hover:text-[#39332e]">Privacy</button>
            <button type="button" onClick={() => goTo("terms")} className="underline hover:text-[#39332e]">Terms</button>
            <button type="button" onClick={() => goTo("help")} className="underline hover:text-[#39332e]">Help</button>
          </footer>
        </section>
      </main>
    );
  }

  if (screen === "reset-sent") {
    const isEmail = String(routeData.email || "").includes("@");
    const countdownLabel = `0:${String(resendCountdown).padStart(2, "0")}`;
    return (
      <main className="grid min-h-dvh w-full min-w-0 overflow-x-clip bg-[#f4f0e9] text-[#201e1b] antialiased lg:grid-cols-[minmax(0,34fr)_minmax(0,66fr)]">
        <aside className="relative flex min-h-[300px] min-w-0 flex-col bg-[#211f1d] px-8 py-8 text-white sm:px-12 lg:min-h-dvh lg:px-[18%]">
          <div className="flex items-center gap-3">
            <img src="/paydiya-mark.svg" alt="" className="h-9 w-9 rounded-[10px]" />
            <span className="text-[18px] font-bold">Kollector</span>
          </div>
          <div className="my-10 max-w-[340px] lg:my-auto">
            <h1 className="text-[34px] font-extrabold leading-[1.12]">Run your whole business in one place.</h1>
            <p className="mt-4 text-[14px] leading-[21px] text-[#e0d9d0]">Sales, stock, staff and branches, with tools matched to the kind of business you run.</p>
            <div className="mt-6 grid max-w-[286px] grid-cols-6 gap-2" aria-hidden="true">
              {Array.from({ length: 18 }, (_, index) => (
                <span key={index} className={`aspect-square rounded-[10px] border ${index === 2 ? "border-[#9c3c12] bg-[#71300f]" : index === 7 ? "border-[#2c754c] bg-[#214b35]" : index === 9 ? "border-[#315a80] bg-[#203d59]" : index === 12 ? "border-[#8a6912] bg-[#514213]" : index === 16 ? "border-[#604082] bg-[#3f2c54]" : "border-[#37332f]"}`} />
              ))}
            </div>
          </div>
          <p className="mt-auto max-w-[330px] text-[12px] leading-5 text-[#c8c0b7]">Restaurants · Retail · Supermarkets · Hotels · Pharmacies · Wholesale</p>
        </aside>

        <section className="flex min-h-[calc(100vh-300px)] min-w-0 flex-col px-6 py-10 sm:px-12 lg:min-h-dvh lg:px-10">
          <div className="mx-auto flex w-full min-w-0 max-w-[370px] flex-1 flex-col justify-center">
            <div className="mb-4 grid h-[56px] w-[56px] place-items-center rounded-[16px] bg-[#def2e5] text-[#286947]">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-7 w-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3.5" y="5.5" width="17" height="13" rx="1.5" />
                <path d="m4.5 7 7.5 5.5L19.5 7" />
              </svg>
            </div>
            <h2 className="text-[30px] font-extrabold leading-[1.15]">Check your email or phone for instructions.</h2>
            <p className="mt-2 text-[14px] leading-[21px] text-[#6a625b]">
              If an account matches <span className="font-semibold text-[#201e1b]">{routeData.email}</span>, a reset {isEmail ? "link" : "code"} is on its way. It may take a minute to arrive.
            </p>

            <div className="mt-4 flex items-center gap-3 rounded-[10px] border border-[#c6d8ef] bg-[#e4efff] px-3.5 py-3 text-[12px] leading-[18px] text-[#285483]" role="status">
              <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4 shrink-0" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="10" cy="10" r="7.5" />
                <path d="M10 8.5v4M10 6.1h.01" />
              </svg>
              <span>{resendMessage || "Can’t find it? Check spam, or ask for a new link."}</span>
            </div>

            <button type="button" onClick={handleResendReset} disabled={resendCountdown > 0 || resendLoading} className="mt-4 h-[48px] w-full rounded-[10px] border border-[#e2dcd4] bg-white text-[14px] font-semibold text-[#201e1b] hover:bg-[#faf8f5] disabled:cursor-default disabled:hover:bg-white">
              {resendLoading ? "Sending..." : resendCountdown > 0 ? `Resend in ${countdownLabel}` : isEmail ? "Resend link" : "Resend code"}
            </button>
            <button type="button" onClick={() => goTo(routeData.from === "staff" ? "staff" : "login")} className="mt-3 h-[48px] w-full rounded-[10px] bg-[#c7470a] text-[14px] font-semibold text-white hover:bg-[#b94309]">
              Back to sign in
            </button>
          </div>

          <footer className="mx-auto mt-8 flex items-center justify-center gap-5 text-[11px] text-[#827b74]">
            <span>© Kollector</span>
            <button type="button" onClick={() => goTo("privacy")} className="underline hover:text-[#39332e]">Privacy</button>
            <button type="button" onClick={() => goTo("terms")} className="underline hover:text-[#39332e]">Terms</button>
            <button type="button" onClick={() => goTo("help")} className="underline hover:text-[#39332e]">Help</button>
          </footer>
        </section>
      </main>
    );
  }

  // =====================================================
  // LOGIN SCREEN
  // =====================================================

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#f3efe9] px-4 py-8">

      {/* Main login container */}
      <div className="flex w-full max-w-[480px] flex-col">

        {/* Login content */}
        <div className="w-full rounded-[14px] border border-[#e4ddd5] bg-white px-8 py-8 shadow-[0_12px_36px_rgba(38,31,24,0.07)] max-[480px]:px-5 max-[480px]:py-6">

          <div className="mb-7 flex items-center gap-3">
            <img src="/paydiya-mark.svg" alt="" className="h-9 w-9 rounded-[9px]" />
            <span className="text-[17px] font-bold text-[#201e1b]">Kollector</span>
          </div>

          {/* Heading */}
          <div className="mb-9">

            <h1 className="text-[28px] leading-tight font-bold text-[#201e1b]">
              Welcome back
            </h1>

            <p className="mt-2 text-[14px] text-[#6a625b]">
              Sign in to manage your business
            </p>

          </div>

          {/* Login form */}
          <form onSubmit={handleLogin}>

            {/* Email */}
            <div className="mb-[26px]">

              <label className="mb-2 block text-[13px] font-semibold text-[#39332e]">
                Email or mobile
              </label>

              <input
                type="text"
                value={email}
                onChange={(event) => {
                  const value = event.target.value;

                  setEmail(value);
                  setLoginError("");

                  const emailPattern =
                    /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

                  const mobilePattern =
                    /^[0-9]{10}$/;

                  if (
                    value !== "" &&
                    !emailPattern.test(value) &&
                    !mobilePattern.test(value)
                  ) {
                    setEmailError(
                      "Enter a valid email or mobile number"
                    );
                  } else {
                    setEmailError("");
                  }
                }}
                placeholder="Enter email or mobile number"
                className={`h-12 w-full rounded-[9px] border bg-white px-4 text-[14px] text-[#201e1b] outline-none transition focus:ring-2 focus:ring-[#f3d0bb] ${
                  emailError
                    ? "border-[#c8443b]"
                    : "border-[#d8d2ca] focus:border-[#c7470a]"
                }`}
              />

              {/* Email validation message */}
              {emailError && (
                <p className="text-xs text-red-600 mt-2 flex items-center gap-1">
                  <span>ⓘ</span>
                  <span>
                    Enter a valid email or mobile number
                  </span>
                </p>
              )}

            </div>

            {/* Password heading */}
            <div className="flex items-center justify-between mb-[5px]">

              <label className="text-[13px] font-semibold text-[#39332e]">
                Password
              </label>

              <button
                type="button"
                onClick={handleForgotPassword}
                className="text-[13px] font-medium text-[#c7470a] hover:text-[#9d3909]"
              >
                Forgot password?
              </button>

            </div>

            {/* Password */}
            <div className="relative">

              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setLoginError("");
                }}
                placeholder="Enter password"
                className="h-12 w-full rounded-[9px] border border-[#d8d2ca] bg-white px-4 pr-11 text-[14px] text-[#201e1b] outline-none transition focus:border-[#c7470a] focus:ring-2 focus:ring-[#f3d0bb]"
              />

              {/* Show password */}
              <button
                type="button"
                onClick={() =>
                  setShowPassword(!showPassword)
                }
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#766e66] hover:text-[#201e1b]"
              >
                ◉
              </button>

            </div>

            {loginError && (
              <p role="alert" className="mt-[19px] text-[14px] leading-5 text-red-600">
                {loginError}
              </p>
            )}

            {/* Sign in */}
            <button
              type="submit"
              disabled={loading}
              className="mt-4 h-12 w-full rounded-[9px] bg-[#c7470a] text-[14px] font-semibold text-white transition hover:bg-[#b33f09] disabled:cursor-wait disabled:opacity-60"
            >
              {loading ? "Signing in..." : "Sign in"}
            </button>

          </form>

          {/* OTP */}
          <button
            type="button"
            onClick={handleOTP}
            className="mt-6 flex items-center gap-2 text-[14px] font-medium text-[#c7470a] hover:text-[#9d3909]"
          >
            <span className="text-base">
              ♧
            </span>

            Use OTP instead
          </button>

          {/* OR divider */}
          <div className="flex items-center gap-3 my-8">

            <div className="h-px flex-1 bg-[#e8e2da]"></div>

            <span className="text-[12px] text-[#827b74]">
              or
            </span>

            <div className="h-px flex-1 bg-[#e8e2da]"></div>

          </div>

          {/* Google */}
          <button
            type="button"
            onClick={handleGoogleLogin}
            className="flex h-12 w-full items-center justify-center gap-3 rounded-[9px] border border-[#d8d2ca] bg-white text-[14px] font-medium text-[#39332e] transition hover:bg-[#faf8f5]"
          >
            <span className="text-[20px] font-bold text-[#4285f4]">
              G
            </span>

            Continue with Google
          </button>

          {/* Create account */}
          <p className="mt-6 text-center text-[13px] text-[#6a625b]">

            New business owner?

            <button
              type="button"
              onClick={handleCreateAccount}
              className="ml-1 font-medium text-[#c7470a] hover:text-[#9d3909]"
            >
              Create account
            </button>

          </p>

          {/* Staff sign in */}
          <div className="mt-6 border-t border-[#eee9e2] pt-5 text-center">

            <button
              type="button"
              onClick={handleStaffLogin}
              className="text-[13px] text-[#514c46] hover:text-[#c7470a]"
            >
              Work at a business? Staff sign-in

              <span className="ml-2">
                →
              </span>

            </button>

          </div>

        </div>

        {/* Footer */}
        <footer className="pt-5">

          <div className="flex items-center justify-center gap-5 text-[11px] text-[#827b74]">

            <span>
              © Kollector
            </span>

            <button onClick={() => goTo("privacy")} className="underline hover:text-gray-800">
              Privacy
            </button>

            <button onClick={() => goTo("terms")} className="underline hover:text-gray-800">
              Terms
            </button>

            <button onClick={() => goTo("help")} className="underline hover:text-gray-800">
              Help
            </button>

          </div>

        </footer>

      </div>
    </div>
  );
}

export default Login;

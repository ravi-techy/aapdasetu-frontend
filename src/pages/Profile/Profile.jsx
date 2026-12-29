import { useState } from "react";
import { LockKeyhole, Mail, Phone, Save, UserRound } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { updateUser } from "../../services/userService";
import { canManageUserAccounts } from "../../utils/roles";

const getUserId = (user) =>
  user?.id ??
  user?.user_id ??
  user?.userId ??
  user?.account_id ??
  user?.accountId;

function Profile() {
  const { user, updateCurrentUser } = useAuth();
  const canEditEmail = canManageUserAccounts(user);
  const [profile, setProfile] = useState({
    name: user?.name || "",
    email: user?.email || "",
    phone: user?.phone || "",
  });
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileSuccess, setProfileSuccess] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");

  const handleProfileChange = (event) => {
    const { name, value } = event.target;
    setProfile((current) => ({ ...current, [name]: value }));
  };

  const handleProfileSubmit = async (event) => {
    event.preventDefault();
    setProfileError("");
    setProfileSuccess("");

    const userId = getUserId(user);
    if (userId === undefined || userId === null || userId === "") {
      setProfileError("Unable to identify your account. Please sign in again.");
      return;
    }

    const payload = {};
    if (profile.name.trim() !== (user?.name || "").trim()) {
      payload.name = profile.name.trim();
    }
    if (profile.phone.trim() !== (user?.phone || "").trim()) {
      payload.phone = profile.phone.trim();
    }
    if (
      canEditEmail &&
      profile.email.trim() !== (user?.email || "").trim()
    ) {
      payload.email = profile.email.trim();
    }

    if (Object.keys(payload).length === 0) {
      setProfileError("No profile changes to save.");
      return;
    }
    if (payload.name === "" || payload.phone === "" || payload.email === "") {
      setProfileError("Changed profile fields cannot be left blank.");
      return;
    }

    setSavingProfile(true);
    try {
      const response = await updateUser(userId, payload);
      if (response?.success === false) {
        throw new Error(response.message || "Failed to update profile.");
      }

      updateCurrentUser(payload);
      setProfileSuccess("Profile details updated.");
    } catch (saveError) {
      setProfileError(saveError.message || "Failed to update profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (event) => {
    event.preventDefault();
    setPasswordError("");
    setPasswordSuccess("");

    const userId = getUserId(user);
    if (userId === undefined || userId === null || userId === "") {
      setPasswordError("Unable to identify your account. Please sign in again.");
      return;
    }
    if (!password) {
      setPasswordError("Enter a new password.");
      return;
    }
    if (password !== confirmPassword) {
      setPasswordError("The password confirmation does not match.");
      return;
    }

    setSavingPassword(true);
    try {
      const response = await updateUser(userId, { password });
      if (response?.success === false) {
        throw new Error(response.message || "Failed to set password.");
      }

      setPassword("");
      setConfirmPassword("");
      setPasswordSuccess("Your password has been updated.");
    } catch (saveError) {
      setPasswordError(saveError.message || "Failed to set password.");
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          My profile
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Update your account information or set a new password.
        </p>
      </div>

      <form
        onSubmit={handleProfileSubmit}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
      >
        <h2 className="mb-5 text-lg font-semibold text-slate-900">
          Profile information
        </h2>
        {profileError && (
          <div
            role="alert"
            className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {profileError}
          </div>
        )}
        {profileSuccess && (
          <div
            role="status"
            className="mb-5 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700"
          >
            {profileSuccess}
          </div>
        )}

        <div className="grid gap-5 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 flex items-center gap-2 text-sm font-medium text-slate-700">
              <UserRound size={16} /> Name
            </span>
            <input
              name="name"
              value={profile.name}
              onChange={handleProfileChange}
              autoComplete="name"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </label>

          <label className="block">
            <span className="mb-1.5 flex items-center gap-2 text-sm font-medium text-slate-700">
              <Mail size={16} /> Email
            </span>
            <input
              name="email"
              type="email"
              value={profile.email}
              onChange={handleProfileChange}
              readOnly={!canEditEmail}
              autoComplete="email"
              className={`w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 ${canEditEmail ? "" : "cursor-not-allowed bg-slate-50 text-slate-500"
                }`}
            />
            {!canEditEmail && (
              <span className="mt-1 block text-xs text-slate-500">
                Only super admin and admins can change your email address.
              </span>
            )}
          </label>

          <label className="block">
            <span className="mb-1.5 flex items-center gap-2 text-sm font-medium text-slate-700">
              <Phone size={16} /> Phone
            </span>
            <input
              name="phone"
              type="tel"
              value={profile.phone}
              onChange={handleProfileChange}
              autoComplete="tel"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </label>
        </div>

        <div className="mt-7 flex justify-end">
          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Save size={16} />
            {savingProfile ? "Saving..." : "Save profile"}
          </button>
        </div>
      </form>

      <form
        onSubmit={handlePasswordSubmit}
        className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
      >
        <h2 className="mb-2 flex items-center gap-2 text-lg font-semibold text-slate-900">
          <LockKeyhole size={18} /> Set password
        </h2>
        <p className="mb-5 text-sm text-slate-500">
          This saves your password independently of your profile information.
        </p>
        {passwordError && (
          <div
            role="alert"
            className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {passwordError}
          </div>
        )}
        {passwordSuccess && (
          <div
            role="status"
            className="mb-5 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700"
          >
            {passwordSuccess}
          </div>
        )}

        <div className="grid gap-5 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-slate-700">
              New password
            </span>
            <input
              name="new-password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-slate-700">
              Confirm new password
            </span>
            <input
              name="confirm-password"
              type="password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              autoComplete="new-password"
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </label>
        </div>

        <div className="mt-7 flex justify-end">
          <button
            type="submit"
            disabled={savingPassword}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <LockKeyhole size={16} />
            {savingPassword ? "Saving..." : "Set password"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default Profile;


import { useState, useEffect, useCallback, useRef } from "react";
import { listAllDistricts } from "../../services/districtService";
import {
  listAgencies,
  createAgency,
  updateAgency,
  deleteAgency,
  approveAgency,
  rejectAgency,
  generateAgencyCredentials,
  getAgency,
} from "../../services";

import {
  Building,
  Plus,
  X,
  Download,
  RefreshCw,
  CheckCircle2,
  XCircle,
  KeyRound,
  RotateCcw,
  Power,
  ChevronDown,
  Pencil,
  FileSpreadsheet,
  FileText,
  FileType,
  Eye,
  Search,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import {
  canManageUserAccounts,
  getUserDistrictId,
  getUserRole,
} from "../../utils/roles";

import * as XLSX from "xlsx";
import {
  downloadStyledPdf,
  downloadStyledXlsx,
} from "../../utils/tableExport";

const STATUS_STYLES = {
  pending_approval: "bg-yellow-100 text-yellow-700",
  active: "bg-green-100 text-green-700",
  inactive: "bg-slate-100 text-slate-500",
};

const AGENCIES_PER_PAGE = 10;

const EMPTY_FORM = {
  name: "",
  ngo_type: "ngo",
  organization_registration_no: "",
  district_id: "",
  contact_person: "",
  phone: "",
  emergency_no: "",
  email: "",
  house_no: "",
  address_line1: "",
  address_line2: "",
  police_station: "",
  pin_code: "",
};

const EMPTY_CRED = {
  email: "",
  password: "",
  confirmPassword: "",
};

const getAgencyType = (agency) => agency?.ngo_type || agency?.type || "NGO";

const getAgencyAddress = (agency) => {
  const addressLines = [
    agency?.house_no,
    agency?.address_line1,
    agency?.address_line2,
    agency?.police_station,
    agency?.pin_code,
  ].filter(Boolean);

  return (
    agency?.address ||
    agency?.full_address ||
    agency?.office_address ||
    agency?.registered_address ||
    agency?.location ||
    agency?.contact_address ||
    addressLines.join(", ") ||
    "Not provided"
  );
};

const getAgencyFormError = (error, fallback) => {
  const data = error?.data;
  const backendMessage =
    data && typeof data === "object" ? data.message || data.error : "";
  const validationErrors = data?.errors;

  if (validationErrors && typeof validationErrors === "object") {
    const details = Object.entries(validationErrors)
      .map(([field, messages]) =>
        `${field}: ${
          Array.isArray(messages) ? messages.join(", ") : String(messages)
        }`
      )
      .join("; ");
    if (details) return `${backendMessage || fallback}: ${details}`;
  }

  return backendMessage || error?.message || fallback;
};

const hasAgencyCredentials = (agency) => {
  const storedCredential = localStorage.getItem(
    `agency-credentials-${agency.id}`
  );

  return Boolean(
    agency.user_id ||
      agency.userId ||
      agency.login_user_id ||
      agency.credentials_issued ||
      String(agency.credential_status || "").toLowerCase() === "issued" ||
      storedCredential
  );
};

function Ngo() {
  const { user: currentUser } = useAuth();
  const currentUserRole = getUserRole(currentUser);
  const canEditAgency = ["super_admin", "admin", "district"].includes(
    currentUserRole
  );
  const canReassignDistrict = ["super_admin", "admin"].includes(
    currentUserRole
  );
  const districtUserDistrictId = getUserDistrictId(currentUser);
  const canManageAccounts = canManageUserAccounts(currentUser);
  const canEditAgencyRecord = (agency) =>
    canEditAgency &&
    (currentUserRole !== "district" ||
      (districtUserDistrictId != null &&
        String(agency?.district_id ?? agency?.district?.id) ===
          String(districtUserDistrictId)));
  const [agencies, setAgencies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [view, setView] = useState("list");
  const [selectedAgencyId, setSelectedAgencyId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [originalForm, setOriginalForm] = useState(EMPTY_FORM);
  const [filterStatus, setFilterStatus] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  const [showDownloadMenu, setShowDownloadMenu] = useState(false);
  const [credModal, setCredModal] = useState(null);
  const [cred, setCred] = useState(EMPTY_CRED);
  const [credSubmitting, setCredSubmitting] = useState(false);
  const [viewAgency, setViewAgency] = useState(null);
  const [viewLoading, setViewLoading] = useState(false);
  const [rejectModal, setRejectModal] = useState(null);
  const [rejectNote, setRejectNote] = useState("");
  const [districts, setDistricts] = useState([]);
  const [districtsLoading, setDistrictsLoading] = useState(false);
  const formSectionRef = useRef(null);


  const fetchAgencies = useCallback(async () => {
  setLoading(true);
  setError("");

  try {
    const res = await listAgencies();

    const list =
      res?.data?.agencies ??
      res?.data?.items ??
      res?.data?.data?.agencies ??
      res?.data?.data?.items ??
      res?.data?.data ??
      res?.data ??
      [];

    if (!Array.isArray(list)) {
      throw new Error("Invalid agencies response from server.");
    }

    setAgencies(list);
  } catch (err) {
    setError(err.message || "Failed to load agencies.");
  } finally {
    setLoading(false);
  }
}, []);

const fetchDistricts = useCallback(async () => {
  if (districts.length > 0) return;

  setDistrictsLoading(true);

  try {
    const res = await listAllDistricts({ page: 1, per_page: 100 });

    const list =
      res?.data?.items ??
      res?.data?.data?.districts ??
      res?.data?.data?.items ??
      res?.data?.data ??
      res?.data ??
      [];

    setDistricts(Array.isArray(list) ? list : []);
  } catch (err) {
    setError(err.message || "Failed to load districts.");
  } finally {
    setDistrictsLoading(false);
  }
}, [districts.length]);

const getDistrictName = (agency) => {
  if (agency.district?.name) return agency.district.name;
  if (agency.district?.district_name) return agency.district.district_name;
  if (agency.district_name) return agency.district_name;
  if (typeof agency.district === "string") return agency.district;

  const district = districts.find(
    (d) =>
      String(d.id) ===
      String(agency.district_id ?? agency.district?.id)
  );

  return district?.name || district?.district_name || "—";
};

 useEffect(() => {
  fetchAgencies();
}, [fetchAgencies]);

  useEffect(() => {
    if (view !== "list") {
      formSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }
  }, [view]);

  const normalizedSearch = searchTerm.trim().toLowerCase();

  const filteredAgencies = agencies.filter((agency) => {
    const matchesStatus =
      !filterStatus ||
      String(agency.status || "").toLowerCase() === filterStatus;
    const matchesSearch =
      !normalizedSearch ||
      [
        agency.name,
        agency.type,
        agency.ngo_type,
        agency.organization_registration_no,
        agency.contact_person,
        agency.phone,
        agency.email,
        agency.emergency_no,
        agency.address,
        agency.status,
      ]
        .filter(Boolean)
        .some((value) =>
          String(value).toLowerCase().includes(normalizedSearch)
        );

    return matchesStatus && matchesSearch;
  });
  const totalPages = Math.max(
    1,
    Math.ceil(filteredAgencies.length / AGENCIES_PER_PAGE)
  );
  const currentPage = Math.min(page, totalPages);
  const paginatedAgencies = filteredAgencies.slice(
    (currentPage - 1) * AGENCIES_PER_PAGE,
    currentPage * AGENCIES_PER_PAGE
  );

  const handleChange = (e) => {
    setForm((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  const resetForm = () => {
    setForm({ ...EMPTY_FORM });
    setOriginalForm({ ...EMPTY_FORM });
    setSelectedAgencyId(null);
    setView("list");
    setError("");
    setSuccess("");
  };

  const openCreateForm = async () => {
    if (!canManageAccounts) return;
    setForm({ ...EMPTY_FORM });
    setOriginalForm({ ...EMPTY_FORM });
    setSelectedAgencyId(null);
    setView("create");
    setError("");
    setSuccess("");
    await fetchDistricts();
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    if (
      !form.name.trim() ||
      !form.contact_person.trim() ||
      !form.phone.trim()
    ) {
      setError(
        "Name, Contact Person and Phone are required."
      );
      return;
    }

    setSubmitting(true);
    setError("");
    if (view === "create") setSuccess("");

    try {
      if (view === "edit" && selectedAgencyId != null) {
        const agency = agencies.find(
          (item) => String(item.id) === String(selectedAgencyId)
        );
        if (!agency || !canEditAgencyRecord(agency)) {
          throw new Error("You do not have permission to update this NGO.");
        }

        const payload = {};
        [
          "name",
          "ngo_type",
          "organization_registration_no",
          "contact_person",
          "phone",
          "emergency_no",
          "email",
          "house_no",
          "address_line1",
          "address_line2",
          "police_station",
          "pin_code",
        ].forEach((field) => {
          const value = String(form[field] ?? "").trim();
          const originalValue = String(originalForm[field] ?? "").trim();
          if (value !== originalValue) payload[field] = value;
        });

        if (
          canReassignDistrict &&
          String(form.district_id ?? "") !==
            String(originalForm.district_id ?? "")
        ) {
          payload.district_id = form.district_id
            ? Number(form.district_id)
            : null;
        }

        if (Object.keys(payload).length === 0) {
          setError("No changes to save.");
          return;
        }

        const response = await updateAgency(selectedAgencyId, payload);
        if (response?.success === false) {
          throw new Error(response.message || "Failed to update NGO.");
        }
        setSuccess(`NGO "${form.name.trim()}" updated successfully.`);
      } else {
        const address = [
          form.house_no,
          form.address_line1,
          form.address_line2,
          form.police_station,
          form.pin_code,
        ]
          .map((value) => value.trim())
          .filter(Boolean)
          .join(", ");
        const payload = {
          name: form.name.trim(),
          type: form.ngo_type === "govt" ? "government" : form.ngo_type,
          contact_person: form.contact_person.trim(),
          phone: form.phone.trim(),
          ...(form.email.trim() && { email: form.email.trim() }),
          ...(form.emergency_no.trim() && {
            emergency_no: form.emergency_no.trim(),
          }),
          ...(form.organization_registration_no.trim() && {
            organization_registration_no:
              form.organization_registration_no.trim(),
          }),
          ...(form.district_id && {
            district_id: Number(form.district_id),
          }),
          ...(address && { address }),
          ...Object.fromEntries(
            [
              "house_no",
              "address_line1",
              "address_line2",
              "police_station",
              "pin_code",
            ]
              .filter((field) => form[field].trim())
              .map((field) => [field, form[field].trim()])
          ),
        };
        const response = await createAgency(payload);
        if (response?.success === false) {
          throw new Error(response.message || "Failed to create NGO.");
        }
        setSuccess(`NGO "${form.name.trim()}" registered successfully.`);
      }

      setView("list");
      setSelectedAgencyId(null);
      setForm({ ...EMPTY_FORM });
      setOriginalForm({ ...EMPTY_FORM });
      await fetchAgencies();
    } catch (err) {
      setError(
        getAgencyFormError(
          err,
          view === "edit" ? "Failed to update NGO." : "Failed to create NGO."
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprove = async (id, name) => {
    if (!window.confirm(`Approve agency "${name}"?`)) {
      return;
    }

    setError("");
    setSuccess("");

    try {
      const res = await approveAgency(id);

      setAgencies((prev) =>
        prev.map((agency) =>
          agency.id === id
            ? {
                ...agency,
                status: res.data?.status ?? "active",
              }
            : agency
        )
      );

      setSuccess(`"${name}" approved successfully.`);
    } catch (err) {
      setError(err.message || "Failed to approve agency");
    }
  };

  const openRejectModal = (agency) => {
    setRejectModal({
      id: agency.id,
      name: agency.name,
    });
    setRejectNote("");
    setError("");
  };

  const handleReject = async () => {
    if (!rejectModal) return;

    setError("");
    setSuccess("");

    try {
      const res = await rejectAgency(
        rejectModal.id,
        rejectNote.trim()
      );

      setAgencies((prev) =>
        prev.map((agency) =>
          agency.id === rejectModal.id
            ? {
                ...agency,
                status: res.data?.status ?? "inactive",
              }
            : agency
        )
      );

      setSuccess(`"${rejectModal.name}" rejected.`);
      setRejectModal(null);
    } catch (err) {
      setError(err.message || "Failed to reject agency");
    }
  };

  const handleEdit = async (agency) => {
    if (!canEditAgencyRecord(agency)) {
      setError("You do not have permission to edit this NGO.");
      return;
    }

    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      if (canReassignDistrict) await fetchDistricts();

      const response = await getAgency(agency.id);
      if (response?.success === false) {
        throw new Error(response.message || "Failed to load NGO details.");
      }

      const details =
        response?.data?.agency ??
        response?.data?.data?.agency ??
        response?.data?.data ??
        response?.data;
      if (!details || typeof details !== "object") {
        throw new Error("NGO details were not returned by the server.");
      }

      const completeAgency = { ...agency, ...details };
      const rawType = String(getAgencyType(completeAgency)).toLowerCase();
      const ngoType =
        rawType === "government"
          ? "govt"
          : ["ngo", "govt", "private", "other"].includes(rawType)
            ? rawType
            : "other";
      const agencyForm = {
        ...EMPTY_FORM,
        name: completeAgency.name || "",
        ngo_type: ngoType,
        organization_registration_no:
          completeAgency.organization_registration_no || "",
        district_id: String(
          completeAgency.district_id ?? completeAgency.district?.id ?? ""
        ),
        contact_person: completeAgency.contact_person || "",
        phone: completeAgency.phone || "",
        emergency_no: completeAgency.emergency_no || "",
        email: completeAgency.email || "",
        house_no: completeAgency.house_no || "",
        address_line1:
          completeAgency.address_line1 || completeAgency.address || "",
        address_line2: completeAgency.address_line2 || "",
        police_station: completeAgency.police_station || "",
        pin_code: completeAgency.pin_code || "",
      };

      setForm(agencyForm);
      setOriginalForm(agencyForm);
      setSelectedAgencyId(agency.id);
      setView("edit");
    } catch (err) {
      setError(getAgencyFormError(err, "Failed to load NGO details."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (agency) => {
    if (
      !canManageAccounts ||
      !["active", "inactive"].includes(agency.status)
    ) {
      return;
    }

    const activating = agency.status === "inactive";
    const action = activating ? "Activate" : "Deactivate";
    if (!window.confirm(`${action} agency "${agency.name}"?`)) return;

    setError("");
    setSuccess("");

    try {
      const res = await deleteAgency(agency.id);
      if (res?.success === false) {
        throw new Error(res.message || `Failed to ${action.toLowerCase()} agency.`);
      }

      setAgencies((prev) =>
        prev.map((item) =>
          item.id === agency.id
            ? {
                ...item,
                status:
                  res?.data?.agency?.status ??
                  res?.data?.status ??
                  res?.data?.data?.status ??
                  (activating ? "active" : "inactive"),
              }
            : item
        )
      );

      setSuccess(
        `"${agency.name}" ${activating ? "activated" : "deactivated"}.`
      );
    } catch (err) {
      setError(err.message || `Failed to ${action.toLowerCase()} agency.`);
    }
  };

  const handleView = async (id) => {
    fetchDistricts();
    setViewLoading(true);
    setViewAgency(null);
    setError("");

    try {
      const res = await getAgency(id);

      const agency =
        res?.data?.agency ??
        res?.data?.data?.agency ??
        res?.data?.data ??
        res?.data;

      if (!agency || typeof agency !== "object") {
        throw new Error("Agency details not found.");
      }

      const listAgency = agencies.find(
        (item) => String(item.id) === String(id)
      );
      const mergedAgency = {
        ...(listAgency || {}),
        ...agency,
      };

      setViewAgency({
        ...mergedAgency,
        address: getAgencyAddress(mergedAgency),
      });
    } catch (err) {
      setError(
        err.message || "Failed to load agency details."
      );
    } finally {
      setViewLoading(false);
    }
  };

  const openCredModal = (agency) => {
    let storedCredential = null;

    try {
      const storedValue = localStorage.getItem(
        `agency-credentials-${agency.id}`
      );

      storedCredential =
        storedValue === "issued"
          ? { issued: true }
          : JSON.parse(storedValue);
    } catch {
      // The null initializer is retained if stored credentials cannot be parsed.
    }

    setCredModal({
      id: agency.id,
      name: agency.name,
      isReset: hasAgencyCredentials(agency),
      assignedEmail:
        storedCredential?.email || agency.email || "",
    });

    setCred({
      email: storedCredential?.email || agency.email || "",
      password: "",
      confirmPassword: "",
    });

    setError("");
    setSuccess("");
  };

  const handleIssueCredentials = async (e) => {
    e.preventDefault();

    if (!credModal) return;

    if (!credModal.isReset && !cred.email.trim()) {
      setError("Email is required.");
      return;
    }

    if (credModal.isReset && !credModal.assignedEmail.trim()) {
      setError("This agency does not have an email address. Add an email to the agency profile first.");
      return;
    }

    if (cred.password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (cred.password !== cred.confirmPassword) {
      setError("Password and confirmation do not match.");
      return;
    }

    setCredSubmitting(true);
    setError("");
    setSuccess("");

    try {
      const email = credModal.isReset
        ? credModal.assignedEmail.trim()
        : cred.email.trim();
      const res = await generateAgencyCredentials(
        credModal.id,
        { email, password: cred.password },
        credModal.isReset
      );
      if (res?.success === false) {
        throw new Error(
          res.message ||
            `Failed to ${credModal.isReset ? "reset password" : "issue credentials"}.`
        );
      }

      localStorage.setItem(
        `agency-credentials-${credModal.id}`,
        JSON.stringify({
          email: res?.data?.email || email,
          issued: true,
        })
      );

      setSuccess(
        credModal.isReset
          ? `Password reset successfully for "${credModal.name}".`
          : `Login credentials issued to "${credModal.name}".`
      );
      setCredModal(null);
      setCred(EMPTY_CRED);
      await fetchAgencies();
    } catch (err) {
      setError(
        err.message ||
          `Failed to ${credModal.isReset ? "reset password" : "issue credentials"}.`
      );
    } finally {
      setCredSubmitting(false);
    }
  };

  // Export data for XLSX, CSV and PDF.
  const getAgencyExportData = () => {
    return filteredAgencies.map((agency, index) => ({
      "S.No.": index + 1,
      "Agency Name": agency.name || "",
      Type: getAgencyType(agency),
      "Organization Registration No.":
        agency.organization_registration_no || "",
      "Contact Person": agency.contact_person || "",
      Phone: agency.phone || "",
      "Emergency No.": agency.emergency_no || "",
      Email: agency.email || "",
      Address: agency.address || "",
      Status: agency.status
        ? agency.status.replace(/_/g, " ")
        : "",
    }));
  };

  const handleDownloadXLSX = () => {
    if (!filteredAgencies.length) {
      setError("There are no agencies to export.");
      return;
    }

    try {
      const today = new Date().toISOString().split("T")[0];

      downloadStyledXlsx({
        records: getAgencyExportData(),
        title: "NGO / Agency List",
        filename: `agencies_${today}.xlsx`,
        sheetName: "Agencies",
      });

      setSuccess("Agency data exported as XLSX successfully.");
      setShowDownloadMenu(false);
    } catch (err) {
      console.error(err);
      setError("Failed to export XLSX file.");
    }
  };

  const handleDownloadCSV = () => {
    if (!filteredAgencies.length) {
      setError("There are no agencies to export.");
      return;
    }

    try {
      const worksheet = XLSX.utils.json_to_sheet(
        getAgencyExportData()
      );

      const csv = XLSX.utils.sheet_to_csv(worksheet);
      const blob = new Blob([csv], {
        type: "text/csv;charset=utf-8;",
      });

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = `agencies_${new Date()
        .toISOString()
        .split("T")[0]}.csv`;

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setSuccess("Agency data exported as CSV successfully.");
      setShowDownloadMenu(false);
    } catch (err) {
      console.error(err);
      setError("Failed to export CSV file.");
    }
  };

  const handleDownloadPDF = () => {
    if (!filteredAgencies.length) {
      setError("There are no agencies to export.");
      return;
    }

    try {
      const today = new Date().toISOString().split("T")[0];

      downloadStyledPdf({
        records: getAgencyExportData(),
        title: "NGO / Agency List",
        filename: `agencies_${today}.pdf`,
      });

      setSuccess("Agency data exported as PDF successfully.");
      setShowDownloadMenu(false);
    } catch (err) {
      console.error(err);
      setError("Failed to export PDF file.");
    }
  };

  const selectedAgency = agencies.find(
    (agency) => String(agency.id) === String(selectedAgencyId)
  );
  const formDistrictName =
    districts.find((district) => String(district.id) === String(form.district_id))
      ?.name ||
    districts.find((district) => String(district.id) === String(form.district_id))
      ?.district_name ||
    selectedAgency?.district_name ||
    (form.district_id ? `District #${form.district_id}` : "Not assigned");

  return (
    <div className="min-h-screen bg-slate-50 p-6 md:p-8">
      <div className="mx-auto max-w-7xl">
        {/* Header */}
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <Building className="text-rose-600" size={28} />
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                {view === "list"
                  ? "NGO / Organisation"
                  : view === "edit"
                    ? "Edit NGO"
                    : "Create NGO"}
              </h1>
              <p className="text-sm text-slate-500">
                {view === "list"
                  ? "Manage partner agencies and NGO registrations"
                  : view === "edit"
                    ? "Update the registered NGO's information."
                    : "Register a new NGO organization."}
              </p>
              {view === "edit" && (
                <p className="mt-1 text-xs font-medium text-slate-600">
                  Editing {form.name || "NGO"}
                  {selectedAgencyId != null
                    ? ` · NGO ID ${selectedAgencyId}`
                    : ""}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {view === "list" ? (
              <>
                <div className="relative">
                  <select
                    value={filterStatus}
                    onChange={(e) => {
                      setFilterStatus(e.target.value);
                      setPage(1);
                    }}
                    className="appearance-none rounded-lg border border-slate-300 bg-white py-2.5 pl-3 pr-8 text-sm text-slate-700 outline-none focus:border-rose-400"
                  >
                    <option value="">All Status</option>
                    <option value="pending_approval">Pending Approval</option>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                  <ChevronDown
                    size={14}
                    className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                </div>
                <button
                  type="button"
                  onClick={fetchAgencies}
                  className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  <RefreshCw size={15} />
                  Refresh
                </button>
                {canManageAccounts && (
                  <button
                    type="button"
                    onClick={openCreateForm}
                    className="flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700"
                  >
                    <Plus size={15} />
                    Create NGO
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                onClick={resetForm}
                disabled={submitting}
                className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <X size={15} />
                Back to NGOs
              </button>
            )}
          </div>
        </div>

        {/* Feedback */}
        {success && (
          <div className="mb-4 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
            {success}
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {view !== "list" && (
          <section
            ref={formSectionRef}
            className="mb-6 scroll-mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <div className="mb-5">
              <h2 className="text-lg font-semibold text-slate-900">
                {view === "edit" ? "Edit NGO" : "Create NGO"}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {view === "edit"
                  ? "Update the registered NGO's information."
                  : "Register a new NGO organization."}
              </p>
              {view === "edit" && (
                <p className="mt-1 text-xs font-medium text-slate-600">
                  {form.name}
                  {selectedAgencyId != null ? ` · NGO ID ${selectedAgencyId}` : ""}
                </p>
              )}
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-5">
              <section className="rounded-lg border border-slate-100 p-4">
                <h3 className="mb-4 text-sm font-semibold text-slate-800">
                  Organization Information
                </h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                    NGO Name *
                    <input
                      name="name"
                      value={form.name}
                      onChange={handleChange}
                      required
                      maxLength={255}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-normal normal-case outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
                    />
                  </label>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                    NGO Type *
                    <select
                      name="ngo_type"
                      value={form.ngo_type}
                      onChange={handleChange}
                      required
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-normal normal-case outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
                    >
                      <option value="ngo">NGO</option>
                      <option value="govt">Government</option>
                      <option value="private">Private</option>
                      <option value="other">Other</option>
                    </select>
                  </label>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                    Organization Registration Number
                    <input
                      name="organization_registration_no"
                      value={form.organization_registration_no}
                      onChange={handleChange}
                      maxLength={100}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-normal normal-case outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
                    />
                  </label>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                    District
                    {view === "edit" && !canReassignDistrict ? (
                      <input
                        value={formDistrictName}
                        readOnly
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm font-normal normal-case text-slate-600"
                      />
                    ) : (
                      <select
                        name="district_id"
                        value={form.district_id}
                        onChange={handleChange}
                        onFocus={fetchDistricts}
                        disabled={districtsLoading}
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-normal normal-case outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-100 disabled:opacity-60"
                      >
                        <option value="">
                          {districtsLoading ? "Loading districts..." : "Select district"}
                        </option>
                        {form.district_id &&
                          !districts.some(
                            (district) =>
                              String(district.id) === String(form.district_id)
                          ) && (
                            <option value={form.district_id}>
                              {formDistrictName}
                            </option>
                          )}
                        {districts.map((district) => (
                          <option key={district.id} value={district.id}>
                            {district.name ||
                              district.district_name ||
                              `District #${district.id}`}
                          </option>
                        ))}
                      </select>
                    )}
                  </label>
                </div>
              </section>

              <section className="rounded-lg border border-slate-100 p-4">
                <h3 className="mb-4 text-sm font-semibold text-slate-800">
                  Contact Information
                </h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                    Contact Person *
                    <input
                      name="contact_person"
                      value={form.contact_person}
                      onChange={handleChange}
                      required
                      maxLength={150}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-normal normal-case outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
                    />
                  </label>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                    Phone *
                    <input
                      name="phone"
                      type="tel"
                      value={form.phone}
                      onChange={handleChange}
                      required
                      maxLength={30}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-normal normal-case outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
                    />
                  </label>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                    Emergency Contact Number
                    <input
                      name="emergency_no"
                      type="tel"
                      value={form.emergency_no}
                      onChange={handleChange}
                      maxLength={30}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-normal normal-case outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
                    />
                  </label>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                    Email
                    <input
                      name="email"
                      type="email"
                      value={form.email}
                      onChange={handleChange}
                      maxLength={254}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-normal normal-case outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
                    />
                  </label>
                </div>
              </section>

              <section className="rounded-lg border border-slate-100 p-4">
                <h3 className="mb-4 text-sm font-semibold text-slate-800">
                  Address Information
                </h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  {[
                    ["house_no", "House Number"],
                    ["address_line1", "Address Line 1"],
                    ["address_line2", "Address Line 2"],
                    ["police_station", "Police Station"],
                    ["pin_code", "PIN Code"],
                  ].map(([field, label]) => (
                    <label
                      key={field}
                      className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
                    >
                      {label}
                      <input
                        name={field}
                        value={form[field]}
                        onChange={handleChange}
                        maxLength={field === "pin_code" ? 6 : 255}
                        inputMode={field === "pin_code" ? "numeric" : undefined}
                        pattern={field === "pin_code" ? "[0-9]{6}" : undefined}
                        className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-normal normal-case outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
                      />
                    </label>
                  ))}
                </div>
              </section>

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={resetForm}
                  disabled={submitting}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-rose-600 px-5 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting
                    ? view === "edit" ? "Saving..." : "Registering..."
                    : view === "edit" ? "Save Changes" : "Create NGO"}
                </button>
              </div>
            </form>
          </section>
        )}

        {view === "list" && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 px-6 py-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="font-semibold text-slate-900">
                Agencies{" "}
                {!loading && (
                  <span className="ml-1 text-sm font-normal text-slate-500">
                    ({filteredAgencies.length}
                    {searchTerm ? ` of ${agencies.length}` : ""})
                  </span>
                )}
              </h2>

              <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
                {/* Search */}
                <div className="relative w-full sm:w-72">
                  <Search
                    size={15}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="search"
                    value={searchTerm}
                    onChange={(e) => {
                      setSearchTerm(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Search name, contact, phone, email..."
                    aria-label="Search agencies"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-9 text-xs text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
                  />
                  {searchTerm && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchTerm("");
                        setPage(1);
                      }}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>

                {/* Download menu */}
                <div className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setShowDownloadMenu((prev) => !prev)
                    }
                    disabled={loading || filteredAgencies.length === 0}
                    className="flex items-center justify-center gap-2 rounded-lg border border-green-300 bg-green-50 px-4 py-2 text-sm font-medium text-green-700 transition-colors hover:bg-green-100 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Download size={15} />
                    Download
                    <ChevronDown size={14} />
                  </button>

                  {showDownloadMenu && (
                    <div className="absolute right-0 z-30 mt-2 w-48 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg">
                      <button
                        type="button"
                        onClick={handleDownloadXLSX}
                        className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50"
                      >
                        <FileSpreadsheet size={16} className="text-green-600" />
                        Download XLSX
                      </button>

                      <button
                        type="button"
                        onClick={handleDownloadCSV}
                        className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50"
                      >
                        <FileType size={16} className="text-blue-600" />
                        Download CSV
                      </button>

                      <button
                        type="button"
                        onClick={handleDownloadPDF}
                        className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50"
                      >
                        <FileText size={16} className="text-red-600" />
                        Download PDF
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-20 text-sm text-slate-500">
              Loading agencies…
            </div>
          ) : filteredAgencies.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <Building size={40} className="mb-3 text-slate-300" />
              <p className="font-medium text-slate-700">
                {agencies.length === 0
                  ? "No agencies found"
                  : "No matching agencies"}
              </p>
              <p className="mt-1 text-sm text-slate-500">
                {agencies.length === 0
                  ? "Register an NGO or change the status filter."
                  : "Try a different search term or change the status filter."}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Name</th>
                    {/* <th className="px-5 py-3 font-semibold">Type</th> */}
                    <th className="px-5 py-3 font-semibold">District</th>
                    <th className="px-5 py-3 font-semibold">Contact Person</th>
                    <th className="px-5 py-3 font-semibold">Phone</th>
                    <th className="px-5 py-3 font-semibold">Email</th>
                    <th className="px-5 py-3 font-semibold">Emergency No.</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 font-semibold">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {paginatedAgencies.map((agency) => (
                    <tr
                      key={agency.id}
                      className="transition-colors hover:bg-slate-50"
                    >
                      <td className="px-5 py-3 font-medium text-slate-800">
                        {agency.name}
                      </td>

                      {/* <td className="px-5 py-3 capitalize text-slate-600">
                        {agency.type || "—"}
                      </td> */}
                      <td className="whitespace-nowrap px-5 py-3 text-slate-600">
                        {getDistrictName(agency)}
                      </td>

                      <td className="px-5 py-3 text-slate-600">
                        {agency.contact_person || "—"}
                      </td>

                      <td className="px-5 py-3 text-slate-500">
                        {agency.phone || "—"}
                      </td>

                      <td className="px-5 py-3 text-slate-500">
                        {agency.email || "—"}
                      </td>

                      <td className="px-5 py-3 text-slate-500">
                        {agency.emergency_no || "—"}
                      </td>

                      <td className="px-5 py-3">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${
                            STATUS_STYLES[agency.status] ??
                            "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {agency.status?.replace(/_/g, " ") || "—"}
                        </span>
                      </td>

                      <td className="px-5 py-3">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleView(agency.id)}
                            title="View Details"
                            aria-label={`View ${agency.name}`}
                            className="rounded p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Eye size={15} />
                          </button>

                          {agency.status === "pending_approval" && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  handleApprove(agency.id, agency.name)
                                }
                                title="Approve"
                                className="rounded p-1.5 text-green-600 transition-colors hover:bg-green-50"
                              >
                                <CheckCircle2 size={15} />
                              </button>

                              <button
                                type="button"
                                onClick={() => openRejectModal(agency)}
                                title="Reject"
                                className="rounded p-1.5 text-red-500 transition-colors hover:bg-red-50"
                              >
                                <XCircle size={15} />
                              </button>
                            </>
                          )}

                          {(agency.status === "active" ||
                            agency.status === "inactive") && (
                            <button
                              type="button"
                              onClick={() => openCredModal(agency)}
                              title={
                                agency.status === "inactive"
                                  ? "Credentials disabled for inactive agency"
                                  : hasAgencyCredentials(agency)
                                    ? "Reset Password"
                                    : "Issue Credentials"
                              }
                              disabled={agency.status === "inactive"}
                              className={`rounded p-1.5 transition-colors ${
                                agency.status === "inactive"
                                  ? "cursor-not-allowed text-slate-300"
                                  : "text-indigo-600 hover:bg-indigo-50"
                              }`}
                            >
                              {hasAgencyCredentials(agency) ? (
                                <RotateCcw size={15} />
                              ) : (
                                <KeyRound size={15} />
                              )}
                            </button>
                          )}

                          {canEditAgencyRecord(agency) && (
                            <button
                              type="button"
                              onClick={() => handleEdit(agency)}
                              title="Edit NGO"
                              aria-label={`Edit ${agency.name}`}
                              className="rounded p-1.5 text-slate-400 transition-colors hover:bg-indigo-50 hover:text-indigo-600"
                            >
                              <Pencil size={14} />
                            </button>
                          )}

                          {canManageAccounts &&
                            ["active", "inactive"].includes(agency.status) && (
                                <button
                                  type="button"
                                  onClick={() => handleToggleStatus(agency)}
                                  title={
                                    agency.status === "inactive"
                                      ? "Activate"
                                      : "Deactivate"
                                  }
                                  aria-label={`${
                                    agency.status === "inactive"
                                      ? "Activate"
                                      : "Deactivate"
                                  } ${agency.name}`}
                                  className={`rounded p-1.5 transition-colors ${
                                    agency.status === "inactive"
                                      ? "text-emerald-600 hover:bg-emerald-50"
                                      : "text-slate-400 hover:bg-red-50 hover:text-red-600"
                                  }`}
                                >
                                  <Power size={15} />
                                </button>
                              )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {!loading && filteredAgencies.length > 0 && (
            <div className="flex flex-col gap-3 border-t border-slate-200 px-5 py-3 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between">
              <span>
                Showing {(currentPage - 1) * AGENCIES_PER_PAGE + 1}-
                {Math.min(
                  currentPage * AGENCIES_PER_PAGE,
                  filteredAgencies.length
                )}{" "}
                of {filteredAgencies.length} agencies
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((previous) => Math.max(1, previous - 1))}
                  disabled={currentPage === 1}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Previous
                </button>
                <span className="whitespace-nowrap">
                  Page {currentPage} of {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setPage((previous) => Math.min(totalPages, previous + 1))
                  }
                  disabled={currentPage === totalPages}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
        )}
      </div>

      {/* Agency details modal */}
      {(viewLoading || viewAgency) && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          onClick={() => {
            if (!viewLoading) setViewAgency(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="agency-details-title"
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            {viewLoading ? (
              <div className="flex items-center justify-center py-20 text-sm text-slate-500">
                <RefreshCw size={18} className="mr-2 animate-spin" />
                Loading NGO details…
              </div>
            ) : (
              <>
                <div className="relative bg-gradient-to-br from-slate-900 via-blue-900 to-indigo-800 px-6 py-6 text-white sm:px-8">
                  <button
                    type="button"
                    onClick={() => setViewAgency(null)}
                    aria-label="Close NGO details"
                    className="absolute right-4 top-4 rounded-lg p-2 text-white/80 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    <X size={20} />
                  </button>

                  <div className="flex items-center gap-4 pr-10">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/10">
                      <Building size={26} />
                    </div>
                    <div className="min-w-0">
                      <p className="mb-1 text-xs font-semibold uppercase tracking-[0.18em] text-blue-200">
                        NGO profile
                      </p>
                      <h2
                        id="agency-details-title"
                        className="truncate text-xl font-semibold"
                      >
                        {viewAgency.name || "Agency"}
                      </h2>
                      <p className="mt-1 text-sm capitalize text-blue-100/80">
                        {getAgencyType(viewAgency)}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-5 px-6 py-6 sm:px-8">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-rose-100 px-3 py-1.5 text-xs font-semibold capitalize text-rose-700">
                      {getAgencyType(viewAgency)}
                    </span>

                    <span
                      className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize ${
                        STATUS_STYLES[viewAgency.status] ||
                        "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {viewAgency.status?.replace(/_/g, " ") || "Unknown"}
                    </span>
                  </div>

                  <div>
                    <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                      NGO information
                    </h3>

                    <div className="grid gap-3 sm:grid-cols-2">
                      {[
                        
                        [
                          "Contact person",
                          viewAgency.contact_person ||
                            viewAgency.contactPerson,
                        ],
                        [
                          "Phone number",
                          viewAgency.phone ||
                            viewAgency.phone_number ||
                            viewAgency.mobile,
                        ],
                        [
                          "Emergency No.",
                          viewAgency.emergency_no ||
                            viewAgency.emergency_number ||
                            viewAgency.emergency_contact_number ||
                            viewAgency.emergency_phone ||
                            viewAgency.emergency_contact_phone ||
                            viewAgency.emergency_contact,
                        ],
                        ["Email address", viewAgency.email],
                        [
                          "Organization registration no.",
                          viewAgency.organization_registration_no,
                        ],
                        ["District", getDistrictName(viewAgency)],
                        [
                          "Approved by",
                          viewAgency.approved_by_name || viewAgency.approved_by,
                        ],
                        ["Approved at", viewAgency.approved_at],
                        ["Rejection note", viewAgency.rejection_note],
                        ["Credential status", viewAgency.credential_status],
                        [
                          "Login account status",
                          viewAgency.login_account_status,
                        ],
                        ["Login user ID", viewAgency.login_user_id],
                        [
                          "Credential data issue",
                          viewAgency.credential_data_issue == null
                            ? null
                            : viewAgency.credential_data_issue
                              ? "Yes"
                              : "No",
                        ],
                        [
                          "Registered",
                          viewAgency.created_at ||
                            viewAgency.createdAt ||
                            viewAgency.registered_at,
                        ],
                        ["Updated", viewAgency.updated_at],
                        ["Address", getAgencyAddress(viewAgency)],
                      
                      ].map(([label, value]) => (
                        <div
                          key={label}
                          className={`min-w-0 rounded-xl border border-slate-100 bg-slate-50/80 p-3.5 ${
                            label === "Address" ? "sm:col-span-2" : ""
                          }`}
                        >
                          <p className="text-xs font-medium text-slate-400">
                            {label}
                          </p>
                          <p className="mt-1 break-words text-sm font-medium text-slate-800">
                            {label === "Registered" &&
                            value &&
                            !Number.isNaN(Date.parse(value))
                              ? new Date(value).toLocaleDateString()
                              : value || "Not provided"}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex justify-end border-t border-slate-100 pt-4">
                    <button
                      type="button"
                      onClick={() => setViewAgency(null)}
                      className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2"
                    >
                      Close
                    </button>
                  </div>
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {/* Reject modal */}
      {rejectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-base font-semibold text-slate-900">
              Reject NGO
            </h3>

            <p className="mt-1 text-sm text-slate-500">
              Rejecting:{" "}
              <span className="font-medium text-slate-700">
                {rejectModal.name}
              </span>
            </p>

            <textarea
              rows={3}
              value={rejectNote}
              onChange={(e) => setRejectNote(e.target.value)}
              placeholder="Rejection note (optional)"
              className="mt-4 w-full resize-none rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-red-400 focus:ring-2 focus:ring-red-100"
            />

            <div className="mt-4 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setRejectModal(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleReject}
                className="rounded-lg bg-red-600 px-5 py-2 text-sm font-semibold text-white hover:bg-red-700"
              >
                Reject
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Credentials modal */}
      {credModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-base font-semibold text-slate-900">
              {credModal.isReset ? "Reset Password" : "Issue Login Credentials"}
            </h3>

            <p className="mt-1 text-sm text-slate-500">
              For NGO:{" "}
              <span className="font-medium text-slate-700">
                {credModal.name}
              </span>
            </p>

            <form
              onSubmit={handleIssueCredentials}
              className="mt-4 space-y-3"
            >
                {!credModal.isReset && (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    value={cred.email}
                    onChange={(e) =>
                      setCred((prev) => ({
                        ...prev,
                        email: e.target.value,
                      }))
                    }
                    required
                    autoComplete="email"
                    placeholder="contact@agency.org"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                  />
                </div>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
                    Password * (8 chars min)
                  </label>
                  <input
                    type="password"
                    value={cred.password}
                    onChange={(e) =>
                      setCred((prev) => ({
                        ...prev,
                        password: e.target.value,
                      }))
                    }
                    required
                    minLength={8}
                    autoComplete="new-password"
                    placeholder={
                      credModal.isReset
                        ? "Enter the new password"
                        : "Set a secure password"
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
                    Confirm Password *
                  </label>
                  <input
                    type="password"
                    value={cred.confirmPassword}
                    onChange={(e) =>
                      setCred((prev) => ({
                        ...prev,
                        confirmPassword: e.target.value,
                      }))
                    }
                    required
                    minLength={8}
                    autoComplete="new-password"
                    placeholder="Re-enter password"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                  />
                </div>

                <p className="text-xs text-slate-500">
                  {credModal.isReset
                    ? "The assigned email is kept unchanged. Enter and confirm a new password."
                    : "Passwords are not stored in local storage."}
                </p>

                <div className="flex justify-end gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setCredModal(null);
                      setCred(EMPTY_CRED);
                    }}
                    disabled={credSubmitting}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={credSubmitting}
                    className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {credSubmitting
                      ? credModal.isReset ? "Resetting…" : "Issuing…"
                      : credModal.isReset
                        ? "Reset Password"
                        : "Issue Credentials"}
                  </button>
                </div>
              </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Ngo;

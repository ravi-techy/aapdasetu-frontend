import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowUpCircle,
  RefreshCw,
  Search,
  X,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import {
  getAssignedItems,
  returnStock,
} from "../../../services/returnStockService";

const STATUS_STYLES = {
  not_returned: "bg-slate-100 text-slate-700",
  pending: "bg-amber-100 text-amber-700",
  approved: "bg-green-100 text-green-700",
  rejected: "bg-red-100 text-red-700",
};

const formatStatus = (status) =>
  String(status || "not returned")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());

const PAGE_SIZE = 10;

function DistrictReturnStock() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [selectedItem, setSelectedItem] = useState(null);
  const [returnQuantity, setReturnQuantity] = useState("1");

  const loadItems = useCallback(
    async () => {
      try {
        const assignedItems = await getAssignedItems(
          statusFilter === "all" ? "" : statusFilter
        );
        setItems(Array.isArray(assignedItems) ? assignedItems : []);
        setError("");
      } catch (loadError) {
        setItems([]);
        setError(loadError.message || "Failed to load assigned stock.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [statusFilter]
  );

  useEffect(() => {
    let cancelled = false;

    getAssignedItems(statusFilter === "all" ? "" : statusFilter)
      .then((assignedItems) => {
        if (!cancelled) {
          setItems(Array.isArray(assignedItems) ? assignedItems : []);
          setError("");
        }
      })
      .catch((loadError) => {
        if (!cancelled) {
          setItems([]);
          setError(loadError.message || "Failed to load assigned stock.");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
          setRefreshing(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [statusFilter]);

  const filteredItems = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();

    return items.filter((item) => {
      if (!search) return true;

      return [
        item.issue_no,
        item.return_no,
        item.product_name,
        item.brand_name,
        item.equipment_type,
      ].some((value) => String(value || "").toLowerCase().includes(search));
    });
  }, [items, searchTerm]);
  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedItems = filteredItems.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const handleRequestReturn = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    const quantity = Number(returnQuantity);
    if (!selectedItem) {
      setError("Please select an assigned stock item.");
      return;
    }

    if (!Number.isInteger(quantity) || quantity <= 0) {
      setError("Return quantity must be a positive whole number.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await returnStock({
        inventory_id: selectedItem.inventory_id,
        issue_id: selectedItem.issue_id,
        return_quantity: quantity,
      });

      setSuccess(response?.message || "Return request submitted for approval.");
      setSelectedItem(null);
      setReturnQuantity("1");
      await loadItems();
    } catch (submitError) {
      setError(submitError.message || "Unable to submit return request.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-7">
      <div className="mx-auto max-w-7xl">
        <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-orange-100 text-orange-600 shadow-sm">
              <ArrowUpCircle size={25} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-black tracking-tight text-slate-900">
                  Return Stock
                </h1>
              </div>
              <p className="mt-1 text-sm text-slate-500">
                Request returns for assigned stock and track approval status.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setError("");
              setRefreshing(true);
              loadItems();
            }}
            disabled={loading || refreshing}
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw
              size={16}
              className={refreshing ? "animate-spin" : ""}
            />
            {refreshing ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {success && (
          <div
            role="status"
            className="mb-4 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700"
          >
            {success}
          </div>
        )}

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          {/* Header Row */}
          <div className="border-b border-slate-100 px-5 py-4">
            <div className="flex items-center gap-2">
              <h2 className="font-semibold text-slate-900">
                My Assigned Stock
              </h2>

              <span className="rounded-full bg-blue-100 px-2.5 py-1 text-xs font-semibold text-blue-700">
                {items.length}
              </span>
            </div>

            <p className="mt-1 text-sm text-slate-500">
              Submit return requests for eligible items and track their status.
            </p>
          </div>

          {/* Search and Status Filter Row */}
          <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row">
            {/* Search */}
            <div className="relative flex-1">
              <Search
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                type="search"
                value={searchTerm}
                onChange={(event) => {
                  setSearchTerm(event.target.value);
                  setPage(1);
                }}
                placeholder="Search assigned stock..."
                aria-label="Search assigned stock"
                className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            {/* Status Filter */}
            <div className="w-full sm:w-52">
              <label htmlFor="district-return-status" className="sr-only">
                Filter by return status
              </label>

              <select
                id="district-return-status"
                value={statusFilter}
                onChange={(event) => {
                  setError("");
                  setLoading(true);
                  setPage(1);
                  setStatusFilter(event.target.value);
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              >
                <option value="all">All Statuses</option>
                <option value="not_returned">Not Returned</option>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Loading assigned stock...
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              {items.length === 0
                ? "No assigned stock items available."
                : "No stock items match your search."}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1100px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Issue No.</th>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3">Equipment</th>
                    <th className="px-4 py-3">Issued Qty.</th>
                    <th className="px-4 py-3">Return Qty.</th>
                    <th className="px-4 py-3">Return No.</th>
                    <th className="px-4 py-3">Requested At</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Rejection Reason</th>
                    <th className="px-4 py-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedItems.map((item) => {
                    const status = String(
                      item.status || "not_returned"
                    ).toLowerCase();
                    const canRequest =
                      status === "not_returned" || status === "rejected";

                    return (
                      <tr
                        key={`${item.inventory_id}-${item.issue_id}`}
                        className="align-top hover:bg-slate-50"
                      >
                        <td className="px-4 py-4 font-medium text-slate-800">
                          {item.issue_no || "-"}
                        </td>
                        <td className="px-4 py-4">
                          <p className="font-medium text-slate-800">
                            {item.product_name || "-"}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {item.brand_name || ""}
                          </p>
                        </td>
                        <td className="px-4 py-4 text-slate-600">
                          {item.equipment_type || "-"}
                        </td>
                        <td className="px-4 py-4 text-slate-600">
                          {item.issued_quantity ?? "-"}
                        </td>
                        <td className="px-4 py-4 text-slate-600">
                          {item.return_quantity ?? "-"}
                        </td>
                        <td className="px-4 py-4 text-slate-600">
                          {item.return_no || "-"}
                        </td>
                        <td className="px-4 py-4 text-slate-600">
                          {item.return_requested_at || "-"}
                        </td>
                        <td className="px-4 py-4">
                          <span
                            className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLES[status] || STATUS_STYLES.not_returned
                              }`}
                          >
                            {formatStatus(status)}
                          </span>
                        </td>
                        <td className="max-w-56 whitespace-normal px-4 py-4 text-sm text-red-700">
                          {status === "rejected" ? item.rejection_note || "-" : "-"}
                        </td>
                        <td className="px-4 py-4">
                          {canRequest ? (
                            <button
                              type="button"
                              onClick={() => {
                                setError("");
                                setSuccess("");
                                setSelectedItem(item);
                                setReturnQuantity("1");
                              }}
                              className="whitespace-nowrap rounded-lg bg-orange-500 px-3 py-2 text-xs font-bold text-white transition hover:bg-orange-600"
                            >
                              {status === "rejected"
                                ? "Request Again"
                                : "Request Return"}
                            </button>
                          ) : status === "pending" ? (
                            <span className="whitespace-nowrap text-xs font-medium text-amber-700">
                              Awaiting approval
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">
                              No action
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {!loading && filteredItems.length > PAGE_SIZE && (
            <div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-slate-500">
                Showing{" "}
                <span className="font-semibold text-slate-700">
                  {(currentPage - 1) * PAGE_SIZE + 1}-
                  {Math.min(currentPage * PAGE_SIZE, filteredItems.length)}
                </span>{" "}
                of{" "}
                <span className="font-semibold text-slate-700">
                  {filteredItems.length}
                </span>{" "}
                stock items
              </p>

              <div className="flex items-center justify-between gap-3 sm:justify-end">
                <button
                  type="button"
                  onClick={() => setPage(currentPage - 1)}
                  disabled={currentPage === 1}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <ChevronLeft size={16} />
                  Previous
                </button>
                <span className="text-sm text-slate-600">
                  Page {currentPage} of {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setPage(currentPage + 1)}
                  disabled={currentPage === totalPages}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Next
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          )}
        </section>

        {selectedItem && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !submitting) {
                setSelectedItem(null);
                setReturnQuantity("1");
              }
            }}
          >
            <form
              onSubmit={handleRequestReturn}
              className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl"
            >
              <div className="flex items-start justify-between border-b border-slate-100 px-5 py-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Request Stock Return
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    This request will be sent for admin approval.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedItem(null);
                    setReturnQuantity("1");
                  }}
                  disabled={submitting}
                  aria-label="Close return request"
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="space-y-4 p-5">
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Product
                  </p>
                  <p className="mt-1 font-semibold text-slate-800">
                    {selectedItem.product_name || "-"}
                  </p>
                  <p className="mt-2 text-sm text-slate-600">
                    Issue: {selectedItem.issue_no || "-"}
                  </p>
                  <p className="text-sm text-slate-600">
                    Issued quantity: {selectedItem.issued_quantity ?? "-"}
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="return-quantity"
                    className="mb-2 block text-sm font-semibold text-slate-700"
                  >
                    Return Quantity
                  </label>
                  <input
                    id="return-quantity"
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={returnQuantity}
                    onChange={(event) => setReturnQuantity(event.target.value)}
                    className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100"
                  />
                  <p className="mt-2 text-xs text-slate-500">
                    The server will validate the quantity eligible for return.
                  </p>
                </div>
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-100 bg-slate-50/70 px-5 py-4">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedItem(null);
                    setReturnQuantity("1");
                  }}
                  disabled={submitting}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    submitting ||
                    !Number.isInteger(Number(returnQuantity)) ||
                    Number(returnQuantity) <= 0
                  }
                  className="rounded-lg bg-orange-500 px-4 py-2.5 text-sm font-bold text-white hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting ? "Submitting..." : "Submit Request"}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

export default DistrictReturnStock;

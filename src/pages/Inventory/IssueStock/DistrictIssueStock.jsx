import { useCallback, useEffect, useState } from "react";
import {
  ArrowDownCircle,
  RefreshCw,
  Eye,
  X,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { getAssignedItems } from "../../../services/returnStockService";
import { getStockIssue } from "../../../services/stockIssueService";

const PAGE_SIZE = 10;

const RETURN_STATUS_STYLES = {
  not_returned: {
    label: "Not Returned",
    className: "bg-slate-100 text-slate-700",
  },
  pending: {
    label: "Pending",
    className: "bg-amber-100 text-amber-700",
  },
  approved: {
    label: "Approved",
    className: "bg-green-100 text-green-700",
  },
  rejected: {
    label: "Rejected",
    className: "bg-red-100 text-red-700",
  },
};

function DistrictIssueStock() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedIssue, setSelectedIssue] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      setItems(await getAssignedItems("", 1, 100));
    } catch (err) {
      setItems([]);
      setError(err.message || "Failed to load assigned stock.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const handleViewIssue = async (issueId) => {
    setSelectedIssue(null);
    setDetailsError("");
    setDetailsLoading(true);

    try {
      const response = await getStockIssue(issueId);

      if (response?.success === false) {
        throw new Error(
          response.message || "Failed to fetch stock issue details."
        );
      }

      const issue = response?.data;

      if (!issue || !Array.isArray(issue.items)) {
        throw new Error("Invalid stock issue details received.");
      }

      // Match each original issue item with its return information.
      const issueItems = issue.items.map((issueItem) => {
        const assignedItem = items.find(
          (item) =>
            Number(item.issue_id) === Number(issue.issue_id) &&
            Number(item.inventory_id) === Number(issueItem.inventory_id)
        );

        return {
          ...issueItem,
          issued_quantity: assignedItem?.issued_quantity ?? issueItem.quantity,
          approved_return_quantity:
            assignedItem?.approved_return_quantity ?? 0,
          pending_return_quantity:
            assignedItem?.pending_return_quantity ?? 0,
          remaining_returnable_quantity:
            assignedItem?.remaining_returnable_quantity ??
            issueItem.quantity,
          return_status: assignedItem?.status ?? "not_returned",
        };
      });

      setSelectedIssue({
        ...issue,
        items: issueItems,
      });
    } catch (error) {
      setDetailsError(
        error.message || "Failed to fetch stock issue details."
      );
    } finally {
      setDetailsLoading(false);
    }
  };

  const filteredItems = items.filter((item) => {
    const search = searchTerm.trim().toLowerCase();

    const matchesSearch =
      !search ||
      [
        item.issue_no,
        item.product_name,
        item.brand_name,
        item.equipment_type,
      ].some((value) =>
        String(value || "").toLowerCase().includes(search)
      );

    const matchesStatus =
      statusFilter === "all" ||
      item.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedItems = filteredItems.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );
  const groupedItems = Object.values(
    paginatedItems.reduce((groups, item) => {
      const issueId = String(item.issue_id);

      if (!groups[issueId]) {
        groups[issueId] = {
          issue_id: item.issue_id,
          issue_no: item.issue_no,
          items: [],
        };
      }

      groups[issueId].items.push(item);

      return groups;
    }, {})
  );

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-7">
      <div className="mx-auto max-w-7xl">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-orange-100 text-orange-600">
              <ArrowDownCircle size={25} />
            </div>
            <div>
              <h1 className="text-2xl font-black tracking-tight text-slate-900">
                Issue Stock
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Stock assigned to your district account.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={loadItems}
            disabled={loading}
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>

        {error && (
          <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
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
              Review stock issued to your district and track return quantities and statuses.
            </p>
          </div>

          <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row">
            {/* Search */}
            <div className="flex-1">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setPage(1);
                }}
                placeholder="Search issue no., product, brand or equipment..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            {/* Status Filter */}
            <div className="w-full sm:w-52">
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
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
                : "No stock items match your search or selected status."}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Issue No.</th>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3">Equipment</th>
                    <th className="px-4 py-3">Issued Qty.</th>
                    <th className="px-4 py-3">Return Qty.</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {groupedItems.map((group) =>
                    group.items.map((item, index) => (
                      <tr
                        key={`${item.issue_id}-${item.inventory_id}`}
                        className="hover:bg-slate-50"
                      >
                        {index === 0 && (
                          <td
                            rowSpan={group.items.length}
                            className="border-r border-slate-100 px-4 py-4 align-middle font-semibold text-slate-800"
                          >
                            {group.issue_no || "-"}
                          </td>
                        )}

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
                          {Number(item.approved_return_quantity) > 0
                            ? item.approved_return_quantity
                            : "-"}
                        </td>

                        <td className="px-4 py-4">
                          <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                            {String(item.status || "not_returned")
                              .replaceAll("_", " ")
                              .replace(/\b\w/g, (character) =>
                                character.toUpperCase()
                              )}
                          </span>
                        </td>

                        {index === 0 && (
                          <td
                            rowSpan={group.items.length}
                            className="border-l border-slate-100 px-4 py-4 text-center align-middle"
                          >
                            <button
                              type="button"
                              onClick={() => handleViewIssue(group.issue_id)}
                              disabled={detailsLoading}
                              className="inline-flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <Eye size={14} />
                              View
                            </button>
                          </td>
                        )}
                      </tr>
                    ))
                  )}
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
        {(selectedIssue || detailsLoading || detailsError) && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            onClick={() => {
              if (!detailsLoading) {
                setSelectedIssue(null);
                setDetailsError("");
              }
            }}
          >
            <div
              className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-xl bg-white shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sticky top-0 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Stock Issue Details
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Complete details of the stock issued to your district.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedIssue(null);
                    setDetailsError("");
                  }}
                  disabled={detailsLoading}
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
                  aria-label="Close details"
                >
                  <X size={20} />
                </button>
              </div>

              {detailsLoading ? (
                <div className="p-10 text-center text-sm text-slate-500">
                  Loading stock issue details...
                </div>
              ) : detailsError ? (
                <div className="p-6">
                  <div
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                  >
                    {detailsError}
                  </div>
                </div>
              ) : selectedIssue ? (
                <div className="space-y-6 p-5">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="rounded-lg bg-slate-50 p-4">
                      <p className="text-xs font-medium uppercase text-slate-500">
                        Issue Number
                      </p>
                      <p className="mt-1 font-semibold text-slate-900">
                        {selectedIssue.issue_no || "-"}
                      </p>
                    </div>

                    <div className="rounded-lg bg-slate-50 p-4">
                      <p className="text-xs font-medium uppercase text-slate-500">
                        Issue Date
                      </p>
                      <p className="mt-1 font-semibold text-slate-900">
                        {selectedIssue.issue_date || "-"}
                      </p>
                    </div>

                    <div className="rounded-lg bg-slate-50 p-4">
                      <p className="text-xs font-medium uppercase text-slate-500">
                        Receiving Officer
                      </p>
                      <p className="mt-1 font-semibold text-slate-900">
                        {selectedIssue.district_user_name || "-"}
                      </p>
                    </div>

                    <div className="rounded-lg bg-slate-50 p-4">
                      <p className="text-xs font-medium uppercase text-slate-500">
                        Storage Location
                      </p>
                      <p className="mt-1 font-semibold text-slate-900">
                        {selectedIssue.storage_location || "-"}
                      </p>
                    </div>

                    <div className="rounded-lg bg-slate-50 p-4">
                      <p className="text-xs font-medium uppercase text-slate-500">
                        Issued By
                      </p>
                      <p className="mt-1 font-semibold text-slate-900">
                        {selectedIssue.issuer_name || "-"}
                      </p>
                    </div>

                    <div className="rounded-lg bg-slate-50 p-4">
                      <p className="text-xs font-medium uppercase text-slate-500">
                        Issue Status
                      </p>
                      <p className="mt-1 font-semibold capitalize text-slate-900">
                        {selectedIssue.status || "-"}
                      </p>
                    </div>
                  </div>

                  <div>
                    <h3 className="mb-3 font-semibold text-slate-900">
                      Issued Inventory Items
                    </h3>

                    <div className="overflow-x-auto rounded-lg border border-slate-200">
                      <table className="w-full min-w-[760px] text-left text-sm">
                        <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                          <tr>
                            <th className="px-4 py-3">Product</th>
                            <th className="px-4 py-3">Equipment</th>
                            <th className="px-4 py-3">Source Location</th>
                            <th className="px-4 py-3">Issued Qty.</th>
                            <th className="px-4 py-3">Approved Returns</th>
                            <th className="px-4 py-3">Pending Returns</th>
                            <th className="px-4 py-3">Remaining</th>
                          </tr>
                        </thead>

                        <tbody className="divide-y divide-slate-100">
                          {selectedIssue.items.map((item) => (
                            <tr key={item.issue_item_id}>
                              <td className="px-4 py-3">
                                <p className="font-medium text-slate-800">
                                  {item.product_name || "-"}
                                </p>
                                <p className="mt-1 text-xs text-slate-500">
                                  {item.brand_name || ""}
                                </p>
                              </td>

                              <td className="px-4 py-3 text-slate-600">
                                {item.equipment_type || "-"}
                              </td>

                              <td className="px-4 py-3 text-slate-600">
                                {item.source_location || "-"}
                              </td>

                              <td className="px-4 py-3 text-slate-600">
                                {item.quantity}
                              </td>

                              <td className="px-4 py-3 text-slate-600">
                                {item.approved_return_quantity}
                              </td>

                              <td className="px-4 py-3 text-slate-600">
                                {item.pending_return_quantity}
                              </td>

                              <td className="px-4 py-3 font-semibold text-slate-800">
                                {selectedIssue.status === "issued"
                                  ? item.remaining_returnable_quantity
                                  : 0}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="rounded-lg bg-slate-50 p-4">
                      <p className="text-xs font-medium uppercase text-slate-500">
                        Total Items
                      </p>
                      <p className="mt-1 text-xl font-bold text-slate-900">
                        {selectedIssue.total_items ?? selectedIssue.items.length}
                      </p>
                    </div>

                    <div className="rounded-lg bg-slate-50 p-4">
                      <p className="text-xs font-medium uppercase text-slate-500">
                        Original Total Quantity
                      </p>
                      <p className="mt-1 text-xl font-bold text-slate-900">
                        {selectedIssue.total_quantity ?? 0}
                      </p>
                    </div>
                  </div>

                  <div>
                    <p className="text-sm font-semibold text-slate-700">
                      Remarks
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">
                      {selectedIssue.remarks || "No remarks provided."}
                    </p>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default DistrictIssueStock;
export const LOCATION_PAGE_SIZE = 10;

export default function LocationTablePagination({
    currentPage,
    totalItems,
    pageSize = LOCATION_PAGE_SIZE,
    onPageChange,
}) {
    if (totalItems === 0) {
        return null;
    }

    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    const startItem = (currentPage - 1) * pageSize + 1;
    const endItem = Math.min(currentPage * pageSize, totalItems);

    return (
        <div className="flex flex-col gap-3 border-t border-gray-200 px-5 py-3 text-sm text-gray-600 sm:flex-row sm:items-center sm:justify-between">
            <span>
                Showing {startItem}-{endItem} of {totalItems}
            </span>
            <div className="flex items-center gap-2">
                <button
                    type="button"
                    onClick={() => onPageChange(Math.max(1, currentPage - 1))}
                    disabled={currentPage === 1}
                    className="rounded-lg border border-gray-300 px-3 py-1.5 font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    Previous
                </button>
                <span className="whitespace-nowrap">
                    Page {currentPage} of {totalPages}
                </span>
                <button
                    type="button"
                    onClick={() =>
                        onPageChange(Math.min(totalPages, currentPage + 1))
                    }
                    disabled={currentPage === totalPages}
                    className="rounded-lg border border-gray-300 px-3 py-1.5 font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    Next
                </button>
            </div>
        </div>
    );
}

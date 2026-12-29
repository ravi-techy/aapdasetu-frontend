const getItems = (data) => {
  if (Array.isArray(data?.items)) {
    return data.items;
  }

  return Array.isArray(data) ? data : [];
};

export const listAllPages = async (listPage) => {
  const firstPage = await listPage({
    page: 1,
    per_page: 10,
  });

  if (!firstPage?.success) {
    return firstPage;
  }

  const firstPageData = firstPage.data;
  const items = [...getItems(firstPageData)];

  const totalPages =
    Number(firstPageData?.pagination?.total_pages) || 1;

  const pageSize =
    Number(firstPageData?.pagination?.per_page) || 10;

  for (let page = 2; page <= totalPages; page += 1) {
    const response = await listPage({
      page,
      per_page: pageSize,
    });

    if (!response?.success) {
      return response;
    }

    items.push(...getItems(response.data));
  }

  return {
    ...firstPage,
    data: {
      ...firstPageData,
      items,
      pagination: {
        ...firstPageData.pagination,
        total_records: items.length,
        total_pages: 1,
      },
    },
  };
};

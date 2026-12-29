import { get, post, patch } from "./api";
import { listAllPages } from "./paginatedList";

export const listDistricts = (params = {}) =>
  get("/api/districts/list.php", params);

export const listAllDistricts = () => listAllPages(listDistricts);

export const createDistrict = (params = {}) =>
  post("/api/districts/create.php", params);

export const getDistrict = (params = {}) =>
  get("/api/districts/get.php", params);

export const updateDistrict = (id, data = {}) =>
  patch(`/api/districts/update.php?id=${encodeURIComponent(id)}`, data);

// Soft deactivate district
export const deleteDistrict = (id) =>
  patch(`/api/districts/delete.php?id=${encodeURIComponent(id)}`, {});
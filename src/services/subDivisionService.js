import { get, post, patch } from "./api";
import { listAllPages } from "./paginatedList";

export const listSubdivisions = (params = {}) =>
  get("/api/subdivisions/list.php", params);

export const listAllSubdivisions = () =>
  listAllPages(listSubdivisions);

export const createSubdivision = (params = {}) =>
  post("/api/subdivisions/create.php", params);

export const getSubdivision = (params = {}) =>
  get("/api/subdivisions/get.php", params);

export const updateSubdivision = (id, data = {}) =>
  patch(`/api/subdivisions/update.php?id=${encodeURIComponent(id)}`, data);

export const deleteSubdivision = (id) =>
  patch(`/api/subdivisions/delete.php?id=${encodeURIComponent(id)}`);
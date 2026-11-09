import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getDatasets, createDataset, deleteDataset, updateDataset } from '../api/datasetApi';
import { QUERY_KEYS } from '../api/queryKeys';

/**
 * Hook for fetching calculation variants (datasets) with caching and cancellation.
 * 
 * @param {boolean} [all=false] - fetch all system datasets (admin only)
 * @param {object} [options] - additional react-query options
 */
export function useDatasetsQuery(all = false, options = {}) {
  return useQuery({
    queryKey: all ? QUERY_KEYS.admin.datasets : QUERY_KEYS.datasets.all,
    queryFn: ({ signal }) => getDatasets(all, { signal }),
    staleTime: 2 * 60 * 1000,
    ...options,
  });
}

/**
 * Hook for creating a new calculation variant with automatic cache invalidation.
 */
export function useCreateDatasetMutation(options = {}) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (datasetData) => createDataset(datasetData),
    onSuccess: (...args) => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.datasets.all });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.datasets });
      if (options.onSuccess) {
        options.onSuccess(...args);
      }
    },
    ...options,
  });
}

/**
 * Hook for deleting a calculation variant with automatic cache invalidation.
 */
export function useDeleteDatasetMutation(options = {}) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id) => deleteDataset(id),
    onSuccess: (...args) => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.datasets.all });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.datasets });
      if (options.onSuccess) {
        options.onSuccess(...args);
      }
    },
    ...options,
  });
}

/**
 * Hook for updating a calculation variant with automatic cache invalidation.
 */
export function useUpdateDatasetMutation(options = {}) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }) => updateDataset(id, data),
    onSuccess: (...args) => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.datasets.all });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.datasets });
      if (options.onSuccess) {
        options.onSuccess(...args);
      }
    },
    ...options,
  });
}

export default useDatasetsQuery;

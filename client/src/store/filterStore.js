import { create } from 'zustand';

export const useFilterStore = create((set) => ({
  searchInput: '',
  searchQuery: '',
  status: 'active',
  category: 'all',
  dealsOnly: false,
  minPrice: '',
  maxPrice: '',
  sort: 'newest',
  page: 1,
  setSearchInput: (searchInput) => set({ searchInput }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setStatus: (status) => set({ status, page: 1 }),
  setCategory: (category) => set({ category, page: 1 }),
  setDealsOnly: (dealsOnly) => set({ dealsOnly, page: 1 }),
  setMinPrice: (minPrice) => set({ minPrice, page: 1 }),
  setMaxPrice: (maxPrice) => set({ maxPrice, page: 1 }),
  setSort: (sort) => set({ sort, page: 1 }),
  setPage: (updater) =>
    set((state) => ({
      page: typeof updater === 'function' ? updater(state.page) : updater,
    })),
  resetFilters: () =>
    set({
      searchInput: '',
      searchQuery: '',
      status: 'active',
      category: 'all',
      dealsOnly: false,
      minPrice: '',
      maxPrice: '',
      sort: 'newest',
      page: 1,
    }),
}));
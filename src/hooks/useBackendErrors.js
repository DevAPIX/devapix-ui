import { useState } from 'react';
import toast from 'react-hot-toast';

/**
 * Hook to handle backend validation errors.
 * It provides a `fieldErrors` object mapping field names to error messages,
 * and a `handleError` function that extracts errors from an Axios error response.
 */
export const useBackendErrors = () => {
  const [fieldErrors, setFieldErrors] = useState({});

  const handleError = (err) => {
    // Reset previous errors
    setFieldErrors({});
    // Extract field-specific errors if present
    if (err?.response?.data?.errors) {
      setFieldErrors(err.response.data.errors);
    }
    // Show generic message via toast
    const generic = err?.response?.data?.message || err?.message || 'An error occurred';
    toast.error(generic);
  };

  return { fieldErrors, setFieldErrors, handleError };
};

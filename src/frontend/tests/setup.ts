/// <reference types="vitest/jsdom" />
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';

// Newer Node versions can expose their own localStorage ahead of jsdom's.
beforeEach(() => {
  vi.stubGlobal('localStorage', jsdom.window.localStorage);
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  sessionStorage.clear();
});

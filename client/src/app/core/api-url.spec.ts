import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { API_URL, resolveApiUrl } from './api-url';

describe('API_URL', () => {
  it('defaults to the page origin so /api goes through the same-origin proxy', () => {
    const origin = TestBed.inject(DOCUMENT).location.origin;
    expect(origin).toMatch(/^https?:\/\//);
    expect(TestBed.inject(API_URL)).toBe(origin);
  });

  it('keeps an explicitly configured API origin', () => {
    expect(resolveApiUrl('https://api.example.com', 'https://site.example.com')).toBe(
      'https://api.example.com',
    );
  });

  it('falls back to the page origin when none is configured', () => {
    expect(resolveApiUrl('', 'https://streamly.example.com')).toBe('https://streamly.example.com');
  });
});

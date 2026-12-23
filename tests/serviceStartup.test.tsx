import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { checkServiceHealth } from '../src/services/api/healthCheck.service';
import { ServiceSetupScreen } from '../src/components/common/ServiceSetupScreen';

describe('Startup service health check', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  test('checkServiceHealth returns true when /health responds ok', async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({ ok: true, status: 200 } as any);
    const result = await checkServiceHealth(1000);
    expect(result).toBe(true);
    expect(globalThis.fetch).toHaveBeenCalledWith(
      'https://broker-api-kmo7.onrender.com/health',
      expect.objectContaining({ method: 'GET' })
    );
  });

  test('checkServiceHealth returns false when /health fails or errors', async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({ ok: false, status: 503 } as any);
    expect(await checkServiceHealth(1000)).toBe(false);

    globalThis.fetch = jest.fn().mockRejectedValue(new Error('Network request failed'));
    expect(await checkServiceHealth(1000)).toBe(false);
  });

  test('ServiceSetupScreen renders setup message and retry button', async () => {
    jest.useFakeTimers();
    const onRetry = jest.fn();
    let renderer: ReactTestRenderer.ReactTestRenderer;

    await ReactTestRenderer.act(async () => {
      renderer = ReactTestRenderer.create(
        <ServiceSetupScreen onRetry={onRetry} isChecking={false} retryCount={2} />
      );
    });

    const treeText = JSON.stringify(renderer!.toJSON());
    expect(treeText).toContain('Setting Up Your App');
    expect(treeText).toContain('wait a minute until we');
    expect(treeText).toContain('Connection check #');
    expect(treeText).toContain('"2"');

    await ReactTestRenderer.act(async () => {
      renderer!.unmount();
    });
    jest.useRealTimers();
  });
});

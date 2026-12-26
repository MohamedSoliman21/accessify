import { describe, expect, it } from 'vitest';
import { createDefaultSettings } from '@accessify/core';
import { AccessibilityEngine } from '@accessify/accessibility-engine';
import { VisualEngine } from '@accessify/visual-engine';

function populateDom(nodeCount: number): void {
  document.documentElement.setAttribute('lang', 'en');
  const frag = document.createDocumentFragment();
  const main = document.createElement('main');
  const h1 = document.createElement('h1');
  h1.textContent = 'Performance Benchmark Document';
  main.appendChild(h1);

  for (let i = 0; i < nodeCount; i++) {
    const card = document.createElement('div');
    const p = document.createElement('p');
    p.textContent = `Paragraph item ${i} with readable content for benchmark validation.`;
    const btn = document.createElement('button');
    btn.textContent = `Action ${i}`;
    card.append(p, btn);
    main.appendChild(card);
  }
  frag.appendChild(main);
  document.body.replaceChildren(frag);
}

describe('Performance Benchmarks', () => {
  it('processes small page (~150 nodes) well within interactive budget (<150ms)', () => {
    populateDom(50);
    // Warm up JIT & DOM style engine once before timing steady-state pass
    const warmup = new AccessibilityEngine(document);
    warmup.start(createDefaultSettings());
    warmup.stop();

    const engine = new AccessibilityEngine(document);
    const settings = createDefaultSettings();

    const start = performance.now();
    const res = engine.start(settings);
    const elapsed = performance.now() - start;

    console.warn(
      `[PERF] Small page (~150 nodes): ${elapsed.toFixed(1)}ms (detected: ${res.totalDetected})`
    );
    expect(elapsed).toBeLessThan(150);
    engine.stop();
  });

  it('processes large page (~3,600 nodes) without stalling (<1500ms in jsdom)', () => {
    populateDom(1200);
    const engine = new AccessibilityEngine(document);
    const settings = createDefaultSettings();

    const start = performance.now();
    const res = engine.start(settings);
    const elapsed = performance.now() - start;

    console.warn(
      `[PERF] Large page (~3,600 nodes): ${elapsed.toFixed(1)}ms (detected: ${res.totalDetected})`
    );
    expect(elapsed).toBeLessThan(1500);
    engine.stop();
  });

  it('processes 10,000-node stress page using single-pass bucketing (<500ms in jsdom)', () => {
    populateDom(3334);
    const totalElements = document.body.getElementsByTagName('*').length;
    expect(totalElements).toBeGreaterThanOrEqual(10_000);

    const engine = new AccessibilityEngine(document);
    const settings = createDefaultSettings();

    const start = performance.now();
    const res = engine.start(settings);
    const elapsed = performance.now() - start;

    console.warn(
      `[PERF] Stress page (${totalElements} nodes): ${elapsed.toFixed(1)}ms (detected: ${res.totalDetected})`
    );
    expect(elapsed).toBeLessThan(500);
    engine.stop();
  });

  it('processes incremental infinite-scroll batch (200 newly added nodes) quickly (<150ms)', () => {
    populateDom(400);
    const engine = new AccessibilityEngine(document);
    const settings = createDefaultSettings();
    engine.start(settings);

    const added: Element[] = [];
    const main = document.querySelector('main')!;
    for (let i = 0; i < 100; i++) {
      const wrap = document.createElement('div');
      const input = document.createElement('input');
      input.placeholder = `Item ${i}`;
      wrap.appendChild(input);
      main.appendChild(wrap);
      added.push(wrap);
    }

    const start = performance.now();
    const res = engine.runRepairCycle(added);
    const elapsed = performance.now() - start;

    console.warn(
      `[PERF] Incremental batch (200 nodes / 100 inputs): ${elapsed.toFixed(1)}ms (verified: ${res.verifiedCount})`
    );
    expect(res.verifiedCount).toBe(100);
    expect(elapsed).toBeLessThan(150);
    engine.stop();
  });

  it('applies and resets VisualEngine CSS stylesheet in under 25ms', () => {
    populateDom(200);
    const visual = new VisualEngine(document);
    const settings = createDefaultSettings();
    settings.visual.fontSizeScale = 130;
    settings.visual.theme = 'high-contrast';
    settings.visual.colorFilter = 'protanopia';
    settings.motor.largerTargets = true;

    const start = performance.now();
    visual.apply(settings);
    visual.reset();
    const elapsed = performance.now() - start;

    console.warn(`[PERF] VisualEngine apply+reset: ${elapsed.toFixed(2)}ms`);
    expect(elapsed).toBeLessThan(25);
  });
});

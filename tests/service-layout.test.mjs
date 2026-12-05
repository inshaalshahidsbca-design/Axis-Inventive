import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const root = new URL('../', import.meta.url);
const { services } = JSON.parse(await readFile(new URL('portfolio-content.json', root), 'utf8'));
const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;').replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
for (const service of services) {
  test(`${service.name}: page layout preserves all service and project content`, async () => {
    const html = await readFile(new URL(`service-${service.slug}.html`, root), 'utf8');
    const main = html.match(/<main id="main">([\s\S]*?)<\/main>/)[1];
    const sections = [...main.matchAll(/<section class="([^"]+)"/g)].map(match => match[1].split(' ')[0]);
    assert.deepEqual(sections.sort(), ['service-hero', 'service-capabilities', 'service-portfolio', 'service-approach', 'service-cta'].sort());
    // Shared top section in the Portfolio style: the service banner sits behind the title.
    assert.match(main, /<section class="service-hero [^"]*has-hero-media"><div class="hero-media" aria-hidden="true"><img src="[^"]+"/);
    // The sections below keep their per-service design class.
    assert.match(main, /service-capabilities unique-service design-[a-z]+/);
    assert.ok(main.includes('data-project-target='));
    const strings = [service.name, service.headline, service.description, ...service.features, ...service.tags,
      ...(Array.isArray(service.overview) ? service.overview : [service.overview]),
      service.overviewHeading, service.processHeading,
      ...(service.processDetails || []).flatMap(step => [step.title, step.description]),
      // The page shows its hero photo when it has one; otherwise its banner.
      service.heroImage || service.image, service.comparison?.before, service.comparison?.after,
      ...service.projects.flatMap(project => [project.title, project.description, project.image, project.caption,
        project.overview, project.overviewExtra, project.overviewHeading, project.benefitsHeading,
        ...(project.benefits || []).flatMap(item => [item.title, item.description])])
    ].filter(Boolean);
    for (const value of strings) assert.ok(html.includes(esc(value)), `Missing content: ${value}`);
    for (const target of main.matchAll(/data-project-target="([^"]+)"/g)) {
      assert.ok(html.includes(`<template id="${target[1]}">`), 'Each project opens an existing detail template');
    }
  });
}

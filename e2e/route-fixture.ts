import type { Page } from '@playwright/test';

// A public routing service and map tiles should not receive locations from tests.
// Exercise the real modal using the coordinates sent by the browser.
export async function mockDrivingRoute(page: Page) {
  await page.route('https://*.tile.openstreetmap.org/**', (route) => route.abort());
  await page.route('https://router.project-osrm.org/route/v1/driving/**', async (route) => {
    const url = new URL(route.request().url());
    const coordinates = url.pathname
      .split('/')
      .at(-1)!
      .split(';')
      .map((pair) => pair.split(',').map(Number));
    if (
      coordinates.length !== 2 ||
      coordinates.some(([lng, lat]) => !(lng > -40 && lng < -37 && lat > -5 && lat < -2))
    ) {
      return route.fulfill({ status: 400, json: { code: 'InvalidQuery' } });
    }
    await route.fulfill({
      json: {
        code: 'Ok',
        routes: [{ geometry: { type: 'LineString', coordinates }, distance: 2600, duration: 520 }],
      },
    });
  });
}

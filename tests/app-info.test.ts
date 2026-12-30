import { expect, test } from 'vitest';
import { APP } from '../src/app-info';

test('le nom de l’application est HydrauLab', () => {
  expect(APP.nom).toBe('HydrauLab');
});

import { expect, it } from 'vitest';
import { tolkForsidevalg } from './forsidevalg';

it('leser valget, og viser velkomsten når ingenting eller noe ødelagt er lagret', () => {
  expect(tolkForsidevalg('{"paOya":true,"fastland":"engo"}')).toEqual({ paOya: true, fastland: 'engo' });
  expect(tolkForsidevalg('{"paOya":false,"fastland":"oslo"}')).toEqual({ paOya: false, fastland: 'tenvik' });
  for (const s of [null, '', '{', 'null', '{}', '{"paOya":"ja"}']) expect(tolkForsidevalg(s)).toBeNull();
});

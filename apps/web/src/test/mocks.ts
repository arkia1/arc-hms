import { auth, navigation } from './harness';

/** Used by jest.mock() in the test files. */
export const navigationMock = {
  useRouter: () => navigation,
  usePathname: () => navigation.path,
  useSearchParams: () => new URLSearchParams(navigation.search),
};
export const authClientMock = { getAuthClient: () => auth };

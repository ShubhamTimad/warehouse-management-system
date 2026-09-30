import {
  CommonActions,
  createNavigationContainerRef,
} from '@react-navigation/native';

export const navigationRef = createNavigationContainerRef();

export function getCurrentRouteName(): string | undefined {
  if (!navigationRef.isReady()) {
    return undefined;
  }
  const route = (navigationRef as any).getCurrentRoute?.();
  return route?.name;
}

export function resetToLogin() {
  if (!navigationRef.isReady()) {
    return;
  }

  navigationRef.dispatch(
    CommonActions.reset({
      index: 0,
      routes: [{name: 'Login'}],
    }),
  );
}

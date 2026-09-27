import {
  CommonActions,
  createNavigationContainerRef,
} from '@react-navigation/native';

export const navigationRef = createNavigationContainerRef();

export function getCurrentRouteName(): string | undefined {
  if (!navigationRef.isReady()) {
    return undefined;
  }
  return navigationRef.getCurrentRoute()?.name;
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

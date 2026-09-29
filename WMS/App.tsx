import React, {useEffect} from 'react';
import {NavigationContainer} from '@react-navigation/native';
import {SafeAreaProvider} from 'react-native-safe-area-context';

import AppNavigator from './src/navigation/AppNavigator';
import {navigationRef} from './src/navigation/navigationRef';
import {SessionWatchdog} from './src/session/SessionWatchdog';
import {forceLogout, markSessionActivity} from './src/session/sessionManager';
import {setUnauthorizedHandler} from './src/api/config';

function App() {
  useEffect(() => {
    setUnauthorizedHandler(() => {
      void forceLogout('expired');
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  return (
    <SafeAreaProvider>
      <NavigationContainer
        ref={navigationRef}
        onStateChange={markSessionActivity}>
        <SessionWatchdog>
          <AppNavigator />
        </SessionWatchdog>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

export default App;
import {Platform} from 'react-native';

const Shadows = {
  card: Platform.select({
    ios: {
      shadowColor: '#0F172A',
      shadowOpacity: 0.1,
      shadowRadius: 10,
      shadowOffset: {
        width: 0,
        height: 4,
      },
    },

    android: {
      elevation: 4,
    },
  }),

  button: Platform.select({
    ios: {
      shadowColor: '#000',
      shadowOpacity: 0.15,
      shadowRadius: 8,
      shadowOffset: {
        width: 0,
        height: 4,
      },
    },

    android: {
      elevation: 5,
    },
  }),
};

export default Shadows;